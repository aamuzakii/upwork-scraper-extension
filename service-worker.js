// TODO:
// currently we do querySelector('[data-test="JobInfo"]') then normalizeFee
// i suspect we can do more granule query instead of query data-test="JobInfo", so no need to normalizedFee anymore

const USER_DASHBOARD_URL = 'https://home-dashboard-lac.vercel.app/api/user';
const OBLIGATION_REFRESH_ALARM = 'refresh-obligation-time';
// What an hour of work earns, before Upwork's fee. Change these two by hand.
const HOURLY_USD = 11;
const USD_TO_IDR = 18400; // December 2026
// Read by content/providers/work.js; keep the key in sync.
const WORK_LEFT_KEY = 'workLeft';

function formatRemainingTime(minutes) {
  const wholeMinutes = Math.round(minutes);
  const sign = wholeMinutes < 0 ? '-' : '';
  const absoluteMinutes = Math.abs(wholeMinutes);
  const hours = Math.floor(absoluteMinutes / 60);
  const mins = absoluteMinutes % 60;
  return `${hours}:${String(mins).padStart(2, '0')}`;
}

function formatRemainingTimeBadge(minutes) {
  return formatRemainingTime(minutes)
}

function drawRemainingTimeIcon(remainingMinutes, weeklyMinutes) {
  const size = 38;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d');
  const label = 'UPW';

  context.fillStyle = '#14a800';
  context.font = 'bold 15px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, size / 2, size / 2 - 6);

  return context.getImageData(0, 0, size, size);
}

async function updateObligationTimeIcon() {
  try {
    console.info('[Obligation timer] Fetching dashboard data:', USER_DASHBOARD_URL);
    const response = await fetch(USER_DASHBOARD_URL, { cache: 'no-store' });
    console.info('[Obligation timer] Response received:', response.status, response.statusText);
    if (!response.ok) {
      throw new Error(`Dashboard request failed with ${response.status}`);
    }

    const responseBody = await response.text();
    console.info('[Obligation timer] Raw response body:', responseBody);
    const { name, weeklyMinutes, obligationMinutes } = JSON.parse(responseBody);
    console.info('[Obligation timer] Parsed dashboard values:', {
      name,
      weeklyMinutes,
      obligationMinutes,
      weeklyMinutesType: typeof weeklyMinutes,
      obligationMinutesType: typeof obligationMinutes,
    });
    if (!Number.isFinite(weeklyMinutes) || !Number.isFinite(obligationMinutes)) {
      throw new Error('Dashboard returned invalid time values');
    }

    const remainingMinutes = weeklyMinutes - obligationMinutes;
    // The difference is negative while there is still work to do.
    const minutesLeft = Math.max(0, -remainingMinutes);
    const rupiahLeft = Math.round((minutesLeft / 60) * HOURLY_USD * USD_TO_IDR);
    await chrome.storage.local.set({
      [WORK_LEFT_KEY]: {
        minutes: minutesLeft,
        goalMinutes: obligationMinutes,
        hourlyUsd: HOURLY_USD,
        rupiah: rupiahLeft,
        at: Date.now(),
      },
    });
    const timeLabel = formatRemainingTime(remainingMinutes);
    const badgeText = formatRemainingTimeBadge(remainingMinutes);
    const badgeColor = remainingMinutes <= 0 ? '#f20031' : remainingMinutes <= 60 ? '#f59e0b' : '#16a34a';
    console.info('[Obligation timer] Remaining time calculated:', {
      calculation: `${weeklyMinutes} - ${obligationMinutes}`,
      remainingMinutes,
      timeLabel,
      badgeText,
    });
    await chrome.action.setIcon({
      imageData: { 38: drawRemainingTimeIcon(remainingMinutes, weeklyMinutes) },
    });
    await chrome.action.setBadgeText({ text: badgeText });
    await chrome.action.setBadgeBackgroundColor({ color: badgeColor });
    await chrome.action.setTitle({
      title: `${name || 'Work'}: ${timeLabel} remaining (${remainingMinutes} minutes), worth Rp ${rupiahLeft.toLocaleString('en-US')}`,
    });
  } catch (error) {
    console.error('[Obligation timer] Unable to update remaining obligation time:', error);
    await chrome.action.setBadgeText({ text: 'error' });
    await chrome.action.setBadgeBackgroundColor({ color: '#dc2626' });
    await chrome.action.setTitle({ title: 'Unable to load remaining work time' });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(OBLIGATION_REFRESH_ALARM, { periodInMinutes: 1 });
  updateObligationTimeIcon();
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create(OBLIGATION_REFRESH_ALARM, { periodInMinutes: 1 });
  updateObligationTimeIcon();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === OBLIGATION_REFRESH_ALARM) {
    updateObligationTimeIcon();
  }
});

