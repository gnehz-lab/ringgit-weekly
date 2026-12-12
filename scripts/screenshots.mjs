import { chromium } from "playwright-core";
import { mkdir, readFile } from "node:fs/promises";

const base = process.env.BASE_URL || "http://localhost:3000";
const output = new URL("../docs/screenshots/", import.meta.url);
const fixture = JSON.parse(
  await readFile(new URL("../fixtures/wallet.json", import.meta.url), "utf8"),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 1000 },
  });
  const shot = async (selector, name) => {
    const block = page.locator(selector);
    await block.waitFor();
    const clip = await block.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const y = Math.max(0, Math.floor(rect.top + window.scrollY) - 12);
      return {
        x: 0,
        y,
        width: 1280,
        height: Math.min(
          document.documentElement.scrollHeight - y,
          Math.ceil(rect.bottom + window.scrollY) - y + 12,
        ),
      };
    });
    await page.screenshot({
      fullPage: true,
      clip,
      path: new URL(name, output).pathname,
    });
  };
  await page.goto(base);
  await shot("#market", "01-market.png");
  await shot("#why-it-moved", "02-why-it-moved.png");
  await page.goto(
    new URL("/wallet?address=" + fixture.data.address, base).href,
  );
  await shot("#wallet-result", "03-wallet.png");
  await page.getByRole("button", { name: "Preview share card" }).click();
  await page.waitForFunction(() => {
    const canvas = document.querySelector("canvas");
    return canvas?.getContext("2d")?.getImageData(70, 70, 1, 1).data[3] === 255;
  });
  await shot("#share-card", "04-share-card.png");
} finally {
  await browser.close();
}
