// Productivity overlay.
//
// A bottom sheet that slides up from the bottom edge of the page. It exists to
// break the doom-scroll loop: it takes a slice of the screen and shows one
// card.
//
// Rules, in order of importance:
//   1. It never blocks the page. The host spans the viewport but only the sheet
//      itself accepts pointer events.
//   2. Where it opens by itself is the user's choice, made in the extension
//      icon's right-click menu (service-worker.js): every page, or only Google
//      search results and the distracting sites in CONFIG.distractionHosts.
//      There is no "off". It never opens by itself on the serious sites in
//      CONFIG.quietHosts.
//      Where it opens it is up from the moment the page loads and stays up, except
//      on CONFIG.delayedHosts, where it comes up some seconds later.
//      Blockers can pin() it on any site, whatever the choice.
//   3. It gives way to real work. The sheet is hidden while a video is
//      fullscreen and on windows too small to hold it.
//
// ---------------------------------------------------------------------------
// Decks (content is pluggable)
// ---------------------------------------------------------------------------
//
// This file knows nothing about what it is showing. Every deck is a "provider"
// registered by another content script (see content/providers/), so adding a
// new subject — HSK, English vocab, curated news — means adding a file, not
// touching this one.
//
//   productivityOverlay.registerProvider({
//     id: "anki",
//     title: "Anki",                    // also the deck-switch button label
//     style: { promptFont: "...", ... }, // optional rendering hints
//     next: () => ({ prompt, answer, detail, meta }), // may return a promise
//   });
//
// `prompt` is always visible. `answer` and `detail` stay hidden until the user
// asks for them, so the first thing you see is one thing to think about and
// nothing to click.
//
// The header title is a button that cycles through the registered decks, and
// the choice is remembered across pages and reloads.
//
// Code in `prompt`, `answer` and `detail` is drawn in a box: `like this` inside a
// sentence, or between two lines of ``` for a block that keeps its spacing.
//
// @typedef {Object} OverlayCard
// @property {string} prompt  Always-visible text, e.g. the character.
// @property {string} [answer]  Revealed on click, e.g. pinyin or who said it.
// @property {string} [detail]  Revealed with the answer, e.g. the meaning.
// @property {string} [meta]  Small status line, e.g. "Anki · Anki · new".
// @property {string} [revealLabel]  Primary button before reveal.
// @property {string} [nextLabel]  Primary button after reveal.
// @property {OverlayGrade[]} [grades]  If set, the card is graded on reveal
//   instead of showing a single "Next": each button calls provider.grade().
//   A deck that is just a shuffled list leaves this off and keeps the plain
//   reveal -> next flow.
// @property {boolean} [upfront]  Nothing to guess: show the detail and the grade
//   buttons straight away instead of after a reveal, e.g. an error message.
// @property {{id: any, label: string, note?: string}[]} [items]  Show a list with
//   tick boxes instead of a prompt. Needs provider.toggle(). The main button only
//   shows if the card also sets nextLabel.
// @property {{change: (by: number) => Promise<number>, unit: string}} [counter]  Show
//   a number between a minus and a plus button. change() gets 1 or -1, or 0 to only
//   read, and gives the new number.
// @property {boolean} [empty]  Not a real card but a message that the deck has
//   nothing to show. content/providers/mix.js skips these.
// @property {OverlayStyle} [style]  Overrides the deck's style for this card.
// @property {boolean} [removable]  Show the Remove button for this card. Needs
//   provider.remove().
// @property {boolean} [flaggable]  Show the "?" button for this card. Needs
//   provider.flag().
// @property {boolean} [editable]  Show the Edit button for this card. Needs
//   provider.edit().
// @property {boolean} [stays]  The deck offers this same card again until one of its
//   grades says otherwise. mix.js adds a "Later" button to it.
// @property {string} [sourceId]  Id of the deck the card came from, set by a deck
//   that shows other decks' cards (mix.js).
// @property {string} [image]  Picture URL shown above the prompt, e.g. a video
//   thumbnail. Hidden if it fails to load (some sites' CSP block outside images).
// @property {string} [imageGrade]  Grade id a click on the picture acts as, e.g.
//   "watch", so the thumbnail works like that button.
// @property {string} [video]  Video file URL, played in the card with the browser's
//   own controls. Hidden if it fails to load (some sites' CSP block outside media).
//
// @typedef {Object} OverlayGrade
// @property {string} id  Passed back to provider.grade(), e.g. "again".
// @property {string} label  Button text, e.g. "Again".
// @property {string} [hint]  Small second line, e.g. the interval it earns.
// @property {string} [tone]  "bad" | "ok" | "good" | "great" tints the button.
// @property {boolean} [stay]  Stay on the card after provider.grade(), e.g. a
//   button that opens an app or a link.
//
// @typedef {Object} OverlayStyle
// @property {string} [promptFont]  CSS `font` shorthand for the prompt.
// @property {string} [promptWeight]  CSS font-weight for the prompt.
// @property {string} [promptLetterSpacing]
// @property {string} [answerFont]  CSS `font` shorthand for the answer.
// @property {string} [answerLetterSpacing]
//
// @typedef {Object} OverlayProvider
// @property {string} id
// @property {string} [title]  Shown in the panel header.
// @property {OverlayStyle} [style]
// @property {() => OverlayCard | Promise<OverlayCard>} next
// @property {(gradeId: string, card: OverlayCard) => void | Promise<void>} [grade]
//   Called when a graded card's button is pressed. The overlay does not wait for
//   it, but always calls it before next(), so a deck whose next card depends on
//   the write can wait for it there.
// @property {(card: OverlayCard) => Promise<void>} [remove]  Takes a card out of
//   the deck. The overlay does wait for this one, and stays on the card if it
//   throws.
// @property {(card: OverlayCard) => Promise<void>} [flag]  Marks a card the user does
//   not understand, and takes it out of the deck until it is fixed. Works like remove.
// @property {(card: OverlayCard) => Promise<Object | null>} [edit]  Lets the user
//   change a card, and gives the card fields that are now different, or null. The
//   overlay stays on the card.
// @property {(itemId: any, checked: boolean, card: OverlayCard) => Promise<void>} [toggle]
//   Saves a tick on a card with `items`. If it throws, the box goes back.
// @property {OverlayAdd} [add]  Puts a button in the header, on every deck, that
//   opens a small form for adding something to this one.
//
// @typedef {Object} OverlayAdd
// @property {string} label  Header button text, e.g. "+ To-do".
// @property {string} heading  Title of the form.
// @property {{name: string, label: string, required?: boolean, multiline?: boolean}[]} fields
// @property {(values: Object<string, string>) => Promise<void>} save  Gets the
//   trimmed text by field name. If it throws, the form shows the error's message.

