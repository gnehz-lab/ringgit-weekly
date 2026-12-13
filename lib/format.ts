const currency = new Intl.NumberFormat("en-MY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const smallCurrency = new Intl.NumberFormat("en-MY", {
  maximumSignificantDigits: 4,
});
export const myrAmount = (value: number | null | undefined) =>
  value == null
    ? "—"
    : (value < 0 ? "−" : "") + "RM " + currency.format(Math.abs(value));
export const myr = (value: number | null | undefined) => {
  if (value != null && value !== 0 && Math.abs(value) < 1) {
    return (value < 0 ? "−" : "") + "RM " + smallCurrency.format(Math.abs(value));
  }
  return myrAmount(value);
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
