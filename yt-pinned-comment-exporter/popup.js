const btn = document.getElementById('run');
const msg = document.getElementById('msg');

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const ok = tab?.url && /^https:\/\/(www|m)\.youtube\.com\/(watch\?|shorts\/|live\/)/.test(tab.url);
  if (!ok) {
    btn.disabled = true;
    msg.textContent = 'Open a YouTube video first.';
    return;
  }
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: 'MAIN', // needs the page's ytcfg to call YouTube's comment API
        files: ['injected.js'],
      });
      window.close(); // progress + download buttons appear on the YouTube page
    } catch (e) {
      msg.textContent = 'Error: ' + e.message;
      btn.disabled = false;
    }
  });
})();
