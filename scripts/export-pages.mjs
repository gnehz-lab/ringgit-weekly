import { spawn } from "node:child_process";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const stash = join(root, ".pages-stash");
const dynamicFrom = 'export const dynamic = "force-dynamic";';
const dynamicTo = 'export const dynamic = "force-static";';
const pageFiles = ["app/page.tsx", "app/wallet/page.tsx"];
const moved = [
  ["app/api", ".pages-stash/api"],
  ["app/actions.json", ".pages-stash/actions.json"],
];

const originals = new Map();
const tsconfigPath = join(root, "tsconfig.json");

async function restore() {
  for (const [file, text] of originals) {
    await writeFile(join(root, file), text);
  }
  for (const [from, to] of [...moved].reverse()) {
    const source = join(root, to);
    const target = join(root, from);
    try {
      await rename(source, target);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  await rm(stash, { recursive: true, force: true });
}

let exitCode = 0;
await mkdir(stash, { recursive: true });
try {
  for (const [from, to] of moved) {
    await mkdir(dirname(join(root, to)), { recursive: true });
    await rename(join(root, from), join(root, to));
  }
  for (const file of [...pageFiles, "tsconfig.json"]) {
    const text = await readFile(join(root, file), "utf8");
    originals.set(file, text);
  }
  for (const file of pageFiles) {
    const text = originals.get(file);
    if (!text.includes(dynamicFrom)) {
      throw new Error(`${file} is missing ${dynamicFrom}`);
    }
    await writeFile(join(root, file), text.replaceAll(dynamicFrom, dynamicTo));
  }
  const tsconfig = JSON.parse(originals.get("tsconfig.json"));
  tsconfig.exclude = [...(tsconfig.exclude ?? []), "tests"];
  await writeFile(tsconfigPath, JSON.stringify(tsconfig, null, 2) + "\n");
  const child = spawn("npx", ["next", "build"], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      RINGGIT_PAGES: "1",
      COINGECKO_API_KEY: "",
      SOLANA_RPC_URL: "",
      RINGGIT_DATA_MODE: "",
      RINGGIT_COIN_IDS: "",
    },
  });
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", resolve);
  });
  if (code !== 0) exitCode = code ?? 1;
  else await writeFile(join(root, "out", ".nojekyll"), "");
} catch (error) {
  console.error(error);
  exitCode = 1;
} finally {
  await restore();
}
if (exitCode !== 0) process.exit(exitCode);
