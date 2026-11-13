// LED-06 (web): download each CSV.
export async function deliverFiles(files: { name: string; text: string }[]): Promise<void> {
  for (const f of files) {
    const url = URL.createObjectURL(new Blob([f.text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
