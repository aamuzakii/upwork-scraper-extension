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

  // Foreign Correspondent, ABC Australia's international affairs programme, from
  // https://www.youtube.com/@ABCNewsIndepth (full episodes of the last year or so).
  const SHOW = "Foreign Correspondent";
  const VIDEOS = [
    { id: "gb0bFbEI6Uo", title: "Can Andy Burnham deliver on his radical vision for Britain?", length: "31 min" },
    { id: "CJTK9dazMSE", title: "Surviving sin city: Sex and death in Thailand's tourist paradise", length: "31 min" },
    { id: "KErmR9e9xFw", title: "Who will save Lebanon?", length: "32 min" },
    { id: "T0cmWnGID2k", title: "Could the South China Sea become the next global battleground?", length: "30 min" },
    { id: "uqfum3s4hag", title: "Norway's New Oil: How Norway sold the world on salmon", length: "30 min" },
    { id: "sovr-Lxslhc", title: "How China is already living in an EV future", length: "30 min" },
    { id: "Y0NYde-5Ivo", title: "Is it Game Over For MBS's Trillion Dollar Dream in Saudi Arabia?", length: "31 min" },
    { id: "Abi8Gpl0g4E", title: "The battle to make New York liveable again", length: "30 min" },
    { id: "bWTbV-Mt9qA", title: "Braving Ireland's monstrous big waves", length: "30 min" },
    { id: "nxnq3JYUSlQ", title: "Ruptured NATO, Looming Russia and Denmark's Military Surge", length: "30 min" },
    { id: "ewnorRepsno", title: "Crumbling Giants: The Ancient Alpine towns of Switzerland under Threat", length: "30 min" },
    { id: "NXuOYx6IsPA", title: "Inside the Prabowo Era: Indonesia's Democratic Test", length: "30 min" },
    { id: "A8U2p8CqJ00", title: "Trump's America through Australian Eyes", length: "30 min" },
    { id: "WyAHknq_5hQ", title: "The uncomfortable truth behind your cup of tea", length: "29 min" },
    { id: "3DyYzr-OcKI", title: "Is Mass Tourism Ruining Barcelona and Ibiza?", length: "29 min" },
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
      answer: `${SHOW} · ${video.length}`,
      meta: "Watch · ABC Australia",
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
