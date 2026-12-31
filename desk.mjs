import { configure, simulate } from './providers.mjs'

export class InputError extends Error {}
function check(ok, message = 'Проверьте команду и номер задания.') {
  if (!ok) throw new InputError(message)
}

export function initial() {
  return { version: 1, roles: [], tasks: [], balance: 40, log: [] }
}

export async function apply(state, line) {
  check(typeof line === 'string' && line.length <= 256 &&
    !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(line) &&
    !/(?:https?:|@|[0-9]{7}|[a-z0-9_-]{36}|password|bearer|token|api.key|secret|\bsk-|ghp_)/i.test(line),
    'Только короткий синтетический текст без контактов и ключей.')
  const [action, ...args] = line.trim().split(/ +/)
  const task = state.tasks[Number(args[0]) - 1]
  let event
  if (action === 'team') {
    check(args.length >= 2 && args.length <= 5 && new Set(args).size === args.length &&
      args.every(name => /^[a-z][a-z0-9-]{0,19}$/.test(name)), 'Укажите 2–5 разных ролей латиницей.')
    state.roles = args
    event = 'Команда ' + args.join(' → ')
  } else if (action === 'add') {
    check(state.roles.length && args.length, 'Сначала создайте команду и укажите текст задания.')
    const id = state.tasks.length + 1
    state.tasks.push({ id, roles: [...state.roles], brief: args.join(' '), status: 'queued', rounds: [] })
    event = '#' + id + ' queued'
  } else if (action === 'run' && !args.length) {
    const job = state.tasks.find(t => t.status === 'queued')
    check(job, 'Очередь пуста.')
    const roles = job.roles
    check(state.balance >= roles.length, 'Недостаточно единиц для полного цикла. Списания нет.')
    const round = {}
    const office = configure(state.balance, roles.map(role => ({ role, adapter: 'mock', cost: 1 })),
      new Map([['mock', simulate(round)]]))
    const previous = job.rounds.at(-1)
    const brief = job.brief + (previous ? ' • Правка: ' + previous.note : '')
    const id = office.submit({ brief, stages: roles.slice(0, -1), reviewer: roles.at(-1),
      revisions: 0, accept: result => result.startsWith('Макет • ' + brief) })
    const { remaining, events } = await office.drain()
    round.result = office.result(id)
    if (!round.result || remaining !== state.balance - roles.length) throw Error('Invalid simulation')
    state.balance = remaining
    round.stages = events.filter(e => e.role).map(e => [e.role, e.status, e.remaining])
    job.rounds.push(round)
    job.status = 'review'
    event = '#' + job.id + ' review'
  } else if (action === 'back' || action === 'ok') {
    check(task?.status === 'review' && String(task.id) === args[0], 'Задание не ожидает решения.')
    if (action === 'back') {
      check(args.length > 1 && task.rounds.length < 3, 'Нужна причина. Максимум две доработки.')
      task.rounds.at(-1).note = args.slice(1).join(' ')
      task.status = 'queued'
    } else {
      check(args.length === 1)
      task.status = 'done'
    }
    event = '#' + task.id + ' ' + action
  } else {
    throw new InputError('Неизвестная команда. Введите help.')
  }
  state.log.push(event + ' | остаток ' + state.balance)
}

export function board(state) {
  const rows = ['DRY-RUN  •  Остаток ' + state.balance + '/40  •  Команда ' + (state.roles.join(' → ') || '—')]
  for (const t of state.tasks) {
    rows.push('#' + t.id + '  ' + t.status + '  ' + t.brief + '  [' + t.roles.join(' → ') + ']')
    for (const [i, round] of t.rounds.entries()) {
      rows.push('  v' + (i + 1) + '  ' + round.stages.map(stage => stage.join(' ')).join(' → '),
        '  Итог: ' + round.result, '  Mock-ревью: ' + round.review)
      if (round.note) rows.push('  Возврат: ' + round.note)
    }
  }
  return rows.join('\n')
}
