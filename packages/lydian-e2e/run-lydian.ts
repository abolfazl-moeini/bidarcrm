import { execFile } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '../..');
const manifestPath = resolve(__dirname, 'bidar.manifest.yaml');
const featuresDir = resolve(__dirname, 'features');
const evidenceOut = resolve(__dirname, 'evidence');
const bidarStepsPath = resolve(__dirname, 'steps/bidar.steps.ts');

function resolveLydianCommand(): { cmd: string; prefixArgs: string[] } {
  const candidates = [
    process.env.LYDIAN_BIN,
    resolve(__dirname, 'node_modules/.bin/lydian'),
    resolve(rootDir, 'node_modules/.bin/lydian'),
  ].filter((p): p is string => Boolean(p));

  const found = candidates.find((p) => existsSync(p));
  if (found) return { cmd: found, prefixArgs: [] };
  return { cmd: 'npx', prefixArgs: ['--no-install', 'lydian'] };
}

async function runWithLydian(featurePath: string): Promise<number> {
  const { cmd, prefixArgs } = resolveLydianCommand();
  const args = [
    ...prefixArgs,
    'run',
    '--manifest',
    manifestPath,
    '--feature',
    featurePath,
    '--steps',
    bidarStepsPath,
    '--out',
    evidenceOut,
    '--strict',
  ];

  try {
    const { stdout, stderr } = await exec(cmd, args, {
      cwd: rootDir,
      maxBuffer: 10 * 1024 * 1024,
    });
    if (stdout) process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);
    return 0;
  } catch (err) {
    const e = err as NodeJS.ErrnoException & { stdout?: string; stderr?: string; code?: number | string };
    if (e.stdout) process.stdout.write(e.stdout);
    if (e.stderr) process.stderr.write(e.stderr);
    console.error(`\n[Lydian] Feature failed (strict mode, no coverage_gap bypass): ${featurePath}`);
    return typeof e.code === 'number' ? e.code : 1;
  }
}

async function main() {
  const filter = process.argv[2];
  const featureRoots = [featuresDir, join(featuresDir, 'planned')];
  const files = featureRoots
    .flatMap((root) =>
      readdirSync(root)
        .filter((f) => f.endsWith('.feature'))
        .filter((f) => !filter || resolve(root, f).includes(filter))
        .map((f) => resolve(root, f)),
    )
    .sort();

  if (files.length === 0) {
    console.error('No feature files matched.');
    process.exit(1);
  }

  let anyFailed = false;
  for (const file of files) {
    console.log(`\n================================================================`);
    console.log(`🚀 Running Lydian Feature (--strict): ${file}`);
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
