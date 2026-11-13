// HR-01 / M1-EC7 source check: no logging of seed-like values, no network calls of our own,
// no analytics (HR-07). Exits 1 on a finding. Heuristic: it reads the source, it can't prove intent.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "../src");
const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(n)) files.push(p);
  }
};
walk(root);

const rules = [
  { re: /console\.\w+\([^)]*(mnemonic|seed|words|pin|secret)/i, why: "logs a seed-like value" },
  { re: /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/, why: "network call of our own (ARC-05)" },
  { re: /analytics|sentry|amplitude|mixpanel|segment\.io|posthog/i, why: "telemetry (HR-07)" },
];

let bad = 0;
for (const f of files) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (line.trim().startsWith("//")) return;
    for (const r of rules) if (r.re.test(line)) {
      bad++;
      console.log(`${f.replace(root, "src")}:${i + 1}: ${r.why}\n  ${line.trim()}`);
    }
  });
}
console.log(bad ? `${bad} finding(s)` : `seed/network check: ${files.length} files clean`);
process.exit(bad ? 1 : 0);
