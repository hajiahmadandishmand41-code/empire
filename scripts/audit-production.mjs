#!/usr/bin/env node
// Production configuration gates for Empire.
//
// Scope is deliberately narrow: this reads repository configuration (and,
// with --env, a local .env) and refuses to let a broken deployment shape pass
// CI. It does NOT deploy anything, contact Render/Neon/Vercel, read secret
// values out of a live platform, or prove that a production environment is
// healthy. PASS here means "the checked files are consistent", never
// "production is ready". Owner-only operational steps stay in the checklist
// in docs/DEPLOYMENT.md and are counted, not silently declared done.

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const fail = (message) => { throw new Error(`Production gate: ${message}`); };
// Same YAML parser as scripts/audit-static.mjs, from the storefront lockfile.
let YAML;
try {
  YAML = (await import('../storefront/node_modules/yaml/dist/index.js')).default;
} catch {
  fail('storefront dependencies are missing; run `npm ci --prefix storefront` first');
}
let checks = 0;
const check = (condition, message) => { checks += 1; if (!condition) fail(message); };
const parseYaml = (file) => {
  const document = YAML.parseDocument(read(file), { uniqueKeys: true });
  if (document.errors.length) fail(`${file}: ${document.errors.map((error) => error.message).join('; ')}`);
  return YAML.parse(read(file), { merge: true });
};
// Minimal dotenv reader. Values are only ever compared or measured, never
// printed, echoed into an error, or written back to disk.
const parseEnv = (text) => {
  const result = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match) result[match[1]] = match[2].replace(/^["'](.*)["']$/, '$1');
  }
  return result;
};
const isSet = (value) => typeof value === 'string' && value.trim().length > 0;

/* ---------------------------------------------------------- Render service */

const blueprint = parseYaml('render.yaml');
const backend = (blueprint.services || []).find((service) => service.name === 'empire-backend');
check(!!backend, 'render.yaml is missing the empire-backend service');
check(backend?.runtime === 'docker' && backend?.healthCheckPath === '/up', 'Render Backend must be a Docker service with the /up health check');
check(backend?.autoDeployTrigger === 'off', 'Render auto-deploy must stay off; deploy only after a PASS production migration');
check(!backend?.preDeployCommand, 'Render must not run migrations from the long-running service with a live credential');
check(!(blueprint.databases || []).length, 'render.yaml must not provision a Render Postgres database; Neon is the selected provider');
const renderEnv = new Map((backend?.envVars || []).map((entry) => [entry.key, entry]));
check(renderEnv.get('DATABASE_URL')?.sync === false, 'Render DATABASE_URL must be a manually supplied secret (sync: false)');
check(!renderEnv.has('NEON_MIGRATION_DATABASE_URL'), 'The elevated Neon migrator URL must never reach the Render runtime');
for (const key of ['SECRET_KEY_BASE', 'ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY',
  'ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY', 'ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT']) {
  check(renderEnv.get(key)?.generateValue === true, `render.yaml must generate ${key} once`);
}
for (const key of ['RAILS_FORCE_SSL', 'RAILS_ASSUME_SSL']) {
  check(renderEnv.get(key)?.value === 'true' || renderEnv.get(key)?.value === true, `render.yaml must set ${key}=true`);
}
// These belong to the development stack or to the one-shot migration runner.
for (const key of ['SECRET_KEY_BASE_DUMMY', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'EMPIRE_ADMIN_EMAIL',
  'EMPIRE_ADMIN_PASSWORD', 'EMPIRE_SEED_DEMO', 'EMPIRE_STAGING_SEED_INITIAL_DATA',
  'DEMO_SELLER_EMAIL', 'DEMO_SELLER_PASSWORD', 'DEMO_BUYER_EMAIL', 'DEMO_BUYER_PASSWORD']) {
  check(!renderEnv.has(key), `render.yaml must not expose ${key} to the long-running runtime`);
}

/* --------------------------------------------- Production-shaped Compose */

