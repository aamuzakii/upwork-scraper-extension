(() => {
  "use strict";

  // Replace the home feed (root path "/") with a flashcard. Everything else
  // (profiles, explore, reels, direct, stories) stays available.
  //
  // The feed is not merely blocked: the page becomes the productivity overlay's
  // card, with no "blocked" screen in between. See content/focus-page.js, which
  // sets this up once the overlay has loaded.

  function isFeed(path) {
    return path === "/" || path === "";
  }

  let replaced = false;

  function replacePage() {
    // Painted once. The re-assert loop below must not wipe the page again, or
    // it would take the overlay's sheet with it.
    if (replaced) return;
    replaced = true;

    // Clear the document now, at document_start, so no feed ever renders.
    document.documentElement.innerHTML = "";
    // content/focus-page.js is injected alongside the overlay at
    // document_idle, which is after this script runs; wait for it.
    const paint = () => {
      const page = globalThis.productivityOverlayFocusPage;
      if (!page) return false;
      page.show({ links: [] });
      return true;
    };
    if (!paint()) {
      let tries = 0;
      const timer = setInterval(() => {
        if (paint() || tries >= 40) clearInterval(timer);
        tries += 1;
      }, 250);
    }
  }

  function handleNavigation() {
    if (!isFeed(location.pathname)) return; // allowed: not the home feed
    if (replaced) return;
    replacePage();
  }

  handleNavigation();

  window.addEventListener("popstate", handleNavigation);
  window.addEventListener("hashchange", handleNavigation);

  // Instagram is a single-page app: navigating away and back to "/" must
  // replace the page again. The periodic check is what catches that, since
  // the site may not fire a history event.
  let interval = setInterval(() => {
    if (isFeed(location.pathname)) handleNavigation();
    else replaced = false;
  }, 1500);
  window.addEventListener("beforeunload", () => clearInterval(interval));
})();
