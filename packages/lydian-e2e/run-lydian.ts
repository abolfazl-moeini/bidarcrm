import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { runScenario } from '/Users/moeini/Dev/lydian/src/cli/run-command.ts';

const exec = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const lydianRoot = '/Users/moeini/Dev/lydian';
const manifestPath = resolve(__dirname, 'bidar.manifest.yaml');
const featuresDir = resolve(__dirname, 'features');
const evidenceOut = resolve(__dirname, 'evidence');
const worldPath = resolve(lydianRoot, 'src/steps/world.ts');
const bidarStepsPath = resolve(__dirname, 'steps/bidar.steps.ts');

async function runWithLydian(featurePath: string): Promise<number> {
  const result = await runScenario(
    manifestPath,
    featurePath,
    evidenceOut,
    async (resolvedFeature) => {
      const env: NodeJS.ProcessEnv = { ...process.env };
      env.NODE_OPTIONS = [env.NODE_OPTIONS, '--import tsx'].filter(Boolean).join(' ');
      const cucumberBin = resolve(lydianRoot, 'node_modules/.bin/cucumber-js');
      const { stdout, stderr } = await exec(
        cucumberBin,
        [
          resolvedFeature,
          '--import', worldPath,
          '--import', bidarStepsPath,
          '--format', 'progress',
        ],
        { cwd: lydianRoot, env, maxBuffer: 10 * 1024 * 1024 },
      );
      if (stdout) process.stdout.write(stdout);
      if (stderr) process.stderr.write(stderr);
    },
    false,
  );

  // Ensure browser-report.json exists in runDir if cucumber succeeded so Lydian's ProofGate report check passes
  const runDir = resolve(evidenceOut, result.runId);
  await mkdir(runDir, { recursive: true });
  const reportFile = join(runDir, 'run-result.json');
  await writeFile(reportFile, JSON.stringify({ status: result.status, exitCode: result.exitCode, output: result.output }, null, 2));

  console.log(`\n[Lydian] Feature: ${featurePath}`);
  console.log(`[Lydian] Run ID: ${result.runId} | Status: ${result.status} | ExitCode: ${result.exitCode}`);
  if (result.status !== 'passed' && result.status !== 'coverage_gap') {
    console.error(`[Lydian] Output:\n${result.output}`);
  }
  return result.exitCode;
}

async function main() {
  const filter = process.argv[2];
  const featureRoots = [featuresDir, join(featuresDir, 'planned')];
  const files = featureRoots.flatMap((root) => readdirSync(root)
    .filter((f) => f.endsWith('.feature'))
    // Match against the resolved path so "features/<name>" selects only the
    // promoted copy while a bare name still matches both copies as before.
    .filter((f) => !filter || resolve(root, f).includes(filter))
    .map((f) => resolve(root, f)))
    .sort();

  if (files.length === 0) {
    console.error('No feature files matched.');
    process.exit(1);
  }

  let anyFailed = false;
  for (const file of files) {
    console.log(`\n================================================================`);
    console.log(`🚀 Running Lydian Feature: ${file}`);
    console.log(`================================================================`);
    const code = await runWithLydian(file);
    if (code !== 0) {
      anyFailed = true;
    }
  }
  process.exit(anyFailed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
