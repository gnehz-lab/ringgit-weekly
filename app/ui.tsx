import { percent, stamp, tone } from "../lib/format";
export function Credit() {
  return (
    <a href="https://www.coingecko.com/" className="credit">
      Data provided by CoinGecko ↗
    </a>
  );
}
export function Meta({ time }: { time: string | number | null }) {
  return (
    <div className="meta">
      <span>{time ? `Updated ${stamp(time)}` : stamp(time)}</span>
      <Credit />
    </div>
  );
}
export function Badge({
  status,
}: {
  status: { mode: string; snapshot: string | null };
}) {
  return (
    <div className="badge">
      <i />
      {status.mode === "fixture"
        ? `Demo data · snapshot ${stamp(status.snapshot)}`
        : status.mode}
    </div>
  );
}
export function Change({ value }: { value: number | null | undefined }) {
  return <span className={"change " + tone(value)}>{percent(value)}</span>;
}
export function Spark({
  prices,
  change,
}: {
  prices?: number[];
  change: number | null;
}) {
  if (!prices || prices.length < 2) return <span>—</span>;
  const min = Math.min(...prices);
  const range = Math.max(...prices) - min || 1;
  return (
    <svg
      className={tone(change)}
      viewBox="0 0 100 28"
      width="100"
      height="28"
      role="img"
      aria-label="Seven-day price trend"
    >
      <polyline
        points={prices
          .map(
            (price, index) =>
              `${(index / (prices.length - 1)) * 100},${25 - ((price - min) / range) * 22}`,
          )
          .join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
