const currency = new Intl.NumberFormat("en-MY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const myr = (value: number | null | undefined) =>
  value == null
    ? "—"
    : (value < 0 ? "−" : "") + "RM " + currency.format(Math.abs(value));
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
