// DES-07: the business name is the part of the Lightning address before the @ (zapa).
export function businessName(address: string | null | undefined): string | null {
  if (!address) return null;
  const at = address.indexOf("@");
  const name = (at >= 0 ? address.slice(0, at) : address).trim();
  return name || null;
}
