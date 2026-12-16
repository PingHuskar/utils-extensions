// Shared by popup, options page and background service worker (loaded as a classic script).

const DEFAULTS = {
  mode: 'folder',          // 'folder' = folder picked with the File System Access API, 'downloads' = subfolder of Downloads
  subfolder: 'Screenshots',
  askEachTime: false,      // downloads mode only: show the Save As dialog
  format: 'png',           // 'png' | 'jpeg'
  quality: 92,             // jpeg only, 1-100
  template: '{host}_{date}_{time}'
};

function getSettings() {
  return chrome.storage.local.get(DEFAULTS);
}

// ---- Folder handle storage (FileSystemDirectoryHandle can only live in IndexedDB) ----
const DB_NAME = 'screenshot-saver';
const STORE = 'handles';
const KEY = 'folder';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbOp(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req && req.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

const saveFolderHandle = (h) => idbOp('readwrite', (s) => s.put(h, KEY));
const loadFolderHandle = () => idbOp('readonly', (s) => s.get(KEY));
const clearFolderHandle = () => idbOp('readwrite', (s) => s.delete(KEY));

// ---- File names ----
const pad = (n) => String(n).padStart(2, '0');

function sanitize(part) {
  return String(part).replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'page';
}

function buildFilename(template, tab, format) {
  const d = new Date();
  let host = 'page';
  try { host = new URL(tab.url).hostname || 'page'; } catch (_) {}
  const vars = {
    host,
    title: tab.title || host,
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`
  };
  const base = (template || DEFAULTS.template).replace(/\{(host|title|date|time)\}/g, (_, k) => sanitize(vars[k]));
  return `${sanitize(base)}.${format === 'jpeg' ? 'jpg' : 'png'}`;
}

function sanitizeSubfolder(path) {
  return String(path || '').split(/[\\/]+/).map((p) => p.trim()).filter((p) => p && p !== '.' && p !== '..')
    .map(sanitize).join('/');
}

// ---- Capture & save ----
async function captureTab(tab, settings) {
  const opts = { format: settings.format };
  if (settings.format === 'jpeg') opts.quality = Math.min(100, Math.max(1, Number(settings.quality) || 92));
  return chrome.tabs.captureVisibleTab(tab.windowId, opts);
}

async function dataUrlToBlob(dataUrl) {
  return (await fetch(dataUrl)).blob();
}

// Writes into the chosen folder; adds " (1)", " (2)"... if the name is taken. Returns the final name.
async function writeToFolder(dirHandle, filename, blob) {
  const dot = filename.lastIndexOf('.');
  const stem = filename.slice(0, dot);
  const ext = filename.slice(dot);
  let name = filename;
  for (let i = 1; i < 1000; i++) {
    try {
      await dirHandle.getFileHandle(name);   // exists -> try the next name
      name = `${stem} (${i})${ext}`;
    } catch (e) {
      if (e.name !== 'NotFoundError') throw e;
      break;
    }
  }
  const fileHandle = await dirHandle.getFileHandle(name, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();
  return name;
}

async function saveToDownloads(dataUrl, filename, settings) {
  const sub = sanitizeSubfolder(settings.subfolder);
  await chrome.downloads.download({
    url: dataUrl,
    filename: sub ? `${sub}/${filename}` : filename,
    saveAs: !!settings.askEachTime,
    conflictAction: 'uniquify'
  });
  return `Downloads/${sub ? sub + '/' : ''}${filename}`;
}
