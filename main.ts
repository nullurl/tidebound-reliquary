// Tidebound Reliquary — hand-in program.
//
// The game itself is plain static files under game/ (index.html plus ES
// modules, no library, no network request) and plays offline in a desktop
// browser. This program is what the grader runs: it copies game/ and
// screenshots/ from beside this file into the output directory and writes
// dossier.json there with the vendored make.fun library, exactly as the
// kit requires. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open the printed URL.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the gate would refuse (more than 4 screenshots or one
// over 256 KiB; an oversized game tree).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function requireDir(path: string, what: string): void {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    console.error(`main.ts: ${what} is missing at ${path}`);
    process.exit(1);
  }
}

function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
requireDir(gameDir, 'game/');
requireDir(shotsDir, 'screenshots/');
if (!existsSync(join(gameDir, 'index.html'))) {
  console.error('main.ts: game/index.html is missing');
  process.exit(1);
}
const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
if (shots.length < 3 || shots.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shots.length} images, the gate wants 3 or 4`);
  process.exit(1);
}

// Fail loudly here, where the maker can read it, rather than at the gate:
// every screenshot must fit the 256 KiB cap the scorer enforces.
for (const name of shots) {
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > 262144) {
    console.error(`main.ts: screenshots/${name} is ${bytes} bytes, over the 262144 cap`);
    process.exit(1);
  }
}

mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(
  `tidebound-reliquary: handed in ${countFiles(gameDir)} game files, ` +
  `${shots.length} screenshots (${shots.join(', ')}), dossier ${dossier.length} bytes`,
);
