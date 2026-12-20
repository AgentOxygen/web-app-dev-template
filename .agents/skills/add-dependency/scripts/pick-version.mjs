// For each package: the newest stable version at least MIN_DAYS old (the one to pin), the newest
// overall, and the chosen version's peer dependencies and unpacked size. Runs in the web container:
//   docker compose run --rm --no-deps web node /work/.agents/skills/add-dependency/scripts/pick-version.mjs three @types/three
import { execFileSync } from 'node:child_process';

const MIN_DAYS = Number(process.env.MIN_DAYS ?? 14);
const view = (...args) => JSON.parse(execFileSync('npm', ['view', ...args, '--json'], { encoding: 'utf8' }) || 'null');

for (const name of process.argv.slice(2)) {
  const times = view(name, 'time');
  const stable = Object.entries(times)
    .filter(([v]) => /^\d+\.\d+\.\d+$/.test(v))
    .sort((a, b) => a[1].localeCompare(b[1]));
  const cutoff = Date.now() - MIN_DAYS * 864e5;
  const pick = stable.filter(([, t]) => Date.parse(t) <= cutoff).at(-1);
  const newest = stable.at(-1);
  if (!pick) {
    console.log(`${name}: no stable version is ${MIN_DAYS} days old yet (newest ${newest?.[0]})`);
    continue;
  }
  // npm view collapses to the bare value when only one of the two fields exists.
  const raw = view(`${name}@${pick[0]}`, 'peerDependencies', 'dist.unpackedSize');
  const meta = typeof raw === 'number' ? { 'dist.unpackedSize': raw } : raw;
  const days = (t) => Math.floor((Date.now() - Date.parse(t)) / 864e5);
  console.log(`${name}@${pick[0]}  (${days(pick[1])} days old${newest[0] !== pick[0] ? `; newest ${newest[0]}, ${days(newest[1])} days` : ''})`);
  if (meta?.peerDependencies) console.log(`  peers: ${JSON.stringify(meta.peerDependencies)}`);
  if (meta?.['dist.unpackedSize']) console.log(`  unpacked: ${(meta['dist.unpackedSize'] / 1e6).toFixed(1)} MB`);
}
