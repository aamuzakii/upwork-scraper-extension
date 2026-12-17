// "Add a flashcard": a floating form for putting a new card in an Anki deck.
//
// service-worker.js opens it, from the extension icon or its right-click menu.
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
    news: "Only Google search and news sites",
    all: "Every website",
  };

  let form = null; // built on first use; kept, so closing does not lose the text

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
    // focus handling and Escape with it.
    const dialog = css(document.createElement("dialog"), {
      width: "min(440px, calc(100vw - 32px))",
      boxSizing: "border-box",
      padding: "20px",
      border: "1px solid #334155",
      borderRadius: "12px",
      background: "#0f172a",
      color: "#e2e8f0",
      font: "14px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif",
      boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5)",
      textAlign: "left",
    });
    const element = css(document.createElement("form"), {
      display: "flex",
      flexDirection: "column",
      gap: "12px",
      margin: "0",
    });

    const heading = css(document.createElement("h2"), {
      margin: "0",
      fontSize: "17px",
    });
    heading.textContent = "Add a flashcard";
    element.append(heading);

    function addField(control) {
      const label = css(document.createElement("label"), {
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        color: "#94a3b8",
        fontSize: "13px",
      });
      const name = document.createElement("span");
      css(control, {
        font: "inherit",
        fontSize: "15px",
        padding: "9px 10px",
        border: "1px solid #334155",
        borderRadius: "8px",
        background: "#1e293b",
        color: "#e2e8f0",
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
      minHeight: "21px",
      fontSize: "13px",
    });
    status.setAttribute("role", "status");

    const buttons = css(document.createElement("div"), {
      display: "flex",
      justifyContent: "flex-end",
      gap: "8px",
    });
    const makeButton = (text, type, background, color) => {
      const button = css(document.createElement("button"), {
        font: "inherit",
        fontWeight: "600",
        padding: "9px 18px",
        border: "none",
        borderRadius: "8px",
        cursor: "pointer",
        background,
        color,
      });
      button.type = type;
      button.textContent = text;
      buttons.append(button);
      return button;
    };
    const close = makeButton("Close", "button", "#1e293b", "#e2e8f0");
    const save = makeButton("Add card", "submit", "#38bdf8", "#0b1220");
    element.append(status, buttons);

    // Saved as soon as it changes; it has nothing to do with the card.
    const display = addField(document.createElement("select"));
    display.name.textContent = "Show the overlay on";
    css(display.control.parentElement, {
      borderTop: "1px solid #334155",
      paddingTop: "12px",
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

    // The Quran deck's next surah, for when you are already partway through.
    const quran = globalThis.productivityOverlayQuran;
    const surah = quran ? addField(document.createElement("select")) : null;
    if (surah) {
      surah.name.textContent = "Quran: next surah to read";
      quran.surahs.forEach(([name], index) => {
        const option = document.createElement("option");
        option.value = String(index + 1);
        option.textContent = `${index + 1}. ${name}`;
        surah.control.append(option);
      });
      surah.control.addEventListener("change", () => {
        quran.setNext(Number(surah.control.value));
      });
    }

    function say(text, ok) {
      status.textContent = text;
      status.style.color = ok ? "#4ade80" : "#fca5a5";
    }

    function showFieldNames() {
      const category = anki.categories.find((c) => c.deck === deck.control.value);
      for (const key of Object.keys(fields)) {
        const optional = key === "extra" ? " (optional)" : "";
        fields[key].name.textContent = category.fields[key] + optional;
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

    dialog.append(element);
    shadow.append(dialog);
    return { host, dialog, deck, front, display, surah, say, showFieldNames };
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
    if (form.surah) {
      form.surah.control.value = String(await globalThis.productivityOverlayQuran.getNext());
    }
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
})();