updateObligationTimeIcon();

// Where the productivity overlay shows, chosen from the icon's right-click menu.
// The menu is used because a left click on the icon already runs the scraper.
// content/productivity-overlay.js reads this key; keep the two in sync.
const OVERLAY_DISPLAY_KEY = 'productivityOverlayDisplayMode';
const OVERLAY_DISPLAY_MODES = {
  all: 'Show flashcards on every website',
  news: 'Show flashcards only on distracting sites (social media, news, Google search)',
};

const ADD_CARD_MENU_ID = 'add-card';

// content/add-card.js shows the form. Browser pages such as chrome://extensions
// run no content scripts, so there it cannot open. Nor can it in a tab that was open
// before the extension was reloaded, until the tab is refreshed. The icon then shows
// a "!" on that tab only. When the tab loads a page the browser drops it, and the
// remaining work time shows again.
function openAddCard(tab) {
  chrome.tabs.sendMessage(tab.id, { type: 'open-add-card' }).catch((error) => {
    console.warn('[Add card] Cannot open on this page:', error.message);
    if (tab.status === 'loading') return; // it will open once loaded
    const tabId = tab.id;
    chrome.action.setTitle({
      tabId,
      title: 'Refresh this tab, then click again. (The form cannot open on browser pages.)',
    });
    chrome.action.setBadgeText?.({ tabId, text: '!' }); // not in Firefox for Android
  });
}

async function createOverlayMenu() {
  if (!chrome.contextMenus) return; // Firefox for Android has no such menus
  const stored = await chrome.storage.local.get(OVERLAY_DISPLAY_KEY);
  const current = stored[OVERLAY_DISPLAY_KEY] === 'all' ? 'all' : 'news';
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: ADD_CARD_MENU_ID,
    title: 'Add a flashcard',
    contexts: ['action'],
  });
  for (const [mode, title] of Object.entries(OVERLAY_DISPLAY_MODES)) {
    chrome.contextMenus.create({
      id: `overlay-${mode}`,
      type: 'radio',
      title,
      checked: mode === current,
      contexts: ['action'],
    });
  }
}

chrome.runtime.onInstalled.addListener(createOverlayMenu);
chrome.runtime.onStartup.addListener(createOverlayMenu);

// The flashcard form can change the choice too; keep the menu's mark in step.
chrome.storage.onChanged.addListener((changes, area) => {
  const change = changes[OVERLAY_DISPLAY_KEY];
  if (area !== 'local' || !change) return;
  const mode = change.newValue === 'all' ? 'all' : 'news';
  chrome.contextMenus?.update(`overlay-${mode}`, { checked: true });
});

chrome.contextMenus?.onClicked.addListener((info, tab) => {
  if (info.menuItemId === ADD_CARD_MENU_ID) {
    openAddCard(tab);
    return;
  }
  const mode = String(info.menuItemId).replace('overlay-', '');
  if (!(mode in OVERLAY_DISPLAY_MODES)) return;
  chrome.storage.local.set({ [OVERLAY_DISPLAY_KEY]: mode });
});


