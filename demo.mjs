import { Office } from './office.mjs'

const mock = {
  execute({ role, inputs, reports, feedback }) {
    switch (role) {
      case 'counter': return 'three'
      case 'planner': return inputs[0] + ' stars'
      case 'writer': return feedback ? reports[0] + ' shine' : reports[0]
      case 'editor': return reports.at(-1).endsWith('stars')
        ? { verdict: 'revise', evidence: 'Add an action after the subject.' }
        : { verdict: 'pass', evidence: 'Matches the synthetic brief.' }
    }
  }
}

const office = new Office(7)
for (const role of ['counter', 'planner', 'writer', 'editor']) office.register(role, mock)
const parent = office.submit({
  brief: 'Describe the imaginary sky.', stages: ['planner', 'writer'],
  reviewer: 'editor', accept: text => text === 'three stars shine'
})
office.submit({
  parent, brief: 'Count the symbols ***', stages: ['counter'],
  reviewer: 'editor', accept: text => text === 'three'
})
const state = await office.drain()
console.log('AI Office | synthetic mock | offline')
console.table(state.events)
console.log('Result:', office.result(parent))
if (!office.result(parent)) process.exitCode = 1
