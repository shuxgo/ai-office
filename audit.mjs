import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const baseline = ['README.md', 'REVIEW.md', 'SCOPE.md', 'audit.mjs', 'demo.mjs', 'office.mjs', 'office.test.mjs'].sort()
const runtime = [...baseline, 'cabinet.mjs', 'cabinet.test.mjs', 'providers.mjs', 'desk.mjs'].sort()
const files = [...runtime, 'LICENSE', '.gitignore', 'CONTRIBUTING.md', 'SECURITY.md'].sort()
const rules = [
  /(?:https?|ssh):\/\/|[a-z]:\\|\/(?:home|Users)\//i,
  /[\w.+-]+@[\w.-]+\.[a-z]+|\b(?:\d{1,3}\.){3}\d{1,3}\b/i,
  /-{5}BEGIN .*PRIVATE KEY|(?:gh[pousr]_|sk-|AKIA|github_pat_)[\w-]{8,}/,
  /(?:password|secret|token|api[_-]?key)\s*[:=]\s*\S+|bearer\s+[\w.-]{8,}/i,
  /[A-Za-z0-9+/_=-]{40,}/,
  /[\x00\u202a-\u202e\u2066-\u2069]/
]
function scan(name, text) {
  assert(!rules.some(rule => rule.test(text)), 'Review required in ' + name)
}
const entries = readdirSync('.')
assert(entries.filter(name => name !== '.git').sort().join() === files.join())
for (const name of files) {
  assert(lstatSync(name).isFile())
  const source = readFileSync(name, 'utf8')
  scan(name, source)
  if (name.endsWith('.mjs')) {
    if (['office.mjs', 'cabinet.mjs', 'providers.mjs', 'desk.mjs', 'demo.mjs'].includes(name)) {
      assert(!/\b(?:fetch|WebSocket|XMLHttpRequest|eval|Function|import)\s*\(|node:(?:net|http|tls|dns|dgram|child_process)/.test(source))
    }
    for (const line of source.split('\n').filter(value => /^\s*import\b/.test(value))) {
      const spec = line.match(/^import .* from '([^']+)'$/)?.[1]
      assert(['node:fs', 'node:test', 'node:assert/strict', 'node:child_process', './office.mjs', './desk.mjs', './providers.mjs',
        'node:sqlite', 'node:os', 'node:path', 'node:readline', 'node:crypto'].includes(spec))
    }
  }
}
console.log('File inventory, import and pattern checks passed')
if (process.argv[2] === '--release') {
  assert(entries.includes('.git'), 'Release audit requires a full local Git repository')
  assert(lstatSync('.git').isDirectory())
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  scan('config', readFileSync('.git/config', 'utf8'))
  assert(!git('remote'))
  assert(!git('rev-parse', '--is-shallow-repository').includes('true'))
  assert(git('for-each-ref', '--format=%(refname)') === 'refs/heads/main')
  const commits = git('rev-list', '--reverse', '--all').split('\n')
  assert(commits.length > 0)
  for (const [i, revision] of commits.entries()) {
    const paths = git('ls-tree', '-r', '--name-only', revision).split('\n').sort()
    const historical = i < commits.length - 1
    const expected = historical && paths.length === runtime.length ? runtime :
      historical && i === 0 && paths.length === baseline.length ? baseline : files
    assert.deepEqual(paths, expected)
    assert(git('ls-tree', '-r', revision).split('\n').every(line => line.startsWith('100644 blob ')))
    scan('commit', git('log', '-1', '--format=%an %ae %cn %ce %B', revision))
    for (const name of paths) scan(name, git('show', revision + ':' + name))
  }
  assert(!git('--no-optional-locks', 'status', '--porcelain', '--ignored'))
  assert(!git('fsck', '--full', '--no-reflogs', '--unreachable'))
  console.log('Verified history, clean tree, no remote or unreachable objects')
}
