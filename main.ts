// Hand-in program for the NEON VOID arcade entry.
//
// Running this file is what delivers the entry. It mirrors the
// repository's game/ and screenshots/ folders into the output
// directory and writes a dossier.json beside them, produced by the
// kit's dossier builder in vendor/makefun-game.ts under this
// bounty's gate limits. On the grader the output directory is
// /output; anywhere else it comes from the MAKEFUN_OUTPUT_DIR
// environment variable, falling back to /output when that is unset.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

// The gate limits best-arcade-game-20261201-2000 sets, as its
// requirements state them: the dossier's text holds at most
// 160 KiB, screenshots/ holds at most 4 images of at most
// 256 KiB apiece, and game/ holds at most 993 files and
// directories totalling at most 48 MiB, with no single path
// longer than 1,000 UTF-8 bytes.
const GATE_LIMITS = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// The entry's root is the folder this file sits in, so the
// program behaves the same from any working directory.
const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });

// Mirror the two payload folders across, byte for byte.
for (const folder of ['game', 'screenshots']) {
  cpSync(join(entryDir, folder), join(outputDir, folder), { recursive: true });
}

// Build the dossier from the entry exactly as it stands —
// the gate rebuilds it the same way and compares the two byte
// for byte — and write it into the output directory next to
// the mirrored folders.
const dossierBytes = buildDossier(entryDir, GATE_LIMITS);
writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
