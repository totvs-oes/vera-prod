#!/usr/bin/env node

/**
 * Cursor `beforeShellExecution` gate hook.
 *
 * Reads the hook payload as JSON from stdin and writes a permission decision
 * as JSON to stdout: `{"permission": "allow" | "deny" | "ask", ...}`.
 * No dependencies beyond Node's standard library.
 */

/**
 * @typedef {object} GateDecision
 * @property {"allow" | "deny" | "ask"} permission
 * @property {string} [message]
 */

/** @type {Record<string, string>} */
const DENY_MESSAGES = {
  npmPublish: 'npm publish está bloqueado por este hook (publicação de pacote).',
  gitForcePush: 'git push --force/-f reescreve o histórico remoto e está bloqueado por este hook.',
  gitResetHard: 'git reset --hard descarta alterações locais e está bloqueado por este hook.',
  dangerousRm:
    'Remoção recursiva de uma raiz do sistema de arquivos ou do diretório home está bloqueada por este hook.',
  powershellRemoveItem:
    'Remove-Item recursivo e forçado (padrão destrutivo do PowerShell) está bloqueado por este hook.',
};

/**
 * Reads the full contents of stdin as a UTF-8 string.
 * @returns {Promise<string>}
 */
function readStdin() {
  return new Promise((resolve, reject) => {
    /** @type {Buffer[]} */
    const chunks = [];
    process.stdin.on('data', (/** @type {Buffer} */ chunk) => chunks.push(chunk));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    process.stdin.on('error', reject);
  });
}

/**
 * @param {string} pathLike
 * @returns {string}
 */
function basename(pathLike) {
  const parts = String(pathLike).split(/[\\/]/);
  return parts[parts.length - 1] || '';
}

/**
 * Splits a shell command string into its top-level statements, breaking on
 * `&&`, `||`, `;`, newlines and single pipes (but not `||`).
 * @param {string} command
 * @returns {string[]}
 */
