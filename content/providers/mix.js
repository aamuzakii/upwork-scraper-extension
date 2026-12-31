// Mix: the default deck. Takes turns between the other decks, so no single
// subject gets boring.
//
// The Anki categories alternate. The to-do list, the Quran reminder and the zikr
// reminder each come once every 32 cards (about 3%), spread out. What the
// work hours left would earn (work.js) comes every 16th card (about 6%). An English
// video and a religious lecture each come once every 64 cards (about 1.6%), 32 apart.
// The offsets in EXTRAS keep any two from falling on the same card. A deck with nothing
// to show is skipped, so the zikr reminder stops once it is done. The turn is stored, so
// the rotation carries on from page to page instead of starting over at the first
// category each time.
//
// It owns no cards: next(), grade(), remove(), flag(), edit() and toggle() all go to the deck the card came
// from.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // Decks that get a turn now and then, between the Anki categories. `offset` moves
  // a deck's turns, so that two with the same `every` do not fall on the same card.
  const EXTRAS = [
    { id: "todo", every: 32, offset: 9 },
    { id: "quran", every: 32, offset: 21 },
    { id: "zikr", every: 32, offset: 31 },
    { id: "work", every: 16, offset: 3 },
    { id: "watch", every: 64, offset: 6 },
    { id: "lecture", every: 64, offset: 38 },
  ];
  const TURN_KEY = "productivityOverlayMixTurn";

  const isDue = ({ every, offset = 0 }, turn) => (turn + 1) % every === offset;

  async function takeTurn() {
    try {
      const stored = (await chrome.storage.local.get(TURN_KEY))[TURN_KEY];
      const turn = Number.isInteger(stored) ? stored : 0;
      await chrome.storage.local.set({ [TURN_KEY]: turn + 1 });
      return turn;
    } catch (error) {
      console.warn("[mix] could not read the turn:", error);
      return Math.floor(Math.random() * 1000);
    }
  }

  // Deck ids in the order to try them on this turn.
  function orderFor(turn) {
    const categories = overlay.getProviders().filter((id) => id.startsWith("anki-"));
    // Their turns do not count, or they would upset the alternation.
    let extrasSoFar = 0;
    for (let past = 0; past <= turn; past++) {
      if (EXTRAS.some((extra) => isDue(extra, past))) extrasSoFar++;
    }
    const start = categories.length ? (turn - extrasSoFar) % categories.length : 0;
    const rotated = [...categories.slice(start), ...categories.slice(0, start)];
    const due = EXTRAS.filter((extra) => isDue(extra, turn)).map(({ id }) => id);
    const rest = EXTRAS.map(({ id }) => id).filter((id) => !due.includes(id));
    return [...due, ...rotated, ...rest];
  }

  async function next() {
    const turn = await takeTurn();
    let nothing = null;
    for (const id of orderFor(turn)) {
      const provider = overlay.getProvider(id);
      if (!provider) continue;
      const card = await provider.next();
      if (card && !card.empty) {
        // A list has no button of its own to move on with, so give it one.
        const nextLabel = card.nextLabel ?? "Next";
        // Such a card stays on offer in its deck, so give it a way to move on that
        // does not skip it.
        const grades = card.stays
          ? [...card.grades, { id: "later", label: "Later", hint: "keep it", tone: "good" }]
          : card.grades;
        return { ...card, grades, nextLabel, style: provider.style, sourceId: id };
      }
      nothing ??= card;
    }
    return nothing; // every deck is done, so say so in the first one's words
  }

  overlay.registerProvider({
    id: "mix",
    title: "Mix",
    next,
    grade: (gradeId, card) =>
      overlay.getProvider(card.sourceId)?.grade?.(gradeId, card),
    remove: (card) => overlay.getProvider(card.sourceId).remove(card),
    flag: (card) => overlay.getProvider(card.sourceId).flag(card),
    edit: (card) => overlay.getProvider(card.sourceId).edit(card),
    toggle: (itemId, checked, card) =>
      overlay.getProvider(card.sourceId).toggle(itemId, checked),
  });
})();
