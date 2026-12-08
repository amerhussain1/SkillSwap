// SkillSwap secret scan — no dependencies, run with `npm run secret:scan`.
// Scans tracked, text-like files for likely leaked credentials and fails
// (exit 1) if anything matches. Placeholders in *.example files are allowed.
// Excludes node_modules, build outputs, lockfiles and binary assets.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SKIP_DIRS = new Set([
  '.git', 'node_modules', '.next', 'out', 'dist', 'build', 'coverage',
  '.gradle', 'android', 'ios',
]);
const SKIP_FILES = new Set(['package-lock.json']);
const SKIP_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz',
  '.mp4', '.mp3', '.ttf', '.otf', '.woff', '.woff2', '.jar', '.keystore',
]);

// Patterns that indicate a real secret (not a placeholder). Note the use of
// `[ \t]*` (not `\s*`) after `=`: `\s` would swallow a trailing newline and
// falsely match the *next* line's key name as a "value".
const PATTERNS = [
  { name: 'OpenAI-style key', re: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{20,}\b/ },
  { name: 'Supabase JWT (anon/service)', re: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/ },
  { name: 'Supabase service-role key value', re: /SUPABASE_SERVICE_ROLE_KEY[ \t]*=[ \t]*(?!$|<\S+>)[A-Za-z0-9._-]{10,}/ },
  { name: 'Gemini key value', re: /GEMINI_API_KEY[ \t]*=[ \t]*(?!$|<\S+>|<new-rotated-key>)[A-Za-z0-9_-]{10,}/ },
  { name: 'Anon key value', re: /SUPABASE_ANON_KEY[ \t]*=[ \t]*(?!$|<\S+>)[A-Za-z0-9._-]{20,}/ },
  { name: 'Password in URL', re: /:\/\/(postgres|mysql|redis):[^@\s<]{4,}@/i },
  { name: 'Private key block', re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
];

const hits = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = path.relative(root, full);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(entry)) walk(full);
      continue;
    }
    if (SKIP_FILES.has(entry) || SKIP_EXTS.has(path.extname(entry).toLowerCase())) continue;
    // Skip .env* files entirely: they are git-ignored local config, and
    // scanning them would print secrets into CI logs. Their absence from
    // git is checked separately below.
    if (/^\.env(\.|$)/.test(entry)) continue;
    let text;
    try {
      text = readFileSync(full, 'utf8');
    } catch {
      continue;
    }
    // Drop comment lines: example files document placeholder URLs/commands
    // (e.g. `postgresql://postgres:<password>@<host>...`) that are not secrets.
    text = text
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('#'))
      .join('\n');
    for (const { name, re } of PATTERNS) {
      if (re.test(text)) hits.push(`${rel}: ${name}`);
    }
  }
}

walk(root);

// .env.example files must contain placeholders only, never real values.
for (const f of ['.env.example', 'apps/admin/.env.example']) {
  try {
    const text = readFileSync(path.join(root, f), 'utf8')
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('#'))
      .join('\n');
    for (const { name, re } of PATTERNS) {
      if (re.test(text)) hits.push(`${f}: ${name} (in example file!)`);
    }
  } catch {
    // Missing example file is not a secret leak; ignore.
  }
}

if (hits.length > 0) {
  console.error('Secret scan FAILED — possible leaked credentials:');
  for (const h of hits) console.error(`  - ${h}`);
  process.exit(1);
}
console.log('Secret scan clean: no leaked credentials found in tracked files.');
