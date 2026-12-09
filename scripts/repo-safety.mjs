#!/usr/bin/env node
/**
 * Repo safety check. One script, two users:
 *   - CI ("Repo safety scan" workflow) runs it on every pull request and on main.
 *   - Developers run it before pushing:        npm run safety
 *   - Developers remove local leftovers with:   npm run safety:clean
 *
 * It looks for the tricks used to attack developers through a public repo: editor/IDE folders that run
 * code when opened, a changed tsconfig (TypeScript plugins load code into the editor), hidden code in
 * config files, and calls that run programs. Rules live here, in a file that CODEOWNERS protects.
 * No dependencies: only Node's own modules.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const tracked = git('ls-files').split(/\r?\n/).filter(Boolean);
const problems = [];
const warnings = [];
const fail = (file, message) => problems.push({ file, message });

// ------------------------------------------------------------------ 1. Local clean-up (npm run safety:clean)
const EDITOR_DIRS = ['.vscode', '.idea', '.vs', '.fleet', '.devcontainer', '.husky'];
if (process.argv.includes('--clean-local')) {
  for (const dir of EDITOR_DIRS) {
    if (existsSync(dir) && !tracked.some((f) => f.startsWith(`${dir}/`))) {
      rmSync(dir, { recursive: true, force: true });
      console.log(`removed local folder ${dir}/`);
    }
  }
  // "git config --get" exits with 1 when the setting is not set (the normal case), so do not treat that as a crash.
  const hooks = spawnSync('git', ['config', '--get', 'core.hooksPath'], { encoding: 'utf8' }).stdout.trim();
  if (hooks) console.log(`NOTE: git runs hooks from "${hooks}". Check them, or run: git config --unset core.hooksPath`);
  console.log('Local clean-up done. Tracked files were not touched.');
  process.exit(0);
}

// ------------------------------------------------------------------ 2. Editor / IDE / hook files anywhere in the repo
const EDITOR_FILE =
  /(^|\/)(\.vscode|\.idea|\.vs|\.fleet|\.devcontainer|\.husky|\.yarn|\.sublime-project)(\/|$)|\.code-workspace$|(^|\/)\.gitmodules$|(^|\/)\.pnp\.c?js$|(^|\/)\.yarnrc(\.yml)?$/;
for (const f of tracked.filter((f) => EDITOR_FILE.test(f))) {
  fail(f, 'editor, IDE, hook or package-manager override file. These run code on a developer machine and stay local.');
}

// ------------------------------------------------------------------ 3. tsconfig: only the approved settings
// TypeScript "plugins" load code into every editor that opens the project, so the list below is the
// whole approved set. To add a setting, an admin edits this file in a reviewed pull request.
const TS_TOP = new Set(['compilerOptions', 'include', 'exclude']);
const TS_OPTIONS = new Set([
  'target',
  'lib',
  'allowJs',
  'skipLibCheck',
  'strict',
  'noEmit',
  'allowImportingTsExtensions', // business-rule files import each other with ".ts" (node --test)
  'esModuleInterop',
  'module',
  'moduleResolution',
  'moduleDetection',
  'resolveJsonModule',
  'isolatedModules',
  'jsx',
  'incremental',
  'plugins',
  'paths',
]);
/** Removes // and block comments (tsconfig allows them) without touching strings such as "**\/*.ts". */
function stripJsonComments(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2);
      if (i < 0) break;
      i++;
    } else out += c;
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}

