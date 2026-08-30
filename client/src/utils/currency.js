const indianCurrencyFormatter =
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });

export function formatCurrency(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return indianCurrencyFormatter.format(0);
  }

  return indianCurrencyFormatter.format(
    numericValue
  );
}