const $ = (id) => document.getElementById(id);
const flash = (msg, kind = 'ok') => {
  $('status').textContent = msg;
  $('status').className = `status ${kind}`;
  clearTimeout(flash.t);
  flash.t = setTimeout(() => ($('status').textContent = ''), 2500);
};

function refreshVisibility(s) {
  document.querySelectorAll('.sub').forEach((el) => (el.hidden = el.dataset.for !== s.mode));
  document.querySelectorAll('.jpeg-only').forEach((el) => (el.hidden = s.format !== 'jpeg'));
  $('preview').textContent = buildFilename(s.template, { url: 'https://example.com/page', title: 'Example Page' }, s.format);
}

async function showFolder() {
  const h = await loadFolderHandle().catch(() => null);
  $('folderName').textContent = h ? `📁 ${h.name}` : 'None chosen';
  $('forget').hidden = !h;
}

async function init() {
  const s = await getSettings();
  document.querySelector(`input[name=mode][value=${s.mode}]`).checked = true;
  $('subfolder').value = s.subfolder;
  $('askEachTime').checked = s.askEachTime;
  $('template').value = s.template;
  $('format').value = s.format;
  $('quality').value = s.quality;
  refreshVisibility(s);
  await showFolder();
}

async function save(patch) {
  await chrome.storage.local.set(patch);
  refreshVisibility(await getSettings());
  flash('Saved');
}

document.querySelectorAll('input[name=mode]').forEach((r) =>
  r.addEventListener('change', () => save({ mode: r.value })));
$('subfolder').addEventListener('change', () => save({ subfolder: sanitizeSubfolder($('subfolder').value) }));
$('askEachTime').addEventListener('change', () => save({ askEachTime: $('askEachTime').checked }));
$('template').addEventListener('input', async () => refreshVisibility({ ...(await getSettings()), template: $('template').value }));
$('template').addEventListener('change', () => save({ template: $('template').value.trim() || DEFAULTS.template }));
$('format').addEventListener('change', () => save({ format: $('format').value }));
$('quality').addEventListener('change', () => save({ quality: Math.min(100, Math.max(1, Number($('quality').value) || 92)) }));

$('pick').addEventListener('click', async () => {
  try {
    const handle = await window.showDirectoryPicker({ id: 'screenshot-saver', mode: 'readwrite', startIn: 'pictures' });
    await saveFolderHandle(handle);
    await save({ mode: 'folder' });
    document.querySelector('input[name=mode][value=folder]').checked = true;
    await showFolder();
  } catch (e) {
    if (e.name !== 'AbortError') flash(e.message, 'err');
  }
});
$('forget').addEventListener('click', async () => { await clearFolderHandle(); await showFolder(); flash('Folder forgotten'); });
$('shortcuts').addEventListener('click', (e) => { e.preventDefault(); chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); });

init();
