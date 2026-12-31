import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync, spawn } from 'node:child_process'
import { linkSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync, readFileSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { configure } from './providers.mjs'

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'office-demo-'))
  const folder = join(home, 'AI-Office-State')
  const file = join(folder, 'desk.sqlite')
  const env = { ...process.env, HOME: home, USERPROFILE: home }
  const check = spawnSync(process.execPath, ['-e', "process.stdout.write(require('node:os').homedir())"], { env, encoding: 'utf8' })
  assert.equal(check.stdout, home)
  t.after(() => {
    if (existsSync(folder)) {
      assert.deepEqual(readdirSync(folder), ['desk.sqlite'])
      unlinkSync(file)
      rmdirSync(folder)
    }
    rmdirSync(home)
  })
  function cli(input, status = 0, args = []) {
    const result = spawnSync(process.execPath, ['cabinet.mjs', ...args], {
      env, input: input + '\n', encoding: 'utf8', timeout: 10000
    })
    assert.equal(result.status, status, result.stderr)
    return result.stdout
  }
  return { cli, file, env }
}

test('operator flow persists roles, revisions, approval and costs', t => {
  const { cli } = fixture(t)
  assert.match(cli('team plan write check\nadd stars\nteam other judge\nrun'), /37\/40/)
  assert.match(cli('back 1 moon\nexit'), /Возврат: moon/)
  const output = cli('run\nok 1\nlog')
  assert.match(output, /Правка: moon → plan → write/)
  assert.match(output, /#1 ok .*34/)
  assert.match(cli('show'), /#1  done/)
  assert.match(cli('run'), /Очередь пуста/)
  assert.match(cli('show'), /34\/40/)
})

test('reject unsafe input, invalid transitions and live mode', t => {
  const { cli, file } = fixture(t)
  cli('', 1, ['--live'])
  assert.equal(existsSync(file), false)
  const output = cli('team x x\nteam x y\nadd bad@sample\nadd \u001b[2J\nok 1\nadd stars\nok 1')
  assert.equal(output.match(/Ошибка ввода/g).length, 5)
  assert.doesNotMatch(readFileSync(file, 'utf8'), /bad@sample/)
  assert.match(cli('show'), /40\/40/)
})

test('insufficient budget survives restart without partial charge', t => {
  const { cli } = fixture(t)
  cli('team a b c\n' + 'add sky\nrun\n'.repeat(13) + 'add last')
  assert.match(cli('run'), /Недостаточно/)
  assert.match(cli('show'), /Остаток 1\/40/)
})

test('uncommitted write rolls back, damaged snapshot is refused', t => {
  const { cli, file } = fixture(t)
  cli('team make check\nadd moon\nrun')
  const db = new DatabaseSync(file)
  db.exec("BEGIN IMMEDIATE; UPDATE desk SET data='broken'")
  db.close()
  assert.match(cli('show'), /38\/40/)
  const edit = new DatabaseSync(file)
  edit.exec("UPDATE desk SET data='broken'")
  edit.close()
  const before = readFileSync(file)
  cli('show', 1)
  assert.deepEqual(readFileSync(file), before)
})

test('trusted adapter registry rejects missing names and respects cost', async () => {
  const roles = [{ role: 'draft', adapter: 'local', cost: 3 }, { role: 'qa', adapter: 'local', cost: 1 }]
  assert.throws(() => configure(4, roles, new Map()))
  const provider = { execute: req => req.kind === 'work' ? 'ok' :
    { verdict: 'pass', evidence: 'Synthetic review completed.' } }
  const office = configure(4, roles, new Map([['local', provider]]))
  office.submit({ stages: ['draft'], reviewer: 'qa', brief: 'sky', accept: () => true })
  assert.equal((await office.drain()).remaining, 0)
  assert.equal(office.result(1), 'ok')
})

test('stale session cannot overwrite an accepted command', { timeout: 15000 }, async t => {
  const { cli, env } = fixture(t)
  cli('team make check\nadd moon')
  const stale = spawn(process.execPath, ['cabinet.mjs'], { env, timeout: 8000 })
  const closed = new Promise(resolve => stale.once('close', resolve))
  try {
    await new Promise((resolve, reject) => {
      stale.stdout.once('data', resolve)
      stale.once('error', reject)
      stale.once('close', () => reject(Error('Desk unavailable')))
    })
    assert.match(cli('run'), /38\/40/)
    stale.stdin.end('run\nexit\n')
    assert.equal(await closed, 1)
    const result = cli('log')
    assert.equal(result.match(/#1 review/g).length, 1)
    assert.match(result, /38\/40/)
  } finally {
    stale.stdin.end()
    await closed
  }
})

test('revision limit and journal are durable', t => {
  const { cli, file } = fixture(t)
  cli('team a b\nadd moon\nrun\nback 1 red\nrun\nback 1 blue\nrun')
  assert.match(cli('back 1 green'), /Ошибка ввода/)
  assert.match(cli('ok 1'), /34\/40/)
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const row = db.prepare('SELECT data FROM desk').get()
    assert.doesNotMatch(row.data, /green|https?:|@|password|bearer|token|secret/i)
    assert.equal(JSON.parse(row.data).state.tasks[0].rounds.length, 3)
  } finally {
    db.close()
  }
})

test('refuse a linked sidecar without modifying it', t => {
  const { cli, file } = fixture(t)
  cli('team a b')
  const before = readFileSync(file)
  writeFileSync(file + '.sample', 'synthetic')
  linkSync(file + '.sample', file + '-journal')
  try {
    cli('add moon', 1)
    assert.deepEqual(readFileSync(file), before)
  } finally {
    unlinkSync(file + '-journal')
    unlinkSync(file + '.sample')
  }
})

test('refuse unexpected database objects', t => {
  const { cli, file } = fixture(t)
  cli('team a b')
  const db = new DatabaseSync(file)
  db.exec('CREATE TABLE extra(value TEXT)')
  db.close()
  const before = readFileSync(file)
  cli('add moon', 1)
  assert.deepEqual(readFileSync(file), before)
})

test('ordinary hyphenated task titles work without accepting key prefixes', t => {
  const { cli } = fixture(t)
  assert.match(cli('team a b\nadd task-one\nrun'), /task-one/)
  assert.match(cli('add sk-example'), /Ошибка ввода/)
})
