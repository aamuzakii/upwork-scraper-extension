// Talks to Supabase for the overlay, through the background script.
//
// A content script must not fetch Supabase itself: in Firefox such a request has
// to obey the page's own Content-Security-Policy, and Facebook, Instagram and
// LinkedIn forbid connections to other servers. Chrome does not apply that rule,
// so it only breaks in Firefox. service-worker.js does the fetch instead.

(() => {
  // Resolves to { ok, status, data }; throws only if there was no answer at all.
  async function request(table, { method = "GET", params = {}, body } = {}) {
    const reply = await chrome.runtime.sendMessage({
      type: "supabase-request",
      table,
      method,
      params,
      body,
    });
    if (!reply) throw new Error("The extension did not answer; reload this page");
    if (reply.error) throw new Error(reply.error);
    return reply;
  }

  globalThis.productivityOverlaySupabase = { request };
})();
