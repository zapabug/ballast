// JW-03 / DES-22: set once the merchant taps "Enter business name". Until then Settings never
// asks Breez's LNURL server anything, so a merchant who never wants an address never touches it.
import { readSetting, writeSetting } from "./store";

const ASKED_KEY = "lightning-address-asked";
export const readAddressAsked = async () => (await readSetting<boolean>(ASKED_KEY)) === true;
export const writeAddressAsked = () => writeSetting(ASKED_KEY, true);

// JW-02a / DES-07: the device's copy of the address, written by Settings when it registers or
// finds it, read by the header so the POS never asks Breez's server. null = this wallet has none.
const ADDRESS_KEY = "lightning-address";
const listeners = new Set<(address: string | null) => void>();
export const readSavedAddress = () => readSetting<string>(ADDRESS_KEY);
export const writeSavedAddress = async (address: string | null) => {
  await writeSetting(ADDRESS_KEY, address);
  for (const l of listeners) l(address);
};
/** Tells the header when Settings saves a new copy. */
export const onSavedAddress = (l: (address: string | null) => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
