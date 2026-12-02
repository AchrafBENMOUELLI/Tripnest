#!/usr/bin/env node
// SonarQube analysis of TripNest, in one command:
//   node scripts/sonar.mjs              tests with coverage, then the analysis
//   node scripts/sonar.mjs --skip-tests reuse the coverage reports from the last run
//
// Needs: SonarQube running (docker compose --profile quality up -d), SONAR_TOKEN in ./.env,
// and the database running for the backend feature tests (docker compose up -d).
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SONAR_URL = "http://localhost:9000";
const skipTests = process.argv.includes("--skip-tests");

function step(title) {
  console.log(`\n▶ ${title}`);
}

function run(command, cwd = root) {
  execSync(command, { cwd, stdio: "inherit", shell: true });
}

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

// 1. Preconditions, with the fix for each.
step("Checking SonarQube and the token");
const status = await fetch(`${SONAR_URL}/api/system/status`)
  .then((r) => r.json())
  .catch(() => null);
if (status?.status !== "UP") {
  fail(`SonarQube isn't ready at ${SONAR_URL}. Start it with: docker compose --profile quality up -d (wait ~1 min)`);
}
const envFile = join(root, ".env");
if (!existsSync(envFile) || !/^SONAR_TOKEN=\S+/m.test(readFileSync(envFile, "utf8"))) {
  fail("No SONAR_TOKEN in .env. Create one in SonarQube (My Account > Security) and add: SONAR_TOKEN=...");
}
console.log(`SonarQube ${status.version} is up, token found.`);

// 2. Tests with coverage (the backend feature tests need the database).
if (!skipTests) {
  step("Backend unit tests with coverage");
  run("npm run test:cov", join(root, "tripnestbackend"));
  step("Backend feature tests with coverage");
  run("npm run test:e2e:cov", join(root, "tripnestbackend"));
  step("Frontend unit tests with coverage");
  run("npm run test:cov", join(root, "tripnestfrontend"));
}

// 3. Coverage paths: Vitest writes them relative to each app, with Windows backslashes;
// the scanner runs in a Linux container from the repo root, so it needs "tripnestbackend/src/...".
step("Preparing coverage reports for the scanner");
const reports = [
  ["tripnestbackend", "coverage/unit/lcov.info"],
  ["tripnestbackend", "coverage/e2e/lcov.info"],
  ["tripnestfrontend", "coverage/lcov.info"],
];
for (const [app, report] of reports) {
  const file = join(root, app, report);
  if (!existsSync(file)) fail(`Missing ${app}/${report}. Run without --skip-tests.`);
  const fixed = readFileSync(file, "utf8").replace(/^SF:(.*)$/gm, (_, path) => {
    const posix = path.replaceAll("\\", "/");
    return `SF:${posix.startsWith(`${app}/`) ? posix : `${app}/${posix}`}`;
  });
  writeFileSync(file, fixed);
  console.log(`${app}/${report}`);
}

// 4. The analysis itself, in the scanner container.
step("Running the SonarQube scanner");
try {
  run("docker compose run --rm sonar-scanner");
  console.log(`\n✔ Analysis done. Open ${SONAR_URL}/dashboard?id=tripnest`);
} catch {
  console.error(`\n✖ The analysis failed or the quality gate didn't pass. Details: ${SONAR_URL}/dashboard?id=tripnest`);
  process.exit(1);
}
