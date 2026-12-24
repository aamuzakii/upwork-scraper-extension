// "Add a flashcard": a floating form for putting a new card in an Anki deck.
//
// service-worker.js opens it, from the extension icon or its right-click menu,
// and so does the overlay's "+ Card" button.
// content/providers/anki.js knows the decks, their field names and how to save.
//
// Below the form is the choice of where the overlay shows. It is the same setting
// as in the icon's right-click menu, which Firefox for Android does not have.

(() => {
  const anki = globalThis.productivityOverlayAnki;
  if (!anki || !globalThis.chrome?.runtime?.onMessage) return;

  const MAX_LENGTH = { front: 200, back: 500, extra: 2000 }; // as in sql/anki-add.sql
  const DECK_KEY = "productivityOverlayAddDeck";
  // Key and values as in service-worker.js and content/productivity-overlay.js.
  const DISPLAY_KEY = "productivityOverlayDisplayMode";
  const DISPLAY_MODES = {
    news: "Only distracting sites (social media, news, Google search)",
    all: "Every website",
  };

  let form = null; // built on first use; kept, so closing does not lose the text

  // GitHub's dark theme (Primer), so the form looks like a PR review box.
  const C = {
    canvas: "#0d1117",
    overlay: "#161b22",
    border: "#30363d",
    text: "#e6edf3",
    muted: "#8b949e",
    accent: "#1f6feb",
    button: "#21262d",
    green: "#238636",
    success: "#3fb950",
    danger: "#f85149",
  };
  const STYLE = `
    dialog::backdrop { background: transparent; }
    input:focus, select:focus, textarea:focus {
      outline: none;
      border-color: ${C.accent} !important;
      box-shadow: inset 0 0 0 1px ${C.accent};
    }
    button:hover:not(:disabled) { filter: brightness(1.15); }
    button:disabled { opacity: 0.6; cursor: default !important; }
  `;

  function css(element, styles) {
    Object.assign(element.style, styles);
    return element;
  }

  function build() {
    const host = document.createElement("div");
    host.id = "productivity-add-card-host";
    const shadow = host.attachShadow({ mode: "open" });
    // Typing in the form must not trigger the site's keyboard shortcuts.
    for (const type of ["keydown", "keypress", "keyup"]) {
      host.addEventListener(type, (event) => event.stopPropagation());
    }

    // A modal <dialog> sits above everything, the overlay included, and brings
    // focus handling and Escape with it. It sits in the top-right corner with a
    // clear backdrop, so it stays out of the way.
    const dialog = css(document.createElement("dialog"), {
      position: "fixed",
      inset: "16px 16px auto auto",
      margin: "0",
      width: "min(380px, calc(100vw - 32px))",
      maxHeight: "calc(100vh - 32px)",
      overflowY: "auto",
      boxSizing: "border-box",
      padding: "16px",
      border: `1px solid ${C.border}`,
      borderRadius: "6px",
      background: C.overlay,
      color: C.text,
      font: "14px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif",
      boxShadow: "0 8px 24px rgba(1, 4, 9, 0.85)",
      textAlign: "left",
    });
    const element = css(document.createElement("form"), {
      display: "flex",
      flexDirection: "column",
      gap: "12px",
      margin: "0",
    });

    const heading = css(document.createElement("h2"), {
      margin: "0 -16px",
      padding: "0 16px 12px",
      borderBottom: `1px solid ${C.border}`,
      fontSize: "14px",
      fontWeight: "600",
    });
    heading.textContent = "Add a flashcard";
    element.append(heading);

    function addField(control) {
      const label = css(document.createElement("label"), {
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        color: C.text,
        fontSize: "14px",
        fontWeight: "600",
      });
      const name = document.createElement("span");
      css(control, {
        font: "inherit",
        fontWeight: "400",
        fontSize: "14px",
        lineHeight: "20px",
        padding: "5px 12px",
        border: `1px solid ${C.border}`,
        borderRadius: "6px",
        background: C.canvas,
        color: C.text,
        colorScheme: "dark",
        boxSizing: "border-box",
        width: "100%",
      });
      label.append(name, control);
      element.append(label);
      return { name, control };
    }

    const deck = addField(document.createElement("select"));
    deck.name.textContent = "Category";
    for (const category of anki.categories) {
      const option = document.createElement("option");
      option.value = option.textContent = category.deck;
      deck.control.append(option);
    }

    const front = addField(document.createElement("input"));
    const back = addField(document.createElement("input"));
    const extra = addField(document.createElement("textarea"));
    front.control.required = true;
    back.control.required = true;
    extra.control.rows = 3;
    extra.control.style.resize = "vertical";
    const fields = { front, back, extra };
    for (const key of Object.keys(fields)) {
      fields[key].control.autocomplete = "off";
    }

    const status = css(document.createElement("p"), {
      margin: "0",
      minHeight: "18px",
      fontSize: "12px",
    });
    status.setAttribute("role", "status");

    const buttons = css(document.createElement("div"), {
      display: "flex",
      justifyContent: "flex-end",
      gap: "8px",
    });
    const makeButton = (text, type, background, color, border) => {
      const button = css(document.createElement("button"), {
        font: "inherit",
        fontSize: "14px",
        fontWeight: "500",
        lineHeight: "20px",
        padding: "5px 16px",
        border: `1px solid ${border}`,
        borderRadius: "6px",
        cursor: "pointer",
        background,
        color,
      });
      button.type = type;
      button.textContent = text;
      buttons.append(button);
      return button;
    };
    const close = makeButton("Close", "button", C.button, C.text, C.border);
    const save = makeButton("Add card", "submit", C.green, "#ffffff", "rgba(240, 246, 252, 0.1)");
    element.append(status, buttons);

    // Saved as soon as it changes; it has nothing to do with the card.
    const display = addField(document.createElement("select"));
    display.name.textContent = "Show the overlay on";
    css(display.control.parentElement, {
      borderTop: `1px solid ${C.border}`,
      paddingTop: "12px",
      color: C.muted,
      fontSize: "12px",
    });
    for (const [mode, text] of Object.entries(DISPLAY_MODES)) {
      const option = document.createElement("option");
      option.value = mode;
      option.textContent = text;
      display.control.append(option);
    }
    display.control.addEventListener("change", () => {
      chrome.storage.local.set({ [DISPLAY_KEY]: display.control.value });
    });

    function say(text, ok) {
      status.textContent = text;
      status.style.color = ok ? C.success : C.danger;
    }

    function showFieldNames() {
      const category = anki.categories.find((c) => c.deck === deck.control.value);
      for (const key of Object.keys(fields)) {
        const name = fields[key].name;
        name.textContent = category.fields[key];
        if (key === "extra") {
          const optional = document.createElement("span");
          css(optional, { color: C.muted, fontWeight: "400" });
          optional.textContent = " (optional)";
          name.append(optional);
        }
      }
    }

    deck.control.addEventListener("change", () => {
      showFieldNames();
      chrome.storage.local.set({ [DECK_KEY]: deck.control.value });
    });
    close.addEventListener("click", () => dialog.close());

    element.addEventListener("submit", async (event) => {
      event.preventDefault();
      const card = { deck: deck.control.value };
      for (const key of Object.keys(fields)) {
        card[key] = fields[key].control.value.trim();
      }
      if (!card.front || !card.back) {
        say("Fill in the first two fields.", false);
        return;
      }

      // Refuse rather than cut: maxlength would silently drop the end of a paste.
      for (const key of Object.keys(fields)) {
        if (card[key].length > MAX_LENGTH[key]) {
          say(
            `“${fields[key].name.textContent}” is too long: ${card[key].length} of ${MAX_LENGTH[key]} characters.`,
            false
          );
          return;
        }
      }

      save.disabled = true;
      say("Saving…", true);
      try {
        await anki.addCard(card);
        // Stay open and empty, ready for the next one.
        for (const key of Object.keys(fields)) fields[key].control.value = "";
        say(`Added “${card.front}” to ${card.deck}.`, true);
        front.control.focus();
      } catch (error) {
        say(error.message, false);
      }
      save.disabled = false;
    });

    const style = document.createElement("style");
    style.textContent = STYLE;
    dialog.append(element);
    shadow.append(style, dialog);
    return { host, dialog, deck, front, display, say, showFieldNames };
  }

  async function open() {
    const firstTime = !form;
    form ??= build();
    if (firstTime) {
      const stored = (await chrome.storage.local.get(DECK_KEY))[DECK_KEY];
      const known = anki.categories.some((c) => c.deck === stored);
      form.deck.control.value = known ? stored : "English";
      form.showFieldNames();
    }
    // Read every time: the right-click menu can change it too.
    const mode = (await chrome.storage.local.get(DISPLAY_KEY))[DISPLAY_KEY];
    form.display.control.value = mode === "all" ? "all" : "news";
    // A blocked feed replaces the document, which takes the form out of it.
    if (!form.host.isConnected) document.documentElement.append(form.host);
    if (form.dialog.open) return;
    form.say("", true);
    form.dialog.showModal();
    form.front.control.focus();
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "open-add-card") open();
  });
  globalThis.productivityOverlay?.addHeaderButton("+ Card", open);
})();
