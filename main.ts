// Lantern Harbor publisher: copy game/ + screenshots/ to the output dir
// and write dossier.json. Never removes the output dir itself (the grader
// runs as uid 65534 with a read-only root); only empties its contents.
import { copyFile, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const sourceDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

async function copyTree(from: string, to: string): Promise<void> {
  await mkdir(to, { recursive: true });
  const entries = await readdir(from, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) await copyTree(src, dst);
    else if (entry.isFile()) await copyFile(src, dst);
  }
}

async function main(): Promise<void> {
  await mkdir(outputDir, { recursive: true });
  for (const name of (await readdir(outputDir)).sort()) {
    await rm(join(outputDir, name), { recursive: true, force: true });
  }
  await copyTree(join(sourceDir, "game"), join(outputDir, "game"));
  await copyTree(join(sourceDir, "screenshots"), join(outputDir, "screenshots"));
  const dossier = await buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  const text = typeof dossier === "string" ? dossier : JSON.stringify(dossier, null, 2) + "\n";
  await writeFile(join(outputDir, "dossier.json"), text);
}

await main();
