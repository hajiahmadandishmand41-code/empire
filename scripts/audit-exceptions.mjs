#!/usr/bin/env node
// Turns `.bundler-audit.yml` into `--ignore` flags for `bundle-audit check`.
//
// bundler-audit has no config file of its own: it only understands repeated
// `--ignore <GHSA>` flags. Keeping the exceptions in a documented, commented
// file and deriving the flags here means an exception cannot exist without
// written evidence, and it cannot be added by editing a CI command line where
// nobody would look for it.
//
// This script FAILS (exit 1) rather than emitting a flag when an entry:
//   * has no `justification` naming the evidence, or
//   * has no `owner`, or
//   * has passed its `review_by` date.
//
// That last rule is the point: a security exception with no expiry is a
// permanent decision made by nobody, so the expiry is enforced by CI.
//
// Deliberately dependency-free (no YAML package): the file is a flat list of
// `- ghsa: <ID>` entries with sibling keys, and the audit gate must not depend
// on a frontend node_modules tree being installed.

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const file = path.join(root, '.bundler-audit.yml');

if (!fs.existsSync(file)) {
  // No file means no exceptions, which is the safest possible state.
  process.stdout.write('');
  process.exit(0);
}

const text = fs.readFileSync(file, 'utf8');

// Strip full-line comments (every entry is documented with them) so a `#` in
// prose can never be mistaken for data.
const dataLines = text
  .split('\n')
  .filter((line) => !line.trimStart().startsWith('#'));

const entries = [];
let current = null;
for (const line of dataLines) {
  const start = line.match(/^\s*-\s*ghsa:\s*['"]?([A-Za-z0-9-]+)['"]?\s*$/);
  if (start) {
    current = { ghsa: start[1], keys: {} };
    entries.push(current);
    continue;
  }
  const pair = line.match(/^\s{2,}([a-z_]+):\s*(.*)$/);
  if (pair && current) current.keys[pair[1]] = pair[2].replace(/^['"]|['"]$/g, '').trim();
}

const problems = [];
const flags = [];

for (const entry of entries) {
  const { ghsa, keys } = entry;
  const label = `GHSA-${ghsa}`;
  if (!keys.justification) problems.push(`${label}: missing "justification" (what closes it and why it cannot be closed here)`);
  if (!keys.owner) problems.push(`${label}: missing "owner" (who accepted the risk)`);
  if (!keys.review_by) {
    problems.push(`${label}: missing "review_by" (an exception with no expiry is a permanent decision made by nobody)`);
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(keys.review_by)) {
    problems.push(`${label}: "review_by" must be YYYY-MM-DD, got "${keys.review_by}"`);
  } else if (new Date(`${keys.review_by}T23:59:59Z`) < new Date()) {
    problems.push(`${label}: review date ${keys.review_by} has passed — re-review the risk or remove the exception`);
  }
  // bundle-audit matches on the advisory's *full* identifier. The YAML stores
  // the short form (`jm85-wxjw-3vv5`) because that is how the GHSA is quoted in
  // prose, so the `GHSA-` prefix is restored here — passing the bare id is
  // silently ignored by the tool, which is exactly the trap this avoids.
  flags.push(`--ignore ${label}`);
}

if (problems.length) {
  console.error('Refusing to suppress advisories without a valid, unexpired justification:');
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

// One flag per entry, space-separated; the caller word-splits intentionally.
process.stdout.write(flags.join(' ') + (flags.length ? '\n' : ''));
