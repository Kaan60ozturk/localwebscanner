/** A locally-administered MAC (the 0x02 bit of the first octet) is a randomised
 * privacy address — common on modern phones, and carries no real vendor. */
export function isPrivateMac(mac: string | null): boolean {
  if (!mac) return false
  const first = Number.parseInt(mac.slice(0, 2), 16)
  return Number.isFinite(first) && (first & 0x02) === 2
}
