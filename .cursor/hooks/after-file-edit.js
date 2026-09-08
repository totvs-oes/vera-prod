#!/usr/bin/env node

/**
 * Cursor `afterFileEdit` feedback hook.
 *
 * Reads the hook payload as JSON from stdin and, when the edited file is a
 * supported JavaScript/JSON file inside this repo's own `src/`/`test/`
 * feedback-system scope, runs the repo's local Biome formatter on it
 * in-place. This is advisory only: formatting here never fails the hook and
 * never blocks the agent — `npm run check` (via CI) remains the source of
 * truth for whether the repository's formatting/lint/types are correct.
 */

const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const SUPPORTED_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.json', '.jsonc']);

/** Directories (relative to the repo root) this hook is allowed to format. */
const FORMATTABLE_ROOTS = ['src', 'test', '.cursor'];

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
 * Checks whether `absolutePath` is inside one of `FORMATTABLE_ROOTS` under
 * `repoRoot` — this repo intentionally scopes Biome to its small root-level
 * feedback-system sources, never to `frontend/` or `backend/`.
 * @param {string} repoRoot
 * @param {string} absolutePath
 * @returns {boolean}
 */
function isWithinFormattableRoot(repoRoot, absolutePath) {
  const relative = path.relative(repoRoot, absolutePath);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return false;
  const firstSegment = relative.split(path.sep)[0];
  return FORMATTABLE_ROOTS.includes(firstSegment);
}

/**
 * @param {string} repoRoot
 * @returns {string}
 */
function resolveBiomeBinary(repoRoot) {
  const binName = process.platform === 'win32' ? 'biome.cmd' : 'biome';
  return path.join(repoRoot, 'node_modules', '.bin', binName);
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
    return;
  }

  /** @type {unknown} */
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return;
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;
  const filePath = /** @type {{ file_path?: unknown }} */ (payload).file_path;
  if (typeof filePath !== 'string' || filePath.trim() === '') return;

  const ext = path.extname(filePath).toLowerCase();
  if (!SUPPORTED_EXTENSIONS.has(ext)) return;

  const workspaceRoots = /** @type {{ workspace_roots?: unknown }} */ (payload).workspace_roots;
  const repoRoot =
    Array.isArray(workspaceRoots) && typeof workspaceRoots[0] === 'string'
      ? workspaceRoots[0]
      : process.cwd();

  const absolutePath = path.isAbsolute(filePath) ? filePath : path.join(repoRoot, filePath);
  if (!isWithinFormattableRoot(repoRoot, absolutePath)) return;
  if (!fs.existsSync(absolutePath)) return;

  const biomeBinary = resolveBiomeBinary(repoRoot);
  if (!fs.existsSync(biomeBinary)) return;

  // Best-effort formatting: the result is intentionally ignored. If Biome
  // fails or the file has a lint/format issue, `npm run check` in CI is
  // still the authority — this hook only smooths out local editing.
  spawnSync(biomeBinary, ['format', '--write', absolutePath], {
    cwd: repoRoot,
    stdio: 'ignore',
  });
}

if (require.main === module) {
  main().catch(() => {});
}

module.exports = { isWithinFormattableRoot, resolveBiomeBinary };