// Supabase for the overlay; content/supabase-request.js says why it is done here.
// Keep the URL and key in sync with config/supabase.js.
const SUPABASE_URL = 'https://gxilidqhjdtnsnvuxjse.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_brZJLfUERmGBgXyyrL_tzQ_XqBbtnMj';
// What pages may ask for. Anything else is refused.
const SUPABASE_ALLOWED = {
  anki_cards: ['GET', 'POST', 'PATCH'],
  todo: ['GET', 'POST', 'PATCH'],
  videos: ['GET', 'PATCH'],
  extension_flags: ['GET'],
  // sql/threads-daily-limit.sql
  'rpc/threads_usage_today': ['POST'],
  // sql/quran-pages.sql
  'rpc/quran_pages_today': ['POST'],
  // Lists the files in a Storage bucket (sql/overlay-videos.sql).
  'storage/overlay-videos': ['POST'],
};

async function supabaseRequest({ table, method, params, body }) {
  if (!SUPABASE_ALLOWED[table]?.includes(method)) {
    return { error: `Not allowed: ${method} ${table}` };
  }
  const path = table.startsWith('storage/')
    ? `/storage/v1/object/list/${table.slice('storage/'.length)}`
    : `/rest/v1/${table}`;
  const url = new URL(path, SUPABASE_URL);
  for (const [key, value] of Object.entries(params ?? {})) {
    url.searchParams.set(key, value);
  }
  const headers = {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
  };
  if (body) {
    headers['Content-Type'] = 'application/json';
    // A function call must return its result; a table write need not.
    if (!/^(rpc|storage)\//.test(table)) headers.Prefer = 'return=minimal';
  }
  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    let data = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // Not JSON, e.g. a gateway error page: pass the text on.
    }
    return { ok: response.ok, status: response.status, data };
  } catch (error) {
    return { error: `Cannot reach Supabase (${error.message})` };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'supabase-request') return false;
  supabaseRequest(message).then(sendResponse);
  return true; // the answer comes later
});