const composeText = read('docker-compose.yml');
const compose = parseYaml('docker-compose.yml');
const backendEnv = compose.services?.migrate?.environment || {};
check(compose.services?.migrate?.restart === 'no', 'Compose migrate must be a one-shot service (restart: "no")');
const migrateCommand = [compose.services?.migrate?.command].flat().join(' ');
check(migrateCommand.includes('bin/rails db:migrate') && migrateCommand.includes('bin/rails db:seed') &&
  migrateCommand.indexOf('bin/rails db:migrate') < migrateCommand.indexOf('bin/rails db:seed'),
  'Compose migrate must run db:migrate before the idempotent db:seed');
check(compose.services?.web?.depends_on?.migrate?.condition === 'service_completed_successfully',
  'Compose web must wait for a successful migration/seed, not race it');
check(backendEnv.EMPIRE_SEED_DEMO === 'false' || backendEnv.EMPIRE_SEED_DEMO === false,
  'Production Compose must explicitly disable the demo seed');
check(!compose.services?.mailpit, 'Production Compose must not include Mailpit');
check(String(backendEnv.RAILS_FORCE_SSL).includes(':-true') && String(backendEnv.RAILS_ASSUME_SSL).includes(':-true'),
  'Production Compose must default RAILS_FORCE_SSL and RAILS_ASSUME_SSL to true');
check(backendEnv.RAILS_LOG_TO_STDOUT === 'true' && backendEnv.SOLID_QUEUE_IN_PUMA === 'true',
  'Production Compose must log to stdout and run Solid Queue inside Puma');
check(compose.services?.postgres?.image === 'postgres:18-alpine', 'Production Compose must use the approved PostgreSQL 18 image');
for (const key of ['POSTGRES_PASSWORD', 'SECRET_KEY_BASE', 'ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY',
  'ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY', 'ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT',
  'SPREE_PUBLISHABLE_KEY']) {
  check(composeText.includes(`\${${key}:?`), `Production Compose must fail closed on a missing ${key}`);
}
for (const service of ['web', 'migrate']) {
  check(compose.services?.[service]?.build?.dockerfile === 'server/Dockerfile' &&
    compose.services?.[service]?.build?.target === 'final',
    `Compose ${service} must build the final Empire production image`);
}
check(compose.services?.storefront?.build?.args?.API_INTERNAL_URL === 'http://web:3000' &&
  compose.services?.storefront?.environment?.API_INTERNAL_URL === 'http://web:3000',
  'Storefront rewrite target must be the internal web service, matching build and runtime');
check([compose.services?.web?.healthcheck?.test].flat().join(' ').includes('/up'),
  'Compose web health check must use /up');

/* ---------------------------------------------- Protected migration flow */

const workflow = parseYaml('.github/workflows/production-migrate.yml');
check(JSON.stringify(Object.keys(workflow.on || {})) === JSON.stringify(['workflow_dispatch']),
  'Production migrations must be manual workflow_dispatch only');
check(workflow.concurrency?.['cancel-in-progress'] === false,
  'Production migrations must never be cancelled in progress');
check(workflow.permissions?.contents === 'read', 'Production migration workflow must be read-only on repository contents');
const migrationJob = workflow.jobs?.migrate;
check(migrationJob?.if === "github.ref == 'refs/heads/main'", 'Production migrations must be restricted to main');
check(migrationJob?.environment?.name === 'empire-production', 'Production migrations must use the protected environment');
const steps = migrationJob?.steps || [];
const runOf = (name) => steps.find((step) => step.name === name)?.run || '';
check(steps.some((step) => String(step.run || '').includes('./bin/rails db:migrate')), 'Missing the real Rails migration command');
const guard = steps.find((step) => String(step.run || '').includes('Spree::Store.exists?'));
check(!!guard && guard.if === 'inputs.seed_initial_data', 'The one-time seed must be guarded against a database that already has a store');
const seedStep = steps.find((step) => String(step.run || '').includes('./bin/rails db:seed'));
check(seedStep?.if === 'inputs.seed_initial_data', 'The initial seed must be an explicitly selected one-time action');
check(seedStep?.env?.STORE_COUNTRY === 'AF' && seedStep?.env?.STORE_LOCALE === 'fa' && seedStep?.env?.STORE_CURRENCY === 'AFN',
  'The initial production seed must provision Afghanistan defaults (AF / fa / AFN)');
