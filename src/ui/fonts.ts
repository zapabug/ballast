// DES-03: the font files, loaded once at start (expo-font; the dev build already links it).
// Static instances of Jukestr's Unbounded and Figtree (SIL OFL, assets/fonts/LICENSES.txt).
import { fonts } from "./theme";

export const FONT_FILES = {
  [fonts.displaySemi]: require("../../assets/fonts/Unbounded-SemiBold.ttf"),
  [fonts.display]: require("../../assets/fonts/Unbounded-Bold.ttf"),
  [fonts.displayHeavy]: require("../../assets/fonts/Unbounded-ExtraBold.ttf"),
  [fonts.body]: require("../../assets/fonts/Figtree-Regular.ttf"),
  [fonts.bodyMedium]: require("../../assets/fonts/Figtree-Medium.ttf"),
  [fonts.bodySemi]: require("../../assets/fonts/Figtree-SemiBold.ttf"),
  [fonts.bodyBold]: require("../../assets/fonts/Figtree-Bold.ttf"),
};
