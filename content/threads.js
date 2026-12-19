// Threads: 10 minutes a day, shared by every device.
//
// - The extension_flags row threads_access = true opens Threads with no limit.
// - Otherwise Threads gets 10 minutes a day in total, counted in Supabase by
//   threads_usage_today() (sql/threads-daily-limit.sql), so the phone and the
//   computer share them. Only time with a Threads tab on screen counts.
// - Once they are used up, or if Supabase cannot be reached, the page becomes the
//   full-page flashcard, like the Facebook and Instagram feeds.
//
// Supabase is reached through the background script (content/supabase-request.js),
// because Firefox applies Threads' own Content-Security-Policy to content scripts.

(() => {
  const HIDDEN_STYLE_ID = "upwork-spider-threads-blocked";
  const TICK_MS = 15_000; // how often to check whether the tab is on screen
  const REPORT_SECONDS = 30; // send the time used in steps of this size

  let timer = null;
  let replaced = false;

  // Hide the page until the check is done, so no feed shows meanwhile.
  function hide() {
    if (document.getElementById(HIDDEN_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = HIDDEN_STYLE_ID;
    style.textContent = "html { display: none !important; }";
    (document.head || document.documentElement).appendChild(style);
  }

  function show() {
    document.getElementById(HIDDEN_STYLE_ID)?.remove();
  }

  // The full-page flashcard. content/focus-page.js loads after this script, at
  // document_idle, so wait for it.
  function replaceWithCard() {
    if (replaced) return;
    replaced = true;
    clearInterval(timer);
    document.documentElement.innerHTML = "";
    const paint = () => {
      const page = globalThis.productivityOverlayFocusPage;
      if (!page) return false;
      page.show({ links: [] });
      return true;
    };
    if (paint()) return;
    let tries = 0;
    const retry = setInterval(() => {
      if (paint() || tries++ >= 40) clearInterval(retry);
    }, 250);
  }

  async function request(table, options) {
    const response = await globalThis.productivityOverlaySupabase.request(table, options);
    if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
    return response.data;
  }

  async function isUnlimited() {
    const rows = await request("extension_flags", {
      params: { select: "enabled", key: "eq.threads_access", limit: "1" },
    });
    return rows[0]?.enabled === true;
  }

  // Adds the seconds to today's total and says whether the 10 minutes are gone.
  async function useSeconds(seconds) {
    const usage = await request("rpc/threads_usage_today", {
      method: "POST",
      body: { p_add_seconds: seconds },
    });
    return usage.is_already_10_minutes_today === true;
  }

  function startCounting() {
    let pending = 0;
    timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      pending += TICK_MS / 1000;
      if (pending < REPORT_SECONDS) return;
      const seconds = pending;
      pending = 0;
      try {
        if (await useSeconds(seconds)) replaceWithCard();
      } catch (error) {
        console.error("[Threads] Could not count the time; closing Threads.", error);
        replaceWithCard();
      }
    }, TICK_MS);
  }

  async function start() {
    hide();
    try {
      if (await isUnlimited()) {
        show();
        return;
      }
      if (await useSeconds(0)) {
        replaceWithCard();
        return;
      }
      show();
      startCounting();
    } catch (error) {
      console.error("[Threads] Access check failed; keeping Threads closed.", error);
      replaceWithCard();
    }
  }

  start();
})();
