importScripts('shared.js');

// Keyboard shortcut: capture without opening the popup.
// A service worker cannot ask for folder permission, so if the chosen folder
// needs re-approval we fall back to the Downloads subfolder and say so on the badge.
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'take-screenshot') return;
  try {
    if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const settings = await getSettings();
    const dataUrl = await captureTab(tab, settings);
    const filename = buildFilename(settings.template, tab, settings.format);

    if (settings.mode === 'folder') {
      const handle = await loadFolderHandle().catch(() => null);
      let granted = false;
      try { granted = handle && (await handle.queryPermission({ mode: 'readwrite' })) === 'granted'; } catch (_) {}
      if (granted) {
        await writeToFolder(handle, filename, await dataUrlToBlob(dataUrl));
        return flash('✓', '#16a34a');
      }
      await saveToDownloads(dataUrl, filename, { ...settings, askEachTime: false });
      return flash('DL', '#d97706'); // saved, but to Downloads: open the popup once to re-allow the folder
    }

    await saveToDownloads(dataUrl, filename, settings);
    flash('✓', '#16a34a');
  } catch (e) {
    console.error('Screenshot failed:', e);
    flash('!', '#dc2626');
  }
});

function flash(text, color) {
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeText({ text });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2500);
}
