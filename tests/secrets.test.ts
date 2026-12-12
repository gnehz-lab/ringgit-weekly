import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

function sourceFiles() {
  try {
    return execFileSync(
      "git",
      ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    )
      .split("\0")
      .filter(Boolean);
  } catch {
    const ignored = new Set([
      ".git",
      ".aws",
      ".codex",
      ".agents",
      ".next",
      "node_modules",
      "coverage",
      "test-results",
    ]);
    function walk(directory: string): string[] {
      return readdirSync(directory, { withFileTypes: true }).flatMap(
        (entry) => {
          const path = join(directory, entry.name);
          if (
            ignored.has(entry.name) ||
            (entry.name.startsWith(".env") && entry.name !== ".env.example")
          )
            return [];
          return entry.isDirectory()
            ? walk(path)
            : entry.isFile()
              ? [path]
              : [];
        },
      );
    }
    return walk(".");
  }
}

it("keeps CoinGecko credentials and private keys out of source", () => {
  const patterns = [
    /\bCG-[a-zA-Z0-9_-]{16,}/,
    /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
    /(?<=^|\n)[ \t]*(?:COINGECKO_API_KEY|SOLANA_PRIVATE_KEY)[ \t]*=[ \t]*[^\s#]+/,
    /(?:^|[^\d])\[(?:\s*\d{1,3}\s*,){63}\s*\d{1,3}\s*\]/,
  ];
  const files = sourceFiles().filter((path) =>
    /\.(?:[cm]?[jt]sx?|json|md|css|sh|ya?ml|toml)$|\.env\.example$/.test(path),
  );
  expect(files.length).toBeGreaterThan(5);
  const flagged = files.filter((path) =>
    patterns.some((pattern) => pattern.test(readFileSync(path, "utf8"))),
  );
  expect(flagged).toEqual([]);
});
