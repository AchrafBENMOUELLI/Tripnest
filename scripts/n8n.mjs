#!/usr/bin/env node
// Loads TripNest's workflows into n8n and turns them on, in one command:
//   node scripts/n8n.mjs            import + publish automation/n8n/workflows/*.json, restart n8n
//   node scripts/n8n.mjs run report run the daily report now      (or: run unpaid)
//
// Needs: docker compose --profile automation up -d, and AUTOMATION_API_KEY in ./.env and tripnestbackend/.env.
// Re-running it is safe: workflows keep their ids, so they're updated, not duplicated.
// Edited a workflow in the n8n editor? Export it over the JSON file first, or this overwrites your edits.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const N8N_URL = 'http://localhost:5679';
const CONTAINER = 'tripnest-n8n';
const workflowsDir = join(root, 'automation', 'n8n', 'workflows');
const SHORT_NAMES = { report: 'TripNestReport01', unpaid: 'TripNestUnpaid01' };

const step = (title) => console.log(`\n▶ ${title}`);
const fail = (message) => {
  console.error(`\n✖ ${message}`);
  process.exit(1);
};
// Runs the n8n CLI inside the container. Its own task-broker port, so it doesn't clash with the running n8n.
const n8n = (...args) =>
  execFileSync('docker', ['exec', '-e', 'N8N_RUNNERS_BROKER_PORT=5690', CONTAINER, 'n8n', ...args], {
    encoding: 'utf8',
    // Git Bash on Windows would rewrite "/workflows" into a Windows path.
    env: { ...process.env, MSYS_NO_PATHCONV: '1' },
  });
const keyIn = (file) => (existsSync(file) ? /^AUTOMATION_API_KEY=(\S+)/m.exec(readFileSync(file, 'utf8'))?.[1] : undefined);

async function waitForN8n() {
  for (let i = 0; i < 60; i++) {
    const ok = await fetch(`${N8N_URL}/healthz`).then((r) => r.ok).catch(() => false);
    if (ok) return true;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return false;
}

step('Checking n8n and the automation key');
if (!(await waitForN8n())) fail(`n8n isn't answering at ${N8N_URL}. Start it with: docker compose --profile automation up -d`);
const rootKey = keyIn(join(root, '.env'));
const apiKey = keyIn(join(root, 'tripnestbackend', '.env'));
if (!rootKey || !apiKey) fail('Set AUTOMATION_API_KEY in ./.env and tripnestbackend/.env (the same value). See README > Automation.');
if (rootKey !== apiKey) fail('AUTOMATION_API_KEY differs between ./.env and tripnestbackend/.env: n8n would be refused by the API.');
console.log('n8n is up, keys match.');

// "run report" / "run unpaid": execute one workflow now instead of waiting for its schedule.
if (process.argv[2] === 'run') {
  const id = SHORT_NAMES[process.argv[3]];
  if (!id) fail('Usage: node scripts/n8n.mjs run report|unpaid');
  step(`Running ${process.argv[3]} now`);
  const output = n8n('execute', `--id=${id}`);
  if (/error/i.test(output.replace(/Error tracking disabled[^\n]*/g, ''))) fail(output);
  console.log('✔ Done. Emails: http://localhost:8025');
  process.exit(0);
}

step('Importing the workflows');
console.log(n8n('import:workflow', '--separate', '--input=/workflows').trim().split('\n').at(-1));

step('Publishing them');
const ids = readdirSync(workflowsDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(workflowsDir, f), 'utf8')))
  .map((wf) => (console.log(`${wf.name}`), wf.id));
for (const id of ids) n8n('publish:workflow', `--id=${id}`);

step('Restarting n8n so they start');
execFileSync('docker', ['restart', CONTAINER], { stdio: 'ignore' });
if (!(await waitForN8n())) fail('n8n did not come back. Check: docker logs tripnest-n8n');
console.log(`\n✔ Workflows are on. Editor: ${N8N_URL}   Inbox: http://localhost:8025`);
