// WORD TIDE — hand-in program.
//
// The grader drops this repository at /bot (read-only) with a writable
// /output beside it. Running this file delivers the entry: the static
// game under game/ and the maker's screenshots under screenshots/ are
// copied across, and dossier.json is produced with the dossier house's
// own library so the gate can rebuild it byte for byte and compare.
// Away from the grader, MAKEFUN_OUTPUT_DIR names the output instead.

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The dossier house's gate caps (best-game-01's gate.json values, as the
// competition rules state them). buildDossier reads only these keys.
const GATE_CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
} as const;

// The gate refuses a dossier past 1.5 MiB; checked here so a bloated
// build fails loudly at hand-in time instead of at the gate.
const DOSSIER_HARD_CAP = 1.5 * 1024 * 1024;

// The two payloads this program delivers, in delivery order.
const PAYLOAD_DIRS = ['game', 'screenshots'] as const;

function repoRoot(): string {
  // main.ts sits at the repository root, so its own folder is the root,
  // wherever the repository happens to be mounted.
  return dirname(fileURLToPath(import.meta.url));
}

function outputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv !== undefined && fromEnv !== '' ? fromEnv : '/output';
}

function requirePayload(root: string, name: string): string {
  const full = join(root, name);
  if (!existsSync(full) || !statSync(full).isDirectory()) {
    throw new Error(`hand-in aborted: ${name}/ is missing from the repository at ${root}`);
  }
  return full;
}

function deliverTree(sourceDir: string, targetDir: string): void {
  cpSync(sourceDir, targetDir, { recursive: true });
}

function main(): void {
  const root = repoRoot();
  const out = outputDir();

  // Fail before touching the output if the repository is incomplete.
  const sources = PAYLOAD_DIRS.map((name) => requirePayload(root, name));
  if (!existsSync(join(root, 'game', 'index.html'))) {
    throw new Error('hand-in aborted: game/index.html is missing');
  }

  mkdirSync(out, { recursive: true });
  for (let i = 0; i < PAYLOAD_DIRS.length; i++) {
    deliverTree(sources[i], join(out, PAYLOAD_DIRS[i]));
  }

  // The dossier is built from the repository copy, never from /output,
  // so what the gate rebuilds later comes from the same bytes.
  const dossier = buildDossier(root, GATE_CAPS);
  if (dossier.length > DOSSIER_HARD_CAP) {
    throw new Error(`hand-in aborted: dossier.json would be ${dossier.length} bytes, over the 1.5 MiB gate cap`);
  }
  writeFileSync(join(out, 'dossier.json'), dossier);

  console.log(`word-tide: delivered game/ and screenshots/ plus dossier.json (${dossier.length} bytes) to ${out}`);
}

main();