function splitSegments(command) {
  return command
    .split(/&&|\|\||[;\n]|(?<!\|)\|(?!\|)/)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

/**
 * Strips a leading `sudo` and leading `VAR=value` environment assignments
 * from a command segment so the actual program name is first.
 * @param {string} segment
 * @returns {string}
 */
function stripPrefix(segment) {
  let result = segment.trim();
  result = result.replace(/^sudo\s+/i, '');
  while (/^[A-Za-z_][A-Za-z0-9_]*=\S*\s+/.test(result)) {
    result = result.replace(/^[A-Za-z_][A-Za-z0-9_]*=\S*\s+/, '');
  }
  return result.trim();
}

/**
 * @param {string} segment
 * @returns {string[]}
 */
function tokenize(segment) {
  return segment.split(/\s+/).filter(Boolean);
}

/**
 * @param {string[]} tokens
 * @returns {boolean}
 */
function isNpmPublish(tokens) {
  if (tokens.length < 2) return false;
  const cmd = basename(tokens[0]).replace(/\.cmd$/i, '');
  return cmd.toLowerCase() === 'npm' && tokens[1].toLowerCase() === 'publish';
}

/**
 * @param {string[]} tokens
 * @returns {boolean}
 */
function isGitForcePush(tokens) {
  if (tokens.length < 2) return false;
  const cmd = basename(tokens[0]);
  if (cmd.toLowerCase() !== 'git' || tokens[1].toLowerCase() !== 'push') return false;
  return tokens.slice(2).some((t) => t === '-f' || t === '--force' || t === '--force-with-lease');
}

/**
 * @param {string[]} tokens
 * @returns {boolean}
 */
function isGitResetHard(tokens) {
  if (tokens.length < 2) return false;
  const cmd = basename(tokens[0]);
  if (cmd.toLowerCase() !== 'git' || tokens[1].toLowerCase() !== 'reset') return false;
  return tokens.slice(2).includes('--hard');
}

// biome-ignore lint/suspicious/noTemplateCurlyInString: '${HOME}' is a literal unexpanded shell reference to match, not a JS template placeholder.
const DANGEROUS_RM_TARGETS = new Set(['/', '~', '$HOME', '${HOME}', '/*', '~/*']);

/**
 * @param {string} target
 * @returns {string}
 */
function normalizeTarget(target) {
  if (target.length > 1 && target.endsWith('/')) return target.slice(0, -1);
  return target;
}

/**
 * @param {string[]} tokens
 * @returns {boolean}
 */
function hasRecursiveForceFlags(tokens) {
  let recursive = false;
  let force = false;
  for (const token of tokens) {
    if (token === '--recursive') recursive = true;
    if (token === '--force') force = true;
    if (/^-[a-zA-Z]+$/.test(token)) {
      if (/[rR]/.test(token)) recursive = true;
      if (/f/.test(token)) force = true;
    }
  }
  return recursive && force;
}

/**
 * Detects `rm` invocations that recursively and forcibly remove a
 * filesystem root or the home directory (e.g. `rm -rf /`, `rm -rf ~`).
 * @param {string[]} tokens
 * @returns {boolean}
 */
function isDangerousRm(tokens) {
  if (tokens.length < 2) return false;
  const cmd = basename(tokens[0]);
  if (cmd.toLowerCase() !== 'rm') return false;
  if (!hasRecursiveForceFlags(tokens)) return false;

  const targets = tokens.slice(1).filter((t) => !t.startsWith('-'));
  if (targets.length === 0) return false;

  return targets.some((rawTarget) => {
    const target = normalizeTarget(rawTarget);
    if (/^\/+$/.test(target)) return true;
    if (DANGEROUS_RM_TARGETS.has(target)) return true;
    if (process.env.HOME && target === process.env.HOME) return true;
    return false;
  });
}

/**
 * Detects the destructive PowerShell `Remove-Item -Recurse -Force` pattern
 * (in either flag order).
 * @param {string} segment
 * @returns {boolean}
 */
function isDestructivePowerShellRemoveItem(segment) {
  if (!/remove-item\b/i.test(segment)) return false;
  return /-recurse\b/i.test(segment) && /-force\b/i.test(segment);
}

/**
 * Evaluates a full shell command string and decides whether to allow it.
 * @param {string} command
 * @returns {GateDecision}
 */
function evaluateCommand(command) {
  const segments = splitSegments(command);
  if (segments.length === 0) {
    return {
      permission: 'ask',
      message: 'O comando está vazio; peço confirmação em vez de permitir silenciosamente.',
    };
  }

  for (const rawSegment of segments) {
    const segment = stripPrefix(rawSegment);
    const tokens = tokenize(segment);
    if (tokens.length === 0) continue;

    if (isNpmPublish(tokens)) return { permission: 'deny', message: DENY_MESSAGES.npmPublish };
    if (isGitForcePush(tokens)) return { permission: 'deny', message: DENY_MESSAGES.gitForcePush };
    if (isGitResetHard(tokens)) return { permission: 'deny', message: DENY_MESSAGES.gitResetHard };
    if (isDangerousRm(tokens)) return { permission: 'deny', message: DENY_MESSAGES.dangerousRm };
    if (isDestructivePowerShellRemoveItem(segment)) {
      return { permission: 'deny', message: DENY_MESSAGES.powershellRemoveItem };
    }
  }

  return { permission: 'allow' };
}

/**
 * @param {GateDecision} decision
 * @returns {void}
 */
function writeDecision(decision) {
  /** @type {Record<string, string>} */
  const output = { permission: decision.permission };
  if (decision.message) {
    output.user_message = decision.message;
    output.agent_message = decision.message;
  }
  process.stdout.write(JSON.stringify(output));
}

/**
 * @returns {Promise<void>}
 */
async function main() {
  /** @type {string} */
  let raw;
  try {
    raw = await readStdin();
  } catch {
    writeDecision({
      permission: 'ask',
      message: 'Não foi possível ler o payload do hook pela entrada padrão.',
    });
    return;
  }

  /** @type {unknown} */
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    writeDecision({ permission: 'ask', message: 'Payload JSON inválido recebido pelo hook.' });
    return;
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    typeof (/** @type {{ command?: unknown }} */ (payload).command) !== 'string'
  ) {
    writeDecision({
      permission: 'ask',
      message: 'Payload do hook não contém um campo "command" de texto válido.',
    });
    return;
  }

  const command = /** @type {{ command: string }} */ (payload).command;
  writeDecision(evaluateCommand(command));
}

if (require.main === module) {
  main();
}

module.exports = { evaluateCommand };
