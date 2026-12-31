import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { lstatSync, mkdirSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createHash } from 'node:crypto'
import { initial, apply, board, InputError } from './desk.mjs'

const schema = 'CREATE TABLE desk(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT, checksum TEXT) STRICT'
const inspect = path => lstatSync(path, { throwIfNoEntry: false })
const help = [
  'Offline mock only. Use fictional text. Commands are stored locally in plain text.',
  'AI Office  /  локальный DRY-RUN  /  только вымышленные данные',
  'team plan write check   создать команду, последняя роль проверяет',
  'add Небо из трёх звёзд  поставить задачу',
  'run                     выполнить первую ожидающую задачу',
  'back 1 Добавить луну    вернуть задачу по номеру на доработку',
  'ok 1                    принять результат по номеру',
  'show   список и версии     log   журнал     help   помощь     exit   выход',
  '1 единица за роль. До двух возвратов. Запись на диск без шифрования.'
].join('\n')

const digest = data => createHash('sha256').update(data).digest('hex')
function save(db, commands, state) {
  const data = JSON.stringify({ commands, state })
  db.prepare('INSERT OR REPLACE INTO desk VALUES (1, ?, ?)').run(data, digest(data))
}

// Only the deterministic offline reducer may be replayed here.
async function restore(db) {
  const row = db.prepare('SELECT data, checksum FROM desk WHERE id = 1').get()
  if (!row || digest(row.data) !== row.checksum) throw Error('Damaged record')
  const { commands } = JSON.parse(row.data)
  if (!Array.isArray(commands) || commands.length > 500) throw Error('Bad history')
  const state = initial()
  for (const command of commands) await apply(state, command)
  if (JSON.stringify({ commands, state }) !== row.data) throw Error('Inconsistent snapshot')
  return { commands, state, checksum: row.checksum }
}

async function start() {
  if (process.argv.length !== 2) throw Error('Unsupported mode')
  const folder = join(homedir(), 'AI-Office-State')
  const file = join(folder, 'desk.sqlite')
  const fresh = !inspect(folder)
  if (fresh) mkdirSync(folder, { mode: 0o700 })
  const dir = lstatSync(folder)
  if (!dir.isDirectory() || (!fresh && !inspect(file))) throw Error('Bad path')
  if (process.getuid && (dir.uid !== process.getuid() || (dir.mode & 0o077))) {
    throw Error('Private folder required')
  }
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const info = inspect(file + suffix)
    if (info && (!info.isFile() || info.nlink !== 1 || info.size > 16 * 1024 * 1024 ||
        (process.getuid && info.uid !== process.getuid()))) throw Error('Unsafe file')
  }
  const db = new DatabaseSync(file, { timeout: 1500 })
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL')
    if (fresh) {
      db.exec('BEGIN IMMEDIATE; ' + schema)
      save(db, [], initial())
      db.exec('COMMIT')
    }
    const objects = db.prepare('SELECT sql FROM sqlite_schema LIMIT 2').all()
    if (objects.length !== 1 || objects[0].sql !== schema) throw Error('Unexpected schema')
    if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw Error('Damaged store')
    let { commands, state, checksum } = await restore(db)
    console.log(help, '\n', board(state))
    const input = createInterface({ input: process.stdin, output: process.stdout, prompt: 'office > ' })
    try {
      if (process.stdin.isTTY) input.prompt()
      for await (const line of input) {
        if (line === 'exit') break
        if (line === 'help') console.log(help)
        else if (line === 'log') console.log(state.log.join('\n') || 'Журнал пуст.')
        else if (line === 'show') console.log(board(state))
        else {
          try {
            if (commands.length >= 500) throw new InputError('Достигнут предел журнала.')
            const next = structuredClone(state)
            await apply(next, line)
            db.exec('BEGIN IMMEDIATE')
            const current = db.prepare('SELECT checksum, data FROM desk WHERE id=1').get()
            if (current?.checksum !== checksum || digest(current.data) !== checksum) {
              throw Error('Concurrent change')
            }
            commands.push(line)
            save(db, commands, next)
            db.exec('COMMIT')
            state = next
            checksum = digest(JSON.stringify({ commands, state }))
            console.log(board(state))
          } catch (err) {
            if (!(err instanceof InputError)) throw err
            console.log('Ошибка ввода:', err.message)
          }
        }
        if (process.stdin.isTTY) input.prompt()
      }
    } finally {
      input.close()
    }
  } finally {
    db.close()
  }
}

start().catch(() => {
  console.error('Offline mode only. Check the state folder and restart after closing other sessions.')
  console.error('Запуск без параметров. Проверьте локальное хранилище и закройте другие сеансы. Перезапустите кабинет. При повторной ошибке сохраните папку состояния для проверки.')
  process.exitCode = 1
})
