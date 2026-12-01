// main.ts — VOIDBREAK hand-in program (Node 22, standard library only).
//
// One job: copy game/ and screenshots/ from this repository into the output
// directory and write /output/dossier.json with buildDossier from the kit's
// vendor/makefun-game.ts, exactly as the scorer rebuilds it.
//
// The output directory is MAKEFUN_OUTPUT_DIR, or /output when unset. This
// program writes nowhere else: it never touches the working directory, never
// deletes anything (no rmSync — /output may be a bind mount), and it reads
// every file back after copying so a short write is caught, not shipped.

import { cpSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

// Walk a tree and return every regular file below it, relative to the root.
function listFiles(root, rel = '') {
  const out = [];
  for (const name of readdirSync(join(root, rel)).sort()) {
    const p = rel ? `${rel}/${name}` : name;
    const st = statSync(join(root, p));
    if (st.isDirectory()) out.push(...listFiles(root, p));
    else if (st.isFile()) out.push(p);
  }
  return out;
}

function copyTree(name) {
  const src = join(repoRoot, name);
  const dst = join(outDir, name);
  mkdirSync(dst, { recursive: true });
  cpSync(src, dst, { recursive: true });
  // Read-back check: every copied file must hash exactly like its source.
  for (const rel of listFiles(src)) {
    const a = sha256File(join(src, rel));
    const b = sha256File(join(dst, rel));
    if (a !== b) throw new Error(`copy mismatch: ${name}/${rel}`);
  }
  return listFiles(src).length;
}

function main() {
  mkdirSync(outDir, { recursive: true });
  const gameFiles = copyTree('game');
  const shotFiles = copyTree('screenshots');

  const dossier = buildDossier(outDir, CAPS);
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  // Read-back check: the dossier on disk must be byte for byte what the
  // library writes from the copied tree, as the scorer rebuilds it.
  const again = buildDossier(outDir, CAPS);
  const onDisk = readFileSync(dossierPath);
  if (!onDisk.equals(Buffer.from(again))) {
    throw new Error('dossier mismatch: file on disk differs from buildDossier');
  }
  const dossierHash = createHash('sha256').update(onDisk).digest('hex');
  console.log(`game/: ${gameFiles} files`);
  console.log(`screenshots/: ${shotFiles} files`);
  console.log(`dossier.json: ${onDisk.length} bytes sha256=${dossierHash}`);
  console.log(`wrote ${outDir}`);
}

main();
