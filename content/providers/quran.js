// Quran: a daily reminder to read one surah (chapter) a day.
//
// The card shows a verse about the Quran, today's surah, and three buttons:
//   - "Open <surah>" opens it in the Quran app (Quran for Android,
//     com.quran.labs.androidquran) on the phone, or quran.com on a computer.
//     It does not move on, so "I read it" is still there afterwards.
//   - "I read it" moves on to the next surah and counts the streak.
//   - "Later" just shows the next card.
// Once today's surah is read, the deck has nothing more to show until tomorrow,
// so Mix skips it.
//
// Progress is kept in this browser's storage, so the phone and the computer each
// keep their own. Change the next surah in the "Add a flashcard" form.
//
// Verses: Arabic from the quran-simple text, English from Sahih International.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const STORAGE_KEY = "productivityOverlayQuran";
  const APP_PACKAGE = "com.quran.labs.androidquran";

  const VERSES = [
    { arabic: "وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ فَهَلْ مِنْ مُدَّكِرٍ",
      english: "And We have certainly made the Qur'an easy for remembrance, so is there any who will remember?",
      ref: "Al-Qamar 54:17" },
    { arabic: "اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ",
      english: "Recite in the name of your Lord who created",
      ref: "Al-Alaq 96:1" },
    { arabic: "أَوْ زِدْ عَلَيْهِ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا",
      english: "Or add to it, and recite the Qur'an with measured recitation.",
      ref: "Al-Muzzammil 73:4" },
    { arabic: "كِتَابٌ أَنْزَلْنَاهُ إِلَيْكَ مُبَارَكٌ لِيَدَّبَّرُوا آيَاتِهِ وَلِيَتَذَكَّرَ أُولُو الْأَلْبَابِ",
      english: "[This is] a blessed Book which We have revealed to you, [O Muhammad], that they might reflect upon its verses and that those of understanding would be reminded.",
      ref: "Saad 38:29" },
    { arabic: "أَفَلَا يَتَدَبَّرُونَ الْقُرْآنَ أَمْ عَلَىٰ قُلُوبٍ أَقْفَالُهَا",
      english: "Then do they not reflect upon the Qur'an, or are there locks upon [their] hearts?",
      ref: "Muhammad 47:24" },
    { arabic: "الَّذِينَ آمَنُوا وَتَطْمَئِنُّ قُلُوبُهُمْ بِذِكْرِ اللَّهِ ۗ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ",
      english: "Those who have believed and whose hearts are assured by the remembrance of Allah. Unquestionably, by the remembrance of Allah hearts are assured.",
      ref: "Ar-Ra'd 13:28" },
    { arabic: "إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ وَيُبَشِّرُ الْمُؤْمِنِينَ الَّذِينَ يَعْمَلُونَ الصَّالِحَاتِ أَنَّ لَهُمْ أَجْرًا كَبِيرًا",
      english: "Indeed, this Qur'an guides to that which is most suitable and gives good tidings to the believers who do righteous deeds that they will have a great reward.",
      ref: "Al-Israa 17:9" },
    { arabic: "وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِلْمُؤْمِنِينَ ۙ وَلَا يَزِيدُ الظَّالِمِينَ إِلَّا خَسَارًا",
      english: "And We send down of the Qur'an that which is healing and mercy for the believers, but it does not increase the wrongdoers except in loss.",
      ref: "Al-Israa 17:82" },
    { arabic: "ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِلْمُتَّقِينَ",
      english: "This is the Book about which there is no doubt, a guidance for those conscious of Allah",
      ref: "Al-Baqara 2:2" },
  ];

  // [name, number of verses], in order: SURAHS[0] is surah 1.
  const SURAHS = [
    ["Al-Faatiha", 7], ["Al-Baqara", 286], ["Aal-i-Imraan", 200], ["An-Nisaa", 176],
    ["Al-Maaida", 120], ["Al-An'aam", 165], ["Al-A'raaf", 206], ["Al-Anfaal", 75],
    ["At-Tawba", 129], ["Yunus", 109], ["Hud", 123], ["Yusuf", 111],
    ["Ar-Ra'd", 43], ["Ibrahim", 52], ["Al-Hijr", 99], ["An-Nahl", 128],
    ["Al-Israa", 111], ["Al-Kahf", 110], ["Maryam", 98], ["Taa-Haa", 135],
    ["Al-Anbiyaa", 112], ["Al-Hajj", 78], ["Al-Muminoon", 118], ["An-Noor", 64],
    ["Al-Furqaan", 77], ["Ash-Shu'araa", 227], ["An-Naml", 93], ["Al-Qasas", 88],
    ["Al-Ankaboot", 69], ["Ar-Room", 60], ["Luqman", 34], ["As-Sajda", 30],
    ["Al-Ahzaab", 73], ["Saba", 54], ["Faatir", 45], ["Yaseen", 83],
    ["As-Saaffaat", 182], ["Saad", 88], ["Az-Zumar", 75], ["Ghafir", 85],
    ["Fussilat", 54], ["Ash-Shura", 53], ["Az-Zukhruf", 89], ["Ad-Dukhaan", 59],
    ["Al-Jaathiya", 37], ["Al-Ahqaf", 35], ["Muhammad", 38], ["Al-Fath", 29],
    ["Al-Hujuraat", 18], ["Qaaf", 45], ["Adh-Dhaariyat", 60], ["At-Tur", 49],
    ["An-Najm", 62], ["Al-Qamar", 55], ["Ar-Rahmaan", 78], ["Al-Waaqia", 96],
    ["Al-Hadid", 29], ["Al-Mujaadila", 22], ["Al-Hashr", 24], ["Al-Mumtahana", 13],
    ["As-Saff", 14], ["Al-Jumu'a", 11], ["Al-Munaafiqoon", 11], ["At-Taghaabun", 18],
    ["At-Talaaq", 12], ["At-Tahrim", 12], ["Al-Mulk", 30], ["Al-Qalam", 52],
    ["Al-Haaqqa", 52], ["Al-Ma'aarij", 44], ["Nooh", 28], ["Al-Jinn", 28],
    ["Al-Muzzammil", 20], ["Al-Muddaththir", 56], ["Al-Qiyaama", 40], ["Al-Insaan", 31],
    ["Al-Mursalaat", 50], ["An-Naba", 40], ["An-Naazi'aat", 46], ["Abasa", 42],
    ["At-Takwir", 29], ["Al-Infitaar", 19], ["Al-Mutaffifin", 36], ["Al-Inshiqaaq", 25],
    ["Al-Burooj", 22], ["At-Taariq", 17], ["Al-A'laa", 19], ["Al-Ghaashiya", 26],
    ["Al-Fajr", 30], ["Al-Balad", 20], ["Ash-Shams", 15], ["Al-Lail", 21],
    ["Ad-Dhuhaa", 11], ["Ash-Sharh", 8], ["At-Tin", 8], ["Al-Alaq", 19],
    ["Al-Qadr", 5], ["Al-Bayyina", 8], ["Az-Zalzala", 8], ["Al-Aadiyaat", 11],
    ["Al-Qaari'a", 11], ["At-Takaathur", 8], ["Al-Asr", 3], ["Al-Humaza", 9],
    ["Al-Fil", 5], ["Quraish", 4], ["Al-Maa'un", 7], ["Al-Kawthar", 3],
    ["Al-Kaafiroon", 6], ["An-Nasr", 3], ["Al-Masad", 5], ["Al-Ikhlaas", 4],
    ["Al-Falaq", 5], ["An-Naas", 6],
  ];

  const STYLE = {
    promptFont: "500 30px/1.7 'Amiri', 'Noto Naskh Arabic', 'Scheherazade New', serif",
    answerFont: "16px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif",
  };

  // Writes still being saved; next() waits for them.
  let pendingWrite = Promise.resolve();

  function localDate(date = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function yesterday() {
    const date = new Date();
    date.setDate(date.getDate() - 1);
    return localDate(date);
  }

  async function readProgress() {
    try {
      const stored = (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY] ?? {};
      const next = Number.isInteger(stored.next) && stored.next >= 1 && stored.next <= 114
        ? stored.next
        : 1;
      return { next, lastRead: stored.lastRead ?? null, streak: stored.streak ?? 0 };
    } catch (error) {
      console.warn("[quran] could not read progress:", error);
      return { next: 1, lastRead: null, streak: 0 };
    }
  }

  async function writeProgress(patch) {
    const progress = { ...(await readProgress()), ...patch };
    await chrome.storage.local.set({ [STORAGE_KEY]: progress });
  }

  function surahLabel(number) {
    const [name, verses] = SURAHS[number - 1];
    return { name, verses, text: `Surah ${number} · ${name} · ${verses} verses` };
  }

  // A streak survives until the end of the day after the last reading.
  function currentStreak(progress) {
    const today = localDate();
    return progress.lastRead === today || progress.lastRead === yesterday()
      ? progress.streak
      : 0;
  }

  async function next() {
    await pendingWrite;
    const progress = await readProgress();
    const streak = currentStreak(progress);
    const today = surahLabel(progress.next);

    if (progress.lastRead === localDate()) {
      return {
        prompt: "Today's surah is done",
        detail: `Streak: ${streak} ${streak === 1 ? "day" : "days"}. Tomorrow: ${today.text}.`,
        meta: "Quran · done today",
        empty: true,
        upfront: true,
        style: { promptFont: "600 24px/1.3 system-ui, sans-serif" },
      };
    }

    const verse = VERSES[Math.floor(Math.random() * VERSES.length)];
    return {
      prompt: verse.arabic,
      answer: `“${verse.english}” (${verse.ref})`,
      detail: `Today: ${today.text}`,
      meta: streak > 0 ? `Quran · ${streak}-day streak` : "Quran",
      upfront: true,
      surah: progress.next,
      grades: [
        { id: "open", label: `Open ${today.name}`, hint: "in the Quran app", tone: "good", stay: true },
        { id: "read", label: "I read it", hint: "next surah tomorrow", tone: "great" },
        { id: "later", label: "Later", tone: "ok" },
      ],
    };
  }

  // Must run inside the click: browsers only let a click open an app or a tab.
  function openSurah(surah) {
    if (/Android/i.test(navigator.userAgent)) {
      // quran://<surah>/<verse> is the app's own link format.
      location.href = `intent://${surah}/1#Intent;scheme=quran;package=${APP_PACKAGE};end`;
    } else {
      window.open(`https://quran.com/${surah}`, "_blank", "noopener");
    }
  }

  function grade(gradeId, card) {
    if (gradeId === "open") {
      openSurah(card.surah);
      return;
    }
    if (gradeId !== "read") return;
    pendingWrite = (async () => {
      const progress = await readProgress();
      await writeProgress({
        next: (card.surah % 114) + 1,
        lastRead: localDate(),
        streak: currentStreak(progress) + 1,
      });
    })().catch((error) => console.warn("[quran] could not save:", error));
    return pendingWrite;
  }

  overlay.registerProvider({ id: "quran", title: "Quran", style: STYLE, next, grade });

  // For the "Add a flashcard" form, where the next surah can be changed.
  globalThis.productivityOverlayQuran = {
    surahs: SURAHS,
    getNext: async () => (await readProgress()).next,
    setNext: (next) => {
      pendingWrite = writeProgress({ next });
      return pendingWrite;
    },
  };
})();
