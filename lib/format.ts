const currency = new Intl.NumberFormat("en-MY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const smallCurrency = new Intl.NumberFormat("en-MY", {
  maximumSignificantDigits: 4,
});
export const myr = (value: number | null | undefined) => {
  if (value == null) return "—";
  const magnitude = Math.abs(value);
  const formatter = magnitude > 0 && magnitude < 1 ? smallCurrency : currency;
  return (value < 0 ? "−" : "") + "RM " + formatter.format(magnitude);
};
export const percent = (value: number | null | undefined) =>
  value == null ? "—" : (value > 0 ? "+" : "") + value.toFixed(2) + "%";
export const stamp = (value: string | number | null) =>
  value
    ? new Intl.DateTimeFormat("en-MY", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kuala_Lumpur",
      }).format(new Date(value)) + " MYT"
    : "Update time unavailable";
export const tone = (value: number | null | undefined) =>
  value == null || value === 0 ? "" : value > 0 ? "positive" : "negative";
