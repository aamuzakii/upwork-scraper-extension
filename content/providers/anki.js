// Anki deck served from Supabase (public.anki_cards).
//
// Cards are imported by scripts/import-anki.mjs; this file only reads them.
// The table and its RLS policy are in sql/anki-cards.sql.
//
// This is a "bring your own deck" provider: point `DECK` at whatever deck name
// the importer wrote, and the card shows front -> back -> extra. The overlay
// takes care of scheduling, reveal and the deck switcher.
//
// Fetching happens lazily, on the first card the overlay asks for, so visiting
// a page does not cost a request unless the sheet actually opens. The result is
// cached per page: with bursts at most every 5 minutes, that is a handful of
// requests an hour.
//
// This deck needs external setup (run sql/anki-cards.sql, import a deck), so it
// is the one deck that can legitimately be unavailable. It therefore never
// throws: a failed load becomes an explanatory card, and the next burst retries.
// A throw here would take the whole overlay down with it, because the overlay's
// error path disables the sheet and the deck switcher lives inside it.
//
// CORS note: a content script's fetch is bound by the page's CORS rules, so
// this relies on Supabase sending permissive CORS headers (it does). If that
// ever changes, the request has to move into service-worker.js, which is exempt
// from the page's policy.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // Same project as the rest of the extension. Keep in sync with
  // config/supabase.js; content scripts load as classics and cannot import.
  const SUPABASE_URL = "https://gxilidqhjdtnsnvuxjse.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_brZJLfUERmGBgXyyrL_tzQ_XqBbtnMj";

  // Which imported deck to study. Must match the --deck used by the importer.
  const DECK = "HSK 4";

  // Refetch after this long, so a re-import shows up without a hard reload.
  const CACHE_MS = 10 * 60_000;

  let cards = null;
  let fetchedAt = 0;
  let inFlight = null;

  async function fetchCards() {
    const url = new URL("/rest/v1/anki_cards", SUPABASE_URL);
    url.searchParams.set("select", "front,back,extra,media");
    url.searchParams.set("deck", `eq.${DECK}`);

    const response = await fetch(url, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      },
    });

    if (!response.ok) {
      // 404 is PostgREST's "no such table": the SQL in sql/anki-cards.sql has
      // not been run against this project. Say so, because the bare status
      // ("Supabase returned 404") sends people looking for a typo in the URL.
      const hint =
        response.status === 404
          ? `table public.anki_cards missing — run sql/anki-cards.sql in Supabase`
          : `Supabase returned ${response.status}`;
      throw new Error(hint);
    }

    return response.json();
  }

  // One request at a time, even if several tabs' sheets open together.
  function loadCards() {
    const fresh = cards && Date.now() - fetchedAt < CACHE_MS;
    if (fresh) return Promise.resolve(cards);
    if (inFlight) return inFlight;

    inFlight = fetchCards()
      .then((rows) => {
        cards = shuffle(rows);
        fetchedAt = Date.now();
        // A later burst will reshuffle; start a new pass from the top now.
        cursor = 0;
        return cards;
      })
      .finally(() => {
        inFlight = null;
      });

    return inFlight;
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  let cursor = 0;

  async function nextCard() {
    let rows;
    try {
      rows = await loadCards();
    } catch (error) {
      // Never throw: the overlay's error path disables the whole sheet, which
      // would also hide the deck switcher. Show the problem as a card instead,
      // and let the next burst retry the load (the failed attempt is not cached).
      console.warn("[anki] deck unavailable:", error.message);
      return {
        prompt: "Deck unavailable",
        detail: `${error.message}. Fix the backend, then switch away and back — or reopen the sheet to retry.`,
        meta: `Anki · ${DECK} · error`,
      };
    }

    if (rows.length === 0) {
      return {
        prompt: "No cards",
        detail: `Nothing in deck "${DECK}". Import one with scripts/import-anki.mjs.`,
        meta: "Anki · empty",
      };
    }

    // Walk the shuffled list, reshuffling when it runs out.
    if (cursor >= rows.length) {
      cards = shuffle(rows);
      cursor = 0;
    }

    const card = rows[cursor];
    cursor += 1;

    return {
      prompt: card.front,
      answer: card.back ?? "",
      detail: card.extra ?? "",
      meta: `Anki · ${cursor}/${rows.length}`,
      revealLabel: "Show answer",
      nextLabel: "Next card",
      // When media rendering lands, `card.media` (an array of Anki filenames,
      // e.g. ["foo.mp3"]) is what the card should resolve through the Storage
      // bucket. It is carried through here already so the engine change is
      // confined to the overlay, not this file.
    };
  }

  overlay.registerProvider({
    id: "anki",
    title: `Anki · ${DECK}`,
    // Uncomment for a Chinese deck; CJK needs a font stack that has the glyphs.
    // style: {
    //   promptFont:
    //     "600 clamp(38px, 13vw, 76px)/1.15 'Noto Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif",
    //   promptLetterSpacing: "0.04em",
    // },
    next: nextCard,
  });
})();
