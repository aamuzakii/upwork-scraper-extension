// Quote deck for the productivity overlay.
//
// This file only supplies cards. The panel, the schedule and the growth rules
// all live in content/productivity-overlay.js, which must load first (see
// manifest.json).
//
// The deck is bundled: no network, no extra permissions, works offline. To add
// or reorder quotes, edit QUOTES below.
//
// Two rules for entries:
//   1. One idea per quote. The sheet is a quarter of the screen at first, so a
//      long passage gets clipped.
//   2. If the wording is disputed, say so in `note` instead of dropping it.
//      A wrong attribution is worse than no quote.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const QUOTES = [
    {
      text: "You do not rise to the level of your goals. You fall to the level of your systems.",
      author: "James Clear",
      note: "Atomic Habits",
    },
    {
      text: "How we spend our days is, of course, how we spend our lives.",
      author: "Annie Dillard",
      note: "The Writing Life",
    },
    {
      text: "A wealth of information creates a poverty of attention.",
      author: "Herbert A. Simon",
      note: "1971, on the economics of attention",
    },
    {
      text: "It is not that we have a short time to live, but that we waste a lot of it.",
      author: "Seneca",
      note: "On the Shortness of Life",
    },
    {
      text: "Attention is the beginning of devotion.",
      author: "Mary Oliver",
      note: "Upstream",
    },
    {
      text: "Amateurs sit and wait for inspiration. The rest of us just get up and go to work.",
      author: "Stephen King",
      note: "On Writing",
    },
    {
      text: "The impediment to action advances action. What stands in the way becomes the way.",
      author: "Marcus Aurelius",
      note: "Meditations 5.20",
    },
    {
      text: "Nothing is so fatiguing as the eternal hanging on of an uncompleted task.",
      author: "William James",
      note: "Letter to Carl Stumpf, 1886",
    },
    {
      text: "To see what is in front of one's nose needs a constant struggle.",
      author: "George Orwell",
      note: "In Front of Your Nose, 1946",
    },
    {
      text: "There is nothing so useless as doing efficiently that which should not be done at all.",
      author: "Peter Drucker",
      note: "Attributed; a core idea of his writing on management",
    },
    {
      text: "My life has been full of terrible misfortunes, most of which never happened.",
      author: "Michel de Montaigne",
      note: "Essays",
    },
    {
      text: "It's not things that trouble us, but our judgments about them.",
      author: "Epictetus",
      note: "Enchiridion 5",
    },
    {
      text: "First say to yourself what you would be; and then do what you have to do.",
      author: "Epictetus",
      note: "Discourses 3.23",
    },
    {
      text: "We become what we do repeatedly. Excellence, then, is not an act but a habit.",
      author: "Aristotle",
      note: "Paraphrased from the Nicomachean Ethics; this wording is later",
    },
    {
      text: "Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.",
      author: "Antoine de Saint-Exupéry",
      note: "Terre des hommes",
    },
    {
      text: "Perfect is the enemy of good.",
      author: "Voltaire",
      note: "Dictionnaire philosophique, 1764",
    },
    {
      text: "The ability to simplify means to eliminate the unnecessary so that the necessary may speak.",
      author: "Hans Hofmann",
      note: "Painter, on composition",
    },
    {
      text: "Focus on being productive instead of busy.",
      author: "Tim Ferriss",
      note: "The 4-Hour Workweek",
    },
    {
      text: "Clarity about what matters provides clarity about what does not.",
      author: "Cal Newport",
      note: "Deep Work",
    },
    {
      text: "Enthusiasm is common. Endurance is rare.",
      author: "Angela Duckworth",
      note: "Grit",
    },
    {
      text: "You can do anything, but you can't do everything.",
      author: "David Allen",
      note: "Getting Things Done",
    },
    {
      text: "The best way to predict the future is to invent it.",
      author: "Alan Kay",
      note: "1971, Xerox PARC",
    },
    {
      text: "If a thing is worth doing, it is worth doing badly.",
      author: "G. K. Chesterton",
      note: "What's Wrong with the World",
    },
    {
      text: "Nothing in this world can take the place of persistence.",
      author: "Calvin Coolidge",
      note: "Attributed, 1932",
    },
    {
      text: "In the beginner's mind there are many possibilities, in the expert's mind there are few.",
      author: "Shunryu Suzuki",
      note: "Zen Mind, Beginner's Mind",
    },
    {
      text: "Smile, breathe, and go slowly.",
      author: "Thich Nhat Hanh",
      note: "Peace Is Every Step",
    },
    {
      text: "Be patient toward all that is unsolved in your heart.",
      author: "Rainer Maria Rilke",
      note: "Letters to a Young Poet",
    },
    {
      text: "We suffer more often in imagination than in reality.",
      author: "Seneca",
      note: "Letters to Lucilius 13",
    },
    {
      text: "Either we run the day, or the day runs us.",
      author: "Jim Rohn",
      note: "Attributed",
    },
    {
      text: "You have power over your mind, not outside events. Realize this, and you will find strength.",
      author: "Marcus Aurelius",
      note: "Meditations",
    },
  ];

  // One shuffled pass over the deck, then reshuffle. `served` tracks the
  // position inside the current pass so the card can report progress.
  let queue = [];
  let served = 0;

  function shuffled(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function nextCard() {
    if (queue.length === 0) {
      queue = shuffled(QUOTES);
      served = 0;
    }

    const quote = queue.shift();
    served += 1;

    return {
      text: quote.text,
      author: quote.author,
      note: quote.note,
      meta: `Quote ${served}/${QUOTES.length}`,
      revealLabel: "Who said it?",
      nextLabel: "Next quote",
    };
  }

  overlay.registerProvider({
    id: "quotes",
    title: "Focus · Quote",
    next: nextCard,
  });
})();