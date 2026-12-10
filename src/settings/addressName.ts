// DES-22: the business name the merchant types becomes the name part of their Lightning address.
// LUD-16 allows only a-z, 0-9, "-", "_" and "." there: lower-case, accents dropped ("Café" →
// "cafe"), spaces become "-", anything else is left out.
export function addressName(businessName: string): string {
  return businessName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
}
