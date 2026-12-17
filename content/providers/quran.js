// Quran: a plain reminder to read the Quran today.
//
// One line of text and two buttons:
//   - "Open Quran" opens the Quran app (Quran for Android) on the phone, or
//     quran.com on a computer. The app remembers where you stopped.
//   - "Later" moves on to the next card.
// After "Open Quran" the reminder rests until tomorrow, so Mix skips it.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const STORAGE_KEY = "productivityOverlayQuranOpened"; // local date, e.g. "2026-12-18"
  // Opens the app the way its icon does.
  const APP_INTENT =
    "intent:#Intent;action=android.intent.action.MAIN;" +
    "category=android.intent.category.LAUNCHER;package=com.quran.labs.androidquran;end";

  function today() {
    const date = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  async function openedToday() {
    try {
      return (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY] === today();
    } catch {
      return false;
    }
  }

  async function next() {
    if (await openedToday()) {
      return {
        prompt: "Quran: done for today",
        meta: "Quran",
        empty: true,
        upfront: true,
      };
    }
    return {
      prompt: "Don't forget to read the Quran today.",
      meta: "Quran",
      upfront: true,
      grades: [
        { id: "open", label: "Open Quran", tone: "good" },
        { id: "later", label: "Later", tone: "ok" },
      ],
    };
  }

  function grade(gradeId) {
    if (gradeId !== "open") return;
    // Runs inside the click, which browsers require to open an app or a tab.
    if (/Android/i.test(navigator.userAgent)) location.href = APP_INTENT;
    else window.open("https://quran.com", "_blank", "noopener");
    return chrome.storage.local.set({ [STORAGE_KEY]: today() });
  }

  overlay.registerProvider({
    id: "quran",
    title: "Quran",
    style: { promptFont: "600 24px/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif" },
    next,
    grade,
  });
})();
