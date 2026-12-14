// Focus page: what a site blocker leaves behind in place of a feed.
//
// A blocker (content/instagram-blocker.js, content/facebook-blocker.js) wipes
// the document at document_start, before the productivity overlay exists. This
// script loads after the overlay (see manifest.json) and makes the flashcard
// the whole page: no "blocked" screen and no button in between, just the card.
//
// Blockers call productivityOverlayFocusPage.show({ links }) once they have
// cleared the document; `links` are shown under the card. The overlay owns all
// card rendering; this file only supplies the empty page around it.

(() => {
  const KEY = "productivityOverlayFocusPage";

  function show({ links }) {
    const root = document.documentElement;
    if (!root) return;

    // Replace the whole document rather than append to it: the blocker has
    // already cleared it, and the site's own scripts may try to refill it.
    const body = document.createElement("body");
    body.style.cssText =
      "margin:0;min-height:100vh;background:#0f172a;";
    root.replaceChildren(body);

    // The overlay loads at document_idle, so it usually does not exist yet the
    // first time a blocker gets here. Retry until it does.
    const attach = () => {
      const overlay = globalThis.productivityOverlay;
      if (!overlay?.pin) return false;
      overlay.pin({ links });
      return true;
    };

    let tries = 0;
    const untilReady = () => {
      if (attach() || tries >= 40) return;
      tries += 1;
      setTimeout(untilReady, 250);
    };
    untilReady();
  }

  globalThis[KEY] = { show };
})();
