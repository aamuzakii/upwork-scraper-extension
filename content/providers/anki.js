// Anki-style spaced-repetition deck served from Supabase (public.anki_cards).
//
// Card content (front/back/extra) is filled in by hand from the Supabase table
// editor. This provider owns only the *scheduling*: it picks the card that is
// due, shows front -> back, offers Again/Hard/Good/Easy, and writes the next
// due date back.
//
// Schema: sql/anki-cards.sql creates the table; sql/anki-scheduling.sql adds the
// scheduling columns (state, step, due_at, interval_days, ease, reps, lapses)
// and the anon UPDATE policy grading needs; sql/anki-remove.sql adds removed_at
// for the Remove button. Run all three once, in that order.
//
// Scheduler: Anki's classic SM-2-ish model, trimmed to four grades.
//   new      -> learning, through the 1m/10m steps, then graduates to review
//   learning -> relearns on Again, backs up a step on Hard, advances on Good
//   review   -> Again lapses to relearn; Hard/Good/Easy multiply the interval
//               by HARD_INTERVAL_MULT / ease / ease*EASY_BONUS
//   relearn  -> back to review once it comes due and is passed
// `due_at` is the single source of truth; a card is due when it is null (never
// studied) or in the past. Everything else exists only to compute it.
//
// Fetching is lazy and per-advance: one small query for the earliest due card,
// and only if nothing is due, one more to find the soonest upcoming card so the
// sheet can say "next in 6m" instead of going blank. Grading is fire-and-forget
// from the overlay's point of view; this file never throws, because a throw
// would make the overlay disable the whole sheet (its deck switcher included).

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // Same project as the rest of the extension. Keep in sync with
  // config/supabase.js; content scripts load as classics and cannot import.
  const SUPABASE_URL = "https://gxilidqhjdtnsnvuxjse.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_brZJLfUERmGBgXyyrL_tzQ_XqBbtnMj";

  // Which cards to study. Must match the `deck` value of the rows in Supabase.
  const DECK = "Anki";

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
  ].join(",");

  // ---------- schedule constants (Anki defaults) ----------
  const LEARNING_STEPS_MIN = [1, 10]; // minutes
  const RELEARN_STEPS_MIN = [10]; // minutes
  const GRADUATING_INTERVAL_DAYS = 1;
  const EASY_INTERVAL_DAYS = 4;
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
        return learning(now, 1, easeIn);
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
      return review(now, interval * easeIn * EASY_BONUS, withEase(EASE_EASY)); // easy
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
    // good / easy: back to review at the remembered interval.
    return review(
      now,
      interval,
      gradeId === "easy" ? withEase(EASE_EASY) : easeIn
    );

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

  function headers(extra) {
    return {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      ...extra,
    };
  }

  async function selectCards({ dueOnly, now }) {
    const url = new URL("/rest/v1/anki_cards", SUPABASE_URL);
    url.searchParams.set("select", COLUMNS);
    url.searchParams.set("deck", `eq.${DECK}`);
    url.searchParams.set("removed_at", "is.null");
    if (dueOnly) {
      // null due_at = never studied, so also due.
      url.searchParams.set(
        "or",
        `(due_at.is.null,due_at.lte.${new Date(now).toISOString()})`
      );
    }
    url.searchParams.set("order", "due_at.asc.nullsfirst");
    url.searchParams.set("limit", "1");

    const response = await fetch(url, { headers: headers() });
    if (!response.ok) {
      // 404 = PostgREST's "no such table": the SQL has not been run yet.
      // 400 = most likely a column this query names does not exist yet.
      const hint =
        response.status === 404
          ? "table public.anki_cards missing — run sql/anki-cards.sql, sql/anki-scheduling.sql, then sql/anki-remove.sql"
          : response.status === 400
            ? "Supabase rejected the query — run sql/anki-scheduling.sql and sql/anki-remove.sql"
            : `Supabase returned ${response.status}`;
      throw new Error(hint);
    }
    return response.json();
  }

  async function patchCard(id, patch) {
    const url = new URL("/rest/v1/anki_cards", SUPABASE_URL);
    url.searchParams.set("id", `eq.${id}`);
    const response = await fetch(url, {
      method: "PATCH",
      headers: headers({
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify(patch),
    });
    if (!response.ok) {
      throw new Error(`PATCH anki_cards failed: ${response.status} ${await response.text()}`);
    }
  }

  // ---------- provider ----------

  function explainUnavailable(error) {
    return {
      prompt: "Deck unavailable",
      detail: `${error.message}. Fix the backend, then switch away and back — or reopen the sheet to retry.`,
      meta: `Anki · ${DECK} · error`,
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

  function toCard(row) {
    const now = Date.now();
    return {
      prompt: row.front,
      answer: row.back ?? "",
      detail: row.extra ?? "",
      meta: `Anki · ${DECK} · ${row.state ?? "new"}`,
      revealLabel: "Show answer",
      grades: gradeList(row),
      removable: true,
      // Carried so grade() can compute the next state without refetching.
      // Fields match the DB row so a mutation here is a mutation of the cache.
      row,
      _now: now,
    };
  }

  async function nextCard() {
    const now = Date.now();
    let due;
    try {
      due = await selectCards({ dueOnly: true, now });
    } catch (error) {
      console.warn("[anki] deck unavailable:", error.message);
      return explainUnavailable(error);
    }

    if (due.length > 0) return toCard(due[0]);

    // Nothing due. Find the soonest one so the sheet is informative, not blank.
    let upcoming;
    try {
      upcoming = await selectCards({ dueOnly: false, now });
    } catch (error) {
      console.warn("[anki] deck unavailable:", error.message);
      return explainUnavailable(error);
    }

    if (upcoming.length === 0) {
      return {
        prompt: "No cards",
        detail: `Deck "${DECK}" is empty. Add rows in Supabase (table anki_cards, deck = "${DECK}").`,
        meta: "Anki · empty",
      };
    }

    const nextAt = upcoming[0].due_at ? Date.parse(upcoming[0].due_at) : now;
    const wait = Math.max(0, nextAt - now);
    return {
      prompt: "All caught up",
      detail: `No cards due in "${DECK}". Next one in ${formatGap(wait)}.`,
      meta: `Anki · ${DECK} · done`,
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

    // Optimistic local update first, so an immediate re-render of the cache
    // would already see the card as not-due.
    Object.assign(row, patch);

    try {
      await patchCard(row.id, patch);
    } catch (error) {
      console.warn("[anki] grade write failed (card advanced locally only):", error.message);
    }
  }

  // Takes the card out of the deck for good. The row stays, flagged, so it can
  // be restored (see sql/anki-remove.sql). Unlike grade() this throws on
  // failure: the overlay waits for it and keeps the card up if it did not work.
  async function remove(card) {
    await patchCard(card.row.id, { removed_at: new Date().toISOString() });
  }

  overlay.registerProvider({
    id: "anki",
    title: `Anki · ${DECK}`,
    // Chinese deck, so the prompt needs a font stack that has CJK glyphs.
    style: {
      promptFont:
        "600 clamp(38px, 13vw, 76px)/1.15 'Noto Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Source Han Sans SC', 'Noto Sans CJK SC', system-ui, sans-serif",
      promptWeight: "600",
      promptLetterSpacing: "0.04em",
      answerFont:
        "600 clamp(18px, 5.2vw, 26px)/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif",
      answerLetterSpacing: "0.02em",
    },
    next: nextCard,
    grade,
    remove,
  });
})();
