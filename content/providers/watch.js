// The video decks. Each shows one video worth watching instead of a feed:
//   - Watch: English video, for learning English.
//   - Lectures: religious lectures. A deck of its own, so Mix can balance the two.
//
// Each card shows the video's thumbnail, title and show, with two buttons:
//   - "Watch" (or a tap on the thumbnail) opens it in a new tab. The card stays.
//   - "Next" offers another one.
//
// The videos are rows of the Supabase table `videos` (sql/videos.sql); `category`
// says which deck. The overlay's "Remove" button (top right, two taps) sets
// removed_at, so a video is gone on every device but not deleted.
//
// Your own videos: MP4s uploaded to the Supabase Storage bucket "overlay-videos"
// (sql/overlay-videos.sql) are listed by themselves in Watch and play inside the
// card. The file name, without ".mp4", is the title. Removing one of these only
// hides it in this browser.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const MAX_VIDEOS = 500; // bounds the download

  // Ids hidden in this browser only: your own files, and YouTube videos removed
  // before they moved to Supabase.
  const HIDDEN_KEY = "productivityOverlayWatchHidden";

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

  async function hiddenIds() {
    try {
      const stored = (await chrome.storage.local.get(HIDDEN_KEY))[HIDDEN_KEY];
      return new Set(Array.isArray(stored) ? stored : []);
    } catch {
      return new Set();
    }
  }

  async function request(options) {
    const response = await globalThis.productivityOverlaySupabase.request("videos", options);
    if (!response.ok) {
      // 404 = PostgREST's "no such table": the SQL has not been run yet.
      throw new Error(
        response.status === 404
          ? "Table public.videos is missing — run sql/videos.sql in Supabase"
          : `Supabase returned ${response.status}`
      );
    }
    return response.data;
  }

  function youtubeCard(video, title) {
    return {
      videoId: video.id,
      removable: true,
      image: `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`,
      imageGrade: "watch",
      prompt: video.title,
      answer: [video.show, video.length].filter(Boolean).join(" · "),
      meta: title,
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

  function registerDeck({ id, title, category, ownFiles }) {
    let listPromise = null; // asked once per page, and again after a failure
    let lastId = null;

    function list() {
      listPromise ??= request({
        params: {
          select: "id,show,title,length",
          category: `eq.${category}`,
          removed_at: "is.null",
          limit: String(MAX_VIDEOS),
        },
      }).catch((error) => {
        listPromise = null;
        throw error;
      });
      return listPromise;
    }

    async function next() {
      const files = ownFiles ? await clips() : [];
      let youtube = [];
      let problem = null;
      try {
        youtube = await list();
      } catch (error) {
        console.warn(`[${id}] videos unavailable:`, error.message);
        problem = error.message;
      }
      const hidden = await hiddenIds();
      const videos = [...youtube, ...files].filter((video) => !hidden.has(video.id));
      if (videos.length === 0) {
        return {
          prompt: problem ? "Videos unavailable" : "No videos left",
          detail: problem ?? "Add rows to the videos table in Supabase.",
          meta: title,
          empty: true,
          upfront: true,
        };
      }
      // Any but the one just shown, so "Next" always changes something.
      const choices = videos.length > 1 ? videos.filter((video) => video.id !== lastId) : videos;
      const video = choices[Math.floor(Math.random() * choices.length)];
      lastId = video.id;
      return video.file ? clipCard(video) : youtubeCard(video, title);
    }

    // The overlay waits for this and then shows the next one. Throws if it could
    // not be saved, so the overlay can say so.
    async function remove(card) {
      if (card.video) {
        const hidden = await hiddenIds();
        hidden.add(card.videoId);
        await chrome.storage.local.set({ [HIDDEN_KEY]: [...hidden] });
        return;
      }
      await request({
        method: "PATCH",
        params: { id: `eq.${card.videoId}` },
        body: { removed_at: new Date().toISOString() },
      });
      listPromise = null;
    }

    overlay.registerProvider({
      id,
      title,
      style: {
        promptFont: "600 clamp(16px, 4.2vw, 22px)/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif",
        answerFont: "14px/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif",
      },
      next,
      grade,
      remove,
    });
  }

  registerDeck({ id: "watch", title: "Watch", category: "english", ownFiles: true });
  registerDeck({ id: "lecture", title: "Lectures", category: "lecture", ownFiles: false });
})();
