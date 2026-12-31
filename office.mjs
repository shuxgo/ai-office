function requireValue(ok) {
  if (!ok) throw new Error('Invalid office input')
}

function content(value, min = 1, max = 8192) {
  requireValue(typeof value === 'string' && value.trim().length >= min && value.length <= max)
  return value.trim()
}

const terminal = new Set(['done', 'blocked', 'failed', 'exhausted'])

export class Office {
  #roles = new Map()
  #jobs = new Map()
  #queue = []
  #events = []
  #remaining
  #busy = false

  constructor(units) {
    requireValue(Number.isSafeInteger(units) && units >= 0)
    this.#remaining = units
  }

  register(name, provider, cost = 1) {
    requireValue(!this.#busy && typeof name === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(name))
    requireValue(!this.#roles.has(name) && typeof provider?.execute === 'function')
    requireValue(Number.isSafeInteger(cost) && cost > 0)
    this.#roles.set(name, { run: provider.execute.bind(provider), cost })
    return this
  }

  submit({ brief, stages, reviewer, accept, revisions = 1, parent = null }) {
    requireValue(!this.#busy && Array.isArray(stages) && stages.length > 0)
    const plan = Array.from(stages)
    requireValue(plan.length && plan.every(role => this.#roles.has(role)) && !plan.includes(reviewer))
    requireValue(this.#roles.has(reviewer) && typeof accept === 'function')
    requireValue(Number.isSafeInteger(revisions) && revisions >= 0 && revisions <= 10)
    const owner = this.#jobs.get(parent)
    requireValue(parent === null || owner?.status === 'queued')
    const id = this.#jobs.size + 1
    const job = { id, parent, brief: content(brief), stages: plan, reviewer,
      accept, revisions, children: [], reports: [], round: 0, feedback: '', result: null }
    this.#jobs.set(id, job)
    owner?.children.push(id)
    this.#enqueue(job, 'queued')
    return id
  }

  #record(job, status, role = null) {
    job.status = status
    this.#events.push({ id: job.id, status, role, round: job.round, remaining: this.#remaining })
  }

  #enqueue(job, status) {
    this.#record(job, status)
    this.#queue.push(job)
  }

  snapshot() {
    const tasks = Array.from(this.#jobs.values(), ({ id, parent, status, round }) =>
      ({ id, parent, status, round }))
    return structuredClone({ remaining: this.#remaining, tasks, events: this.#events })
  }

  result(id) {
    return this.#jobs.get(id)?.result ?? null
  }

  async #step(job) {
    const children = job.children.map(id => this.#jobs.get(id))
    if (children.some(child => child.status !== 'done')) return this.#record(job, 'blocked')
    const reviewing = job.reports.length === job.stages.length
    const role = reviewing ? job.reviewer : job.stages[job.reports.length]
    const { cost, run } = this.#roles.get(role)
    if (cost > this.#remaining) return this.#record(job, 'exhausted', role)
    this.#remaining -= cost
    this.#record(job, reviewing ? 'review' : 'active', role)
    const answer = await run(structuredClone({
      role, kind: reviewing ? 'review' : 'work', brief: job.brief, round: job.round,
      inputs: children.map(child => child.result), reports: job.reports, feedback: job.feedback
    }))
    if (!reviewing) {
      job.reports.push(content(answer))
      return this.#enqueue(job, 'queued')
    }
    const { verdict, evidence } = answer
    job.feedback = content(evidence, 15, 1500)
    requireValue(['pass', 'revise', 'block'].includes(verdict))
    if (verdict === 'block') return this.#record(job, 'blocked')
    const candidate = job.reports.at(-1)
    if (verdict === 'pass' && await (0, job.accept)(candidate) === true) {
      job.result = candidate
      return this.#record(job, 'done')
    }
    if (job.round >= job.revisions) return this.#record(job, 'blocked')
    if (verdict === 'pass') job.feedback = 'Acceptance check failed. ' + job.feedback
    job.round++
    job.reports.pop()
    this.#enqueue(job, 'rework')
  }

  async drain() {
    requireValue(!this.#busy)
    this.#busy = true
    try {
      while (this.#queue.length) {
        const index = this.#queue.findIndex(job =>
          job.children.every(id => terminal.has(this.#jobs.get(id).status)))
        if (index < 0) throw new Error('No eligible task')
        const [job] = this.#queue.splice(index, 1)
        try {
          await this.#step(job)
        } catch {
          this.#record(job, 'failed')
        }
      }
      return this.snapshot()
    } finally {
      this.#busy = false
    }
  }
}
