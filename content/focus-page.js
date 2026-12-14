// Focus page: what a site blocker leaves behind in place of a feed.
//
// A blocker (content/instagram-blocker.js, content/facebook-blocker.js) wipes
// the document at document_start, before the productivity overlay exists. This
// script loads after the overlay (see manifest.json) and turns that empty page
// into a place to study: it paints a backdrop and pins the overlay's sheet to
// it, so the dopamine on offer is a flashcard rather than a feed.
//
// Blockers call productivityOverlayFocusPage.show(...) once they have cleared
// the document. The overlay itself owns all card rendering; this file only
// supplies the page around it.

(() => {
  const KEY = "productivityOverlayFocusPage";

  function paint({ title, message, accent, extra }) {
    const root = document.documentElement;
    if (!root) return;

    // Replace the whole document rather than append to it: the blocker has
    // already cleared it, and the site's own scripts may try to refill it.
    const body = document.createElement("body");
    body.style.cssText =
      "margin:0;min-height:100vh;background:#0f172a;color:#e2e8f0;" +
      "font:15px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;";
    body.innerHTML =
      '<div id="focus-page" style="min-height:100vh;display:flex;flex-direction:column;' +
      "align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;\">" +
      '<div style="font-size:56px;line-height:1">🎯</div>' +
      '<h1 style="margin:0;font-size:24px;font-weight:600"></h1>' +
      '<p style="margin:0;max-width:420px;color:#94a3b8;white-space:pre-line"></p>' +
      '<button id="focus-page-study" style="margin-top:8px;padding:11px 24px;border:none;' +
      `border-radius:8px;background:${accent};color:#0b1220;font:600 15px inherit;` +
      'cursor:pointer">Study now</button>' +
      '<a id="focus-page-leave" href="https://www.google.com" ' +
      'style="margin-top:4px;color:#64748b;font-size:13px">Go somewhere else</a>' +
      (extra?.url
        ? `<a id="focus-page-extra" href="${extra.url}" target="_blank" rel="noopener" ` +
          'style="margin-top:2px;color:#64748b;font-size:13px"></a>'
        : "") +
      "</div>";

    root.replaceChildren(body);

    const page = body.firstElementChild;
    page.querySelector("h1").textContent = title;
    page.querySelector("p").textContent = message;
    const extraLink = page.querySelector("#focus-page-extra");
    if (extraLink) extraLink.textContent = extra.label;

    // Retrying matters: the overlay loads at document_idle, so it usually does
    // not exist yet the first time a blocker paints this page.
    const attach = () => {
      const overlay = globalThis.productivityOverlay;
      if (!overlay?.pin) return false;
      overlay.pin();
      return true;
    };

    page.querySelector("#focus-page-study").addEventListener("click", attach);

    let tries = 0;
    const untilReady = () => {
      if (attach() || tries >= 40) return;
      tries += 1;
      setTimeout(untilReady, 250);
    };
    untilReady();
  }

  globalThis[KEY] = { show: paint };
})();
