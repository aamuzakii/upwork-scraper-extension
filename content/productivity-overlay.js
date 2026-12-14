// Productivity overlay.
//
// A bottom sheet that slides up from the bottom edge of the page. It exists to
// break the doom-scroll loop: it takes a slice of the screen for ~30 seconds,
// shows one card.
//
// Rules, in order of importance:
//   1. It never blocks the page. The host spans the viewport but only the sheet
//      itself accepts pointer events, and Escape always ends the current burst.
//   2. It responds to scrolling. Scroll far enough and a burst opens on its
//      own, sooner than the clock would open one.
//   3. It stays out of the way of real work. A burst is postponed while you are
//      typing, while the tab is hidden, and while a video is fullscreen.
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
//     id: "hsk4",
//     title: "Chinese · HSK 4",          // also the deck-switch button label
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
// @typedef {Object} OverlayCard
// @property {string} prompt  Always-visible text, e.g. the character.
// @property {string} [answer]  Revealed on click, e.g. pinyin or who said it.
// @property {string} [detail]  Revealed with the answer, e.g. the meaning.
// @property {string} [meta]  Small status line, e.g. "HSK 4 · 12/50".
// @property {string} [revealLabel]  Primary button before reveal.
// @property {string} [nextLabel]  Primary button after reveal.
// @property {OverlayGrade[]} [grades]  If set, the card is graded on reveal
//   instead of showing a single "Next": each button calls provider.grade().
//   Decks that are just a shuffled list (HSK, quotes) leave this off and keep
//   the plain reveal -> next flow.
//
// @typedef {Object} OverlayGrade
// @property {string} id  Passed back to provider.grade(), e.g. "again".
// @property {string} label  Button text, e.g. "Again".
// @property {string} [hint]  Small second line, e.g. the interval it earns.
// @property {string} [tone]  "bad" | "ok" | "good" | "great" tints the button.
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
// @property {(gradeId: string) => void | Promise<void>} [grade]  Called when a
//   graded card's button is pressed. The overlay does not wait for it before
//   moving on, so a slow write never stalls the sheet.

