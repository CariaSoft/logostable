import fs from "node:fs";
import path from "node:path";

const localesDir = path.resolve("locales");
const outDir = path.resolve("src/locales");
fs.mkdirSync(outDir, { recursive: true });

function parsePo(content) {
  const map = Object.create(null);
  let currentMsgid = null;
  let mode = null;

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    if (line.startsWith("msgid ")) {
      currentMsgid = JSON.parse(line.slice(6));
      mode = "id";
    } else if (line.startsWith("msgstr ")) {
      const val = JSON.parse(line.slice(7));
      if (currentMsgid) map[currentMsgid] = val;
      mode = "str";
    } else if (line.startsWith('"')) {
      const part = JSON.parse(line);
      if (mode === "id") currentMsgid = (currentMsgid ?? "") + part;
      if (mode === "str" && currentMsgid) {
        map[currentMsgid] = (map[currentMsgid] ?? "") + part;
      }
    }
  }
  return map;
}

for (const file of fs.readdirSync(localesDir)) {
  if (!file.endsWith(".po")) continue;
  const lang = file.replace(/\.po$/, "");
  const parsed = parsePo(fs.readFileSync(path.join(localesDir, file), "utf8"));
  fs.writeFileSync(
    path.join(outDir, `${lang}.json`),
    JSON.stringify(parsed, null, 2),
  );
}
