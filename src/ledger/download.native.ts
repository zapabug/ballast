// LED-06 (Android): write each CSV to the cache and open the share sheet.
import { t } from "@/i18n";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export async function deliverFiles(files: { name: string; text: string }[]): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error(t().errors.sharingUnavailable);
  for (const f of files) {
    const file = new File(Paths.cache, f.name);
    if (file.exists) file.delete();
    file.create();
    file.write(f.text);
    await Sharing.shareAsync(file.uri, { mimeType: "text/csv", dialogTitle: f.name });
  }
}
