// Where Chrome lives on this machine, for puppeteer-core. Set CHROME_PATH to override.
import fs from 'node:fs';
import path from 'node:path';

const env = process.env, w = path.win32.join;
const candidates = {
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'],
  win32: [
    w(env.PROGRAMFILES || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe'),
    w(env['PROGRAMFILES(X86)'] || 'C:/Program Files (x86)', 'Google/Chrome/Application/chrome.exe'),
    env.LOCALAPPDATA && w(env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    w(env['PROGRAMFILES(X86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
}[process.platform] || [];

export const chromePath = env.CHROME_PATH || candidates.find((p) => p && fs.existsSync(p)) || candidates[0];
