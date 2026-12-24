// Runs at the end of `yarn build`: tells the Chrome on this computer to reload the
// extension. No polling and no server. It opens a page of the extension once; the
// page calls chrome.runtime.reload(), and Chrome then closes it by itself.
//
// The page is written here, not by Vite, so the signed release does not contain it.
// A problem here only prints a note: the build itself has succeeded.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const dist = resolve(import.meta.dirname, "../dist");
const mac = process.platform === "darwin";
const chrome = mac
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  : "google-chrome";
const userData =
  process.env.CHROME_USER_DATA_DIR ??
  join(homedir(), mac ? "Library/Application Support/Google/Chrome" : ".config/google-chrome");

// Chrome derives the id of an unpacked extension from the path of its folder.
const id = createHash("sha256")
  .update(dist)
  .digest("hex")
  .slice(0, 32)
  .replace(/./g, (digit) => "abcdefghijklmnop"[parseInt(digit, 16)]);

function chromeIsRunning() {
  try {
    lstatSync(join(userData, "SingletonLock")); // a dangling link, so not existsSync
    return true;
  } catch {
    return false;
  }
}

// The Chrome profile that has the extension.
function findProfile() {
  return readdirSync(userData).find((name) =>
    ["Secure Preferences", "Preferences"].some((file) => {
      const path = join(userData, name, file);
      return existsSync(path) && readFileSync(path, "utf8").includes(`"${id}"`);
    })
  );
}

function reload() {
  writeFileSync(join(dist, "reload.html"), '<script src="reload.js"></script>\n');
  writeFileSync(join(dist, "reload.js"), "chrome.runtime.reload();\n");

  if (!chromeIsRunning()) return "Chrome is not open; it will load the new build when it starts.";
  const profile = findProfile();
  if (!profile) return `Not reloaded: load ${dist} in chrome://extensions first.`;

  const child = spawn(
    chrome,
    [
      `--user-data-dir=${userData}`,
      `--profile-directory=${profile}`,
      `chrome-extension://${id}/reload.html`,
    ],
    { detached: true, stdio: "ignore" }
  );
  child.on("error", (error) => console.log(`[Chrome] Not reloaded: ${error.message}`));
  child.unref();
  return "Told Chrome to reload the extension. Refresh the tab to see the change.";
}

try {
  console.log(`[Chrome] ${reload()}`);
} catch (error) {
  console.log(`[Chrome] Not reloaded: ${error.message}`);
}
