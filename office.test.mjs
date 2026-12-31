import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { Office } from './office.mjs'

const pass = { verdict: 'pass', evidence: 'Checked the full response.' }
const spec = { brief: 'fiction', stages: ['maker'], reviewer: 'judge', accept: x => x === 'ok' }
function team(units = 4, work = () => 'ok', review = () => pass) {
  return new Office(units).register('maker', { execute: work }).register('judge', { execute: review })
}

test('CLI exercises delegation, revision and success', () => {
  const output = execFileSync(process.execPath, ['demo.mjs'], { encoding: 'utf8' })
  assert.match(output, /rework/)
  assert.match(output, /Result: three stars shine/)
})

test('eligible FIFO, child dependency and result transfer', async () => {
  const order = []
  const office = team(6, ({ brief, inputs }) => { order.push([brief, inputs]); return 'ok' })
  const parent = office.submit(spec)
  office.submit({ ...spec, brief: 'other' })
  office.submit({ ...spec, parent, brief: 'child' })
  await office.drain()
  assert.deepEqual(order, [['other', []], ['child', []], ['fiction', ['ok']]])
  assert.equal(office.result(parent), 'ok')
})

test('failure is charged, sanitized and blocks parent', async () => {
  const office = team(3, () => { throw Error('hidden') })
  office.submit(spec)
  office.submit({ ...spec, parent: 1 })
  const state = await office.drain()
  assert.equal(state.remaining, 2)
  assert.deepEqual(state.tasks.map(t => t.status), ['blocked', 'failed'])
  assert.doesNotMatch(JSON.stringify(state), /hidden|fiction/)
})

test('cost reserved before execution', async () => {
  let calls = 0
  const office = team(1, undefined, () => { calls++; return pass })
  office.submit(spec)
  assert.equal((await office.drain()).tasks[0].status, 'exhausted')
  assert.equal(calls, 0)
  assert.equal(office.result(1), null)
})

test('acceptance can veto approval and retries terminate', async () => {
  const office = team(8, () => 'bad')
  office.submit(spec)
  const state = await office.drain()
  assert.equal(state.remaining, 4)
  assert.equal(state.tasks[0].status, 'blocked')
  assert.equal(office.result(1), null)
})

test('only final stage repeats, feedback is delivered', async () => {
  const seen = []
  const office = team(5, req => { seen.push(req); return 'ok' },
    req => req.round ? pass : { ...pass, verdict: 'revise' })
  office.register('plan', { execute: () => 'outline' })
  office.submit({ ...spec, stages: ['plan', 'maker'] })
  await office.drain()
  assert.equal(seen.length, 2)
  assert.equal(seen[1].feedback, pass.evidence)
  assert.deepEqual(seen[1].reports, ['outline'])
  assert.equal(office.result(1), 'ok')
})

test('reject invalid settings and self-review', () => {
  assert.throws(() => team(-1))
  const office = team()
  for (const change of [{ stages: ['judge'] }, { parent: 1 }, { revisions: Infinity },
    { stages: ['absent'] }, { stages: Array(2) }]) {
    assert.throws(() => office.submit({ ...spec, ...change }))
  }
})

test('malformed review fails closed', async () => {
  const office = team(2, undefined, () => ({ ...pass, evidence: 'short' }))
  office.submit(spec)
  assert.equal((await office.drain()).tasks[0].status, 'failed')
})

test('single runner and detached snapshots', async () => {
  const office = team()
  office.submit(spec)
  const run = office.drain()
  await assert.rejects(office.drain())
  const state = await run
  state.tasks[0].status = 'failed'
  assert.equal(office.snapshot().tasks[0].status, 'done')
})

test('review separation checks the actual copied plan', () => {
  const stages = ['maker']
  stages[Symbol.iterator] = function * () { yield 'judge' }
  assert.throws(() => team().submit({ ...spec, stages }))
})
