// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { create, insert, search } from "@orama/orama";
import { oramaTokenizer } from "../dist/esm/orama.js";
import { banglaLunr } from "../dist/esm/lunr.js";
import { miniSearchOptions } from "../dist/esm/minisearch.js";
import { flexsearchOptions } from "../dist/esm/flexsearch.js";
import { fts5CreateTable, fts5Index, fts5Query } from "../dist/esm/sqlite.js";

const emitWarning = process.emitWarning.bind(process);
process.emitWarning = (warning, ...args) => {
  const text = typeof warning === "string" ? warning : warning?.message ?? "";
  if (text.includes("SQLite is an experimental")) return;
  return emitWarning(warning, ...args);
};

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));

function pkgVersion(name) {
  const path = join(here, "../node_modules", name, "package.json");
  return JSON.parse(readFileSync(path, "utf8")).version;
}

export function loadCorpus() {
  const path = join(here, "../test/corpus.json");
  return JSON.parse(readFileSync(path, "utf8"));
}

export function macroScores(queries, byId) {
  let recall = 0;
  let precision = 0;
  const n = queries.length;
  for (const query of queries) {
    const got = new Set(byId[query.id] ?? []);
    const relevant = new Set(query.relevant);
    let tp = 0;
    for (const id of relevant) if (got.has(id)) tp += 1;
    recall += relevant.size === 0 ? 1 : tp / relevant.size;
    precision += got.size === 0 ? 0 : tp / got.size;
  }
  return {
    recall: n === 0 ? 0 : recall / n,
    precision: n === 0 ? 0 : precision / n,
  };
}

/**
 * Index the shared corpus with each engine's default setup and with the
 * Bangla adapter. Lunr's default is measured before the adapter replaces
 * `lunr.tokenizer`, and the previous tokenizer is put back afterwards.
 */
export async function evaluate(corpus = loadCorpus()) {
  const docs = corpus.docs;
  const queries = corpus.queries;
  const engines = {};

  engines.orama = {
    label: "Orama",
    version: pkgVersion("@orama/orama"),
    default: await runOrama(docs, queries, false),
    adapter: await runOrama(docs, queries, true),
  };

  const lunr = loadLunr();
  const savedTokenizer = lunr.tokenizer;
  try {
    engines.lunr = {
      label: "Lunr",
      version: pkgVersion("lunr"),
      default: runLunr(lunr, docs, queries, false),
      adapter: runLunr(lunr, docs, queries, true),
    };
  } finally {
    lunr.tokenizer = savedTokenizer;
  }

  engines.minisearch = {
    label: "MiniSearch",
    version: pkgVersion("minisearch"),
    default: await runMini(docs, queries, false),
    adapter: await runMini(docs, queries, true),
  };

  engines.flexsearch = {
    label: "FlexSearch",
    version: pkgVersion("flexsearch"),
    default: await runFlex(docs, queries, false),
    adapter: await runFlex(docs, queries, true),
  };

  const sqliteRuns = await openSqlite();
  if (sqliteRuns.length === 0) {
    throw new Error("Need better-sqlite3 or node:sqlite to evaluate FTS5");
  }
  const primary = sqliteRuns[0];
  engines.sqlite = {
    label: "SQLite FTS5",
    version: primary.version,
    driver: primary.name,
    default: runSqlite(primary, docs, queries, false),
    adapter: runSqlite(primary, docs, queries, true),
    extra: sqliteRuns.slice(1).map((extra) => ({
      driver: extra.name,
      version: extra.version,
      default: runSqlite(extra, docs, queries, false),
      adapter: runSqlite(extra, docs, queries, true),
    })),
  };
  for (const handle of sqliteRuns) handle.close();

  return { docs: docs.length, queries, engines };
}

async function runOrama(docs, queries, adapt) {
  const db = await create({
    schema: { text: "string" },
    ...(adapt ? { components: { tokenizer: oramaTokenizer() } } : {}),
  });
  for (const doc of docs) {
    await insert(db, { id: doc.id, text: doc.text });
  }
  const out = {};
  for (const query of queries) {
    const result = await search(db, { term: query.text });
    const hits = result.hits ?? [];
    out[query.id] = hits.map((hit) => hit.id ?? hit.document?.id).filter(Boolean);
  }
  return out;
}

