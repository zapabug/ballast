// JW-03: set once the merchant taps "Get a Lightning address". Until then Settings never asks
// Breez's LNURL server anything, so a merchant who never uses Just Works never touches it.
import { readSetting, writeSetting } from "./store";

const ASKED_KEY = "lightning-address-asked";
export const readAddressAsked = async () => (await readSetting<boolean>(ASKED_KEY)) === true;
export const writeAddressAsked = () => writeSetting(ASKED_KEY, true);

// JW-02a: the device's copy of the address, written by Settings when it registers or finds it,
// read by the POS so the POS never asks Breez's server. null = this wallet has none.
const ADDRESS_KEY = "lightning-address";
export const readSavedAddress = () => readSetting<string>(ADDRESS_KEY);
export const writeSavedAddress = (address: string | null) => writeSetting(ADDRESS_KEY, address);