function extractFromHomePage(os) {
  function normalizeFee(fee = '') {
    const result = {
      paymentType: null,
      minRate: null,
      maxRate: null,
      fixedBudget: null,
      experienceLevel: null,
      duration: null,
      weeklyHours: null,
      otherInfo: null,
    };

    let remaining = fee;

    if (/^Hourly:/i.test(remaining)) {
      result.paymentType = 'HOURLY';
      remaining = remaining.replace(/^Hourly:\s*/i, '');
    } else if (/^Fixed price/i.test(remaining)) {
      result.paymentType = 'FIXED_PRICE';
      remaining = remaining.replace(/^Fixed price\s*/i, '');
    }

    const hourlyMatch = remaining.match(/\$(\d+(?:\.\d+)?)\s*-\s*\$(\d+(?:\.\d+)?)/);
    if (hourlyMatch) {
      result.minRate = Math.round(Number(hourlyMatch[1]));
      result.maxRate = Math.round(Number(hourlyMatch[2]));
      remaining = remaining.replace(hourlyMatch[0], '');
    }

    const fixedMatch = remaining.match(/Est\. budget:\s*\$(\d+(?:\.\d+)?)/i);
    if (fixedMatch) {
      result.fixedBudget = Math.round(Number(fixedMatch[1]));
      remaining = remaining.replace(fixedMatch[0], '');
    }

    const expMatch = remaining.match(/\b(Entry Level|Intermediate|Expert)\b/i);
    if (expMatch) {
      result.experienceLevel = {
        'Entry Level': 'ENTRY_LEVEL',
        Intermediate: 'INTERMEDIATE',
        Expert: 'EXPERT',
      }[expMatch[1]];
      remaining = remaining.replace(expMatch[0], '');
    }

    const durationMatch = remaining.match(/Less than 1 month|1 to 3 months|3 to 6 months|More than 6 months/i);
    if (durationMatch) {
      result.duration = durationMatch[0];
      remaining = remaining.replace(durationMatch[0], '');
    }

    const weeklyMatch = remaining.match(/Less than 30 hrs\/week|30\+ hrs\/week|Not sure/i);
    if (weeklyMatch) {
      result.weeklyHours = weeklyMatch[0];
      remaining = remaining.replace(weeklyMatch[0], '');
    }

    remaining = remaining
      .replace(/Est\. time:/gi, '')
      .replace(/,+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (remaining) result.otherInfo = remaining;

    return result;
  }
  const jobTileListElement = document.querySelector(
    '[data-test="job-tile-list"]'
  );
  const arrOfJobs = [];
  Array.from(jobTileListElement.children).forEach((section, i) => {
    // date
    const date =
      section.querySelector('[data-test="job-pubilshed-date"] span')?.textContent
        .replace(/^Posted\s+/i, '')
        .trim() ?? '';
    // title & link
    const titleLink =
      section.querySelector('a[data-test*="job-tile-title-link"]') ||
      section.querySelector('h2 a') ||
      section.querySelector('a[href*="/jobs/"]');

    console.log('titleLink', titleLink);

    const title = titleLink?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

    const href = titleLink?.href || titleLink?.getAttribute('href') || '';
    const link = href
      ? new URL(href, location.origin).href.split('?')[0]
      : '';
    // description
    const desc =
      section
        .querySelector('[data-test="UpCLineClamp JobDescription"] p')
        ?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    // skills
    const skillCollection = Array.from(
      section.querySelectorAll('[data-test="token"]')
    ).map((el) => el.textContent.trim());
    // proposals
    const applier =
      section
        .querySelector('[data-test="proposals-tier"]')
        ?.textContent.replace(/^Proposals:\s*/i, '').trim() ?? 'no proposal yet';
    // country
    const country =
      section
        .querySelector('[data-test="location"] .rr-mask')
        ?.textContent.replace(/^Location\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim() ?? '';
    // fee
    const fee =
      section
        .querySelector('[data-test="JobInfo"]')
        ?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    const normalizedFee = normalizeFee(fee);
    const newData = {
      url: link,
      title,
      stack: JSON.stringify(skillCollection),
      country,
      candidates: applier,
      description: desc,
      date,
      ...normalizedFee,
    };
    arrOfJobs.push(newData);
  });
  fetch("https://upworkui-aamuzakiis-projects.vercel.app/api/store", {
    method: "POST",
    // headers: {
    //   "Content-Type": "application/json",
    // },
    body: JSON.stringify(arrOfJobs),
  });
}

function extractFromSearchPage(os) {
  function normalizeFee(fee = '') {
    const result = {
      paymentType: null,
      minRate: null,
      maxRate: null,
      fixedBudget: null,
      experienceLevel: null,
      duration: null,
      weeklyHours: null,
      otherInfo: null,
    };

    let remaining = fee;

    if (/^Hourly:/i.test(remaining)) {
      result.paymentType = 'HOURLY';
      remaining = remaining.replace(/^Hourly:\s*/i, '');
    } else if (/^Fixed price/i.test(remaining)) {
      result.paymentType = 'FIXED_PRICE';
      remaining = remaining.replace(/^Fixed price\s*/i, '');
    }

    const hourlyMatch = remaining.match(/\$(\d+(?:\.\d+)?)\s*-\s*\$(\d+(?:\.\d+)?)/);
    if (hourlyMatch) {
      result.minRate = Math.round(Number(hourlyMatch[1]));
      result.maxRate = Math.round(Number(hourlyMatch[2]));
      remaining = remaining.replace(hourlyMatch[0], '');
    }

    const fixedMatch = remaining.match(/Est\. budget:\s*\$(\d+(?:\.\d+)?)/i);
    if (fixedMatch) {
      result.fixedBudget = Math.round(Number(fixedMatch[1]));
      remaining = remaining.replace(fixedMatch[0], '');
    }

    const expMatch = remaining.match(/\b(Entry Level|Intermediate|Expert)\b/i);
    if (expMatch) {
      result.experienceLevel = {
        'Entry Level': 'ENTRY_LEVEL',
        Intermediate: 'INTERMEDIATE',
        Expert: 'EXPERT',
      }[expMatch[1]];
      remaining = remaining.replace(expMatch[0], '');
    }

    const durationMatch = remaining.match(/Less than 1 month|1 to 3 months|3 to 6 months|More than 6 months/i);
    if (durationMatch) {
      result.duration = durationMatch[0];
      remaining = remaining.replace(durationMatch[0], '');
    }

    const weeklyMatch = remaining.match(/Less than 30 hrs\/week|30\+ hrs\/week|Not sure/i);
    if (weeklyMatch) {
      result.weeklyHours = weeklyMatch[0];
      remaining = remaining.replace(weeklyMatch[0], '');
    }

    remaining = remaining
      .replace(/Est\. time:/gi, '')
      .replace(/,+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (remaining) result.otherInfo = remaining;

    return result;
  }
  let jobTileListElement =
    document.querySelector('[data-test="job-tile-list"]') ??
    document.querySelector('[data-test="JobsList"]');

  const arrOfJobs = [];

  Array.from(jobTileListElement.children).forEach((section, i) => {
    const date =
      section
        .querySelector('[data-test="job-pubilshed-date"] span')
        ?.textContent.replace(/^Posted\s+/i, '')
        .trim() ?? '';

    const titleLink =
      section.querySelector('a[data-test*="job-tile-title-link"]') ||
      section.querySelector('h2 a') ||
      section.querySelector('a[href*="/jobs/"]');

    console.log('titleLink', titleLink);

    const title = titleLink?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

    const href = titleLink?.href || titleLink?.getAttribute('href') || '';
    const link = href
      ? new URL(href, location.origin).href.split('?')[0]
      : '';

    const desc =
      section
        .querySelector('[data-test="UpCLineClamp JobDescription"] p')
        ?.textContent.replace(/\s+/g, ' ')
        .trim() ?? '';

    const skillCollection = Array.from(
      section.querySelectorAll('[data-test="token"]')
    ).map((el) => el.textContent.trim());

    const applier =
      section
        .querySelector('[data-test="proposals-tier"]')
        ?.textContent.replace(/^Proposals:\s*/i, '')
        .trim() ?? 'no proposal yet';

    const country =
      section
        .querySelector('[data-test="location"] .rr-mask')
        ?.textContent.replace(/^Location\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim() ?? '';

    const fee =
      section
        .querySelector('[data-test="JobInfo"]')
        ?.textContent.replace(/\s+/g, ' ')
        .trim() ?? '';
    const normalizedFee = normalizeFee(fee);
    const newData = {
      url: link,
      title,
      stack: JSON.stringify(skillCollection),
      country,
      candidates: applier,
      description: desc,
      date,
      ...normalizedFee,
    };

    console.log(newData, "data");
    arrOfJobs.push(newData);
  });

  fetch("https://upworkui-aamuzakiis-projects.vercel.app/api/store", {
    method: "POST",
    // headers: {
    //   "Content-Type": "application/json",
    // },
    body: JSON.stringify(arrOfJobs),
  });
}

chrome.action.onClicked.addListener((tab) => {
  chrome.runtime.getPlatformInfo().then((x) => {
    let extractor;

    switch (true) {
      case tab.url.includes('upwork.com') && tab.url.includes('find-work'):
        extractor = extractFromHomePage;
        break;

      case tab.url.includes('upwork.com'):
        extractor = extractFromSearchPage;
        break;

      case tab.url.includes('olx.co.id'):
        extractor = extractFromOlx;
        break;

      default:
        // Nothing to scrape here, so the click opens the flashcard form.
        openAddCard(tab);
        return;
    }

    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      function: extractor,
      args: [x.os],
    });
  });
});


// chrome.action.onClicked.addEventListener('click', async () => {
//   const currentTab = await chrome.tabs.query({ active: true });
//   const leftTabIndex = currentTab[0].index - 1;

//   if (leftTabIndex >= 0) {
//     chrome.tabs.update(leftTabIndex, { active: true });
//   } else {
//   }
// });
