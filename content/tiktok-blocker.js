(() => {
  "use strict";

  // TikTok is banned entirely: every page, not just the feed, becomes the
  // productivity overlay's full-page card (see content/focus-page.js).

  document.documentElement.innerHTML = "";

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
})();