function loadLunr() {
  const mod = require("lunr");
  return typeof mod === "function" ? mod : mod.default;
}

function runLunr(lunr, docs, queries, adapt) {
  const index = lunr(function () {
    if (adapt) this.use(banglaLunr(lunr));
    this.ref("id");
    this.field("text");
    for (const doc of docs) this.add(doc);
  });
  const out = {};
  for (const query of queries) {
    try {
      const hits = index.search(query.text);
      out[query.id] = hits.map((hit) => hit.ref);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`lunr ${adapt ? "adapter" : "default"} query ${query.id}: ${message}`);
    }
  }
  return out;
}

async function runMini(docs, queries, adapt) {
  const mod = await import("minisearch");
  const MiniSearch = mod.default ?? mod;
  const mini = new MiniSearch({
    fields: ["text"],
    storeFields: ["id"],
    ...(adapt ? miniSearchOptions() : {}),
  });
  mini.addAll(docs);
  const out = {};
  for (const query of queries) {
    const hits = mini.search(query.text);
    out[query.id] = hits.map((hit) => hit.id);
  }
  return out;
}

async function runFlex(docs, queries, adapt) {
  const mod = await import("flexsearch");
  const root = mod.default ?? mod;
  const Index = root.Index ?? mod.Index;
  if (typeof Index !== "function") {
    throw new Error(`FlexSearch Index missing (exports: ${Object.keys(root).join(", ")})`);
  }
  const index = new Index(adapt ? flexsearchOptions() : {});
  for (const doc of docs) index.add(doc.id, doc.text);
  const out = {};
  for (const query of queries) {
    out[query.id] = flexIds(index.search(query.text));
  }
  return out;
}

function flexIds(result) {
  if (!Array.isArray(result)) return [];
  return result.map((item) => {
    if (item && typeof item === "object") return String(item.id ?? item.doc ?? "");
    return String(item);
  }).filter((id) => id.length > 0);
}

async function openSqlite() {
  const handles = [];
  try {
    const Better = require("better-sqlite3");
    const db = new Better(":memory:");
    handles.push(wrapSqlite("better-sqlite3", db, () => db.close()));
  } catch {
    // The native addon is optional when node:sqlite is present.
  }
  try {
    const sqlite = await import("node:sqlite");
    const db = new sqlite.DatabaseSync(":memory:");
    handles.push(wrapSqlite("node:sqlite", db, () => db.close()));
  } catch {
    // node:sqlite is absent on Node 20.
  }
  return handles;
}

function wrapSqlite(name, db, close) {
  const version = db.prepare("select sqlite_version() as v").get().v;
  return {
    name,
    version,
    exec(sql) {
      db.exec(sql);
    },
    prepare(sql) {
      return db.prepare(sql);
    },
    close,
  };
}

function runSqlite(db, docs, queries, adapt) {
  const table = adapt ? "docs_fts" : "docs_default";
  if (adapt) db.exec(fts5CreateTable(table));
  else db.exec(`CREATE VIRTUAL TABLE ${table} USING fts5(doc_id UNINDEXED, body)`);
  const insertSql = adapt
    ? `INSERT INTO ${table} (doc_id, tokens) VALUES (?, ?)`
    : `INSERT INTO ${table} (doc_id, body) VALUES (?, ?)`;
  const insert = db.prepare(insertSql);
  for (const doc of docs) {
    insert.run(doc.id, adapt ? fts5Index(doc.text) : doc.text);
  }
  const select = db.prepare(`SELECT doc_id FROM ${table} WHERE ${table} MATCH ?`);
  const out = {};
  for (const query of queries) {
    const match = adapt ? fts5Query(query.text) : query.text;
    if (!match) {
      out[query.id] = [];
      continue;
    }
    try {
      out[query.id] = select.all(match).map((row) => row.doc_id);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`FTS5 ${adapt ? "adapter" : "default"} query ${query.id}: ${message}`);
    }
  }
  return out;
}
