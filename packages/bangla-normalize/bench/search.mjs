// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import { evaluate, macroScores } from "./run.mjs";

const report = await evaluate();
const all = report.queries;
const bengali = all.filter((query) => query.script === "bn");
const english = all.filter((query) => query.script === "en");

const digits = all.filter((query) => query.script === "digit");
console.log(
  `Corpus: ${report.docs} documents, ${all.length} queries (${bengali.length} Bengali, ${english.length} English, ${digits.length} ASCII digit).`,
);
console.log(`Node ${process.versions.node}. ${new Date().toISOString().slice(0, 10)}.`);
console.log("");

const header = [
  "Engine",
  "Config",
  "Recall",
  "Precision",
  "Bengali recall",
  "Bengali precision",
  "English recall",
  "English precision",
];
const rows = [header, header.map(() => "---")];

for (const engine of Object.values(report.engines)) {
  const version = engine.version ? ` ${engine.version}` : "";
  const name = `${engine.label}${version}`;
  for (const config of ["default", "adapter"]) {
    const byId = engine[config];
    const full = macroScores(all, byId);
    const bn = macroScores(bengali, byId);
    const en = macroScores(english, byId);
    rows.push([
      name,
      config === "adapter" ? "bangla-normalize" : "default",
      fmt(full.recall),
      fmt(full.precision),
      fmt(bn.recall),
      fmt(bn.precision),
      fmt(en.recall),
      fmt(en.precision),
    ]);
  }
}

const widths = header.map((_, index) => Math.max(...rows.map((row) => row[index].length)));
for (const row of rows) {
  console.log(`| ${row.map((cell, index) => cell.padEnd(widths[index])).join(" | ")} |`);
}

console.log("");
const sqlite = report.engines.sqlite;
if (sqlite.extra?.length) {
  for (const extra of sqlite.extra) {
    const adapter = macroScores(all, extra.adapter);
    const primary = macroScores(all, sqlite.adapter);
    const same =
      adapter.recall === primary.recall && adapter.precision === primary.precision;
    console.log(
      `${extra.driver} (SQLite ${extra.version}) adapter recall ${fmt(adapter.recall)} precision ${fmt(adapter.precision)}${same ? ", same as the primary driver" : ""}.`,
    );
  }
}

const misses = [];
for (const engine of Object.values(report.engines)) {
  for (const query of all) {
    const got = [...new Set(engine.adapter[query.id] ?? [])].sort();
    const want = [...query.relevant].sort();
    if (got.join("\n") !== want.join("\n")) {
      misses.push(`${engine.label} ${query.id}: got [${got.join(", ")}] want [${want.join(", ")}]`);
    }
  }
}
if (misses.length) {
  console.log("");
  console.log("Adapter mismatches:");
  for (const line of misses) console.log(`- ${line}`);
}

function fmt(value) {
  return value.toFixed(2);
}
