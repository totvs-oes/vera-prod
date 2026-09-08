const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { evaluateCommand } = require('../.cursor/hooks/before-shell-execution.js');

const HOOK_PATH = path.join(__dirname, '..', '.cursor', 'hooks', 'before-shell-execution.js');

/**
 * Spawns the real hook script and feeds it `payload` (already a JSON
 * string, or an object to be serialized) via stdin, mirroring exactly how
 * Cursor invokes `beforeShellExecution` hooks.
 * @param {string} payload
 * @returns {{ decision: any, status: number | null }}
 */
function runHook(payload) {
  const result = spawnSync(process.execPath, [HOOK_PATH], {
    input: payload,
    encoding: 'utf8',
  });
  return { decision: JSON.parse(result.stdout), status: result.status };
}

test('evaluateCommand allows common commands', () => {
  for (const command of [
    'npm install',
    'npm run build',
    'npm test',
    'git status',
    'git commit -m "message"',
    'git push origin main',
    'ls -la',
    'rm -rf ./dist',
    'rm -rf node_modules',
  ]) {
    assert.equal(evaluateCommand(command).permission, 'allow', command);
  }
});

test('evaluateCommand denies npm publish', () => {
  assert.equal(evaluateCommand('npm publish').permission, 'deny');
  assert.equal(evaluateCommand('npm publish --access public').permission, 'deny');
  assert.equal(evaluateCommand('cd packages/x && npm publish').permission, 'deny');
  // "npm run publish" (a script named publish) is a different, common command — must stay allowed.
  assert.equal(evaluateCommand('npm run publish').permission, 'allow');
});

test('evaluateCommand denies git push --force and its short form', () => {
  assert.equal(evaluateCommand('git push --force').permission, 'deny');
  assert.equal(evaluateCommand('git push origin main --force').permission, 'deny');
  assert.equal(evaluateCommand('git push -f origin main').permission, 'deny');
  assert.equal(evaluateCommand('git push --force-with-lease').permission, 'deny');
});

test('evaluateCommand denies git reset --hard', () => {
  assert.equal(evaluateCommand('git reset --hard').permission, 'deny');
  assert.equal(evaluateCommand('git reset --hard HEAD~1').permission, 'deny');
  // A plain reset (no --hard) is common and must stay allowed.
  assert.equal(evaluateCommand('git reset HEAD~1').permission, 'allow');
});

test('evaluateCommand denies recursive removal of a filesystem root or home', () => {
  assert.equal(evaluateCommand('rm -rf /').permission, 'deny');
  assert.equal(evaluateCommand('rm -rf /*').permission, 'deny');
  assert.equal(evaluateCommand('rm -fr /').permission, 'deny');
  assert.equal(evaluateCommand('rm -rf ~').permission, 'deny');
  assert.equal(evaluateCommand('rm -rf $HOME').permission, 'deny');
  assert.equal(evaluateCommand('sudo rm -rf /').permission, 'deny');
  // Recursive removal of a real project subdirectory is a common, safe command.
  assert.equal(evaluateCommand('rm -rf ./frontend/dist').permission, 'allow');
});

test('evaluateCommand denies destructive PowerShell Remove-Item patterns', () => {
  assert.equal(evaluateCommand('Remove-Item -Recurse -Force -Path C:\\').permission, 'deny');
  assert.equal(evaluateCommand('Remove-Item -Force -Recurse .\\dist').permission, 'deny');
  // Remove-Item without both -Recurse and -Force is a common, non-destructive command.
  assert.equal(evaluateCommand('Remove-Item .\\file.txt').permission, 'allow');
});

test('evaluateCommand asks instead of silently allowing an empty command', () => {
  assert.equal(evaluateCommand('').permission, 'ask');
  assert.equal(evaluateCommand('   ').permission, 'ask');
});

test('the real hook process allows a common command via stdin/stdout', () => {
  const { decision, status } = runHook(JSON.stringify({ command: 'npm install' }));
  assert.equal(status, 0);
  assert.deepEqual(decision, { permission: 'allow' });
});

test('the real hook process denies npm publish via stdin/stdout', () => {
  const { decision, status } = runHook(JSON.stringify({ command: 'npm publish' }));
  assert.equal(status, 0);
  assert.equal(decision.permission, 'deny');
  assert.equal(typeof decision.user_message, 'string');
  assert.equal(typeof decision.agent_message, 'string');
});

test('the real hook process asks on malformed JSON payload', () => {
  const { decision, status } = runHook('{not valid json');
  assert.equal(status, 0);
  assert.equal(decision.permission, 'ask');
  assert.equal(typeof decision.user_message, 'string');
});

test('the real hook process asks when "command" field is missing', () => {
  const { decision, status } = runHook(JSON.stringify({ cwd: '/tmp' }));
  assert.equal(status, 0);
  assert.equal(decision.permission, 'ask');
});
