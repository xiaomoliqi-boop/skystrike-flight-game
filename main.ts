// SKYSTRIKE entry program for make.fun's best-flight-game bounty (Node 22, standard library only).
//
// The game lives in game/ as plain static files: game/index.html is a self-contained page that
// plays offline in a desktop browser with no network request. This program hands the entry in:
// it copies game/ and screenshots/ from beside this file into the output directory (/output in
// the grader, or $MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there with buildDossier
// from the vendored make.fun library, under the same caps the gate enforces.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: dossier text budget, screenshot count/size, and game/ tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every problem the gate would refuse this entry for, one line each, checked before handing in. */
function entryProblems(): string[] {
  const problems: string[] = [];

  const gameDir = join(repoRoot, 'game');
  const indexPath = join(gameDir, 'index.html');
  if (!existsSync(indexPath) || !lstatSync(indexPath).isFile()) {
    problems.push('game/index.html is missing (the page a browser opens, at the root of game/)');
  } else if (lstatSync(indexPath).size > 1048576) {
    problems.push(`game/index.html is ${lstatSync(indexPath).size} bytes (max 1048576)`);
  }

  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing (it holds 3 or 4 PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} images (it holds 3 or 4): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  }

  return problems;
}

const problems = entryProblems();
if (problems.length > 0) {
  console.error(`main.ts: entry refused before hand-in (${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}):`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('main.ts: game/, screenshots/ and dossier.json written to the output directory');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exit(1);
}
