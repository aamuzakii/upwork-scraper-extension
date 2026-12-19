// Watch: offers one piece of high-quality English video instead of a feed.
//
// Each card shows the video's thumbnail, title and show, with two buttons:
//   - "Watch" (or a tap on the thumbnail) opens it in a new tab. The card stays.
//   - "Next" offers another one.
// The list is hard-coded below for now. Add a video by its YouTube id (the part
// after "v=" in the link).

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // ABC News In-depth (ABC Australia): https://www.youtube.com/@ABCNewsIndepth
  const VIDEOS = [
    {
      id: "Qo3SyeGHqqA",
      title: "Trump's midterms: Democracy under threat in America",
      show: "Four Corners",
      length: "45 min",
    },
    {
      id: "-h6XHqyzyjU",
      title: "A blue tsunami sweeps the US midterms as Democrats take control of the House and Senate",
      show: "7.30",
      length: "34 min",
    },
    {
      id: "bcXMg4bjevA",
      title: "What caused the catastrophic Republican midterm election losses?",
      show: "Planet America",
      length: "32 min",
    },
    {
      id: "Wn3CIolCZXI",
      title: "How the US midterms will shape Donald Trump's final two years in power",
      show: "7.30",
      length: "11 min",
    },
    {
      id: "ZFYeNMjPuPE",
      title: "How a series of scandals is shaping the 2026 US midterm election campaigns",
      show: "Planet America",
      length: "32 min",
    },
  ];

  let lastIndex = -1;

  function next() {
    // Any but the one just shown, so "Next" always changes something.
    let index = Math.floor(Math.random() * VIDEOS.length);
    if (VIDEOS.length > 1 && index === lastIndex) index = (index + 1) % VIDEOS.length;
    lastIndex = index;
    const video = VIDEOS[index];
    return {
      image: `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`,
      imageGrade: "watch",
      prompt: video.title,
      answer: `${video.show} · ${video.length}`,
      meta: "Watch · ABC News In-depth",
      upfront: true,
      url: `https://www.youtube.com/watch?v=${video.id}`,
      grades: [
        { id: "watch", label: "Watch", tone: "good", stay: true },
        { id: "next", label: "Next", tone: "ok" },
      ],
    };
  }

  function grade(gradeId, card) {
    // Runs inside the click, which browsers require to open a tab.
    if (gradeId === "watch") window.open(card.url, "_blank", "noopener");
  }

  overlay.registerProvider({
    id: "watch",
    title: "Watch",
    style: {
      promptFont: "600 clamp(16px, 4.2vw, 22px)/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif",
      answerFont: "14px/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif",
    },
    next,
    grade,
  });
})();
