import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function readFixture<T>(name: string) {
  try {
    const raw = await readFile(
      join(process.cwd(), "fixtures", name + ".json"),
      "utf8",
    );
    return JSON.parse(raw) as { data: T; fetchedAt: string; source: string };
  } catch {
    return null;
  }
}
