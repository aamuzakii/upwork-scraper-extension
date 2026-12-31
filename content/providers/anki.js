// Anki-style spaced-repetition decks served from Supabase (public.anki_cards).
//
// One table holds every subject; the `deck` column says which. Each entry in
// CATEGORIES below becomes its own deck in the overlay, so a new subject is one
// entry there plus rows with that `deck` value.
//
// Card content (front/back/extra) is filled in by hand from the Supabase table
// editor. This provider owns only the *scheduling*: it picks the card that is
// due, shows front -> back, offers Again/Hard/Good/Easy, and writes the next
// due date back.
//
// Schema: sql/anki-cards.sql creates the table; sql/anki-scheduling.sql adds the
// scheduling columns (state, step, due_at, interval_days, ease, reps, lapses)
// and the anon UPDATE policy grading needs; sql/anki-remove.sql adds removed_at
// for the Remove button; sql/anki-categories.sql adds introduced_at;
// sql/anki-need-evaluate.sql adds need_evaluate for the "?" button. Run all five once,
// in that order.
//
// Scheduler: Anki's classic SM-2-ish model, trimmed to four grades.
//   new      -> Good goes straight to review; Again/Hard go to learning (10m)
//   learning -> Again and Hard repeat the step; Good goes to review
//   review   -> Again lapses to relearn; Hard/Good/Easy multiply the interval
//               by HARD_INTERVAL_MULT / ease / ease*EASY_BONUS
//   relearn  -> back to review once it comes due and is passed
// `due_at` is the single source of truth; a card is due when it is null (never
// studied) or in the past. Everything else exists only to compute it.
//
// Unlike Anki, this favours exploring over perfect recall, because a boring deck is
// a deck nobody opens. NEW_SHARE of the turns show a new card, picked at random, even
// when reviews are waiting; the other turns show the review that is most overdue. If
// one kind has run out, the other fills in. "Easy" means "I know this" and puts a card
// away for at least EASY_INTERVAL_DAYS. New cards stop at NEW_PER_DAY a day per
// category. When there is nothing at all, the sheet says when the next card is due.
// Grading is fire-and-forget from the overlay's point of view, but next() waits
// for the write, or it would fetch the card that was just graded again. next()
// never throws, because a throw would make the overlay disable the whole sheet.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const { request } = globalThis.productivityOverlaySupabase;

  const NEW_PER_DAY = 30; // per category
  const NEW_SHARE = 0.85; // of the turns; the rest are reviews

  const ANSWER_STYLE = {
    answerFont:
      "600 clamp(18px, 5.2vw, 26px)/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif",
    answerLetterSpacing: "0.02em",
  };

  const WORD_STYLE = {
    ...ANSWER_STYLE,
    promptFont:
      "600 clamp(26px, 7vw, 44px)/1.25 system-ui, -apple-system, 'Segoe UI', sans-serif",
    promptWeight: "600",
  };

  // `deck` must match the `deck` value of the rows in Supabase. Keep the "anki-"
  // prefix on the id: content/providers/mix.js finds the categories by it. A new
  // deck must also be allowed in sql/anki-add.sql.
  const CATEGORIES = [
    {
      // front = hanzi, back = pinyin, extra = meaning.
      id: "anki-chinese",
      deck: "Chinese",
      // The prompt needs a font stack that has CJK glyphs.
      style: {
        ...ANSWER_STYLE,
        promptFont:
          "600 clamp(38px, 13vw, 76px)/1.15 'Noto Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Source Han Sans SC', 'Noto Sans CJK SC', system-ui, sans-serif",
        promptWeight: "600",
        promptLetterSpacing: "0.04em",
      },
    },
    {
      // front = word or idiom, back = meaning, extra = the sentence it was in.
      id: "anki-english",
      deck: "English",
      style: WORD_STYLE,
    },
    {
      // Business and marketing terms for a solo SaaS founder or GTM engineer.
      id: "anki-saas",
      deck: "SaaS",
      style: WORD_STYLE,
    },
    {
      // Software engineering terms, met at work or in code.
      id: "anki-swe",
      deck: "SWE",
      style: WORD_STYLE,
    },
    {
      // Security terms for a web developer: attacks, defences and jargon.
      id: "anki-cybersecurity",
      deck: "Cybersecurity",
      style: WORD_STYLE,
    },
    {
      // Practical electricity at home, and the basics for IoT projects. The goal is in
      // docs/cards/electrical.md. Many fronts are whole questions, so smaller type.
      id: "anki-electrical",
      deck: "Electrical",
      style: {
        ...WORD_STYLE,
        promptFont:
          "600 clamp(20px, 5vw, 32px)/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif",
      },
    },
    {
      // Single Arabic words from the Quran. Never a whole verse: a card is one word,
      // its meaning, and notes (transliteration, root, surah:verse number).
      id: "anki-quranic",
      deck: "Quranic",
      style: {
        ...ANSWER_STYLE,
        promptFont:
          "500 clamp(34px, 10vw, 60px)/1.6 'Amiri', 'Noto Naskh Arabic', 'Scheherazade New', 'Geeza Pro', serif",
        promptWeight: "500",
      },
    },
  ];

  const COLUMNS = [
    "id",
    "front",
    "back",
    "extra",
    "media",
    "state",
    "step",
    "due_at",
    "interval_days",
    "ease",
    "reps",
    "lapses",
    "introduced_at",
  ].join(",");

  // ---------- schedule constants (Anki defaults, except the first intervals) ----------
  // One step, for Again and Hard only. Good on a new card skips it, so that a word the
  // user got right does not come back the same day.
  const LEARNING_STEPS_MIN = [10]; // minutes
  const RELEARN_STEPS_MIN = [10]; // minutes
  const GRADUATING_INTERVAL_DAYS = 3;
  const EASY_INTERVAL_DAYS = 30; // at least this, whatever the card's state
  const MIN_EASE = 1.3;
  const MAX_EASE = 3.0;
  const EASE_AGAIN = -0.2;
  const EASE_HARD = -0.15;
  const EASE_EASY = 0.15;
  const HARD_INTERVAL_MULT = 1.2;
  const EASY_BONUS = 1.3;

  const MINUTE = 60_000;
  const DAY = 24 * 60 * MINUTE;

  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));

  // ---------- pure scheduler ----------

  // Given a card's current scheduling state and a grade id, return its next
  // state. Pure: everything it needs is in `current`, and it returns absolute
  // timestamps so the caller only has to PATCH.
  function scheduleNext(current, gradeId, now) {
    const easeIn = clamp(current.ease ?? 2.5, MIN_EASE, MAX_EASE);
    const state = current.state ?? "new";
    const step = current.step ?? 0;
    const interval = Math.max(1, current.interval_days ?? 1);

    const withEase = (delta) => clamp(easeIn + delta, MIN_EASE, MAX_EASE);

    if (state === "new") {
      if (gradeId === "easy") {
        return review(now, EASY_INTERVAL_DAYS, withEase(EASE_EASY));
      }
      if (gradeId === "good") {
        return review(now, GRADUATING_INTERVAL_DAYS, easeIn);
      }
      // again / hard: both restart the learning steps from the first step.
      return learning(now, 0, gradeId === "again" ? withEase(EASE_AGAIN) : easeIn);
    }

    if (state === "learning") {
      if (gradeId === "again") return learning(now, 0, withEase(EASE_AGAIN));
      if (gradeId === "hard") {
        const back = Math.max(0, step - 1);
        return learning(now, back, withEase(EASE_HARD));
      }
      if (gradeId === "good") {
        const next = step + 1;
        if (next >= LEARNING_STEPS_MIN.length) {
          return review(now, GRADUATING_INTERVAL_DAYS, easeIn);
        }
        return learning(now, next, easeIn);
      }
      return review(now, EASY_INTERVAL_DAYS, withEase(EASE_EASY)); // easy
    }

    if (state === "review") {
      if (gradeId === "again") {
        const next = relearn(now, 0, withEase(EASE_AGAIN));
        next.lapse = true;
        next.intervalDays = interval; // remember the interval to restore
        return next;
      }
      if (gradeId === "hard") {
        return review(now, interval * HARD_INTERVAL_MULT, withEase(EASE_HARD));
      }
      if (gradeId === "good") {
        return review(now, interval * easeIn, easeIn);
      }
      return review(
        now,
        Math.max(EASY_INTERVAL_DAYS, interval * easeIn * EASY_BONUS),
        withEase(EASE_EASY)
      ); // easy
    }

    // relearn
    if (gradeId === "again" || gradeId === "hard") {
      const next = relearn(
        now,
        0,
        withEase(gradeId === "again" ? EASE_AGAIN : EASE_HARD)
      );
      next.intervalDays = interval;
      return next;
    }
    if (gradeId === "easy") {
      return review(now, Math.max(EASY_INTERVAL_DAYS, interval), withEase(EASE_EASY));
    }
    return review(now, interval, easeIn); // good: back to the remembered interval

    function learning(at, stepIndex, ease) {
      const minutes = LEARNING_STEPS_MIN[Math.min(stepIndex, LEARNING_STEPS_MIN.length - 1)];
      return {
        state: "learning",
        step: stepIndex,
        dueAt: at + minutes * MINUTE,
        intervalDays: 0,
        ease,
        lapse: false,
      };
    }

    function relearn(at, stepIndex, ease) {
      return {
        state: "relearn",
        step: stepIndex,
        dueAt: at + RELEARN_STEPS_MIN[stepIndex] * MINUTE,
        intervalDays: 0,
        ease,
        lapse: false,
      };
    }

    function review(at, days, ease) {
      return {
        state: "review",
        step: 0,
        dueAt: at + days * DAY,
        intervalDays: days,
        ease,
        lapse: false,
      };
    }
  }

  // ---------- formatting ----------

  // Human, Anki-ish: "1m", "10m", "3h", "5d", "2.1mo", "1.4y".
  function formatGap(ms) {
    if (ms < MINUTE) return "<1m";
    if (ms < 60 * MINUTE) return `${Math.round(ms / MINUTE)}m`;
    if (ms < DAY) return `${Math.round(ms / (60 * MINUTE))}h`;
    const days = ms / DAY;
    if (days < 30) return `${Math.round(days)}d`;
    if (days < 365) return `${(days / 30).toFixed(1)}mo`;
    return `${(days / 365).toFixed(1)}y`;
  }

  // ---------- supabase ----------

  // `filters` are PostgREST conditions, e.g. { due_at: "is.null" }.
  async function selectCards(deck, filters, { order, limit = 1, columns = COLUMNS }) {
    const params = { select: columns, deck: `eq.${deck}`, ...filters, limit: String(limit) };
    if (order) params.order = order;

    const response = await request("anki_cards", { params });
    if (!response.ok) {
      // 404 = PostgREST's "no such table": the SQL has not been run yet.
      // 400 = most likely a column this query names does not exist yet.
      const hint =
        response.status === 404
          ? "table public.anki_cards missing — run the sql/anki-*.sql files"
          : response.status === 400
            ? "Supabase rejected the query — run the sql/anki-*.sql files"
            : `Supabase returned ${response.status}`;
      throw new Error(hint);
    }
    return response.data;
  }

  async function patchCard(id, patch) {
    const response = await request("anki_cards", {
      method: "PATCH",
      params: { id: `eq.${id}` },
      body: patch,
    });
    if (!response.ok) {
      throw new Error(`PATCH anki_cards failed: ${response.status} ${JSON.stringify(response.data)}`);
    }
  }

  // Used by content/add-card.js. Throws an Error whose message can be shown.
  async function addCard({ deck, front, back, extra }) {
    // PostgREST reads commas and dots in a bare value literally for eq, so the
    // text can go in as it is.
    const existing = await selectCards(
      deck,
      { front: `eq.${front}` },
      { columns: "id,removed_at" }
    );
    if (existing.length > 0) {
      throw new Error(
        existing[0].removed_at
          ? "Failed: removed before"
          : "Failed: already added"
      );
    }

    const response = await request("anki_cards", {
      method: "POST",
      body: { deck, front, back, extra: extra || null },
    });
    if (response.ok) return;
    console.warn("[anki] add failed:", response.status, response.data);
    throw new Error(
      response.status === 401 || response.status === 403
        ? "Failed: not allowed (run sql/anki-add.sql)"
        : `Failed (${response.status})`
    );
  }

  // Changes the text of a card, not its schedule. Also used by content/add-card.js.
  async function updateCard(id, { front, back, extra }) {
    const response = await request("anki_cards", {
      method: "PATCH",
      params: { id: `eq.${id}` },
      body: { front, back, extra }, // JSON leaves out the undefined ones
    });
    if (response.ok) return;
    console.warn("[anki] edit failed:", response.status, response.data);
    throw new Error(`Failed (${response.status})`);
  }

  // content/add-card.js adds openEditForm to this.
  globalThis.productivityOverlayAnki = { categories: CATEGORIES, addCard, updateCard };

  // ---------- provider ----------

  // The last grade being written, if any. next() waits for it.
  let pendingWrite = Promise.resolve();

  function explainUnavailable(deck, error) {
    return {
      prompt: "Deck unavailable",
      detail: `${error.message}. Fix the backend, then switch away and back — or reopen the sheet to retry.`,
      meta: `${deck} · error`,
      empty: true,
    };
  }

  function gradeList(card) {
    const base = {
      state: card.state,
      step: card.step,
      interval_days: card.interval_days,
      ease: card.ease,
    };
    const now = Date.now();
    const preview = (id) => formatGap(scheduleNext(base, id, now).dueAt - now);

    return [
      { id: "again", label: "Again", tone: "bad", hint: preview("again") },
      { id: "hard", label: "Hard", tone: "ok", hint: preview("hard") },
      { id: "good", label: "Good", tone: "good", hint: preview("good") },
      { id: "easy", label: "Easy", tone: "great", hint: preview("easy") },
    ];
  }

  function toCard(deck, row) {
    const now = Date.now();
    return {
      prompt: row.front,
      answer: row.back ?? "",
      detail: row.extra ?? "",
      meta: `${deck} · ${row.state ?? "new"}`,
      revealLabel: "Show answer",
      grades: gradeList(row),
      removable: true,
      editable: true,
      flaggable: true,
      // Carried so grade() can compute the next state without refetching.
      // Fields match the DB row so a mutation here is a mutation of the cache.
      row,
      _now: now,
    };
  }

  async function nextCard(deck) {
    await pendingWrite;
    try {
      return await pickCard(deck);
    } catch (error) {
      console.warn(`[anki] ${deck} unavailable:`, error.message);
      return explainUnavailable(deck, error);
    }
  }

  async function pickCard(deck) {
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const active = { removed_at: "is.null", need_evaluate: "is.false" };

    const pickReview = async () => {
      const due = await selectCards(
        deck,
        { ...active, due_at: `lte.${nowIso}` },
        { order: "due_at.asc" }
      );
      return due[0];
    };

    let newLeft = false; // for the message below
    const pickNew = async () => {
      // Removed cards count too: they were still studied today.
      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);
      const [introduced, fresh] = await Promise.all([
        selectCards(
          deck,
          { introduced_at: `gte.${midnight.toISOString()}` },
          { limit: NEW_PER_DAY, columns: "id" }
        ),
        selectCards(deck, { ...active, due_at: "is.null" }, { limit: 1000, columns: "id" }),
      ]);
      newLeft = fresh.length > 0;
      if (!newLeft || introduced.length >= NEW_PER_DAY) return undefined;
      const { id } = fresh[Math.floor(Math.random() * fresh.length)];
      return (await selectCards(deck, { id: `eq.${id}` }, {}))[0];
    };

    const picks = Math.random() < NEW_SHARE ? [pickNew, pickReview] : [pickReview, pickNew];
    for (const pick of picks) {
      const row = await pick();
      if (row) return toCard(deck, row);
    }

    // Nothing now. Say when the next one is, so the sheet is not blank.
    const upcoming = await selectCards(
      deck,
      { ...active, due_at: `gt.${nowIso}` },
      { order: "due_at.asc" }
    );
    if (upcoming.length === 0 && !newLeft) {
      return {
        prompt: "No cards",
        detail: `"${deck}" is empty. Add rows in Supabase (table anki_cards, deck = "${deck}").`,
        meta: `${deck} · empty`,
        empty: true,
      };
    }

    const notes = [];
    if (upcoming.length > 0) {
      notes.push(`Next review in ${formatGap(Date.parse(upcoming[0].due_at) - now)}.`);
    }
    if (newLeft) {
      notes.push(`That was today's ${NEW_PER_DAY} new cards; more tomorrow.`);
    }
    return {
      prompt: "All caught up",
      detail: notes.join(" "),
      meta: `${deck} · done`,
      empty: true,
    };
  }

  // Called by the overlay with (gradeId, card). The overlay does not await this,
  // so failures only warn; the sheet has already moved on.
  async function grade(gradeId, card) {
    const row = card?.row;
    if (!row || row.id == null) return;

    const now = Date.now();
    const next = scheduleNext(
      {
        state: row.state,
        step: row.step,
        interval_days: row.interval_days,
        ease: row.ease,
      },
      gradeId,
      now
    );

    const patch = {
      state: next.state,
      step: next.step,
      due_at: new Date(next.dueAt).toISOString(),
      interval_days: next.intervalDays,
      ease: next.ease,
      reps: (row.reps ?? 0) + 1,
      lapses: (row.lapses ?? 0) + (next.lapse ? 1 : 0),
      last_reviewed_at: new Date(now).toISOString(),
    };
    if ((row.state ?? "new") === "new") {
      patch.introduced_at = patch.last_reviewed_at;
    }

    // Optimistic local update first, so an immediate re-render of the cache
    // would already see the card as not-due.
    Object.assign(row, patch);

    pendingWrite = patchCard(row.id, patch).catch((error) => {
      console.warn("[anki] grade write failed (card advanced locally only):", error.message);
    });
    await pendingWrite;
  }

  // Takes the card out of the deck for good. The row stays, flagged, so it can
  // be restored (see sql/anki-remove.sql). Unlike grade() this throws on
  // failure: the overlay waits for it and keeps the card up if it did not work.
  async function remove(card) {
    await patchCard(card.row.id, { removed_at: new Date().toISOString() });
  }

  // The user does not understand the card at all. It is not shown again until it has
  // been split, reworded or removed (see docs/cards/evaluate.md). Throws like remove().
  async function flag(card) {
    await patchCard(card.row.id, { need_evaluate: true });
  }

  // Opens the form of content/add-card.js, which saves.
  async function edit(card) {
    const changes = await globalThis.productivityOverlayAnki.openEditForm(card.row);
    if (!changes) return null;
    Object.assign(card.row, changes);
    const { front, back, extra } = card.row;
    return { prompt: front, answer: back ?? "", detail: extra ?? "" };
  }

  for (const { id, deck, style } of CATEGORIES) {
    overlay.registerProvider({
      id,
      title: deck,
      style,
      next: () => nextCard(deck),
      grade,
      remove,
      flag,
      edit,
    });
  }
})();
