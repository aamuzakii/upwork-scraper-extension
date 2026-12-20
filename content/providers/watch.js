// Watch: offers one piece of high-quality English video instead of a feed.
//
// Each card shows the video's thumbnail, title and show, with two buttons:
//   - "Watch" (or a tap on the thumbnail) opens it in a new tab. The card stays.
//   - "Next" offers another one.
// The overlay's "Remove" button (top right, two taps) hides a video for good. The
// hidden ids are kept in this browser's storage, so each device has its own.
//
// Your own videos: MP4s uploaded to the Supabase Storage bucket "overlay-videos"
// (sql/overlay-videos.sql) are listed by themselves and play inside the card. The
// file name, without ".mp4", is the title.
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
    // The 10 most viewed episodes on YouTube that were not above, all time.
    { id: "M2IQuXbExjU", title: "Inside Mexico's Most Powerful Drug Cartel", length: "31 min" },
    { id: "cBYryDFLO4Y", title: "Is Thailand the New Weed Capital of the World?", length: "30 min" },
    { id: "autMHvj3exA", title: "This Concrete Dome Holds A Leaking Toxic Timebomb", length: "42 min" },
    { id: "qLidxfL8q1Q", title: "Saudis have been Abandoning their Kids Abroad, Now the Children want Answers", length: "30 min" },
    { id: "DU37axiV2Iw", title: "Life Inside Bali's Infamous Kerobokan Prison", length: "32 min" },
    { id: "IFpZZZLSYh4", title: "Why is Japan Fortifying its Small Islands, and why is it such a big deal?", length: "30 min" },
    { id: "SORthIsoLP0", title: "Living Lonely and Loveless in Japan", length: "30 min" },
    { id: "DjuU57sCLoo", title: "Cartels, Tariffs and Fentanyl, the US-Mexico Border Showdown Investigated", length: "30 min" },
    { id: "bB3kuuBPVys", title: "The environmental disaster fuelled by used clothes and fast fashion", length: "30 min" },
    { id: "3QjufrxigE4", title: "Going Undercover In Venezuela", length: "28 min" },
  ];

  const HIDDEN_KEY = "productivityOverlayWatchHidden"; // array of video ids

  // Public links to Storage files need the project URL, as in service-worker.js.
  const STORAGE_PUBLIC_URL =
    "https://gxilidqhjdtnsnvuxjse.supabase.co/storage/v1/object/public/overlay-videos/";

  // Asked once per page; an empty list if the bucket cannot be read.
  let clipsPromise = null;

  function clips() {
    clipsPromise ??= (async () => {
      try {
        const response = await globalThis.productivityOverlaySupabase.request(
          "storage/overlay-videos",
          {
            method: "POST",
            body: { prefix: "", limit: 200, sortBy: { column: "name", order: "asc" } },
          }
        );
        if (!response.ok || !Array.isArray(response.data)) return [];
        return response.data
          .filter((file) => file.id && /\.(mp4|webm)$/i.test(file.name))
          .map((file) => ({
            id: `file:${file.name}`,
            file: file.name,
            title: file.name.replace(/\.(mp4|webm)$/i, "").replace(/[_-]+/g, " "),
          }));
      } catch (error) {
        console.warn("[watch] could not list your videos:", error);
        return [];
      }
    })();
    return clipsPromise;
  }

  function clipCard(clip) {
    const url = STORAGE_PUBLIC_URL + encodeURIComponent(clip.file);
    return {
      videoId: clip.id,
      removable: true,
      video: url,
      prompt: clip.title,
      meta: "Watch · your video",
      upfront: true,
      url,
      grades: [
        { id: "watch", label: "Open in tab", tone: "good", stay: true },
        { id: "next", label: "Next", tone: "ok" },
      ],
    };
  }

  let lastId = null;

  async function hiddenIds() {
    try {
      const stored = (await chrome.storage.local.get(HIDDEN_KEY))[HIDDEN_KEY];
      return new Set(Array.isArray(stored) ? stored : []);
    } catch {
      return new Set();
    }
  }

  async function next() {
    const hidden = await hiddenIds();
    const videos = [...VIDEOS, ...(await clips())].filter((video) => !hidden.has(video.id));
    if (videos.length === 0) {
      return {
        prompt: "No videos left",
        detail: "Every video here was removed. Add more in content/providers/watch.js.",
        meta: "Watch",
        empty: true,
        upfront: true,
      };
    }
    // Any but the one just shown, so "Next" always changes something.
    const choices = videos.length > 1 ? videos.filter((video) => video.id !== lastId) : videos;
    const video = choices[Math.floor(Math.random() * choices.length)];
    lastId = video.id;
    if (video.file) return clipCard(video);
    return {
      videoId: video.id,
      removable: true,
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

  // Hides the video for good. The overlay waits for this and then shows the next one.
  async function remove(card) {
    const hidden = await hiddenIds();
    hidden.add(card.videoId);
    await chrome.storage.local.set({ [HIDDEN_KEY]: [...hidden] });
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
    remove,
  });
})();
