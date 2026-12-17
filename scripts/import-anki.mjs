#!/usr/bin/env node
// Imports an Anki plain-text export into public.anki_cards.
//
// Usage:
//   SUPABASE_URL=... SUPABASE_SERVICE_KEY=... \
//     node scripts/import-anki.mjs cards.txt --deck "Chinese" [--replace]
//
// Get cards.txt from Anki: File > Export > "Notes in Plain Text" (*.txt).
// Do NOT export ".apkg": that format is a zip whose layout changed across Anki
// versions (collection.anki2 became a stale placeholder, then zstd+protobuf),
// and this importer has no business tracking that.
//
// Anki's text export is tab-separated: one note per line, fields in the note
// type's order, then a trailing tags column. Any newline inside a field is
// exported as the two characters "\n", which is unescaped here.
//
// The service key bypasses RLS, so this file must never be bundled into the
// extension. It is a local, one-off tool.

import { readFile } from "node:fs/promises";

const args = process.argv.slice(2);

function argValue(name, fallback = null) {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
}

const file = args.find((a) => !a.startsWith("--"));
const deck = argValue("--deck", "default");
const replace = args.includes("--replace");

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_KEY;

if (!file) {
  console.error("Usage: node scripts/import-anki.mjs <cards.txt> --deck <name> [--replace]");
  process.exit(1);
}
if (!supabaseUrl || !serviceKey) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_KEY in the environment.");
  process.exit(1);
}

// Anki writes "\n" for an in-field newline and "<br>" for HTML breaks.
function cleanField(value) {
  return value
    .replace(/\\n/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\u00a0/g, " ")
    .trim();
}

// Media lives in the field text as [sound:name.mp3] or <img src="name.png">.
// Media rendering is not built yet, so these references are stripped from the
// visible text and collected into the `media` column for later.
function extractMedia(value) {
  const names = [
    ...value.matchAll(/\[sound:([^\]]+)\]/g),
    ...value.matchAll(/<img[^>]*\bsrc=["']([^"']+)["']/gi),
  ].map((match) => match[1]);
  return [...new Set(names)];
}

function stripMedia(value) {
  return value
    .replace(/\[sound:[^\]]+\]/g, "")
    .replace(/<img[^>]*>/gi, "")
    // Anki stores rich text as HTML; keep it readable as plain text.
    .replace(/<\/?(?:div|p|span|b|i|u|font)\b[^>]*>/gi, "")
    .trim();
}

const raw = await readFile(file, "utf8");
const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);

// The first line may be a "#separator:" directive; Anki always emits tabs here.
const rows = [];
for (const line of lines) {
  if (line.startsWith("#")) continue;
  const columns = line.split("\t");
  const front = cleanField(columns[0] ?? "");
  if (!front) continue;

  const back = cleanField(columns[1] ?? "");
  const extra = cleanField(columns[2] ?? "");
  const tagsColumn = columns.at(-1) ?? "";
  const tags = tagsColumn.split(/\s+/).filter(Boolean);

  rows.push({
    deck,
    front: stripMedia(front),
    back: stripMedia(back) || null,
    extra: stripMedia(extra) || null,
    tags,
    media: [...extractMedia([front, back, extra].join(" "))],
  });
}

if (rows.length === 0) {
  console.error("No cards found. Is this an Anki 'Notes in Plain Text' export?");
  process.exit(1);
}

const mediaCount = rows.filter((row) => row.media.length > 0).length;
console.log(`Parsed ${rows.length} cards from ${file}`);
console.log(`  ${mediaCount} reference media (stored, not yet displayed)`);

const headers = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  "Content-Type": "application/json",
  Prefer: "return=minimal",
};

async function request(path, init) {
  const response = await fetch(new URL(path, supabaseUrl), { ...init, headers });
  if (!response.ok) {
    throw new Error(`${init.method ?? "GET"} ${path} failed: ${response.status} ${await response.text()}`);
  }
  return response;
}

if (replace) {
  // Scoped to this deck only, so a re-import cannot wipe another deck.
  await request(`/rest/v1/anki_cards?deck=eq.${encodeURIComponent(deck)}`, {
    method: "DELETE",
  });
  console.log(`Cleared existing cards in deck "${deck}"`);
}

// Insert in batches: a 6000-card deck in one POST is a large body and one
// all-or-nothing failure.
const BATCH = 500;
for (let i = 0; i < rows.length; i += BATCH) {
  const batch = rows.slice(i, i + BATCH);
  await request("/rest/v1/anki_cards", {
    method: "POST",
    body: JSON.stringify(batch),
  });
  console.log(`  inserted ${Math.min(i + BATCH, rows.length)}/${rows.length}`);
}

console.log(`Done. Deck "${deck}" now has ${rows.length} cards.`);
