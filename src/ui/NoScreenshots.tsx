// NS-01/NS-02: while this is on screen, Android blocks screenshots and screen recording (its
// secure-window flag). Put it on any screen that shows or takes the 12 words.
import { useId } from "react";
import { usePreventScreenCapture } from "expo-screen-capture";

export function NoScreenshots() {
  // A key of its own: screens stay mounted under the next one (the words under the backup check),
  // and one leaving must not unblock the other.
  usePreventScreenCapture(`ballast-words-${useId()}`);
  return null;
}
