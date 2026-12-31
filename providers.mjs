import { Office } from './office.mjs'

export function configure(units, bindings, registry) {
  const office = new Office(units)
  for (const { role, adapter, cost } of bindings) {
    if (!registry.has(adapter)) throw Error('Unknown adapter')
    office.register(role, registry.get(adapter), cost)
  }
  return office
}

export function simulate(trace) {
  return {
    execute({ kind, role, brief, reports }) {
      if (kind === 'review') {
        trace.review = 'Проверено наличие этапов и непустого текста.'
        return { verdict: reports.length && reports.every(Boolean) ? 'pass' : 'block', evidence: trace.review }
      }
      return (reports.at(-1) ?? 'Макет • ' + brief) + ' → ' + role
    }
  }
}