for (const key of ['STORE_COUNTRY', 'STORE_LOCALE', 'STORE_CURRENCY']) {
  check(String(seedStep?.run || '').includes(`--env ${key}`), `The initial production seed must pass ${key} into its container`);
}
const dbSteps = steps.filter((step) => String(step.run || '').includes('docker run --rm'));
check(dbSteps.length >= 3, 'Expected migrate, seed guard and seed containers');
for (const step of dbSteps) {
  check(String(step.run).includes('--env RAILS_ENV=production') && String(step.run).includes('--env SECRET_KEY_BASE_DUMMY=1'),
    `${step.name}: one-shot DB containers must use RAILS_ENV=production with SECRET_KEY_BASE_DUMMY=1`);
  check(step.env?.DATABASE_URL === '${{ secrets.NEON_MIGRATION_DATABASE_URL }}',
    `${step.name}: must receive only the protected Neon migrator URL`);
}

/* --------------------------------------------------- Rails fail-closed config */

const production = read('server/config/environments/production.rb');
for (const snippet of [
  'config.eager_load = true',
  'config.consider_all_requests_local = false',
  'config.force_ssl = ENV["RAILS_FORCE_SSL"] != "false"',
  'config.assume_ssl = ENV["RAILS_ASSUME_SSL"] != "false"',
  'config.cache_store = :solid_cache_store',
  'config.silence_healthcheck_path = "/up"',
  'config.active_record.dump_schema_after_migration = false',
  'config.active_storage.service = :local',
]) check(production.includes(snippet), `server/config/environments/production.rb must keep: ${snippet}`);
const runtime = read('server/config/initializers/empire_runtime.rb');
check(runtime.includes("next if ENV['SECRET_KEY_BASE_DUMMY'].present?") && runtime.includes('ENV[name].to_s.length < 32'),
  'The runtime initializer must fail closed on missing/short production secrets, with only the asset-build dummy escape hatch');
check(read('server/config/initializers/spree.rb').includes("Spree.cdn_host = ENV['CDN_HOST']"),
  'CDN host must stay optional and environment-driven');

/* ------------------------------------------------------------- env template */

