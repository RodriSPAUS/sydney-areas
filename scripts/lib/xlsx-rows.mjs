/**
 * Rows of one worksheet from a large .xlsx, read as a stream through `unzip`.
 * exceljs either loads the whole workbook or needs its parts in a set order;
 * the CSA file (370,000 rows) suits neither.
 */
import { spawn, spawnSync } from "node:child_process";

const ENTITY = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const text = (xml) =>
  xml
    .replace(/<rPh[\s\S]*?<\/rPh>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
      hex
        ? String.fromCodePoint(parseInt(hex, 16))
        : dec
          ? String.fromCodePoint(Number(dec))
          : (ENTITY[name] ?? all),
    );

/** CSA's exporter prefixes every tag (<ns0:row>); Excel's does not. */
const plain = (xml) => xml.replace(/<(\/?)\w+:/g, "<$1");

function part(path, entry) {
  const run = spawnSync("unzip", ["-p", path, entry], { encoding: "utf8", maxBuffer: 1 << 29 });
  if (run.status !== 0) throw new Error(`Cannot read ${entry} from ${path}`);
  return plain(run.stdout);
}

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

function columnIndex(ref) {
  let n = 0;
  for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

/** Yields each row as an array of strings and numbers; empty cells are undefined. */
export async function* sheetRows(path, sheetName) {
  const sheets = part(path, "xl/workbook.xml").match(/<sheet\s[^>]*>/g) ?? [];
  const sheet = sheets.find((tag) => text(attr(tag, "name") ?? "") === sheetName);
  if (!sheet) throw new Error(`No sheet "${sheetName}" in ${path}`);
  const rels = part(path, "xl/_rels/workbook.xml.rels").match(/<Relationship\s[^>]*>/g) ?? [];
  const target = attr(rels.find((tag) => attr(tag, "Id") === attr(sheet, "r:id")) ?? "", "Target");
  if (!target) throw new Error(`Sheet "${sheetName}" has no file in ${path}`);
  const strings = (
    part(path, "xl/sharedStrings.xml").match(/<si>[\s\S]*?<\/si>|<si\/>/g) ?? []
  ).map(text);

  const child = spawn(
    "unzip",
    ["-p", path, target.startsWith("/") ? target.slice(1) : `xl/${target}`],
    {
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  const closed = new Promise((resolve) => child.on("close", resolve));
  child.stdout.setEncoding("utf8");
  let buf = "";
  for await (const chunk of child.stdout) {
    buf += chunk;
    const end =
      buf.lastIndexOf(":row>") > buf.lastIndexOf("</row>")
        ? buf.lastIndexOf(":row>") + 5
        : buf.lastIndexOf("</row>") + 6;
    if (end < 6) continue;
    for (const [, body] of plain(buf.slice(0, end)).matchAll(
      /<row\b[^>]*?(?<!\/)>([\s\S]*?)<\/row>/g,
    )) {
      const row = [];
      for (const [, tag, inner] of body.matchAll(/<c\b([^>]*?)(?<!\/)>([\s\S]*?)<\/c>/g)) {
        const type = attr(tag, "t");
        const raw = inner.match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1];
        const at = columnIndex(attr(tag, "r"));
        if (type === "inlineStr") row[at] = text(inner);
        else if (raw === undefined) continue;
        else if (type === "s") row[at] = strings[Number(raw)];
        else row[at] = type === "str" ? text(raw) : Number(raw);
      }
      yield row;
    }
    buf = buf.slice(end);
  }
  if ((await closed) !== 0) throw new Error(`unzip failed on ${path}`);
}
