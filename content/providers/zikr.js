// Zikr: a plain reminder for the morning and evening zikr.
//
// Shows only in its time of day (see SESSIONS), with two buttons:
//   - "Done" marks this session as done, so it rests until the next one.
//   - "Later" moves on to the next card.
// Outside both times, or once done, the deck has nothing to show, so Mix skips it.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const STORAGE_KEY = "productivityOverlayZikrDone"; // e.g. "2026-12-18 morning"
  // Hours on the local clock: from `from` up to, not including, `to`.
  const SESSIONS = [
    { id: "morning", from: 4, to: 12 },
    { id: "evening", from: 15, to: 24 },
  ];

  function currentSession() {
    const now = new Date();
    const session = SESSIONS.find((s) => now.getHours() >= s.from && now.getHours() < s.to);
    if (!session) return null;
    const pad = (n) => String(n).padStart(2, "0");
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    return { ...session, key: `${date} ${session.id}` };
  }

  async function isDone(session) {
    try {
      return (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY] === session.key;
    } catch {
      return false;
    }
  }

  async function next() {
    const session = currentSession();
    if (!session || (await isDone(session))) {
      return { prompt: "Zikr: nothing due now", meta: "Zikr", empty: true, upfront: true };
    }
    return {
      prompt: `Don't forget your ${session.id} zikr.`,
      meta: "Zikr",
      upfront: true,
      session: session.key,
      grades: [
        { id: "done", label: "Done", tone: "good" },
        { id: "later", label: "Later", tone: "ok" },
      ],
    };
  }

  function grade(gradeId, card) {
    if (gradeId !== "done") return;
    return chrome.storage.local.set({ [STORAGE_KEY]: card.session });
  }

  overlay.registerProvider({
    id: "zikr",
    title: "Zikr",
    style: { promptFont: "600 24px/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif" },
    next,
    grade,
  });
})();
