// Talks to Supabase for the overlay, through the background script.
//
// A content script must not fetch Supabase itself: in Firefox such a request has
// to obey the page's own Content-Security-Policy, and Facebook, Instagram and
// LinkedIn forbid connections to other servers. Chrome does not apply that rule,
// so it only breaks in Firefox. service-worker.js does the fetch instead.

(() => {
  // Chrome can fail to deliver a message while the background script is still
  // starting up, so these errors are worth a retry. "Not delivered" is always safe
  // to retry. A closed channel may come after the request already ran, so only a
  // read is retried then, or a new card could be added twice.
  const RETRY_DELAYS_MS = [300, 1000, 2500];
  const NOT_DELIVERED = /Receiving end does not exist/i;
  const CHANNEL_CLOSED = /message channel closed/i;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function send(message) {
    for (let attempt = 0; ; attempt++) {
      // Gone after the extension is reloaded or updated: this page still runs the
      // old copy, and only a page reload brings in the new one.
      if (!chrome.runtime?.id) {
        throw new Error("The extension was reloaded; reload this page");
      }
      try {
        return await chrome.runtime.sendMessage(message);
      } catch (error) {
        const transient =
          NOT_DELIVERED.test(error.message) ||
          (CHANNEL_CLOSED.test(error.message) && message.method === "GET");
        if (!transient || attempt >= RETRY_DELAYS_MS.length) {
          throw new Error(
            transient
              ? "Cannot reach the extension; reload this page"
              : error.message
          );
        }
        await sleep(RETRY_DELAYS_MS[attempt]);
      }
    }
  }

  // Resolves to { ok, status, data }; throws only if there was no answer at all.
  async function request(table, { method = "GET", params = {}, body } = {}) {
    const reply = await send({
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
