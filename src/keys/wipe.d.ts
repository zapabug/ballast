// Types for `./wipe`; STK-15 Log out deletes everything Ballast keeps on this device.
/**
 * Deletes the seed and PIN at once, then the ledger, every setting and Breez's local data.
 * Web: finishes after a page reload (finishWipe), because open databases can't be deleted.
 * Android: done when it returns; the caller remounts the app.
 */
export declare function wipeDevice(): Promise<void>;
/** Web: completes a wipe begun before the reload, before anything opens a database. */
export declare function finishWipe(): Promise<void>;
