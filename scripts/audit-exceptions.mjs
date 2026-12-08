#!/usr/bin/env node
// Gate for the audit exceptions in `.bundler-audit.yml`.
//
// bundler-audit 0.9.3 reads that file itself and honours its `ignore:` list,
// which is why CI passes `--config` explicitly. But that key carries no owner,
// no evidence and no expiry — on its own it is an anonymous permanent
// suppression. This script reads the *same* file and fails the job unless every
// exception is justified, owned, unexpired, and actually present in `ignore:`.
//
// It therefore makes the suppression auditable without duplicating the list:
// `ignore:` is what the tool reads, `exceptions:` is what a human reviews, and
// a mismatch between them is an error rather than a silent divergence.
//
// This script FAILS (exit 1) when an entry:
//   * has no `justification` naming the evidence, or
//   * has no `owner`, or
//   * has passed its `review_by` date, or
//   * is missing from (or unmatched by) the tool's own `ignore:` list, or
//   * exists in `ignore:` without a matching `exceptions:` entry.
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
  process.exit(0);
}

const text = fs.readFileSync(file, 'utf8');

// Strip full-line comments (every entry is documented with them) so a `#` in
// prose can never be mistaken for data.
const dataLines = text
  .split('\n')
  .filter((line) => !line.trimStart().startsWith('#'));

// The tool's own `ignore:` sequence — flat scalars only.
const ignoredByTool = [];
let inIgnore = false;
for (const line of dataLines) {
  if (/^ignore:\s*$/.test(line)) { inIgnore = true; continue; }
  if (inIgnore) {
    const item = line.match(/^\s+-\s+['"]?([A-Za-z0-9-]+)['"]?\s*$/);
    if (item) { ignoredByTool.push(item[1]); continue; }
    if (line.trim() === '') continue;
    inIgnore = false;
  }
}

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
  // bundle-audit matches on the advisory's *full* identifier (`GHSA-…`), so
  // compare against that form rather than the short one used in the YAML.
  if (!ignoredByTool.includes(label)) {
    problems.push(`${label}: justified here but absent from the tool's \`ignore:\` list, so it would not actually be suppressed`);
  }
  flags.push(label);
}

// Every id the tool suppresses must be reviewed here — an entry that exists
// only in `ignore:` is an unreviewed suppression, which is the one thing this
// file exists to prevent.
const reviewed = new Set(flags);
for (const id of ignoredByTool) {
  if (!reviewed.has(id)) {
    problems.push(`${id}: listed in the tool's \`ignore:\` but has no \`exceptions:\` entry, so nothing records why it is suppressed`);
  }
}

if (problems.length) {
  console.error('Audit exceptions are not in a reviewable state:');
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(`Audit exceptions OK: ${flags.length} justified and unexpired (${flags.join(', ') || 'none'})`);
