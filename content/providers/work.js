// Work: what the Upwork hours left this week are worth, as something to buy.
//
// "If you finish this week's hours, you earn Rp 3.1 million more" and, below it, a thing
// that money pays for, another one each time. Keep the wording to what is gained: the
// user does not want a loss stated, as it can sound like wishing for it. service-worker.js works out the hours and the money for the
// icon's timer and stores them; the hourly rate and the exchange rate are set there.
// Once the week's hours are done the deck has nothing to show, so Mix skips it.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // Written every minute by service-worker.js; keep the key in sync.
  const WORK_LEFT_KEY = "workLeft"; // { minutes, goalMinutes, hourlyUsd, rupiah, at }
  // Older than this, the numbers may be from another day or even last week.
  const MAX_AGE_MS = 60 * 60 * 1000;
  // More of one thing than this is hard to picture.
  const MAX_COUNT = 20;

  // Rough prices in rupiah. `many` is for things that make sense in numbers; the
  // others are only offered as one.
  const THINGS = [
    { icon: "☕", one: "an iced coffee", many: "iced coffees", price: 20_000 },
    { icon: "🍛", one: "a plate of nasi padang", many: "plates of nasi padang", price: 25_000 },
    { icon: "🎬", one: "a cinema ticket", many: "cinema tickets", price: 50_000 },
    { icon: "🍚", one: "a 5 kg bag of rice", many: "5 kg bags of rice", price: 75_000 },
    { icon: "📚", one: "a good book", many: "good books", price: 100_000 },
    { icon: "🍕", one: "a large pizza", many: "large pizzas", price: 120_000 },
    { icon: "🥩", one: "a kilo of beef", many: "kilos of beef", price: 140_000 },
    { icon: "🔌", one: "an ESP32 starter kit", price: 250_000 },
    { icon: "🍽️", one: "a family dinner at a nice restaurant", many: "family dinners at a nice restaurant", price: 400_000 },
    { icon: "⌨️", one: "a mechanical keyboard", price: 600_000 },
    { icon: "👟", one: "a pair of running shoes", price: 700_000 },
    { icon: "🏨", one: "a night in a good hotel", many: "nights in a good hotel", price: 800_000 },
    { icon: "🎧", one: "noise-cancelling headphones", price: 1_500_000 },
    { icon: "🪑", one: "an ergonomic chair", price: 1_800_000 },
    { icon: "🖥️", one: "a 27-inch monitor", price: 2_200_000 },
    { icon: "📱", one: "a new Android phone", price: 2_500_000 },
    { icon: "🧺", one: "a washing machine", price: 3_000_000 },
    { icon: "❄️", one: "an air conditioner", price: 4_000_000 },
    { icon: "🚲", one: "a good bicycle", price: 5_000_000 },
    { icon: "💻", one: "a laptop", price: 7_000_000 },
  ];

  let lastThing = null;

  function formatRupiah(amount) {
    if (amount >= 1_000_000) return `Rp ${(amount / 1_000_000).toFixed(1)} million`;
    return `Rp ${(Math.round(amount / 1000) * 1000).toLocaleString("en-US")}`;
  }

  function formatTime(minutes) {
    const whole = Math.round(minutes);
    const hours = Math.floor(whole / 60);
    const rest = whole % 60;
    return [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(" ") || "0 min";
  }

  // Something the money pays for, but not the same thing twice in a row.
  function pickThing(rupiah) {
    const fits = THINGS.filter(({ price, many }) => {
      const count = Math.floor(rupiah / price);
      // A single thing should cost a fair share of the money, or the money looks small.
      return many ? count >= 1 && count <= MAX_COUNT : count >= 1 && count <= 3;
    });
    const fresh = fits.filter((thing) => thing !== lastThing);
    const choices = fresh.length ? fresh : fits;
    lastThing = choices[Math.floor(Math.random() * choices.length)] ?? null;
    return lastThing;
  }

  function nothing(prompt) {
    return { prompt, meta: "Work", empty: true };
  }

  async function next() {
    const work = (await chrome.storage.local.get(WORK_LEFT_KEY))[WORK_LEFT_KEY];
    if (!work || Date.now() - work.at > MAX_AGE_MS) {
      return nothing("Your work hours could not be loaded yet.");
    }
    if (work.minutes <= 0) return nothing("This week's hours are done. Well earned!");

    const thing = pickThing(work.rupiah);
    const count = thing?.many ? Math.floor(work.rupiah / thing.price) : 1;
    return {
      prompt: `If you finish this week's hours, you earn ${formatRupiah(work.rupiah)} more`,
      answer: thing
        ? `${thing.icon} Enough for ${count > 1 ? `${count} ${thing.many}` : thing.one}`
        : "",
      detail: `${formatTime(work.minutes)} left of ${formatTime(work.goalMinutes)}, at $${work.hourlyUsd} an hour`,
      meta: "Work",
      upfront: true,
    };
  }

  overlay.registerProvider({
    id: "work",
    title: "Work",
    style: {
      promptFont: "600 clamp(17px, 4.6vw, 24px)/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif",
      answerFont: "600 clamp(19px, 5vw, 28px)/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif",
    },
    next,
  });
})();