const exampleText = read('.env.example');
const example = parseEnv(exampleText);
for (const key of ['POSTGRES_PASSWORD', 'SECRET_KEY_BASE', 'ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY',
  'ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY', 'ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT',
  'MISSION_CONTROL_PASSWORD', 'SPREE_PUBLISHABLE_KEY', 'ADMIN_PASSWORD', 'SMTP_PASSWORD',
  'SENTRY_DSN', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_BUCKET', 'AWS_REGION']) {
  check(key in example, `.env.example is missing the documented ${key}`);
  check(!isSet(example[key]), `.env.example must never contain a value for ${key}`);
}
check(example.RAILS_FORCE_SSL === 'true' && example.RAILS_ASSUME_SSL === 'true' && example.EMPIRE_SEED_DEMO === 'false',
  '.env.example must default to HTTPS and no production demo seed');
check(!exampleText.includes('NEON_MIGRATION_DATABASE_URL') && !exampleText.includes('DATABASE_URL='),
  'The elevated migrator URL and database URLs must not appear in the local env template');

/* ---------------------------------------------- Optional local .env preflight */

const envMode = process.argv.includes('--env');
let envChecks = 0;
if (envMode) {
  const envPath = path.join(root, '.env');
  if (!fs.existsSync(envPath)) fail('--env was requested but no .env exists; refusing to report an environment check that did not happen');
  // Never echo the file or any value; only key names and pass/fail results.
  const local = parseEnv(fs.readFileSync(envPath, 'utf8'));
  const envCheck = (condition, message) => { envChecks += 1; if (!condition) fail(`.env: ${message}`); };
  for (const key of ['POSTGRES_PASSWORD', 'SECRET_KEY_BASE', 'ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY',
    'ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY', 'ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT',
    'MISSION_CONTROL_USER', 'MISSION_CONTROL_PASSWORD', 'SPREE_PUBLISHABLE_KEY', 'SPREE_HOST']) {
    envCheck(isSet(local[key]), `${key} is missing or empty`);
  }
  for (const key of ['SECRET_KEY_BASE', 'ACTIVE_RECORD_ENCRYPTION_PRIMARY_KEY',
    'ACTIVE_RECORD_ENCRYPTION_DETERMINISTIC_KEY', 'ACTIVE_RECORD_ENCRYPTION_KEY_DERIVATION_SALT']) {
    envCheck((local[key] || '').length >= 32, `${key} is shorter than the 32-character runtime minimum`);
  }
  const secretValues = Object.entries(local).filter(([key]) => /PASSWORD|SECRET|KEY|SALT|DSN|TOKEN/i.test(key)).map(([, value]) => value);
  envCheck(secretValues.every((value) => !/^(ci-only|Demo|pk_empire_ci|localhost|changeme)/i.test(value)),
    'a secret still holds a CI, demo or placeholder value');
  envCheck(local.RAILS_FORCE_SSL !== 'false' && local.RAILS_ASSUME_SSL !== 'false', 'SSL must not be disabled');
  envCheck(local.EMPIRE_SEED_DEMO !== 'true', 'EMPIRE_SEED_DEMO must not be true for production');
  envCheck(local.COMPOSE_FILE !== 'docker-compose.dev.yml', 'COMPOSE_FILE must not point at the development stack');
  envCheck(!Object.keys(local).some((key) => key.startsWith('DEMO_') && isSet(local[key])),
    'demo buyer/seller credentials must be removed from a production .env');
  envCheck(local.ADMIN_EMAIL !== 'admin@empire.test' && local.ADMIN_PASSWORD !== 'DemoAdmin123!',
    'the development admin identity must not be reused');
  envCheck(!('NEON_MIGRATION_DATABASE_URL' in local) && !('DATABASE_URL' in local),
    'database/migrator URLs belong in the platform secret manager, not in a local .env');
  const host = local.SPREE_HOST || '';
  envCheck(!/^(localhost|127\.0\.0\.1|0\.0\.0\.0)/i.test(host) && !host.includes('://'),
    'SPREE_HOST must be a real host name (no scheme, no localhost)');
  if (/onrender\.com$/i.test(host)) {
    envCheck(isSet(local.AWS_ACCESS_KEY_ID) && isSet(local.AWS_SECRET_ACCESS_KEY) && isSet(local.AWS_BUCKET),
      'Render filesystems are ephemeral: configure S3-compatible object storage before launching');
  }
}

/* -------------------------------------------------- honest readiness report */

const unchecked = (read('docs/DEPLOYMENT.md').match(/^- \[ \]/gm) || []).length;
const blockers = [];
if (backend?.plan === 'free') blockers.push('render.yaml plan is free (staging/smoke-test only) — production compute is an explicit owner decision');
if (!renderEnv.has('SPREE_HOST')) blockers.push('SPREE_HOST is not pinned in render.yaml; Rails falls back to the Render hostname');
blockers.push(`${unchecked} operator checklist items in docs/DEPLOYMENT.md remain unchecked`);

console.log(JSON.stringify({
  status: 'PASS',
  scope: envMode ? 'repository production config + local .env (values never printed)' : 'repository production config (no live environment contacted)',
  checks,
  env_checks: envChecks,
  operator_checklist_unchecked: unchecked,
  blockers,
  deployment_verified: false,
  note: 'PASS means the checked configuration is consistent; it is not evidence that production is deployed, healthy or approved for launch.',
}));
