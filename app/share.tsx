"use client";
import { useEffect, useRef, useState } from "react";
import { myr, myrAmount, percent, stamp } from "../lib/format";
import { Credit } from "./ui";

type Props = {
  date: string;
  demo?: boolean;
  movers: { name: string; price: number | null; change: number | null }[];
  wallet?: { value: number; pnl: number | null; count: number };
};
export function Share({ date, demo, movers, wallet }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!open) return;
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const box = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 28);
      ctx.fill();
    };
    const write = (
      label: string,
      x: number,
      y: number,
      size: number,
      color = "#13332b",
      strong = false,
      maxWidth = 910,
    ) => {
      ctx.fillStyle = color;
      ctx.font = `${strong ? "700" : "400"} ${size}px system-ui`;
      ctx.fillText(label, x, y, maxWidth);
    };
    box(0, 0, 1080, 1350, "#eff3e9");
    box(42, 42, 996, 300, "#163b30");
    write("RINGGIT WEEKLY", 84, 115, 30, "#d4ed9a", true);
    write("Your crypto week", 84, 210, 77, "#fff", true);
    write("in Malaysian ringgit", 84, 282, 55, "#fff");
    write(
      (demo ? "Demo snapshot · " : "") + stamp(date),
      70,
      400,
      30,
      "#47645b",
    );
    box(42, 438, 996, 513, "#ffffff");
    write("MYR movers", 84, 508, 46, "#13332b", true);
    movers.slice(0, 5).forEach((coin, i) => {
      const y = 579 + i * 70;
      write(coin.name, 84, y, 32, "#13332b", true, 460);
      write(myr(coin.price), 570, y, 27, "#47645b", false, 210);
      write(
        percent(coin.change),
        835,
        y,
        30,
        (coin.change ?? 0) < 0 ? "#a9443f" : "#16734d",
        true,
        170,
      );
    });
    if (wallet) {
      box(42, 979, 996, 241, "#dceac7");
      write("Solana wallet", 84, 1045, 38, "#13332b", true);
      write(myrAmount(wallet.value), 84, 1110, 53, "#13332b", true, 630);
      write(
        `${wallet.count} priced holdings · 7-day estimate ${myrAmount(wallet.pnl)}`,
        84,
        1171,
        29,
        "#47645b",
      );
    }
    write(
      "Data provided by CoinGecko · coingecko.com",
      70,
      1293,
      28,
      "#47645b",
    );
  }, [open, date, demo, movers, wallet]);
  return (
    <section className="share" id="share-card">
      <div>
        <h2>Take your week with you</h2>
        <p>
          Export a 1080 × 1350 PNG with the week’s MYR movers
          {wallet ? " and your wallet summary" : ""}.
        </p>
      </div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Close preview" : "Preview share card"}
      </button>
      {open && (
        <div className="preview">
          <canvas
            aria-label="Ringgit Weekly share card"
            ref={ref}
            width={1080}
            height={1350}
          />
          <button
            onClick={() => {
              const link = document.createElement("a");
              link.download = "ringgit-weekly.png";
              link.href = ref.current!.toDataURL("image/png");
              link.click();
            }}
          >
            Download PNG
          </button>
          <Credit />
        </div>
      )}
    </section>
  );
}
