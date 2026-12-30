import fs from 'node:fs';
import path from 'node:path';
import YAML from '../storefront/node_modules/yaml/dist/index.js';

const root = path.resolve(import.meta.dirname, '..');
const write = process.argv.includes('--write');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const fail = (message) => { throw new Error(message); };
const en = JSON.parse(read('storefront/src/locales/en.json'));
const fa = JSON.parse(read('storefront/src/locales/fa-AF.json'));
const ps = JSON.parse(read('storefront/src/locales/ps-AF.json'));
const keys = Object.keys(en).sort();
if (JSON.stringify(keys) !== JSON.stringify(Object.keys(fa).sort())) fail('Dari/English message keys differ');
if (Object.values(fa).some((value) => typeof value !== 'string' || !value.trim())) fail('Empty Dari message');
if (ps.status !== 'draft' || Object.keys(ps.messages).length !== 0) fail('Pashto must remain an explicit empty Draft until reviewed');
const allowedLatin = new Set(['Empire', 'RFQ', 'COD', 'MOQ', 'B2B', 'Stripe']);
// `{name}` is an interpolation slot, not prose. Strip it before the script
// checks so a placeholder can never masquerade as untranslated Latin text —
// and require both locales to declare exactly the same slots, which is a
// stricter guarantee than the old rule gave.
const placeholders = (value) => (String(value).match(/\{\w+\}/g) || []).sort();
for (const [key, value] of Object.entries(fa)) {
  const prose = String(value).replace(/\{\w+\}/g, ' ');
  if (/[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]/u.test(prose)) fail(`Mixed-script Dari message: ${key}`);
  for (const word of prose.match(/[A-Za-z]{2,}/g) || []) if (!allowedLatin.has(word)) fail(`Unnatural Latin text in Dari ${key}: ${word}`);
  if (JSON.stringify(placeholders(value)) !== JSON.stringify(placeholders(en[key]))) {
    fail(`Dari/English interpolation slots differ for ${key}: ${placeholders(en[key]).join(',')} vs ${placeholders(value).join(',')}`);
  }
}
for (const [key, value] of Object.entries(en)) {
  const prose = String(value).replace(/\{\w+\}/g, ' ');
  if (JSON.stringify(placeholders(value)) !== JSON.stringify(placeholders(fa[key]))) fail(`Dari/English interpolation slots differ for ${key}`);
  if (!prose.trim()) fail(`Empty English message: ${key}`);
}
function walk(dir) { return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]); }
const uiFiles = walk('storefront/src').filter((file) => /\.(ts|tsx)$/.test(file) && !file.includes('/locales/'));
const used = new Set();
for (const file of uiFiles) for (const match of read(file).matchAll(/\bt\(["']([a-z_]+)["']\)/g)) used.add(match[1]);
for (const key of used) if (!(key in en)) fail(`Frontend uses missing translation key: ${key}`);
for (const [locale, messages] of [['en', en], ['fa-AF', fa]]) {
  const file = `server/config/locales/${locale}.yml`;
  const generated = YAML.stringify({ [locale]: { empire: messages } });
  if (write) fs.writeFileSync(path.join(root, file), generated);
  else if (read(file) !== generated) fail(`${file} is not synchronized with the storefront catalog`);
  const doc = YAML.parseDocument(read(file), { uniqueKeys: true });
  if (doc.errors.length) fail(`${file}: ${doc.errors.map((e) => e.message).join('; ')}`);
  const yamlKeys = Object.keys(doc.toJS()[locale].empire).sort();
  if (JSON.stringify(yamlKeys) !== JSON.stringify(keys)) fail(`${file} translation coverage mismatch`);
}
const psDoc = YAML.parseDocument(read('server/config/locales/ps-AF.yml'), { uniqueKeys: true });
if (psDoc.errors.length || psDoc.toJS()['ps-AF'].translation_status !== 'draft') fail('Pashto YAML must be valid and Draft');
const backendKeys = new Set();
for (const file of walk('server/app').filter((f) => f.endsWith('.rb'))) {
  for (const match of read(file).matchAll(/I18n\.t\(['"]empire\.([a-z_]+)['"]/g)) backendKeys.add(match[1]);
}
for (const locale of ['en', 'fa-AF']) {
  const file = `server/config/locales/empire-backend.${locale}.yml`;
  const doc = YAML.parseDocument(read(file), { uniqueKeys: true });
  if (doc.errors.length) fail(`${file}: ${doc.errors.map((e) => e.message).join('; ')}`);
  const messages = doc.toJS()[locale].empire;
  for (const key of backendKeys) if (typeof messages[key] !== 'string' || !messages[key].trim()) fail(`${file} missing backend message empire.${key}`);
}
for (const file of walk('.github/workflows').filter((f) => f.endsWith('.yml'))) {
  const doc = YAML.parseDocument(read(file), { uniqueKeys: true });
  if (doc.errors.length) fail(`${file}: ${doc.errors.map((e) => e.message).join('; ')}`);
}
const forbidden = /TODO-PS|Mannyjad|Manny|د Before|م진|امپراتور|\bpicture\b/i;
for (const file of [...uiFiles, ...walk('server/app').filter((f) => f.endsWith('.rb')), ...walk('server/db/seeds').filter((f) => f.endsWith('.rb'))]) {
  if (forbidden.test(read(file))) fail(`Corrupted text remains in ${file}`);
}
for (const file of ['docker-compose.yml', 'docker-compose.dev.yml']) {
  const doc = YAML.parseDocument(read(file), { uniqueKeys: true });
  if (doc.errors.length) fail(`${file}: ${doc.errors.map((e) => e.message).join('; ')}`);
  const compose = YAML.parse(read(file), { merge: true });
  for (const service of ['web', 'migrate']) {
    const build = compose.services[service].build;
    if (!build || build.context !== '.' || build.dockerfile !== 'server/Dockerfile') fail(`${file}/${service} does not build Empire source`);
  }
  if (Object.values(compose.services).some((service) => typeof service.image === 'string' && service.image.startsWith('ghcr.io/spree/spree'))) fail(`${file} uses a stock Spree runtime image`);
}
const contract = JSON.parse(read('docs/api/api-contract.json'));
const specs = Object.fromEntries(['store', 'admin', 'seller'].map((api) => [api, YAML.parse(read(`docs/api/spree-6.0.4/${api}.yaml`))]));
for (const [api, method, operationPath] of contract.core) {
  if (!specs[api].paths[operationPath]?.[method]) fail(`API contract absent from exact Spree ${contract.spree_version} OpenAPI: ${method.toUpperCase()} ${operationPath}`);
}
if (read('docs/api/spree-6.0.4/SOURCE-COMMIT.txt').trim() !== contract.source_commit) fail('API source commit mismatch');
const pagination = contract.empire_pagination;
const empireGetOperations = new Set(contract.empire.filter(([method]) => method === 'get').map(([, operationPath]) => operationPath));
if (!pagination || pagination.default_limit !== 25 || pagination.max_limit !== 100) fail('Empire pagination defaults/max limit must match the documented contract');
if (JSON.stringify(pagination.meta_fields) !== JSON.stringify(['page', 'limit', 'count', 'pages', 'from', 'to', 'in', 'previous', 'next'])) fail('Empire pagination metadata fields must mirror Store API v3');
const expectedPaginationOperations = new Set([
  'GET /api/v3/store/empire/provinces',
  'GET /api/v3/store/empire/rfqs',
  'GET /api/v3/admin/empire/rfqs',
  'GET /api/v3/seller/empire/rfqs',
  'GET /api/v3/seller/empire/quotes',
  'GET /api/v3/admin/empire/payout_requests',
  'GET /api/v3/seller/empire/payout_requests'
]);
const documentedPaginationOperations = (pagination.operations || []).map(([method, operationPath]) => {
  const operation = `${method.toUpperCase()} ${operationPath}`;
  if (method !== 'get' || !empireGetOperations.has(operationPath)) fail(`Empire pagination contract references an unregistered GET operation: ${operation}`);
  return operation;
});
if (new Set(documentedPaginationOperations).size !== documentedPaginationOperations.length ||
    JSON.stringify([...documentedPaginationOperations].sort()) !== JSON.stringify([...expectedPaginationOperations].sort())) {
  fail('Empire pagination contract must cover each collection endpoint exactly once');
}
const lock = read('server/Gemfile.lock');
const dependencies = lock.split(/^DEPENDENCIES$/m)[1]?.split(/^[A-Z][A-Z ]+$/m)[0] || '';
for (const gem of ['spree', 'spree_core', 'spree_api']) if (!new RegExp(`    ${gem} \\(6\\.0\\.4\\)`).test(lock)) fail(`${gem} is not locked to 6.0.4`);
for (const gem of ['spree', 'spree_emails', 'spree_dashboard', 'spree_easypost', 'spree_meilisearch', 'spree_stripe', 'spree_opentelemetry', 'spree_mcp']) {
  if (!new RegExp(`^  ${gem} \\(= 6\\.0\\.4\\)$`, 'm').test(dependencies)) fail(`${gem} Gemfile.lock dependency is not pinned exactly; frozen bundle install will fail`);
}
// Schema drift guard (static, no Ruby needed): a migration that is not in
// db/schema.rb silently disappears from every db:schema:load / db:prepare
// path, which is how a fresh install ends up without Empire's own tables.
const schema = read('server/db/schema.rb');
const migrations = walk('server/db/migrate').filter((file) => file.endsWith('.rb')).sort();
const migrationVersion = Number((migrations[migrations.length - 1] || '').match(/(\d{14})/)?.[1] || 0);
const schemaVersion = Number(schema.match(/define\(version: (\d[\d_]*)\)/)?.[1].replace(/_/g, '') || 0);
if (migrationVersion && schemaVersion < migrationVersion) {
  fail(`db/schema.rb version ${schemaVersion} is older than migration ${migrationVersion}; re-dump the schema`);
}
for (const file of migrations) {
  for (const match of read(file).matchAll(/create_table\s+:([a-z_][a-z0-9_]*)/g)) {
    const table = match[1];
    if (!table.startsWith('empire_')) continue;
    if (!new RegExp(`create_table "${table}"`).test(schema)) fail(`db/schema.rb is missing the Empire table ${table} from ${file}`);
  }
}


// Foreign-key resolution guard. Rails infers an FK's column from the *target*
// table (`add_foreign_key "empire_rfqs", "spree_sellers"` resolves to
// `spree_seller_id`), so an FK to a prefixed Spree table that omits `column:`
// names a column that does not exist. Postgres rejects it at db:schema:load,
// which is late and expensive: it fails both the migration job and the Docker
// image build. Checking it here costs nothing and needs no Ruby.
const singularize = (table) => {
  if (table.endsWith('ies')) return `${table.slice(0, -3)}y`;
  if (/(ses|xes|zes)$/.test(table)) return table.slice(0, -2);
  if (table.endsWith('s') && !table.endsWith('ss')) return table.slice(0, -1);
  return table;
};
const columnsByTable = new Map();
for (const match of schema.matchAll(/create_table "([^"]+)"[^\n]*do \|t\|\n([\s\S]*?)\n  end\n/g)) {
  columnsByTable.set(match[1], new Set([...match[2].matchAll(/^\s+t\.\w+ "([a-z0-9_]+)"/gm)].map((column) => column[1])));
}
let foreignKeysChecked = 0;
for (const match of schema.matchAll(/add_foreign_key "([^"]+)", "([^"]+)"((?:, [^\n]+?)?)\n/g)) {
  const [, fromTable, toTable, options] = match;
  const explicit = options.match(/column: "([a-z0-9_]+)"/);
  const column = explicit ? explicit[1] : `${singularize(toTable)}_id`;
  const fromColumns = columnsByTable.get(fromTable);
  if (!fromColumns) fail(`add_foreign_key names "${fromTable}", which db/schema.rb never creates`);
  if (!columnsByTable.has(toTable)) fail(`add_foreign_key "${fromTable}" -> "${toTable}": the target table is not in db/schema.rb`);
  if (!fromColumns.has(column)) {
    fail(`add_foreign_key "${fromTable}" -> "${toTable}" resolves to column "${column}", which "${fromTable}" does not have${explicit ? '' : ' (Rails inferred it from the target table; pass column: explicitly)'}`);
  }
  foreignKeysChecked += 1;
}
// Infrastructure guard: the free staging Backend uses the existing Frankfurt
// Render Postgres instance via its private connection string. Free Render web
// services cannot use pre-deploy commands or one-off jobs, so a staging-only
// start script runs migrations before Puma over the same-region private network.
const renderBlueprintDocument = YAML.parseDocument(read('render.yaml'), { uniqueKeys: true });
if (renderBlueprintDocument.errors.length) fail(`render.yaml: ${renderBlueprintDocument.errors.map((e) => e.message).join('; ')}`);
const renderBlueprint = renderBlueprintDocument.toJS();
const empireBackend = (renderBlueprint.services || []).find((service) => service.name === 'empire-backend');
if (!empireBackend) fail('render.yaml is missing the empire-backend service');
if (empireBackend.runtime !== 'docker' || empireBackend.dockerfilePath !== './server/Dockerfile' || empireBackend.dockerContext !== '.') {
  fail('Render Backend must build the approved server/Dockerfile from repository root');
}
if (empireBackend.region !== 'frankfurt' || empireBackend.plan !== 'free') {
  fail('Render Backend must use the Frankfurt / Free plan for staging; production compute requires a separate explicit infrastructure decision');
}
if (empireBackend.numInstances !== undefined) fail('Do not set numInstances at the service root; free staging stays on its single-instance plan');
if (empireBackend.autoDeployTrigger !== 'off') fail('Render Backend auto-deploy must remain off after the initial, reviewed staging sync');
if (empireBackend.preDeployCommand) fail('Free Render staging must not rely on paid-only pre-deploy commands');
if (empireBackend.dockerCommand !== '/bin/sh /rails/bin/render-start') fail('Render Backend must use the audited Docker command for private-network staging migrations');
if ((renderBlueprint.databases || []).length) fail('The staging Postgres instance is pre-created and must not be duplicated by this Blueprint');
const renderEnvVars = new Map((empireBackend.envVars || []).map((entry) => [entry.key, entry]));
const databaseReference = renderEnvVars.get('DATABASE_URL')?.fromDatabase;
if (databaseReference?.name !== 'empire-staging-db' || databaseReference?.property !== 'connectionString') {
  fail('Render DATABASE_URL must reference the existing empire-staging-db internal connection string');
}
if (renderEnvVars.has('NEON_MIGRATION_DATABASE_URL') || renderEnvVars.has('EMPIRE_STAGING_DATABASE_URL')) {
  fail('External/elevated migration credentials must never be available to the Render runtime process');
}
if (renderEnvVars.has('SPREE_HOST') && renderEnvVars.get('SPREE_HOST')?.sync !== false) {
  fail('SPREE_HOST must be a manually supplied deployment value when configured; otherwise Rails may use Render hostname fallback');
}
const renderStart = read('server/bin/render-start');
const migrationIndex = renderStart.indexOf('./bin/rails db:migrate');
const seedGuardIndex = renderStart.indexOf('Spree::Store.exists?');
const seedIndex = renderStart.indexOf('./bin/rails db:seed');
const unsetCredentialsIndex = renderStart.indexOf('unset EMPIRE_STAGING_SEED_INITIAL_DATA ADMIN_EMAIL ADMIN_PASSWORD');
const serverStartIndex = renderStart.indexOf('exec ./bin/rails server -b 0.0.0.0');
if (migrationIndex < 0 || serverStartIndex < 0 || migrationIndex > serverStartIndex) {
  fail('Render staging startup must run db:migrate before starting the Rails server');
}
if (seedGuardIndex < 0 || seedIndex < 0 || seedGuardIndex > seedIndex) {
  fail('Optional staging seed must check Spree::Store.exists? before running db:seed');
}
if (unsetCredentialsIndex < 0 || serverStartIndex < 0 || unsetCredentialsIndex > serverStartIndex) {
  fail('One-time staging admin credentials must be unset before the long-lived Rails server starts');
}
for (const [variable, expected] of [['STORE_COUNTRY', 'AF'], ['STORE_LOCALE', 'fa'], ['STORE_CURRENCY', 'AFN']]) {
  if (!renderStart.includes(`export ${variable}=${expected}`)) fail(`Staging seed must set ${variable}=${expected}`);
}
if (fs.existsSync(path.join(root, '.github/workflows/staging-migrate.yml'))) {
  fail('Do not use an external GitHub runner for this free staging database; run migrations over the Render private network');
}

const productionMigrationDocument = YAML.parseDocument(read('.github/workflows/production-migrate.yml'), { uniqueKeys: true });
if (productionMigrationDocument.errors.length) fail(`production-migrate.yml: ${productionMigrationDocument.errors.map((e) => e.message).join('; ')}`);
const productionMigration = productionMigrationDocument.toJS();
if (!productionMigration.on?.workflow_dispatch) fail('Production migrations must be manually dispatched, not triggered by pushes or pull requests');
const migrationJob = productionMigration.jobs?.migrate;
if (migrationJob?.if !== "github.ref == 'refs/heads/main'") fail('Production migration workflow must be restricted to main');
if (migrationJob?.environment?.name !== 'empire-production') fail('Production migration workflow must use the protected empire-production environment');
const migrationSteps = migrationJob.steps || [];
if (!migrationSteps.some((step) => String(step.run || '').includes('./bin/rails db:migrate'))) fail('Production migration workflow is missing the real Rails migration command');
if (!migrationSteps.some((step) => String(step.run || '').includes('./bin/rails db:seed') && step.if === 'inputs.seed_initial_data')) {
  fail('Initial production seed must be an explicitly selected, guarded one-time action');
}
console.log(JSON.stringify({ status: 'PASS', translation_keys: keys.length, frontend_keys_checked: used.size, pashto: 'Draft (not offered)', core_operations_checked: contract.core.length, empire_operations: contract.empire.length, compose_builds: 'Empire server/Dockerfile', spree: contract.spree_version, schema_version: schemaVersion, empire_tables_in_schema: (schema.match(/create_table "empire_/g) || []).length, foreign_keys_resolved: foreignKeysChecked, render_blueprint: 'PASS', production_migration_gate: 'PASS' }));