(() => {
  const GLOBAL_KEY = "productivityOverlay";
  if (globalThis[GLOBAL_KEY]) return;

  const CONFIG = {
    // Layout: a full-width sheet anchored to the bottom edge.
    sheetHeightPercent: 26, // one quarter of the viewport, always
    // Timing.
    sessionDurationMs: 30_000, // how long one burst stays up
    intervalMs: 5 * 60_000, // gap between scheduled bursts
    firstDelayMs: 12_000, // delay before the first burst on a page
    typingDeferMs: 30_000, // wait this long if you are mid-sentence
    // Open a burst on your own scrolling, not just on the clock.
    scrollTrigger: {
      enabled: true,
      stepScrollPx: 900, // one "step" of scrolling
      steps: 3, // steps of scrolling that earn an immediate burst
      cooldownMs: 90_000, // never two scroll-triggered bursts in a row
    },
    // Hostname suffixes where the overlay must never open on its own.
    disabledHosts: [],
    storageKey: "productivityOverlay",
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

  // Neutral fallback look. Every deck overrides what it needs.
  const DEFAULT_CARD_STYLE = {
    promptFont: `600 clamp(20px, 5vw, 30px)/1.35 ${FONT_STACK}`,
    promptWeight: "400",
    promptLetterSpacing: "0",
    answerFont: `600 13px/1.4 ${FONT_STACK}`,
    answerLetterSpacing: "0.04em",
  };

  const providers = new Map();

  const state = {
    activeProviderId: null,
    preferredProviderId: null,
    visible: false,
    pinned: false, // a blocker replaced the page with this overlay
    answered: false,
    pinnedLinks: null, // shown in the footer while pinned, e.g. a reading link
    card: null,
    host: null,
    shadow: null,
    showTimer: null,
    hideTimer: null,
    scrollSinceBurst: 0, // scroll since the last burst, drives the trigger
    lastBurstAt: 0,
    lastScrollY: 0,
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

  // chrome.storage.local is shared by every tab, which is what makes the
  // schedule global: one burst every `intervalMs`, not one burst per tab.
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

  function isDisabledHost() {
    const hostname = location.hostname;
    return CONFIG.disabledHosts.some(
      (suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`)
    );
  }

  function isTyping() {
    const element = document.activeElement;
    if (!element) return false;
    if (element.isContentEditable) return true;
    return ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName);
  }

  function isFullscreen() {
    return Boolean(document.fullscreenElement);
  }

  function isTooSmall() {
    return window.innerWidth < 260 || window.innerHeight < 240;
  }

  function onScroll() {
    const y = window.scrollY || 0;
    const delta = Math.abs(y - state.lastScrollY);
    state.lastScrollY = y;
    if (delta <= 0) return;

    state.scrollSinceBurst += delta;
    maybeOpenOnScroll();
  }

  function maybeOpenOnScroll() {
    const { enabled, steps: triggerSteps, stepScrollPx, cooldownMs } =
      CONFIG.scrollTrigger;
    if (!enabled || state.pinned || state.visible) return;
    if (state.scrollSinceBurst < triggerSteps * stepScrollPx) return;
    if (Date.now() - state.lastBurstAt < cooldownMs) return;
    if (document.hidden || isTyping() || isFullscreen() || isTooSmall()) return;

    state.scrollSinceBurst = 0;
    openOverlay({ manual: false });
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

    // The header carries only the deck name. There is still no × and no
    // minimize: a burst ends on its timer or on Escape.
    const header = document.createElement("header");
    css(header, {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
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
    header.append(title);

    const body = document.createElement("div");
    body.className = "body";
    css(body, {
      flex: "1 1 auto",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "8px",
      textAlign: "center",
      overflowY: "auto",
      minHeight: "0",
    });

    const prompt = document.createElement("p");
    prompt.className = "prompt";
    css(prompt, {
      margin: "0",
      font: DEFAULT_CARD_STYLE.promptFont,
      fontWeight: DEFAULT_CARD_STYLE.promptWeight,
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
    });

    const detail = document.createElement("p");
    detail.className = "detail";
    css(detail, {
      margin: "0",
      display: "none",
      font: `clamp(12.5px, 3.3vw, 15px)/1.45 ${FONT_STACK}`,
      color: COLORS.muted,
      maxWidth: "46ch",
    });

    body.append(prompt, answer, detail);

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
    handle.addEventListener("click", () => openOverlay({ manual: true }));

    shadow.append(panel, handle);
    root.appendChild(host);

    state.host = host;
    state.shadow = shadow;
    state.refs = {
      panel,
      handle,
      title,
      prompt,
      answer,
      detail,
      meta,
      primary,
      gradeRow,
      linkRow,
      footer,
    };
    // The registry may already have an active deck (it registers before any
    // UI exists), so paint from it now rather than trusting the defaults.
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
  // id to the provider and advances as soon as the provider returns — the write
  // itself is fire-and-forget, so a slow Supabase call cannot stall the sheet.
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

      button.addEventListener("click", () => gradeCard(grade.id));
      gradeRow.append(button);
    }
  }

  function gradeCard(gradeId) {
    const provider = providers.get(state.activeProviderId);
    const card = state.card;
    if (!provider || !card) return;

    // Fire-and-forget the write, then move straight to the next card.
    if (typeof provider.grade === "function") {
      Promise.resolve()
        .then(() => provider.grade(gradeId, card))
        .catch((error) =>
          console.warn("[overlay] grade() failed:", error)
        );
    }
    renderCard();
  }

  // ---------- card rendering ----------

  async function renderCard() {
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
    state.refs.prompt.textContent = card?.prompt ?? "—";
    state.refs.answer.textContent = card?.answer ?? "";
    state.refs.detail.textContent = card?.detail ?? "";
    state.refs.meta.textContent = composeMeta(card);
    state.refs.answer.style.display = "none";
    state.refs.detail.style.display = "none";
    state.refs.primary.textContent = card?.revealLabel ?? "Reveal";
    state.refs.primary.disabled = !card?.answer && !card?.detail;

    // Graded cards still start hidden; the buttons only appear on reveal.
    renderGrades(null);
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
    }
  }

  // ---------- open / close ----------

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

  function claimBurstSlot() {
    // Written before showing so other tabs skip this burst.
    return writeState({ nextShowAt: Date.now() + CONFIG.intervalMs });
  }

  function openOverlay(options = {}) {
    if (isTooSmall() || isFullscreen()) return;
    if (!ensureUi()) return;

    if (!state.activeProviderId) {
      const first = providers.keys().next();
      if (!first.done) setActiveProvider(first.value);
    }

    state.visible = true;
    state.lastBurstAt = Date.now();
    state.scrollSinceBurst = 0;

    const { panel } = state.refs;
    panel.inert = false;
    panel.removeAttribute("aria-hidden");
    // Next frame, so the transform transition actually runs.
    requestAnimationFrame(() => {
      panel.style.transform = "translateY(0)";
      positionHandle();
    });
    renderCard();

    if (options.manual !== true) claimBurstSlot();

    clearTimeout(state.hideTimer);
    // A pinned sheet stays up: there is no feed underneath to get back to.
    if (!state.pinned) {
      state.hideTimer = setTimeout(() => endBurst(), CONFIG.sessionDurationMs);
    }
  }

  // Called by a site blocker that has replaced its page. The sheet becomes the
  // page: it fills the viewport, opens now, stays open, and the scheduled
  // bursts stop, since there is nothing left to interrupt.
  function pin(options = {}) {
    if (state.pinned) {
      openOverlay({ manual: true });
      return;
    }
    state.pinned = true;
    clearTimeout(state.showTimer);
    if (!ensureUi()) return;

    // There is no page behind the sheet, so the sheet is the page: fill the
    // viewport, and catch clicks everywhere so a click beside a button does
    // not fall through to the empty document and the site's own shortcuts.
    const { panel } = state.refs;
    css(panel, { height: "100%", maxWidth: "720px", margin: "0 auto" });
    css(state.host, { pointerEvents: "auto" });
    // No page left to open it from, so the little "Study" tab has no use.
    state.refs.handle.style.display = "none";

    const links = Array.isArray(options.links) ? options.links : [];
    if (links.length > 0) renderPinnedLinks(links);

    openOverlay({ manual: true });
  }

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
      });
      row.append(anchor);
    }
  }

  function endBurst() {
    if (!state.visible) return;
    state.visible = false;
    clearTimeout(state.hideTimer);
    const { panel } = state.refs;
    if (panel) {
      panel.style.transform = "translateY(101%)";
      panel.inert = true;
      panel.setAttribute("aria-hidden", "true");
    }
    // Hand focus back to the page if the sheet had it, or Escape leaves focus
    // trapped on a button that has just slid off-screen.
    if (state.shadow?.activeElement) state.shadow.activeElement.blur();
    positionHandle();
    scheduleNextBurst();
  }

  function scheduleNextBurst() {
    clearTimeout(state.showTimer);
    runSchedule();
  }

  // ---------- schedule ----------

  async function runSchedule() {
    // A burst is on screen; its hide timer owns the flow.
    if (state.visible) return;

    if (document.hidden) {
      // Wait for the tab to come back rather than burning timers in the dark.
      state.showTimer = setTimeout(runSchedule, CONFIG.typingDeferMs);
      return;
    }

    if (state.pinned) return;

    const stored = await readState();
    const now = Date.now();
    let nextShowAt = Number(stored.nextShowAt);

    if (!Number.isFinite(nextShowAt) || nextShowAt <= 0) {
      nextShowAt = now + CONFIG.firstDelayMs;
      await writeState({ nextShowAt });
    }

    const remaining = nextShowAt - now;
    if (remaining > 0) {
      clearTimeout(state.showTimer);
      state.showTimer = setTimeout(runSchedule, Math.min(remaining, 2 ** 31 - 1));
      return;
    }

    if (isTyping() || isFullscreen() || isTooSmall()) {
      state.showTimer = setTimeout(runSchedule, CONFIG.typingDeferMs);
      return;
    }

    await claimBurstSlot();
    openOverlay({ manual: false });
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
    });

    // A stored preference wins; otherwise the first registration becomes active.
    if (!state.activeProviderId || provider.id === state.preferredProviderId) {
      setActiveProvider(provider.id);
    }
    updateDeckAffordance();

    return () => providers.delete(provider.id);
  }

  globalThis[GLOBAL_KEY] = {
    registerProvider,
    unregisterProvider: (id) => providers.delete(id),
    setProvider: (id) => {
      state.preferredProviderId = id;
      writeState({ providerId: id });
      setActiveProvider(id);
    },
    cycleProvider,
    open: () => openOverlay({ manual: true }),
    pin,
    isPinned: () => state.pinned,
    close: endBurst, // for tests and conflicts; not wired to any button
    isOpen: () => state.visible,
    getProviders: () => [...providers.keys()],
    getActiveProvider: () => state.activeProviderId,
    config: CONFIG,
  };

  // ---------- boot ----------

  function startTracking() {
    state.lastScrollY = window.scrollY || 0;
    window.addEventListener("scroll", onScroll, { passive: true });

    // Escape ends the current burst. It does not cancel the next one.
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape" || !state.visible) return;
        // On a page a blocker replaced, the card is all there is, so there is
        // nothing to close it in favour of.
        if (state.pinned) return;
        state.scrollSinceBurst = 0;
        endBurst();
        claimBurstSlot();
      },
      true
    );

    // A fullscreen video should not get a card over the credits.
    document.addEventListener("fullscreenchange", () => {
      if (isFullscreen()) endBurst();
    });
  }

  function boot() {
    if (isDisabledHost()) return;

    // Registered before any await so no event is missed.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) scheduleNextBurst();
    });
    window.addEventListener("focus", () => scheduleNextBurst());
    readState().then((stored) => {
      if (typeof stored.providerId === "string") {
        state.preferredProviderId = stored.providerId;
      }
      startTracking();
      scheduleNextBurst();
    });
  }

  boot();
})();