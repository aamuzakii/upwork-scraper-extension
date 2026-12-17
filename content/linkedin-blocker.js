(() => {
  "use strict";

  // Replace the LinkedIn home feed with a flashcard. Everything else (messages,
  // jobs, profiles, notifications, a single post someone sent you) stays
  // available. See content/focus-page.js, which draws the card.

  // The feed is the normal way to reach the rest of the site, so the useful
  // parts are linked under the card.
  const LINKS = [
    { label: "Messages", url: "https://www.linkedin.com/messaging/" },
    { label: "Jobs", url: "https://www.linkedin.com/jobs/" },
    { label: "Notifications", url: "https://www.linkedin.com/notifications/" },
  ];

  // Only the feed itself: /feed/update/... is a single post. "/" is the login
  // page, and sends you on to /feed/ once you are logged in.
  function isFeed(path) {
    return path === "/feed" || path === "/feed/";
  }

  let replaced = false;

  function replacePage() {
    replaced = true;

    // Clear the document now, at document_start, so no feed ever renders.
    document.documentElement.innerHTML = "";
    // content/focus-page.js is injected at document_idle, after this script.
    const paint = () => {
      const page = globalThis.productivityOverlayFocusPage;
      if (!page) return false;
      page.show({ links: LINKS });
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

  function check() {
    if (isFeed(location.pathname)) {
      if (!replaced) replacePage();
    } else if (replaced) {
      // Back from the feed to an allowed page. LinkedIn changes the address
      // without loading, and its own page was wiped, so load it again.
      replaced = false;
      location.reload();
    }
  }

  check();

  // LinkedIn is a single-page app and fires no event when it moves to the feed,
  // so look at the address regularly.
  window.addEventListener("popstate", check);
  const interval = setInterval(check, 500);
  window.addEventListener("beforeunload", () => clearInterval(interval));
})();
