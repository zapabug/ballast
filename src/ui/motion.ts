// feat-design-pass Part C: with Android's "Remove animations" (Reduce motion on the web) on,
// nothing moves: each animation becomes a quick fade, and presses only change colour.
import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

let known: boolean | null = null;

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(known ?? false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      known = r;
      if (live) setReduce(r);
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (r) => {
      known = r;
      setReduce(r);
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduce;
}
