// "Add a flashcard": a floating form for putting a new card in an Anki deck.
//
// service-worker.js opens it, from the extension icon or its right-click menu,
// and so does the overlay's "+ Card" button.
// content/providers/anki.js knows the decks and how to save.
//
// The same form, filled in, edits a card: see openEditForm().
//
// Below the form, in its own box, is the choice of where the overlay shows. It is
// the same setting as in the icon's right-click menu, which Firefox for Android
// does not have.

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

  const HOST_ID = "productivity-add-card-host";

  let form = null; // built on first use; kept, so closing does not lose the text

  // GitHub's dark theme (Primer), muted and see-through: the form should pass for
  // part of the page, not stand out. So no heading and no coloured button.
  const C = {
    canvas: "rgba(13, 17, 23, 0.5)",
    overlay: "rgba(22, 27, 34, 0.92)",
    border: "rgba(139, 148, 158, 0.2)",
    text: "#c9d1d9",
    muted: "#8b949e",
    focus: "rgba(139, 148, 158, 0.5)",
    option: "#161b22",
    danger: "#f85149",
  };
  const STYLE = `
    dialog::backdrop { background: transparent; }
    input:focus, select:focus, textarea:focus {
      outline: none;
      border-color: ${C.focus} !important;
    }
    option { background: ${C.option}; color: ${C.text}; }
    button:hover:not(:disabled) { filter: brightness(1.15); }
    button:disabled { opacity: 0.6; cursor: default !important; }
  `;

  function css(element, styles) {
    Object.assign(element.style, styles);
    return element;
  }

  // With a `row` of anki_cards, the form edits that card: no category or settings,
  // and it calls onSaved with the changed columns.
  function build({ row = null, onSaved } = {}) {
    const host = document.createElement("div");
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: "open" });

    // It sits in the top-right corner, out of the way. The add form is opened with
    // show(), not showModal(), which would block the page: the user copies text from
    // the page while the form is open. So it needs a z-index and its own Escape. The
    // edit form is modal, so that its card cannot change underneath it.
    const dialog = css(document.createElement("dialog"), {
      position: "fixed",
      zIndex: "2147483647", // as the overlay; the later one in the page is on top
      inset: "16px 16px auto auto",
      margin: "0",
      width: `min(${row ? 440 : 320}px, calc(100vw - 32px))`,
      maxHeight: "calc(100vh - 32px)",
      overflowY: "auto",
      boxSizing: "border-box",
      padding: "0",
      border: "none",
      background: "transparent",
      colorScheme: "dark", // for the scrollbar
      scrollbarWidth: "thin",
      color: C.text,
      font: "12px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif",
      boxShadow: "none",
      textAlign: "left",
    });
    dialog.setAttribute("aria-label", row ? "Edit this flashcard" : "Add a flashcard");
    const PANEL = {
      padding: "12px",
      border: `1px solid ${C.border}`,
      borderRadius: "6px",
      background: C.overlay,
      backdropFilter: "blur(12px)",
    };
    const element = css(document.createElement("form"), {
      ...PANEL,
      display: "flex",
      flexDirection: "column",
      gap: "8px",
      margin: "0",
    });

    function addField(control, parent = element) {
      const label = css(document.createElement("label"), {
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        color: C.muted,
        fontSize: "12px",
        fontWeight: "400",
      });
      const name = document.createElement("span");
      css(control, {
        font: "inherit",
        fontSize: "13px",
        lineHeight: "20px",
        padding: "3px 8px",
        border: `1px solid ${C.border}`,
        borderRadius: "6px",
        background: C.canvas,
        color: C.text,
        colorScheme: "dark",
        boxSizing: "border-box",
        width: "100%",
      });
      label.append(name, control);
      parent.append(label);
      return { name, control };
    }

    const deck = addField(document.createElement("select"));
    deck.name.textContent = "Category";
    for (const category of anki.categories) {
      const option = document.createElement("option");
      option.value = option.textContent = category.deck;
      deck.control.append(option);
    }

    if (row) deck.control.parentElement.remove();

    // An <input> would silently drop the line breaks of an existing card.
    const front = addField(document.createElement(row ? "textarea" : "input"));
    const back = addField(document.createElement(row ? "textarea" : "input"));
    const extra = addField(document.createElement("textarea"));
    front.control.required = true;
    back.control.required = true;
    extra.control.rows = 8;
    extra.control.style.resize = "vertical";
    front.name.textContent = "Front";
    back.name.textContent = "Back";
    extra.name.textContent = "Extra";
    const fields = { front, back, extra };
    for (const key of Object.keys(fields)) {
      fields[key].control.autocomplete = "off";
      if (row) fields[key].control.value = row[key] ?? "";
    }
    if (row) {
      for (const { control } of [front, back]) {
        control.rows = 2;
        control.style.resize = "vertical";
      }
    }
    // As the boxes hold it, which is not always as the database does.
    const before = {};
    for (const key of Object.keys(fields)) before[key] = fields[key].control.value.trim();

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
    const makeButton = (text, type, color) => {
      const button = css(document.createElement("button"), {
        font: "inherit",
        fontSize: "12px",
        lineHeight: "20px",
        padding: "2px 10px",
        border: `1px solid ${C.border}`,
        borderRadius: "6px",
        cursor: "pointer",
        background: "transparent",
        color,
      });
      button.type = type;
      button.textContent = text;
      buttons.append(button);
      return button;
    };
    const close = makeButton("Close", "button", C.muted);
    const save = makeButton(row ? "Save" : "Add", "submit", C.text);
    element.append(status, buttons);

    // A setting of the whole extension, not of the card. So it has its own box,
    // closed until needed. Saved as soon as it changes.
    const settings = css(document.createElement("details"), {
      ...PANEL,
      marginTop: "8px",
      padding: "6px 12px",
      color: C.muted,
    });
    const summary = css(document.createElement("summary"), { cursor: "pointer" });
    summary.textContent = "Settings";
    settings.append(summary);
    const display = addField(document.createElement("select"), settings);
    display.name.textContent = "Show on";
    css(display.control.parentElement, { margin: "6px 0" });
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
      status.style.color = ok ? C.muted : C.danger;
    }

    deck.control.addEventListener("change", () => {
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
        say("Failed: empty", false);
        return;
      }

      if (row) {
        await saveEdit(card);
        return;
      }

      // Refuse rather than cut: maxlength would silently drop the end of a paste.
      for (const key of Object.keys(fields)) {
        if (card[key].length > MAX_LENGTH[key]) {
          say(`Failed: ${key} too long (max ${MAX_LENGTH[key]})`, false);
          return;
        }
      }

      save.disabled = true;
      say("Saving…", true);
      try {
        await anki.addCard(card);
        // Emptied, as the form is kept for the next card.
        for (const key of Object.keys(fields)) fields[key].control.value = "";
        dialog.close();
      } catch (error) {
        say(error.message.startsWith("Failed") ? error.message : "Failed", false);
      }
      save.disabled = false;
    });

    // Only what changed is sent. No length limit: some cards are over it already.
    async function saveEdit(card) {
      const changes = {};
      for (const key of Object.keys(fields)) {
        if (card[key] !== before[key]) changes[key] = card[key] || null;
      }
      if (Object.keys(changes).length > 0) {
        save.disabled = true;
        say("Saving…", true);
        try {
          await anki.updateCard(row.id, changes);
        } catch (error) {
          say(error.message.startsWith("Failed") ? error.message : "Failed", false);
          save.disabled = false;
          return;
        }
        onSaved(changes);
      }
      dialog.close();
    }

    const style = document.createElement("style");
    style.textContent = STYLE;
    dialog.append(element);
    if (!row) dialog.append(settings);
    shadow.append(style, dialog);
    return { host, dialog, deck, front, display, say };
  }

  async function open() {
    const firstTime = !form;
    form ??= build();
    if (firstTime) {
      const stored = (await chrome.storage.local.get(DECK_KEY))[DECK_KEY];
      const known = anki.categories.some((c) => c.deck === stored);
      form.deck.control.value = known ? stored : "English";
    }
    // Read every time: the right-click menu can change it too.
    const mode = (await chrome.storage.local.get(DISPLAY_KEY))[DISPLAY_KEY];
    form.display.control.value = mode === "all" ? "all" : "news";
    // A blocked feed replaces the document, which takes the form out of it. And a
    // closed form is moved to the end, to be above the overlay.
    if (!form.host.isConnected || !form.dialog.open) {
      document.documentElement.append(form.host);
    }
    if (!form.dialog.open) {
      form.say("", true);
      form.dialog.show();
    }
    form.front.control.focus();
  }

  // Resolves to the changed columns once saved, or null if closed without a change.
  function openEditForm(row) {
    return new Promise((resolve) => {
      const { host, dialog, front } = build({ row, onSaved: resolve });
      dialog.addEventListener("close", () => {
        host.remove();
        resolve(null); // does nothing after onSaved
      });
      document.documentElement.append(host);
      dialog.showModal();
      front.control.focus();
    });
  }
  anki.openEditForm = openEditForm;

  // The site must not see what is typed or pasted in the form: Slack moves the cursor
  // and the pasted text to its message box. Caught on the way down, at the window, as
  // a site can listen there too. The browser still types and pastes as usual, but
  // listeners inside the form do not get these events, so Escape is handled here.
  for (const type of ["keydown", "keypress", "keyup", "paste", "copy", "cut", "beforeinput", "input"]) {
    window.addEventListener(type, (event) => {
      if (event.target?.id !== HOST_ID) return;
      event.stopImmediatePropagation();
      // While composing (e.g. pinyin), Escape only cancels the composition. The edit
      // form is modal: the browser closes it.
      if (type === "keydown" && event.key === "Escape" && !event.isComposing
        && event.target === form?.host) form.dialog.close();
    }, true);
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "open-add-card") open();
  });
  globalThis.productivityOverlay?.addHeaderButton("+ Card", open);
})();
