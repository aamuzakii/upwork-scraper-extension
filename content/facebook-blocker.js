(() => {
  "use strict";

  // Block ONLY the doom-scroll surfaces (feed, reels, watch, videos, stories,
  // games). Everything else — marketplace, groups, report dialogs, settings,
  // notifications — is left alone.

  const BLOCKED = [
    // (p) => p.startsWith("/reel"),
    // (p) => p.startsWith("/reels"),
    // (p) => p.startsWith("/watch"),
    // (p) => p.startsWith("/videos"),
    // (p) => p.startsWith("/video"),
    // (p) => p.startsWith("/stories"),
    // (p) => p.startsWith("/story"),
    // (p) => p.startsWith("/games"),
    // (p) => p.startsWith("/gaming"),
    // (p) => p.startsWith("/fyp"),
    // (p) => p.startsWith("/shorts"),
    // (p) => p.startsWith("/live"),
    (p) => p === "/",
    (p) => p === "/home",
    (p) => p === "/home.php",
  ];

  const MESSAGE =
    "The feed is off, but the urge for something interesting is real.\n\n" +
    "Take it out on a few flashcards instead.";

  // The old blocked page had a button for this reading; it is kept as a link.
  const REDIRECT_URL =
    "https://ilmiyyah.com/halaqah-silsilah-ilmiyah/belajar-tauhid";

  function isBlocked(path) {
    return BLOCKED.some((fn) => fn(path));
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
        title: "Facebook feed",
        message: MESSAGE,
        accent: "#0866ff",
        extra: { label: "Belajar Tauhid", url: REDIRECT_URL },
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
    if (!isBlocked(location.pathname)) return; // allow everything else
    if (replaced) return;
    replacePage();
  }

  // Run immediately and re-check on SPA navigation.
  handleNavigation();

  window.addEventListener("popstate", handleNavigation);
  window.addEventListener("hashchange", handleNavigation);

  // Periodically re-assert in case Facebook renders client-side.
  let interval = setInterval(() => {
    if (isBlocked(location.pathname)) handleNavigation();
    else replaced = false;
  }, 1500);
  window.addEventListener("beforeunload", () => clearInterval(interval));
})();
