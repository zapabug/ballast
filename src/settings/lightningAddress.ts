// JW-03: set once the merchant taps "Get a Lightning address". Until then Settings never asks
// Breez's LNURL server anything, so a merchant who never uses Just Works never touches it.
import { readSetting, writeSetting } from "./store";

const KEY = "lightning-address-asked";
export const readAddressAsked = async () => (await readSetting<boolean>(KEY)) === true;
export const writeAddressAsked = () => writeSetting(KEY, true);