for (const f of tracked.filter((f) => /(^|\/)(ts|js)config[^/]*\.json$/.test(f))) {
  let cfg;
  try {
    cfg = JSON.parse(stripJsonComments(readFileSync(f, 'utf8')));
  } catch {
    fail(f, 'cannot be read as JSON');
    continue;
  }
  for (const key of Object.keys(cfg))
    if (!TS_TOP.has(key))
      fail(f, `top-level "${key}" is not allowed (extends/references/files can pull in outside config)`);
  const options = cfg.compilerOptions ?? {};
  for (const key of Object.keys(options))
    if (!TS_OPTIONS.has(key))
      fail(f, `compilerOptions."${key}" is not on the approved list in scripts/repo-safety.mjs`);
  if ('plugins' in options && JSON.stringify(options.plugins) !== '[{"name":"next"}]') {
    fail(f, 'compilerOptions.plugins may only contain the "next" plugin (plugins run code inside the editor)');
  }
  for (const [alias, targets] of Object.entries(options.paths ?? {})) {
    if (!Array.isArray(targets) || targets.some((t) => !/^\.\/(src|public)\//.test(String(t)))) {
      fail(f, `paths."${alias}" must point inside ./src or ./public`);
    }
  }
}

// ------------------------------------------------------------------ 4. Files that can run code or change the build
const SENSITIVE = tracked.filter(
  (f) =>
    /^(next|eslint|postcss|tailwind|vite|webpack)\.config\.[cm]?[jt]s$/.test(f) ||
    f === 'src/proxy.ts' ||
    f === 'src/middleware.ts' ||
    f === 'public/sw.js',
);
// Programs, dynamic code and hidden payloads. The patterns are written so this file does not match itself.
const RISKY = [
  [/child[_]process|\b(exec|spawn|fork)(Sync|File)?\s*\(/, 'runs a program'],
  [/\bev[a]l\s*\(|new\s+Functio[n]\s*\(/, 'runs text as code'],
  [/process\.bindin[g]|node:(vm|worker_threads|net|dns)\b/, 'low-level Node access'],
  [/String\.fromCharCode|\batob\s*\(|base64/i, 'decodes a hidden payload'],
  [
    /https?:\/\/(?!localhost|127\.0\.0\.1|www\.w3\.org|tile\.openstreetmap\.org|fonts\.(googleapis|gstatic)\.com)[\w.-]+\/[^\s'"`]*\.(js|sh|ps1|exe|zip)\b/i,
    'downloads code',
  ],
];
for (const f of SENSITIVE) {
  const text = readFileSync(f, 'utf8');
  for (const [pattern, why] of RISKY) if (pattern.test(text)) fail(f, `${why} (not expected in this file)`);
}

// Application code never needs to start programs or run text as code.
for (const f of tracked.filter((f) => /^src\/.*\.(tsx?|jsx?|mjs|cjs)$/.test(f) && !f.includes('/__tests__/'))) {
  const text = readFileSync(f, 'utf8');
  if (/child[_]process/.test(text)) fail(f, 'imports the program-launching module');
  if (/(^|[^.\w])ev[a]l\s*\(|new\s+Functio[n]\s*\(/.test(text)) fail(f, 'runs text as code');
}

// ------------------------------------------------------------------ 5. Pull requests that touch sensitive files (warning for reviewers)
const PROTECTED =
  /^(\.github\/|package\.json$|package-lock\.json$|\.npmrc$|tsconfig[^/]*\.json$|next\.config\.|eslint\.config\.|scripts\/|public\/sw\.js$|src\/proxy\.ts$|\.gitignore$|\.gitattributes$)/;
try {
  const parents = git('rev-list', '--parents', '-n', '1', 'HEAD').trim().split(' ');
  if (process.env.GITHUB_EVENT_NAME === 'pull_request' && parents.length > 2) {
    const changed = git('diff', '--name-only', `${parents[1]}`, 'HEAD')
      .split(/\r?\n/)
      .filter((f) => PROTECTED.test(f));
    for (const f of changed)
      warnings.push({
        file: f,
        message: 'security-sensitive file changed in this pull request: an admin must review it line by line',
      });
  }
} catch {
  /* shallow clone without the base commit: skip the warning, the hard checks above still ran */
}

// ------------------------------------------------------------------ Report
const annotate = (level, { file, message }) => console.log(`::${level} file=${file}::${message}`);
for (const w of warnings) annotate('warning', w);
for (const p of problems) annotate('error', p);
if (problems.length) {
  console.log(`\nRepo safety check FAILED (${problems.length} problem${problems.length === 1 ? '' : 's'}):`);
  for (const p of problems) console.log(` - ${p.file}: ${p.message}`);
  process.exit(1);
}
console.log(
  `Repo safety check passed (${tracked.length} tracked files${warnings.length ? `, ${warnings.length} sensitive file(s) changed` : ''}).`,
);
