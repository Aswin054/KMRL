export function formatKms(kms) {
  if (kms === null || kms === undefined) return "-";
  if (typeof kms === "number") return kms.toFixed(2);
  if (typeof kms === "string") {
    const num = parseFloat(kms);
    return isNaN(num) ? kms : num.toFixed(2);
  }
  return String(kms);
}
