export type Position = {
  qty: number;
  price: number | null;
  past: number | null;
};
export function positionPnl({ qty, price, past }: Position) {
  return price === null || past === null ? null : qty * (price - past);
}

export function totals<T extends Position>(positions: T[]) {
  let value = 0;
  let pnl = 0;
  let covered = 0;
  let top: T | null = null;
  for (const position of positions) {
    if (position.price !== null) value += position.qty * position.price;
    const delta = positionPnl(position);
    if (delta === null) continue;
    pnl += delta;
    covered++;
    if (!top || Math.abs(delta) > Math.abs(positionPnl(top)!)) top = position;
  }
  return { value, pnl: covered ? pnl : null, covered, top };
}
