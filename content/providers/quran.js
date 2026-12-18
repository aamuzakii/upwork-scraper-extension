// Quran: a plain reminder to read the Quran.
//
// One line of text and two buttons:
//   - "Open Quran" opens the Quran app (Quran for Android) on the phone, or
//     quran.com on a computer. The app remembers where you stopped. The card
//     stays, with the button still there.
//   - "Later" moves on to the next card.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // Opens the app the way its icon does.
  const APP_INTENT =
    "intent:#Intent;action=android.intent.action.MAIN;" +
    "category=android.intent.category.LAUNCHER;package=com.quran.labs.androidquran;end";

  function next() {
    return {
      prompt: "Don't forget to read the Quran today.",
      meta: "Quran",
      upfront: true,
      grades: [
        { id: "open", label: "Open Quran", tone: "good", stay: true },
        { id: "later", label: "Later", tone: "ok" },
      ],
    };
  }

  function grade(gradeId) {
    if (gradeId !== "open") return;
    // Runs inside the click, which browsers require to open an app or a tab.
    if (/Android/i.test(navigator.userAgent)) location.href = APP_INTENT;
    else window.open("https://quran.com", "_blank", "noopener");
  }

  overlay.registerProvider({
    id: "quran",
    title: "Quran",
    style: { promptFont: "600 24px/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif" },
    next,
    grade,
  });
})();
