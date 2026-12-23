const $ = (id) => document.getElementById(id);

function setStatus(msg, kind = '') {
  $('status').textContent = msg;
  $('status').className = `status ${kind}`;
}

async function init() {
  const settings = await getSettings();
  if (settings.mode === 'folder') {
    const handle = await loadFolderHandle().catch(() => null);
    $('dest').textContent = handle ? `📁 ${handle.name}` : 'No folder chosen yet';
    if (!handle) {
      $('capture').textContent = 'Choose a folder first';
      $('capture').dataset.needsFolder = '1';
    }
  } else {
    const sub = sanitizeSubfolder(settings.subfolder);
    $('dest').textContent = settings.askEachTime ? 'Ask each time' : `Downloads/${sub ? sub + '/' : ''}`;
  }
  const cmds = await chrome.commands.getAll();
  const key = cmds.find((c) => c.name === 'take-screenshot')?.shortcut;
  $('shortcut').textContent = key ? `Shortcut: ${key}` : '';
}

async function capture() {
  if ($('capture').dataset.needsFolder) return chrome.runtime.openOptionsPage();
  await run(async () => {
    const settings = await getSettings();
    const tab = await currentTab();

    let handle = null;
    if (settings.mode === 'folder') {
      handle = await loadFolderHandle();
      // Ask for access while we still have the click's user activation.
      if ((await handle.queryPermission({ mode: 'readwrite' })) !== 'granted' &&
          (await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') {
        throw new Error(`No permission to write to "${handle.name}".`);
      }
    }

    const dataUrl = await captureTab(tab, settings);
    const filename = buildFilename(settings.template, tab, settings.format);

    if (handle) {
      const saved = await writeToFolder(handle, filename, await dataUrlToBlob(dataUrl));
      setStatus(`Saved ${handle.name}/${saved}`, 'ok');
    } else {
      const where = await saveToDownloads(dataUrl, filename, settings);
      setStatus(settings.askEachTime ? 'Choose where to save…' : `Saved ${where}`, 'ok');
    }
  });
}

// Copies without saving, so it works even when no folder is chosen.
async function copy() {
  await run(async () => {
    const tab = await currentTab();
    // Always PNG: the clipboard does not accept JPEG.
    const blob = await dataUrlToBlob(await captureTab(tab, { format: 'png' }));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    setStatus('Copied to clipboard', 'ok');
  });
}

async function currentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (isRestricted(tab.url)) throw new Error('restricted');
  return tab;
}

// Runs a capture action with the buttons disabled and errors shown in the status line.
async function run(action) {
  $('capture').disabled = $('copy').disabled = true;
  setStatus('Capturing…');
  try {
    await action();
  } catch (e) {
    const msg = /restricted|Cannot access|cannot be scripted|activeTab|chrome:\/\//i.test(e.message)
      ? 'This page cannot be captured (browser pages and the Web Store are blocked).'
      : e.message;
    setStatus(msg, 'err');
  } finally {
    $('capture').disabled = $('copy').disabled = false;
  }
}

function isRestricted(url = '') {
  return /^(chrome|edge|brave|about|devtools|chrome-extension|view-source):/i.test(url) ||
    /^https:\/\/(chrome\.google\.com\/webstore|chromewebstore\.google\.com)/i.test(url);
}

$('capture').addEventListener('click', capture);
$('copy').addEventListener('click', copy);
$('settings').addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });
init();
