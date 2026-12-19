// Mix: the default deck. Takes turns between the other decks, so no single
// subject gets boring.
//
// The Anki categories alternate. Every 5th card is the to-do list, every 6th the zikr
// reminder, every 7th the Quran reminder and every 8th a video to watch (see EXTRAS). A deck with nothing to show
// is skipped, so the zikr reminder stops once it is done. The turn is stored, so the rotation carries on
// from page to page instead of starting over at the first category each time.
//
// It owns no cards: next(), grade(), remove() and toggle() all go to the deck the card came
// from.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // Decks that get a turn now and then, between the Anki categories.
  const EXTRAS = [
    { id: "todo", every: 5 },
    { id: "quran", every: 7 },
    { id: "zikr", every: 6 },
    { id: "watch", every: 8 },
  ];
  const TURN_KEY = "productivityOverlayMixTurn";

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
    const extrasSoFar = EXTRAS.reduce((sum, { every }) => sum + Math.floor((turn + 1) / every), 0);
    const start = categories.length ? (turn - extrasSoFar) % categories.length : 0;
    const rotated = [...categories.slice(start), ...categories.slice(0, start)];
    const due = EXTRAS.filter(({ every }) => (turn + 1) % every === 0).map(({ id }) => id);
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
        return { ...card, nextLabel, style: provider.style, sourceId: id };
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
    toggle: (itemId, checked, card) =>
      overlay.getProvider(card.sourceId).toggle(itemId, checked),
  });
})();
