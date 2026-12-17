// Mix: the default deck. Takes turns between the other decks, so no single
// subject gets boring.
//
// The Anki categories alternate, and every TODO_EVERY-th card is the to-do list. A deck
// with nothing to show is skipped. The turn is stored, so the rotation carries on
// from page to page instead of starting over at the first category each time.
//
// It owns no cards: next(), grade(), remove() and toggle() all go to the deck the card came
// from.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const TODO_ID = "todo";
  const TODO_EVERY = 5;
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
    // To-do turns do not count, or they would upset the alternation.
    const todosSoFar = Math.floor((turn + 1) / TODO_EVERY);
    const start = categories.length ? (turn - todosSoFar) % categories.length : 0;
    const rotated = [...categories.slice(start), ...categories.slice(0, start)];
    const isTodoTurn = (turn + 1) % TODO_EVERY === 0;
    return isTodoTurn ? [TODO_ID, ...rotated] : [...rotated, TODO_ID];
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
