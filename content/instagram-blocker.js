(() => {
  "use strict";

  // Replace the home feed (root path "/") with a study page. Everything else
  // (profiles, explore, reels, direct, stories) stays available.
  //
  // The feed is not merely blocked: the page becomes the productivity overlay,
  // so what is on offer in its place is a flashcard deck. See
  // content/focus-page.js, which paints the page once the overlay has loaded.

  const MESSAGE =
    "The feed is off, but the urge for something interesting is real.\n\n" +
    "Take it out on a few flashcards instead.";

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
      page.show({
        title: "Instagram feed",
        message: MESSAGE,
        accent: "#38bdf8",
      });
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
