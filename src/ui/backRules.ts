// DES-12: Android's back gesture, its back button and the header's arrow go back one step, not a
// whole screen. Pure rules, one per screen, so the tests can check where back goes.

/** The POS's own views (the POS is the bottom screen: from the keypad, back leaves Ballast). */
export type PosView = "keypad" | "invoice" | "done";
export type PosBack = "leave" | "cancel" | "new-sale";

/** An open invoice is cancelled straight away, like Cancel (zapa: "no need to warn"). */
export function posBack(view: PosView): PosBack {
  if (view === "invoice") return "cancel";
  if (view === "done") return "new-sale";
  return "leave";
}

export type CashoutStep = "target" | "amount" | "both" | "confirm" | "result";
export type CashoutBack = "stay" | "leave" | "target" | "amount";

/** While the payment is being sent nothing happens, so the result is always seen. */
export function cashoutBack(step: CashoutStep, sending: boolean): CashoutBack {
  if (sending) return "stay";
  switch (step) {
    case "confirm":
    case "both":
      return "amount";
    case "amount":
      return "target";
    default:
      return "leave";
  }
}

export type LogoutStep = "warn" | "check" | "csv" | "confirm";

export function logoutBack(step: LogoutStep, deleting: boolean): LogoutStep | "stay" | "leave" {
  if (deleting) return "stay";
  switch (step) {
    case "check":
      return "warn";
    case "csv":
      return "check";
    case "confirm":
      return "csv";
    default:
      return "leave";
  }
}

/** Settings: an open danger-zone confirm closes first; while it runs, back waits. */
export function settingsBack(dangerOpen: boolean, running: boolean): "stay" | "close" | "leave" {
  if (running) return "stay";
  return dangerOpen ? "close" : "leave";
}