(() => {
  const GLOBAL_KEY = "productivityOverlay";
  if (globalThis[GLOBAL_KEY]) return;

  const CONFIG = {
    // Layout: a full-width sheet anchored to the bottom edge.
    sheetHeightPercent: 33, // a third of the viewport, always
    // Distracting sites, where the sheet opens by itself to pull you back to
    // something worth doing. Subdomains are included, so "tribunnews.com" also
    // covers jabar.tribunnews.com.
    distractionHosts: [
      // Social media and short videos. Their feeds are blocked outright by the
      // *-blocker.js scripts; this covers the rest of each site.
      "threads.com",
      "threads.net",
      "instagram.com",
      "facebook.com",
      "x.com",
      "twitter.com",
      "tiktok.com",
      "youtube.com",
      "reddit.com",
      "9gag.com",
      // Online stories and comics
      "wattpad.com",
      "penana.com",
      "webtoons.com",
      // Indonesian news
      "tribunnews.com",
      "kompas.com",
      "kompas.id",
      "kompas.tv",
      "detik.com",
      "cnnindonesia.com",
      "cnbcindonesia.com",
      "liputan6.com",
      "tempo.co",
      "kumparan.com",
      "okezone.com",
      "sindonews.com",
      "inews.id",
      "merdeka.com",
      "suara.com",
      "antaranews.com",
      "republika.co.id",
      "jawapos.com",
      "mediaindonesia.com",
      "metrotvnews.com",
      "medcom.id",
      "tvonenews.com",
      "viva.co.id",
      "idntimes.com",
      "tirto.id",
      "jpnn.com",
      "bisnis.com",
      "kontan.co.id",
      "katadata.co.id",
      "beritasatu.com",
      "pikiran-rakyat.com",
      "grid.id",
      "rmol.id",
      "voi.id",
      "disway.id",
      "narasi.tv",
      "thejakartapost.com",
      "jakartaglobe.id",
    ],
    // Sites where the sheet waits a little after each page load, so that the page's
    // own controls at the bottom can be used first, e.g. YouTube's playback speed.
    delayedHosts: ["youtube.com"],
    delaySeconds: 30,
    // Serious sites: the sheet never opens by itself here, even with "every
    // website" chosen. Subdomains are included, so "go.id" covers every
    // Indonesian government site. Wins over distractionHosts and Google search.
    quietHosts: [
      // Google work tools: Forms, Docs, Sheets and Slides are all docs.google.com.
      "docs.google.com",
      "drive.google.com",
      "mail.google.com",
      "calendar.google.com",
      "meet.google.com",
      "console.cloud.google.com",
      "chat.google.com",
      "accounts.google.com",
      "myaccount.google.com",
      "translate.google.com",
      "maps.google.com",
      "earth.google.com",
      "keep.google.com",
      "tasks.google.com",
      "contacts.google.com",
      "photos.google.com",
      "sites.google.com",
      "groups.google.com",
      "classroom.google.com",
      "script.google.com",
      "admin.google.com",
      "one.google.com",
      "passwords.google.com",
      "voice.google.com",
      "analytics.google.com",
      "tagmanager.google.com",
      "ads.google.com",
      "search.google.com", // Search Console, not the search results
      "lookerstudio.google.com",
      "colab.research.google.com",
      "console.firebase.google.com",
      // AI tools
      "claude.ai",
      "claude.com",
      "chatgpt.com",
      "openai.com",
      "gemini.google.com",
      "aistudio.google.com",
      "notebooklm.google.com",
      "perplexity.ai",
      "copilot.microsoft.com",
      "openrouter.ai",
      // Reading the Quran
      "quran.com",
      // Government and official paperwork
      "go.id", // e.g. pajak.go.id, imigrasi.go.id, bpjs-kesehatan.go.id
      "sisalam.id", // school admission
      "ioh.co.id", // IM3 / Indosat account
      "indosatooredoo.com",
      "im3.id",
      // Banking and payments
      "klikbca.com",
      "bca.co.id",
      "bankmandiri.co.id",
      "bni.co.id",
      "bri.co.id",
      "jenius.com",
      "paypal.com",
      "wise.com",
      "stripe.com",
      // Shopping
      "shopee.co.id",
      "tokopedia.com",
      "lazada.co.id",
      "blibli.com",
      "bukalapak.com",
      // Coding and work
      "github.com",
      "gitlab.com",
      "stackoverflow.com",
      "developer.mozilla.org",
      "supabase.com",
      "vercel.com",
      "upwork.com",
      "slack.com",
      "notion.so",
      "figma.com",
      "linear.app",
      "atlassian.net",
      "zoom.us",
      "teams.microsoft.com",
      "outlook.office.com",
      "outlook.live.com",
      "cloud.microsoft", // Word, Outlook
      "sharepoint.com",
      "login.microsoftonline.com",
      "web.whatsapp.com",
      "loom.com",
      "1password.com",
      "atlassian.com",
      "auth0.com",
      "cloudflareaccess.com",
      "aws.amazon.com", // includes the AWS console
      "nylas.com",
      "jam.dev",
      "sendgrid.com",
      "twilio.com",
      "hostinger.com",
      // The day job
      "propertyme.com",
      "phoenix.local",
      "localhost",
      "127.0.0.1",
    ],
    storageKey: "productivityOverlay",
    // "all" or "news"; anything else counts as "news". Written by
    // service-worker.js, so keep the key and values in sync with it.
    displayModeKey: "productivityOverlayDisplayMode",
    hostId: "productivity-overlay-host",
  };

  const COLORS = {
    background: "#0f172a",
    surface: "#1e293b",
    border: "#334155",
    text: "#e2e8f0",
    muted: "#94a3b8",
    accent: "#38bdf8",
  };

  const FONT_STACK = "system-ui, -apple-system, 'Segoe UI', sans-serif";
  const CODE_FONT_STACK = "ui-monospace, Menlo, Consolas, 'Roboto Mono', monospace";

  // The small buttons in the sheet's top corners.
  const HEADER_BUTTON = {
    font: `11px/1.4 ${FONT_STACK}`,
    padding: "3px 10px",
    border: `1px solid ${COLORS.border}`,
    borderRadius: "999px",
    background: "transparent",
    color: COLORS.muted,
    cursor: "pointer",
  };

  // Neutral fallback look. Every deck overrides what it needs.
  const DEFAULT_CARD_STYLE = {
    promptFont: `600 clamp(20px, 5vw, 30px)/1.35 ${FONT_STACK}`,
    promptWeight: "400",
    promptLetterSpacing: "0",
    answerFont: `600 13px/1.4 ${FONT_STACK}`,
    answerLetterSpacing: "0.04em",
  };

  const providers = new Map();
  const headerButtons = []; // { label, onClick }, see addHeaderButton()

  const state = {
    activeProviderId: null,
    preferredProviderId: null,
    visible: false,
    // "sheet" is the usual bottom sheet; "pinned" is the full-page version a
    // blocker puts in place of a feed.
    mode: null,
    pinning: false, // true while a blocker is swapping the sheet for the page
    pinnedDone: false,
    answered: false,
    maximized: false, // the user made the sheet cover the page
    detailCollapsed: false, // the detail is cut to one line
    removeArmed: false, // true after the first of the two Remove clicks
    canEdit: false, // the current card has an Edit button
    canFlag: false, // the current card has a "?" button
    pinnedLinks: null, // shown in the footer while pinned, e.g. a reading link
    card: null,
    host: null,
    shadow: null,
    refs: {},
  };

  // ---------- small helpers ----------

  function css(element, styles) {
    Object.assign(element.style, styles);
  }

  function makeButton(label) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    css(button, {
      font: "inherit",
      padding: "11px 18px",
      borderRadius: "8px",
      border: "none",
      cursor: "pointer",
      fontWeight: "600",
      fontSize: "14px",
      background: COLORS.accent,
      color: "#0b1220",
      flex: "0 0 auto",
    });
    return button;
  }

  // ---------- storage ----------

  // Only the chosen deck is remembered, across pages and reloads.
  function hasExtensionStorage() {
    return Boolean(globalThis.chrome?.storage?.local);
  }

  async function readState() {
    try {
      if (hasExtensionStorage()) {
        const data = await chrome.storage.local.get(CONFIG.storageKey);
        return data?.[CONFIG.storageKey] ?? {};
      }
      return JSON.parse(localStorage.getItem(CONFIG.storageKey) ?? "{}");
    } catch (error) {
      console.warn("[overlay] Could not read stored state:", error);
      return {};
    }
  }

  async function writeState(patch) {
    try {
      if (hasExtensionStorage()) {
        const current = await readState();
        await chrome.storage.local.set({
          [CONFIG.storageKey]: { ...current, ...patch },
        });
        return;
      }
      const current = await readState();
      localStorage.setItem(
        CONFIG.storageKey,
        JSON.stringify({ ...current, ...patch })
      );
    } catch (error) {
      console.warn("[overlay] Could not write stored state:", error);
    }
  }

  // ---------- environment checks ----------

  // google.com, google.co.id, ..., but not subdomains such as docs.google.com.
  function isGoogleMainHost() {
    return /^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(location.hostname);
  }

  // Results pages only, not Gmail, Maps or Docs.
  function isGoogleSearch() {
    return isGoogleMainHost() && location.pathname === "/search";
  }

  // Google Maps lives at google.com/maps, so a host name alone cannot match it.
  function isGoogleMaps() {
    return isGoogleMainHost() && /^\/maps(\/|$)/.test(location.pathname);
  }

  function onHostList(list) {
    const hostname = location.hostname;
    return list.some((suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`));
  }

  function isDistractingSite() {
    return onHostList(CONFIG.distractionHosts);
  }

  function isQuietSite() {
    return onHostList(CONFIG.quietHosts) || isGoogleMaps();
  }

  // The page went fullscreen, e.g. its own video. A video in the card going
  // fullscreen does not count, or the sheet would hide the video it is showing.
  function isFullscreen() {
    const element = document.fullscreenElement;
    return Boolean(element) && element !== state.host;
  }

  function isTooSmall() {
    return window.innerWidth < 260 || window.innerHeight < 240;
  }

  // ---------- UI ----------

  function ensureUi() {
    if (state.host?.isConnected) return true;

    const root = document.documentElement;
    if (!root) return false;

    const host = document.createElement("div");
    host.id = CONFIG.hostId;
    // The host spans the viewport but lets clicks through; only the sheet and
    // the handle inside the shadow root accept pointer events.
    css(host, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "100%",
      height: "100%",
      zIndex: "2147483647",
      pointerEvents: "none",
    });

    const shadow = host.attachShadow({ mode: "open" });

    // Rules that cannot be expressed as inline styles. Layout-critical
    // properties stay inline so the overlay survives a strict page CSP.
    const style = document.createElement("style");
    style.textContent = `
      button { transition: opacity 120ms ease; }
      button:hover:not(:disabled) { opacity: 0.85; }
      button:focus-visible { outline: 2px solid ${COLORS.accent}; outline-offset: 2px; }
      .answer, .detail { animation: overlay-reveal 140ms ease-out; }
      @keyframes overlay-reveal { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
      @media (prefers-reduced-motion: reduce) {
        .answer, .detail { animation: none; }
        .panel { transition: none !important; }
        button { transition: none; }
      }
    `;
    shadow.appendChild(style);

    const panel = document.createElement("section");
    panel.className = "panel";
    panel.setAttribute("role", "complementary");
    panel.setAttribute("aria-label", "Productivity overlay");
    css(panel, {
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "0",
      width: "100%",
      height: `${CONFIG.sheetHeightPercent}%`,
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      gap: "10px",
      padding: "12px 18px 16px",
      background: COLORS.background,
      color: COLORS.text,
      font: `14px/1.5 ${FONT_STACK}`,
      borderTop: `1px solid ${COLORS.border}`,
      boxShadow: "0 -10px 30px rgba(0, 0, 0, 0.35)",
      pointerEvents: "auto",
      // Hidden state: parked below the viewport edge.
      transform: "translateY(101%)",
      transition: "transform 260ms ease-out",
      willChange: "transform",
    });
    // While hidden the sheet must not be reachable from the keyboard or a
    // screen reader; it is off-screen, not merely transparent.
    panel.inert = true;
    panel.setAttribute("aria-hidden", "true");

    // The header carries the deck name and, for decks that support it, a small
    // "?", Edit and Remove icons. There is still no × and no minimize.
    const header = document.createElement("header");
    css(header, {
      // The deck name stays centred, and is what gives way on a narrow phone.
      display: "grid",
      gridTemplateColumns: "1fr minmax(0, auto) 1fr",
      alignItems: "center",
      gap: "6px",
      flex: "0 0 auto",
    });

    // The deck name doubles as the deck switcher once a second deck exists.
    const title = document.createElement("button");
    title.type = "button";
    title.className = "deck";
    css(title, {
      font: `10px/1.4 ${FONT_STACK}`,
      padding: "3px 10px",
      border: `1px solid ${COLORS.border}`,
      borderRadius: "999px",
      background: COLORS.surface,
      color: COLORS.muted,
      letterSpacing: "0.1em",
      textTransform: "uppercase",
      textAlign: "center",
      maxWidth: "100%",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      cursor: "default",
    });
    title.addEventListener("click", cycleProvider);

    // In the corner, away from the grade buttons, so it is not hit by accident.
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove";
    css(remove, { ...HEADER_BUTTON, display: "none" });
    remove.addEventListener("click", removeCard);
    remove.addEventListener("blur", () => armRemove(false));

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "edit";
    css(edit, { ...HEADER_BUTTON, display: "none" });
    setIcon(edit, "edit", "Edit");
    edit.addEventListener("click", editCard);

    const flag = document.createElement("button");
    flag.type = "button";
    flag.className = "flag";
    css(flag, { ...HEADER_BUTTON, display: "none" });
    setIcon(flag, "flag", "I don't get this card: hide it until it is fixed");
    flag.addEventListener("click", flagCard);

    const cardButtons = document.createElement("div");
    css(cardButtons, {
      alignItems: "center",
      gridColumn: "3",
      justifySelf: "end",
      display: "flex",
      gap: "6px",
      whiteSpace: "nowrap",
    });
    cardButtons.append(flag, edit, remove);

    // Opposite corner from Remove. Covers the whole page, and back again.
    const maximize = document.createElement("button");
    maximize.type = "button";
    maximize.className = "maximize";
    css(maximize, HEADER_BUTTON);
    setIcon(maximize, "maximize", "Maximize");
    maximize.addEventListener("click", () => setMaximized(!state.maximized));

    // Maximize, then the add button of each deck that has one.
    const corner = document.createElement("div");
    css(corner, { display: "flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" });
    const addButtons = document.createElement("div");
    css(addButtons, { display: "flex", gap: "6px" });
    corner.append(maximize, addButtons);
    header.append(corner, title, cardButtons);

    const body = document.createElement("div");
    body.className = "body";
    css(body, {
      flex: "1 1 auto",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      // "safe": if it still overflows, keep the top reachable by scrolling.
      justifyContent: "safe center",
      gap: "8px",
      textAlign: "center",
      overflowY: "auto",
      minHeight: "0",
    });

    // Only used by cards with `image`.
    const image = document.createElement("img");
    image.className = "image";
    image.alt = "";
    image.referrerPolicy = "no-referrer";
    css(image, {
      display: "none",
      flex: "0 1 auto",
      minHeight: "0",
      maxHeight: "55%",
      maxWidth: "100%",
      aspectRatio: "16 / 9",
      objectFit: "cover",
      borderRadius: "8px",
      cursor: "pointer",
    });
    image.addEventListener("error", () => {
      image.style.display = "none";
    });
    image.addEventListener("click", () => {
      const grades = state.card?.grades ?? [];
      const grade = grades.find((g) => g.id === state.card?.imageGrade);
      if (grade) gradeCard(grade.id, grade.stay);
    });

    // Only used by cards with `video`.
    const video = document.createElement("video");
    video.className = "video";
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    css(video, {
      display: "none",
      flex: "0 1 auto",
      minHeight: "0",
      maxHeight: "60%",
      maxWidth: "100%",
      borderRadius: "8px",
      background: "#000",
    });
    video.addEventListener("error", () => {
      if (video.getAttribute("src")) video.style.display = "none";
    });

    const prompt = document.createElement("p");
    prompt.className = "prompt";
    css(prompt, {
      margin: "0",
      font: DEFAULT_CARD_STYLE.promptFont,
      fontWeight: DEFAULT_CARD_STYLE.promptWeight,
      maxWidth: "100%", // a long line of code scrolls instead of widening this
      wordBreak: "break-word",
      textWrap: "pretty",
    });

    const answer = document.createElement("p");
    answer.className = "answer";
    css(answer, {
      margin: "0",
      display: "none",
      font: DEFAULT_CARD_STYLE.answerFont,
      letterSpacing: DEFAULT_CARD_STYLE.answerLetterSpacing,
      color: COLORS.accent,
      maxWidth: "100%",
    });

    const detail = document.createElement("p");
    detail.className = "detail";
    css(detail, {
      margin: "0",
      display: "none",
      font: `clamp(12.5px, 3.3vw, 15px)/1.45 ${FONT_STACK}`,
      color: COLORS.muted,
      maxWidth: "min(90ch, 100%)",
      flex: "0 0 auto",
      whiteSpace: "pre-line", // long notes keep their line breaks
    });

    // Long details start as one line ending in "…"; a click opens them.
    detail.addEventListener("click", expandDetail);
    detail.addEventListener("keydown", (event) => {
      if (event.key === "Enter") expandDetail();
    });

    // Only used by cards with `items`.
    const list = document.createElement("ul");
    list.className = "items";
    css(list, {
      display: "none",
      flexWrap: "wrap",
      justifyContent: "center",
      gap: "8px 28px",
      margin: "0",
      padding: "0",
      listStyle: "none",
      textAlign: "left",
    });

    // Only used by cards with a `counter`.
    const counter = document.createElement("div");
    counter.className = "counter";
    css(counter, {
      display: "none",
      alignItems: "center",
      justifyContent: "center",
      gap: "16px",
      flex: "0 0 auto",
    });

    body.append(image, video, prompt, answer, detail, list, counter);

    // The footer holds the status line on its own row and the main button
    // centred beneath it, so the button sits in the middle of the sheet where
    // it is easiest to reach.
    const footer = document.createElement("footer");
    css(footer, {
      flex: "0 0 auto",
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "center",
      gap: "10px",
    });

    const meta = document.createElement("span");
    meta.className = "meta";
    css(meta, {
      flex: "0 0 100%",
      textAlign: "center",
      fontSize: "11px",
      color: COLORS.muted,
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    });

    const primary = makeButton("Reveal");
    // Larger than the default button: this is the one control the sheet is
    // used by, so it gets a wide, easy-to-hit target in the centre.
    css(primary, {
      padding: "14px 40px",
      fontSize: "17px",
      borderRadius: "10px",
    });
    primary.addEventListener("click", () => {
      if (state.answered) renderCard();
      else revealAnswer();
    });
    footer.append(meta, primary);

    // Only shown while pinned: links a blocker wants to keep on the page.
    const linkRow = document.createElement("span");
    linkRow.className = "links";
    css(linkRow, {
      display: "none",
      flex: "0 0 auto",
      width: "100%",
      textAlign: "center",
      fontSize: "12px",
    });
    footer.append(linkRow);

    // Grade buttons live in their own row and are only built when a card
    // carries `grades`. A plain deck (HSK, quotes) never sees this row.
    const gradeRow = document.createElement("div");
    gradeRow.className = "grades";
    css(gradeRow, {
      display: "none",
      flex: "0 0 auto",
      alignItems: "stretch",
      gap: "8px",
      width: "100%",
    });
    footer.append(gradeRow);
    // Once grades are showing, the footer stacks: meta line, then buttons.
    footer.style.flexWrap = "wrap";

    panel.append(header, body, footer);

    // Manual open affordance: it only opens. Escape is the way out of a burst.
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = "handle";
    handle.textContent = "❞ Study";
    handle.title = "Open the productivity overlay";
    css(handle, {
      position: "absolute",
      left: "50%",
      bottom: "0",
      transform: "translateX(-50%)",
      font: `600 11px ${FONT_STACK}`,
      padding: "6px 14px",
      border: `1px solid ${COLORS.border}`,
      borderBottom: "none",
      borderRadius: "8px 8px 0 0",
      background: COLORS.surface,
      color: COLORS.text,
      cursor: "pointer",
      letterSpacing: "0.06em",
      pointerEvents: "auto",
      // A dark tab on a dark page disappears; give it an edge of its own.
      boxShadow: "0 -2px 10px rgba(0, 0, 0, 0.5)",
      opacity: "1",
    });
    handle.addEventListener("click", showSheet);

    shadow.append(panel, handle);
    root.appendChild(host);

    state.host = host;
    state.maximized = false;
    state.shadow = shadow;
    state.refs = {
      panel,
      handle,
      title,
      maximize,
      addButtons,
      remove,
      flag,
      edit,
      body,
      image,
      video,
      prompt,
      answer,
      detail,
      list,
      counter,
      meta,
      primary,
      gradeRow,
      linkRow,
      footer,
    };
    // The registry may already have an active deck (it registers before any
    // UI exists), so paint from it now rather than trusting the defaults.
    renderAddButtons();
    syncToActiveProvider();
    return true;
  }

  // Paint the header and card slots from whichever deck is active. Called both
  // when a deck is selected and when the UI is first created, because those
  // two events happen in either order.
  function syncToActiveProvider() {
    const title = state.refs.title;
    if (title) {
      title.textContent =
        providers.get(state.activeProviderId)?.title ?? "Productivity";
    }
    applyCardStyle(providers.get(state.activeProviderId));
    updateDeckAffordance();
  }

  function positionHandle() {
    const { handle, panel } = state.refs;
    if (!handle || !panel) return;
    // Park the handle on top of the sheet, and hide it while the sheet is up.
    handle.style.bottom = state.visible
      ? `${Math.round(panel.getBoundingClientRect().height)}px`
      : "0";
    handle.style.opacity = state.visible ? "0" : "1";
    handle.style.pointerEvents = state.visible ? "none" : "auto";
  }

  function updateDeckAffordance() {
    const title = state.refs.title;
    if (!title) return;
    const switchable = providers.size > 1;
    // Only advertise switching when there is something to switch to.
    title.style.cursor = switchable ? "pointer" : "default";
    title.title = switchable ? "Switch deck" : "";
    title.disabled = !switchable;
    if (!switchable) title.style.opacity = "1";
  }

  // Apply a deck's rendering hints to the card slots. Anything it does not
  // specify falls back to the neutral default.
  function applyCardStyle(provider) {
    const { prompt, answer } = state.refs;
    if (!prompt || !answer) return;
    const style = { ...DEFAULT_CARD_STYLE, ...(provider?.style ?? {}) };

    // `font` is a shorthand and resets weight, so weight is applied after it.
    prompt.style.font = style.promptFont;
    prompt.style.fontWeight = style.promptWeight;
    prompt.style.letterSpacing = style.promptLetterSpacing;

    answer.style.font = style.answerFont;
    answer.style.letterSpacing = style.answerLetterSpacing;
  }

  function styleCurrentCard() {
    const provider = providers.get(state.activeProviderId);
    applyCardStyle({ style: { ...provider?.style, ...state.card?.style } });
  }

  // A ``` block, with an optional language name after the first ```, or `code`.
  const CODE_PATTERN = /```(?:[\w+#-]*[ \t]*\r?\n)?([\s\S]+?)```|`([^`\n]+)`/g;

  // Show card text, with its code in boxes. Text without backticks stays as it is.
  // Returns where the first block starts, or -1.
  function renderText(element, text) {
    element.textContent = "";
    let end = 0;
    let firstBlock = -1;
    for (const match of text.matchAll(CODE_PATTERN)) {
      const [whole, block, inline] = match;
      const isBlock = block !== undefined;
      let before = text.slice(end, match.index);
      end = match.index + whole.length;
      if (isBlock) {
        // The box has its own line, so the line breaks around it would be extra.
        before = before.replace(/\r?\n[ \t]*$/, "");
        end += text.slice(end).match(/^[ \t]*\r?\n|/)[0].length;
        if (firstBlock < 0) firstBlock = match.index;
      }
      element.append(before, isBlock ? codeBlock(block.trimEnd()) : codeBox(inline));
    }
    element.append(text.slice(end));
    return firstBlock;
  }

  function codeBox(text) {
    const code = document.createElement("code");
    code.textContent = text;
    css(code, {
      fontFamily: CODE_FONT_STACK,
      fontSize: "0.9em",
      fontWeight: "400",
      letterSpacing: "normal",
      color: COLORS.text,
      background: COLORS.surface,
      border: `1px solid ${COLORS.border}`,
      borderRadius: "5px",
      padding: "0 0.3em",
      webkitBoxDecorationBreak: "clone", // a whole box on each line if it wraps
      boxDecorationBreak: "clone",
    });
    return code;
  }

  // The outer element gives the box its own line; the box follows the text's alignment.
  function codeBlock(text) {
    const line = document.createElement("span");
    css(line, { display: "block", margin: "6px 0" });
    const code = codeBox(text);
    css(code, {
      display: "inline-block",
      boxSizing: "border-box",
      maxWidth: "100%",
      overflowX: "auto", // long lines scroll inside the box
      verticalAlign: "top",
      fontSize: "min(1em, 14px)", // the prompt's type is far too big for code
      lineHeight: "1.45",
      padding: "8px 12px",
      textAlign: "left",
      whiteSpace: "pre",
      wordBreak: "normal",
    });
    line.append(code);
    return line;
  }

  // Cut the detail to one line ending in "…", or show all of it.
  function setDetailCollapsed(collapsed) {
    const { detail } = state.refs;
    const text = state.card?.detail ?? "";
    const firstBlock = renderText(detail, text);
    if (collapsed && firstBlock >= 0) {
      // A box cannot be cut to one line, so name it instead.
      renderText(detail, `${text.slice(0, firstBlock).trim()} Show code…`.trim());
    }
    css(detail, {
      whiteSpace: collapsed ? "nowrap" : "pre-line",
      overflow: collapsed ? "hidden" : "visible",
      textOverflow: collapsed ? "ellipsis" : "clip",
      cursor: collapsed ? "pointer" : "auto",
      textAlign: "center",
    });
    detail.title = collapsed ? "Show all" : "";
    detail.tabIndex = collapsed ? 0 : -1;
    state.detailCollapsed = collapsed;
  }

  function expandDetail() {
    if (!state.detailCollapsed) return;
    setDetailCollapsed(false);
    const { body, detail } = state.refs;
    detail.style.textAlign = "left"; // easier to read when long
    // The sheet has little room below the answer, so bring the code up into view.
    if (detail.querySelector("code")) {
      body.scrollTop += detail.getBoundingClientRect().top - body.getBoundingClientRect().top;
    }
  }

  // The sheet is short, so big type plus an answer and a sentence may not fit.
  // Cut a detail of several lines down to one, then shrink the prompt, then the
  // answer, until everything is in view.
  function fitCard() {
    const { body, prompt, answer, detail } = state.refs;
    body.scrollTop = 0;
    setDetailCollapsed(false);
    const lineHeight = parseFloat(getComputedStyle(detail).lineHeight);
    if (
      body.scrollHeight > body.clientHeight &&
      detail.offsetHeight > lineHeight * 1.5
    ) {
      setDetailCollapsed(true);
    }
    for (const [element, minimum] of [[prompt, 22], [answer, 15]]) {
      let size = parseFloat(getComputedStyle(element).fontSize);
      while (body.scrollHeight > body.clientHeight && size > minimum) {
        size = Math.max(minimum, size - 2);
        element.style.fontSize = `${size}px`;
      }
    }
  }

  function composeMeta(card) {
    return card?.meta ?? "";
  }

  const GRADE_TONES = {
    bad: { background: "#7f1d1d", color: "#fee2e2" },
    ok: { background: "#78350f", color: "#fef3c7" },
    good: { background: "#14532d", color: "#dcfce7" },
    great: { background: "#1e3a8a", color: "#dbeafe" },
  };

  // Build the grade buttons for a card. Each button labels itself with its
  // grade and (optionally) the interval that grade would earn, then hands the
  // id to the provider and advances.
  function renderGrades(card) {
    const { gradeRow, primary } = state.refs;
    if (!gradeRow) return;
    gradeRow.textContent = "";

    const grades = card?.grades;
    if (!Array.isArray(grades) || grades.length === 0) {
      gradeRow.style.display = "none";
      primary.style.display = "";
      return;
    }

    // Graded decks replace the single "Next": the grade *is* the advance.
    primary.style.display = "none";
    gradeRow.style.display = "flex";

    for (const grade of grades) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `grade grade-${grade.tone ?? "good"}`;
      css(button, {
        flex: "1 1 0",
        minWidth: "0",
        padding: "8px 6px",
        borderRadius: "8px",
        border: "none",
        cursor: "pointer",
        fontWeight: "600",
        lineHeight: "1.15",
        textAlign: "center",
        background: COLORS.surface,
        color: COLORS.text,
        ...(GRADE_TONES[grade.tone] ?? {}),
      });

      const label = document.createElement("span");
      label.textContent = grade.label;
      label.style.display = "block";
      label.style.fontSize = "13px";
      button.append(label);

      if (grade.hint) {
        const hint = document.createElement("span");
        hint.textContent = grade.hint;
        hint.style.display = "block";
        hint.style.fontSize = "10px";
        hint.style.opacity = "0.75";
        hint.style.marginTop = "2px";
        button.append(hint);
      }

      button.addEventListener("click", () => gradeCard(grade.id, grade.stay));
      gradeRow.append(button);
    }
  }

  function gradeCard(gradeId, stay = false) {
    const provider = providers.get(state.activeProviderId);
    const card = state.card;
    if (!provider || !card) return;

    // Not awaited, but started before renderCard() asks for the next card.
    if (typeof provider.grade === "function") {
      (async () => provider.grade(gradeId, card))().catch((error) =>
        console.warn("[overlay] grade() failed:", error)
      );
    }
    if (!stay) renderCard();
  }

  // ---------- counter ----------

  function renderCounter(card) {
    const { counter } = state.refs;
    counter.textContent = "";
    counter.style.display = card?.counter ? "flex" : "none";
    if (!card?.counter) return;

    const { change, unit } = card.counter;
    let value = null; // unknown until it is loaded
    let waiting = 0;
    let queue = Promise.resolve(); // one save at a time, so they land in order

    const makeStep = (text, label, by) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.setAttribute("aria-label", label);
      css(button, {
        width: "40px",
        height: "40px",
        padding: "0",
        border: "none",
        borderRadius: "50%",
        background: COLORS.surface,
        color: COLORS.text,
        font: `600 22px/1 ${FONT_STACK}`,
        cursor: "pointer",
      });
      button.addEventListener("click", () => {
        value += by; // shown at once; corrected by the answer
        send(by);
      });
      return button;
    };
    const minus = makeStep("−", "One less", -1);
    const plus = makeStep("+", "One more", 1);
    const number = document.createElement("span");
    number.setAttribute("role", "status");
    css(number, { minWidth: "110px", textAlign: "center", fontSize: "17px" });

    function paint() {
      number.textContent = `${value ?? "–"} ${unit}`;
      minus.disabled = !value;
      plus.disabled = value === null;
      for (const button of [minus, plus]) button.style.opacity = button.disabled ? "0.4" : "1";
    }

    function send(by) {
      waiting++;
      paint();
      queue = queue.then(async () => {
        let result;
        try {
          result = await change(by);
        } catch (error) {
          console.warn("[overlay] counter failed:", error);
          if (state.card === card) {
            state.refs.meta.textContent = by ? "Could not save that — try again" : "Could not load the number";
          }
          if (by) value -= by;
        }
        waiting--;
        // While more taps wait to be saved, the number on screen is ahead of this one.
        if (result !== undefined && waiting === 0) value = result;
        paint();
      });
    }

    counter.append(minus, number, plus);
    send(0);
  }

  // ---------- tick-box lists ----------

  function renderItems(card) {
    const { list, prompt, primary } = state.refs;
    const items = Array.isArray(card?.items) ? card.items : null;
    list.textContent = "";
    list.style.display = items ? "flex" : "none";
    prompt.style.display = items ? "none" : "";
    if (!items) return;

    state.answered = true; // nothing to reveal, so the main button moves on
    primary.style.display = card.nextLabel ? "" : "none";
    primary.textContent = card.nextLabel ?? "";
    primary.disabled = false;
    for (const item of items) list.append(makeItem(item, card));
  }

  // Split text into strings and short clickable links, e.g. "youtube.com ↗".
  function linkify(text) {
    return text.split(/(https?:\/\/\S+)/).map((part) => {
      if (!/^https?:\/\//.test(part) || !URL.canParse(part)) return part;
      const link = document.createElement("a");
      link.href = part;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = `${new URL(part).hostname.replace(/^www\./, "")} ↗`;
      css(link, { color: COLORS.accent });
      return link;
    });
  }

  function makeItem(item, card) {
    const row = document.createElement("li");
    css(row, { fontSize: "17px" });
    // Only the box and the title are in the label, so only they tick the
    // item. Tapping a link in the note opens the link instead.
    const label = document.createElement("label");
    css(label, {
      display: "inline-flex",
      alignItems: "center",
      gap: "10px",
      cursor: "pointer",
    });

    const box = document.createElement("input");
    box.type = "checkbox";
    css(box, {
      width: "18px",
      height: "18px",
      margin: "0",
      flex: "0 0 auto",
      accentColor: COLORS.accent,
      cursor: "pointer",
    });

    const title = document.createElement("span");
    title.textContent = item.label;
    // The title and the note cross out together when ticked.
    const text = document.createElement("span");
    text.append(label);
    if (item.note) {
      const note = document.createElement("span");
      note.append(" ", ...linkify(item.note));
      css(note, { fontSize: "13px", color: COLORS.muted });
      text.append(note);
    }

    const paint = () =>
      css(text, {
        textDecoration: box.checked ? "line-through" : "none",
        opacity: box.checked ? "0.5" : "1",
      });
    box.addEventListener("change", async () => {
      paint();
      box.disabled = true; // one save at a time, so they land in order
      try {
        await providers.get(state.activeProviderId).toggle(item.id, box.checked, card);
        if (state.card === card) state.refs.meta.textContent = composeMeta(card);
      } catch (error) {
        console.warn("[overlay] toggle() failed:", error);
        box.checked = !box.checked;
        paint();
        if (state.card === card) {
          state.refs.meta.textContent = "Could not save that — try again";
        }
      }
      box.disabled = false;
    });

    label.append(box, title);
    row.append(text);
    return row;
  }

  // ---------- adding to a deck ----------

  function renderAddButtons() {
    const { addButtons } = state.refs;
    if (!addButtons) return;
    addButtons.textContent = "";
    const buttons = [...providers]
      .filter(([, { add }]) => add)
      .map(([id, { add }]) => ({ label: add.label, onClick: () => openAddForm(id) }));
    for (const { label, onClick } of [...buttons, ...headerButtons]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "add";
      button.textContent = label;
      css(button, { ...HEADER_BUTTON, color: COLORS.accent });
      button.addEventListener("click", onClick);
      addButtons.append(button);
    }
  }

  // A modal <dialog> near the top of the screen: the sheet is too short for a
  // form, and a phone's keyboard would cover it.
  function openAddForm(providerId) {
    const { add } = providers.get(providerId);
    const dialog = document.createElement("dialog");
    dialog.className = "add-form";
    css(dialog, {
      pointerEvents: "auto", // the host lets clicks through
      width: "min(440px, calc(100vw - 32px))",
      margin: "24px auto auto",
      boxSizing: "border-box",
      padding: "18px",
      border: `1px solid ${COLORS.border}`,
      borderRadius: "12px",
      background: COLORS.background,
      color: COLORS.text,
      font: `14px/1.5 ${FONT_STACK}`,
      textAlign: "left",
    });
    // Typing must not trigger the site's shortcuts, nor Escape restore the sheet.
    for (const type of ["keydown", "keypress", "keyup"]) {
      dialog.addEventListener(type, (event) => event.stopPropagation());
    }

    const form = document.createElement("form");
    css(form, { display: "flex", flexDirection: "column", gap: "12px", margin: "0" });
    const heading = document.createElement("h2");
    heading.textContent = add.heading;
    css(heading, { margin: "0", fontSize: "17px" });
    form.append(heading);

    const controls = {};
    for (const field of add.fields) {
      const label = document.createElement("label");
      label.textContent = field.label;
      css(label, { color: COLORS.muted, fontSize: "13px" });
      const control = document.createElement(field.multiline ? "textarea" : "input");
      control.name = field.name;
      control.required = Boolean(field.required);
      control.autocomplete = "off";
      css(control, {
        display: "block",
        width: "100%",
        boxSizing: "border-box",
        marginTop: "4px",
        padding: "9px 10px",
        font: `16px/1.4 ${FONT_STACK}`, // smaller makes some phones zoom in
        border: `1px solid ${COLORS.border}`,
        borderRadius: "8px",
        background: COLORS.surface,
        color: COLORS.text,
        colorScheme: "dark",
        resize: "vertical",
      });
      label.append(control);
      form.append(label);
      controls[field.name] = control;
    }

    const status = document.createElement("p");
    status.setAttribute("role", "status");
    css(status, { margin: "0", minHeight: "21px", fontSize: "13px" });
    const say = (text, ok) => {
      status.textContent = text;
      status.style.color = ok ? "#4ade80" : "#fca5a5";
    };

    const close = makeButton("Close");
    css(close, { background: COLORS.surface, color: COLORS.text });
    close.addEventListener("click", () => dialog.close());
    const save = makeButton("Add");
    save.type = "submit";
    const buttons = document.createElement("div");
    css(buttons, { display: "flex", justifyContent: "flex-end", gap: "8px" });
    buttons.append(close, save);
    form.append(status, buttons);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (save.disabled) return; // still saving the last one
      const values = {};
      for (const [name, control] of Object.entries(controls)) {
        values[name] = control.value.trim();
      }
      const missing = add.fields.find((f) => f.required && !values[f.name]);
      if (missing) {
        say(`Fill in “${missing.label}”.`, false);
        return;
      }
      save.disabled = true;
      say("Saving…", true);
      try {
        await add.save(values);
        // Stay open and empty, ready for the next one.
        form.reset();
        say(`Added “${values[add.fields[0].name]}”.`, true);
        controls[add.fields[0].name].focus();
        refreshAfterAdd(providerId);
      } catch (error) {
        say(error.message, false);
      }
      save.disabled = false;
    });

    dialog.addEventListener("close", () => dialog.remove());
    dialog.append(form);
    state.shadow.append(dialog);
    dialog.showModal();
    controls[add.fields[0].name].focus();
  }

  // Bring the new item into view if its deck is the one showing. A list shown by
  // Mix is reloaded in place, because asking Mix for a card would move it on.
  async function refreshAfterAdd(providerId) {
    if (state.activeProviderId === providerId) {
      renderCard();
      return;
    }
    const card = state.card;
    if (card?.sourceId !== providerId || !card.items) return;
    try {
      const { items } = await providers.get(providerId).next();
      if (!items || state.card !== card) return;
      state.card = { ...card, items };
      renderItems(state.card);
    } catch (error) {
      console.warn("[overlay] could not refresh the list:", error);
    }
  }

  // ---------- header buttons ----------

  // Icons rather than words, to keep the header light. Drawn on a 16 by 16 grid.
  const ICONS = {
    maximize: "M3 3h10v10H3z",
    restore: "M3 5.5h7.5V13H3z M5.5 5.5V3H13v7.5h-2.5",
    edit: "M3 13l.7-3L10.5 3.2l2.3 2.3L6 12.3z M9 4.7L11.3 7",
    flag: "M5 5.8a3 3 0 1 1 4.4 2.6c-.9.5-1.4 1-1.4 2.1 M8 13v.2",
    remove: "M2.5 4.5h11 M6 4.5V2.5h4v2 M4 4.5l.6 9h6.8l.6-9 M6.8 7v4 M9.2 7v4",
  };

  // Built node by node: sites with Trusted Types refuse innerHTML.
  function setIcon(button, name, label) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    const path = document.createElementNS(NS, "path");
    const attributes = {
      viewBox: "0 0 16 16",
      width: "20",
      height: "20",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.3",
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      "aria-hidden": "true",
    };
    for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    css(svg, { display: "block" });
    button.replaceChildren(svg);
    button.title = label;
    button.setAttribute("aria-label", label);
    css(button, { padding: "4px", borderColor: "transparent", color: COLORS.text });
  }

  function setText(button, text) {
    button.textContent = text;
    button.removeAttribute("title");
    button.removeAttribute("aria-label");
    css(button, { padding: HEADER_BUTTON.padding, borderColor: COLORS.border, color: COLORS.muted });
  }

  // ---------- removing a card ----------

  // Removing takes two clicks on the same button: the first only arms it.
  function armRemove(armed) {
    const { remove, flag, edit } = state.refs;
    if (!remove) return;
    state.removeArmed = armed;
    // The longer label needs the room of the other two on a phone.
    flag.style.display = state.canFlag && !armed ? "" : "none";
    edit.style.display = state.canEdit && !armed ? "" : "none";
    if (armed) setText(remove, "Confirm remove");
    else setIcon(remove, "remove", "Remove");
    css(remove, {
      background: armed ? GRADE_TONES.bad.background : "transparent",
      color: armed ? GRADE_TONES.bad.color : COLORS.text,
    });
  }

  // Show each button only for a card that allows it; null hides them all.
  function syncCardButtons(card) {
    const { remove, flag } = state.refs;
    if (!remove) return;
    const provider = providers.get(state.activeProviderId);
    remove.style.display = card?.removable && provider?.remove ? "" : "none";
    remove.disabled = false;
    flag.disabled = false;
    state.canFlag = Boolean(card?.flaggable && provider?.flag);
    state.canEdit = Boolean(card?.editable && provider?.edit);
    armRemove(false);
  }

  // Waits for the write, unlike gradeCard: the next card is fetched from the
  // same table, so fetching too early would bring the removed card back.
  async function removeCard() {
    const provider = providers.get(state.activeProviderId);
    const card = state.card;
    if (!provider?.remove || !card?.removable) return;
    if (!state.removeArmed) {
      armRemove(true);
      return;
    }

    const { remove, meta } = state.refs;
    remove.disabled = true;
    try {
      await provider.remove(card);
    } catch (error) {
      console.warn("[overlay] remove() failed:", error);
      if (state.card === card) {
        syncCardButtons(card);
        meta.textContent = "Could not remove this card — try again";
      }
      return;
    }
    // The user may have graded the card or switched deck in the meantime.
    if (state.card === card) renderCard();
  }

  // ---------- marking a card as unclear ----------

  // One click is enough: nothing is lost, the card waits to be looked at.
  async function flagCard() {
    const provider = providers.get(state.activeProviderId);
    const card = state.card;
    if (!provider?.flag || !card?.flaggable) return;

    const { flag, meta } = state.refs;
    flag.disabled = true;
    try {
      await provider.flag(card);
    } catch (error) {
      console.warn("[overlay] flag() failed:", error);
      if (state.card === card) {
        syncCardButtons(card);
        meta.textContent = "Could not mark this card — try again";
      }
      return;
    }
    if (state.card === card) renderCard();
  }

  // ---------- editing a card ----------

  // Stays on the card, so asks for no next one: that would use up a turn in Mix.
  async function editCard() {
    const provider = providers.get(state.activeProviderId);
    const card = state.card;
    if (!provider?.edit || !card?.editable) return;
    let changes = null;
    try {
      changes = await provider.edit(card);
    } catch (error) {
      console.warn("[overlay] edit() failed:", error);
      if (state.card === card) state.refs.meta.textContent = "Could not edit this card — try again";
      return;
    }
    if (!changes) return;
    Object.assign(card, changes);
    if (state.card !== card) return;

    const { prompt, answer, detail, primary } = state.refs;
    styleCurrentCard(); // full type size again, for fitCard()
    renderText(prompt, card.prompt);
    renderText(answer, card.answer ?? "");
    renderText(detail, card.detail ?? "");
    answer.style.display = "none";
    detail.style.display = "none";
    primary.disabled = !card.answer && !card.detail;
    if (state.answered) revealAnswer();
    else fitCard();
  }

  // ---------- card rendering ----------

  async function renderCard() {
    syncCardButtons(null); // back once the next card is in
    const provider = providers.get(state.activeProviderId);
    if (!provider) {
      state.card = null;
      state.refs.prompt.textContent = "No deck";
      state.refs.answer.style.display = "none";
      state.refs.detail.style.display = "none";
      state.refs.meta.textContent =
        "Register one with productivityOverlay.registerProvider";
      state.refs.primary.disabled = true;
      renderGrades(null);
      return;
    }

    state.answered = false;

    let card = null;
    try {
      card = await provider.next();
    } catch (error) {
      console.error("[overlay] Provider failed to produce a card:", error);
      state.refs.meta.textContent = "Provider error — see console";
      state.refs.primary.disabled = true;
      renderGrades(null);
      return;
    }

    // A newer render may have started while this one was awaiting.
    if (providers.get(state.activeProviderId) !== provider) return;

    state.card = card ?? null;
    syncCardButtons(state.card);
    styleCurrentCard();
    renderText(state.refs.prompt, card?.prompt ?? "—");
    const { video } = state.refs;
    if (card?.video) {
      video.src = card.video;
      video.style.display = "";
    } else if (video.getAttribute("src")) {
      // Stop the last one playing and drop it.
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.style.display = "none";
    }
    if (card?.image) {
      state.refs.image.src = card.image;
      state.refs.image.style.display = "";
    } else {
      state.refs.image.removeAttribute("src");
      state.refs.image.style.display = "none";
    }
    renderText(state.refs.answer, card?.answer ?? "");
    renderText(state.refs.detail, card?.detail ?? "");
    state.refs.meta.textContent = composeMeta(card);
    state.refs.answer.style.display = "none";
    state.refs.detail.style.display = "none";
    state.refs.primary.textContent = card?.revealLabel ?? "Reveal";
    state.refs.primary.disabled = !card?.answer && !card?.detail;

    // Graded cards still start hidden; the buttons only appear on reveal.
    renderGrades(null);
    renderItems(card);
    renderCounter(card);
    if (card?.items) return;
    if (card?.upfront) revealAnswer();
    else fitCard();
  }

  function revealAnswer() {
    if (!state.card) return;
    state.answered = true;
    if (state.card.answer) state.refs.answer.style.display = "";
    if (state.card.detail) state.refs.detail.style.display = "";
    state.refs.meta.textContent = composeMeta(state.card);

    if (Array.isArray(state.card.grades) && state.card.grades.length > 0) {
      renderGrades(state.card);
    } else {
      state.refs.primary.textContent = state.card.nextLabel ?? "Next";
      state.refs.primary.disabled = false;
    }
    fitCard();
  }

  // ---------- open / close ----------

  // Not remembered: the next page starts with the normal sheet, or every site
  // would open covered.
  function setMaximized(maximized) {
    if (state.mode === "pinned") return; // already the whole page
    const { panel, maximize } = state.refs;
    state.maximized = maximized;
    panel.style.height = maximized ? "100%" : `${CONFIG.sheetHeightPercent}%`;
    if (maximized) setIcon(maximize, "restore", "Restore");
    else setIcon(maximize, "maximize", "Maximize");
    // The room changed, so start from the full type size and fit again.
    styleCurrentCard();
    if (!state.card?.items) fitCard();
  }

  function setActiveProvider(id) {
    if (!providers.has(id)) return;
    state.activeProviderId = id;
    syncToActiveProvider();
    if (state.visible) renderCard();
  }

  // Cycle to the next deck and remember it. There are only a handful of decks,
  // so insertion order is a stable, predictable cycle.
  function cycleProvider() {
    if (providers.size < 2) return;
    const ids = [...providers.keys()];
    const nextId = ids[(ids.indexOf(state.activeProviderId) + 1) % ids.length];
    state.preferredProviderId = nextId;
    writeState({ providerId: nextId });
    setActiveProvider(nextId);
  }

  function showSheet() {
    if (!ensureUi()) return;
    if (state.visible) return;

    if (!state.activeProviderId) {
      const first = providers.keys().next();
      if (!first.done) setActiveProvider(first.value);
    }

    state.visible = true;

    const { panel } = state.refs;
    panel.inert = false;
    panel.removeAttribute("aria-hidden");
    // Next frame, so the transform transition actually runs.
    requestAnimationFrame(() => {
      panel.style.transform = "translateY(0)";
      positionHandle();
    });
    renderCard();
  }

  function hideSheet() {
    if (!state.visible) return;
    state.visible = false;

    const { panel } = state.refs;
    if (panel) {
      panel.style.transform = "translateY(101%)";
      panel.inert = true;
      panel.setAttribute("aria-hidden", "true");
    }
    // Hand focus back to the page if the sheet had it.
    // The add form is not part of the sheet: a phone's keyboard can make the
    // window "too small", and blurring would close the keyboard again.
    const focused = state.shadow?.activeElement;
    if (focused && panel?.contains(focused)) focused.blur();
    positionHandle();
  }

  // True for the first seconds on a site in CONFIG.delayedHosts. They count from the
  // first time the page is looked at, so a tab opened in the background gets them too.
  // Moving to another video does not load a page, so it does not start them again.
  function isDelayed() {
    if (!onHostList(CONFIG.delayedHosts)) return false;
    if (state.delayUntil === undefined) {
      const wait = CONFIG.delaySeconds * 1000;
      state.delayUntil = Date.now() + wait;
      setTimeout(syncWithEnvironment, wait + 50);
    }
    return Date.now() < state.delayUntil;
  }

  // Nothing closes the sheet on purpose. This only covers a fullscreen video
  // or a window too small to hold it, and it comes back by itself afterwards.
  function syncWithEnvironment() {
    if (state.mode !== "sheet") return;
    if (state.pinning) return; // a blocker is mid-way through replacing the page
    if (isFullscreen() || isTooSmall() || document.hidden || isDelayed()) hideSheet();
    else showSheet();
  }

  // Links a blocker keeps on the page, shown under the card.
  function renderPinnedLinks(links) {
    const row = state.refs.linkRow;
    if (!row) return;
    row.textContent = "";
    css(row, { display: "block" });
    for (const link of links) {
      if (!link?.url) continue;
      const anchor = document.createElement("a");
      anchor.href = link.url;
      anchor.target = "_blank";
      anchor.rel = "noopener";
      anchor.textContent = link.label ?? link.url;
      css(anchor, {
        color: COLORS.muted,
        textDecoration: "underline",
        margin: "0 10px",
      });
      row.append(anchor);
    }
  }

  // Called by a site blocker that has replaced its page. The sheet becomes the
  // page: it fills the viewport, shows now, and stays up.
  function pin(options = {}) {
    // If this is a site where the sheet opens by itself, it may already be up
    // by the time a blocker gets here. Take it down first, so the switch to the
    // full-page card is one clean step and no flash of the bottom sheet.
    if (state.mode === "pinned" && state.pinnedDone) return;
    clearTimeout(state.showTimer);
    state.pinning = true;
    state.mode = "pinned";
    hideSheet();
    if (!ensureUi()) {
      state.pinning = false;
      return;
    }

    // There is no page behind the sheet, so the sheet is the page: fill the
    // viewport, and catch clicks everywhere so a click beside a button does
    // not fall through to the empty document and the site's own shortcuts.
    const { panel } = state.refs;
    css(panel, { height: "100%", maxWidth: "720px", margin: "0 auto" });
    css(state.host, { pointerEvents: "auto" });
    // No page left to open it from, so the little "Study" tab has no use.
    state.refs.handle.style.display = "none";
    state.refs.maximize.style.display = "none"; // already the whole page

    const links = Array.isArray(options.links) ? options.links : [];
    if (links.length > 0) renderPinnedLinks(links);

    state.pinning = false;
    state.pinnedDone = true;
    showSheet();
  }

  // ---------- provider registry ----------

  function registerProvider(provider) {
    if (
      !provider ||
      typeof provider.id !== "string" ||
      typeof provider.next !== "function"
    ) {
      throw new TypeError(
        "Overlay provider needs a string id and a next() function"
      );
    }

    providers.set(provider.id, {
      title: provider.title ?? provider.id,
      style: provider.style ?? {},
      next: provider.next,
      grade: typeof provider.grade === "function" ? provider.grade : null,
      remove: typeof provider.remove === "function" ? provider.remove : null,
      flag: typeof provider.flag === "function" ? provider.flag : null,
      edit: typeof provider.edit === "function" ? provider.edit : null,
      toggle: typeof provider.toggle === "function" ? provider.toggle : null,
      add: provider.add ?? null,
    });
    renderAddButtons();

    // A stored preference wins; otherwise the first registration becomes active.
    if (!state.activeProviderId || provider.id === state.preferredProviderId) {
      setActiveProvider(provider.id);
    }
    updateDeckAffordance();

    return () => providers.delete(provider.id);
  }

  // For a script with a form of its own, e.g. content/add-card.js. The button is
  // there on every deck, beside those of the decks' `add`.
  function addHeaderButton(label, onClick) {
    headerButtons.push({ label, onClick });
    renderAddButtons();
  }

  globalThis[GLOBAL_KEY] = {
    registerProvider,
    addHeaderButton,
    unregisterProvider: (id) => providers.delete(id),
    setProvider: (id) => {
      state.preferredProviderId = id;
      writeState({ providerId: id });
      setActiveProvider(id);
    },
    cycleProvider,
    open: showSheet,
    close: hideSheet, // not wired to any button
    pin,
    isPinned: () => state.mode === "pinned",
    isOpen: () => state.visible,
    getProviders: () => [...providers.keys()],
    getProvider: (id) => providers.get(id),
    getActiveProvider: () => state.activeProviderId,
    config: CONFIG,
  };

  // ---------- where to show ----------

  async function readDisplayMode() {
    if (!hasExtensionStorage()) return "news";
    try {
      const data = await chrome.storage.local.get(CONFIG.displayModeKey);
      return data?.[CONFIG.displayModeKey];
    } catch (error) {
      console.warn("[overlay] Could not read the display mode:", error);
      return "news";
    }
  }

  // Runs at load and again whenever the choice changes, so open tabs follow
  // along without a reload.
  function applyDisplayMode(displayMode) {
    if (state.mode === "pinned") return; // a blocked feed keeps its card
    const wanted = displayMode === "all" || isGoogleSearch() || isDistractingSite();
    if (wanted && !isQuietSite()) {
      state.mode = "sheet";
      syncWithEnvironment();
      return;
    }
    state.mode = null;
    hideSheet();
    // Take the "Study" tab away too; ensureUi() rebuilds it all if needed.
    state.host?.remove();
  }

  // ---------- boot ----------

  function boot() {
    // Give way to a fullscreen video or a tiny window, and come back after.
    document.addEventListener("fullscreenchange", syncWithEnvironment);
    window.addEventListener("resize", syncWithEnvironment);
    document.addEventListener("visibilitychange", syncWithEnvironment);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && state.maximized) setMaximized(false);
    });

    globalThis.chrome?.storage?.onChanged?.addListener((changes, area) => {
      const change = changes[CONFIG.displayModeKey];
      if (area === "local" && change) applyDisplayMode(change.newValue);
    });

    Promise.all([readState(), readDisplayMode()]).then(([stored, displayMode]) => {
      if (typeof stored.providerId === "string") {
        state.preferredProviderId = stored.providerId;
        // The decks registered before this was read, so switch to it now.
        if (state.activeProviderId !== stored.providerId) {
          setActiveProvider(stored.providerId);
        }
      }
      applyDisplayMode(displayMode);
    });
  }

  boot();
})();
