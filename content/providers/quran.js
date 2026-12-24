// Quran: a plain reminder to read the Quran.
//
// One line of text, a counter for the pages read today (sql/quran-pages.sql; it starts
// at 0 every day and is shared by all devices), and two buttons:
//   - "Open Quran" opens the Quran app's Play Store page on the phone, with its
//     big "Open" button, or quran.com on a computer. The card stays, with the
//     button still there.
//   - "Later" moves on to the next card.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // The released Quran app (Quran for Android, v3.6.5) accepts no link from a
  // browser: Android only lets a browser open activities marked BROWSABLE, and its
  // only one imports backup files. The Play Store does accept links, and its page
  // for the app has an "Open" button. Clumsy, but it works.
  const PLAY_STORE_PAGE = "market://details?id=com.quran.labs.androidquran";

  const { request } = globalThis.productivityOverlaySupabase;

  // Adds `change` (1, -1, or 0 to only ask) and gives today's number of pages.
  async function pagesToday(change) {
    const response = await request("rpc/quran_pages_today", {
      method: "POST",
      body: { p_change: change },
    });
    if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
    return response.data;
  }

  function next() {
    return {
      prompt: "Don't forget to read the Quran today.",
      meta: "Quran",
      upfront: true,
      counter: { change: pagesToday, unit: "pages today" },
      grades: [
        { id: "open", label: "Open Quran", tone: "good", stay: true },
        { id: "later", label: "Later", tone: "ok" },
      ],
    };
  }

  function grade(gradeId) {
    if (gradeId !== "open") return;
    // Runs inside the click, which browsers require to open an app or a tab.
    if (/Android/i.test(navigator.userAgent)) location.href = PLAY_STORE_PAGE;
    else window.open("https://quran.com", "_blank", "noopener");
  }

  overlay.registerProvider({
    id: "quran",
    title: "Quran",
    style: { promptFont: "600 clamp(17px, 4.6vw, 24px)/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif" },
    next,
    grade,
  });
})();
