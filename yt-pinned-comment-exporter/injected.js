// Runs in the YouTube page (MAIN world) when you click "Export" in the popup.
// Finds the pinned comment on the current video, pages through every reply,
// and shows a small panel with download buttons (JSON / CSV / TXT).
(() => {
  'use strict';
  if (window.__ypceRunning) return;
  window.__ypceRunning = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- generic JSON helpers ----------
  function* walk(o) {
    if (!o || typeof o !== 'object') return;
    yield o;
    for (const k of Object.keys(o)) yield* walk(o[k]);
  }
  const find = (o, pred) => { for (const n of walk(o)) if (pred(n)) return n; return null; };
  const firstToken = (o) => find(o, (n) => n.continuationCommand && n.continuationCommand.token)?.continuationCommand.token || null;
  const text = (t) => {
    if (!t) return '';
    if (typeof t === 'string') return t;
    if (t.simpleText != null) return t.simpleText;
    if (Array.isArray(t.runs)) return t.runs.map((r) => r.text).join('');
    if (t.content != null) return t.content;
    return '';
  };

  function getVideoId() {
    const u = new URL(location.href);
    return u.searchParams.get('v') ||
      (u.pathname.match(/^\/(?:shorts|live)\/([\w-]{11})/) || [])[1] || null;
  }

  // ---------- YouTube internal API client ----------
  function makeClient() {
    const cfg = window.ytcfg;
    const get = (k) => (cfg && typeof cfg.get === 'function' ? cfg.get(k) : undefined) ?? cfg?.data_?.[k];
    const context = get('INNERTUBE_CONTEXT');
    if (!context) throw new Error('Could not read the YouTube page config. Reload the page and try again.');
    const apiKey = get('INNERTUBE_API_KEY');
    const headers = { 'Content-Type': 'application/json' };
    const cn = get('INNERTUBE_CONTEXT_CLIENT_NAME');
    const cv = get('INNERTUBE_CLIENT_VERSION');
    if (cn) headers['X-Youtube-Client-Name'] = String(cn);
    if (cv) headers['X-Youtube-Client-Version'] = String(cv);
    const url = '/youtubei/v1/next?prettyPrint=false' + (apiKey ? '&key=' + encodeURIComponent(apiKey) : '');

    return async function next(body) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const res = await fetch(url, {
          method: 'POST',
          headers,
          credentials: 'omit', // public comments only; no account data is used
          body: JSON.stringify({ context, ...body }),
        });
        if (res.ok) return res.json();
        if (res.status === 429 || res.status >= 500) { await sleep(1500 * (attempt + 1)); continue; }
        throw new Error(`YouTube returned HTTP ${res.status}`);
      }
      throw new Error('YouTube kept refusing requests (rate limited). Wait a minute and try again.');
    };
  }

  // ---------- comment parsing (new "view model" format + legacy format) ----------
  const entities = new Map();
  const toolbars = new Map();
  function absorb(resp) {
    for (const m of resp?.frameworkUpdates?.entityBatchUpdate?.mutations || []) {
      const p = m.payload || {};
      if (p.commentEntityPayload) {
        const c = p.commentEntityPayload;
        entities.set(m.entityKey, c);
        if (c.key) entities.set(c.key, c);
        if (c.properties?.commentId) entities.set('id:' + c.properties.commentId, c);
      }
      if (p.engagementToolbarStateEntityPayload) toolbars.set(m.entityKey, p.engagementToolbarStateEntityPayload);
    }
  }

  const withUrl = (o, vid) => ({ ...o, url: `https://www.youtube.com/watch?v=${vid}&lc=${o.id}` });

  function fromViewModel(vm, vid) {
    vm = vm.commentViewModel || vm;
    const c = entities.get(vm.commentKey) || entities.get('id:' + vm.commentId);
    if (!c) return withUrl({ id: vm.commentId || '', author: '', text: '', note: 'comment data missing from response' }, vid);
    const p = c.properties || {}, a = c.author || {}, t = c.toolbar || {};
    const ts = toolbars.get(vm.toolbarStateKey || p.toolbarStateKey);
    return withUrl({
      id: p.commentId || vm.commentId,
      author: a.displayName || '',
      authorChannelId: a.channelId || '',
      authorIsCreator: !!a.isCreator,
      authorIsVerified: !!a.isVerified,
      text: text(p.content),
      published: p.publishedTime || '',
      likes: String(t.likeCountNotliked ?? '').trim() || '0',
      replyCount: String(t.replyCount ?? '').trim() || '0',
      hearted: !!ts && ts.heartState === 'TOOLBAR_HEART_STATE_HEARTED',
      pinned: !!vm.pinnedText,
    }, vid);
  }

  function fromLegacy(r, vid) {
    return withUrl({
      id: r.commentId,
      author: text(r.authorText),
      authorChannelId: r.authorEndpoint?.browseEndpoint?.browseId || '',
      authorIsCreator: !!r.authorIsChannelOwner,
      authorIsVerified: !!r.authorCommentBadge,
      text: text(r.contentText),
      published: text(r.publishedTimeText),
      likes: text(r.voteCount) || '0',
      replyCount: String(r.replyCount ?? 0),
      hearted: !!find(r.actionButtons, (n) => n.creatorHeartRenderer?.isHearted),
      pinned: !!r.pinnedCommentBadge,
    }, vid);
  }

  function isPinnedThread(th) {
    return !!(th.comment?.commentRenderer?.pinnedCommentBadge ||
      th.commentViewModel?.commentViewModel?.pinnedText ||
      th.commentViewModel?.pinnedText);
  }
  function findPinnedThread(page) {
    for (const n of walk(page)) if (n.commentThreadRenderer && isPinnedThread(n.commentThreadRenderer)) return n.commentThreadRenderer;
    return null;
  }

  // ---------- main collection ----------
  async function collect(vid, progress) {
    const next = makeClient();
    progress('Loading video info…');
    const watch = await next({ videoId: vid });
    const title = text(find(watch, (n) => n.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer.title) ||
      document.title.replace(/^\(\d+\)\s*/, '').replace(/ - YouTube$/, '');
    const channel = text(find(watch, (n) => n.videoOwnerRenderer)?.videoOwnerRenderer.title);

    let token = null;
    const section = find(watch, (n) => n.itemSectionRenderer?.sectionIdentifier === 'comment-item-section');
    if (section) token = firstToken(section);
    if (!token) {
      const panel = find(watch, (n) => n.engagementPanelSectionListRenderer?.panelIdentifier === 'engagement-panel-comments-section');
      if (panel) token = firstToken(panel.engagementPanelSectionListRenderer.content || panel);
    }
    if (!token) throw new Error("Couldn't find the comments section. Comments may be turned off for this video.");

    progress('Loading top comments…');
    let page = await next({ continuation: token });
    absorb(page);
    let thread = findPinnedThread(page);
    if (!thread) {
      // Make sure we're looking at "Top comments", where the pinned comment always comes first.
      const sub = find(page, (n) => n.sortFilterSubMenuRenderer)?.sortFilterSubMenuRenderer;
      const topTok = firstToken(sub?.subMenuItems?.[0]);
      if (topTok && topTok !== token) {
        page = await next({ continuation: topTok });
        absorb(page);
        thread = findPinnedThread(page);
      }
    }
    const meta = { videoId: vid, title, channel, videoUrl: `https://www.youtube.com/watch?v=${vid}` };
    if (!thread) return { ...meta, pinned: null, replies: [] };

    const pinned = thread.commentViewModel
      ? fromViewModel(thread.commentViewModel, vid)
      : fromLegacy(thread.comment.commentRenderer, vid);

    const replies = [];
    const seenIds = new Set();
    const seenTokens = new Set();
    let rtok = firstToken(thread.replies);
    let pageNo = 0;
    while (rtok && !seenTokens.has(rtok)) {
      seenTokens.add(rtok);
      pageNo++;
      progress(`Loading replies… ${replies.length} so far (page ${pageNo})`);
      const resp = await next({ continuation: rtok });
      absorb(resp);
      rtok = null;
      const items = [];
      for (const ep of resp.onResponseReceivedEndpoints || []) {
        const act = ep.appendContinuationItemsAction || ep.reloadContinuationItemsCommand;
        if (act?.continuationItems) items.push(...act.continuationItems);
      }
      for (const it of items) {
        let c = null;
        const src = it.commentThreadRenderer || it; // replies may come wrapped in a thread object
        if (src.commentViewModel) c = fromViewModel(src.commentViewModel, vid);
        else if (src.commentRenderer || src.comment?.commentRenderer) c = fromLegacy(src.commentRenderer || src.comment.commentRenderer, vid);
        else if (it.continuationItemRenderer) rtok = firstToken(it.continuationItemRenderer);
        if (c && !seenIds.has(c.id)) { seenIds.add(c.id); replies.push(c); }
      }
      await sleep(200);
    }
    return { ...meta, pinned, replies };
  }

  // ---------- output formats ----------
  const stamp = () => new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  function toJSON(d) {
    return JSON.stringify({
      video: { id: d.videoId, title: d.title, channel: d.channel, url: d.videoUrl },
      exportedAt: new Date().toISOString(),
      pinnedComment: d.pinned,
      replyCountExported: d.replies.length,
      replies: d.replies,
    }, null, 2);
  }
  function toCSV(d) {
    const cols = ['type', 'id', 'author', 'authorChannelId', 'authorIsCreator', 'published', 'likes', 'hearted', 'text', 'url'];
    const esc = (v) => {
      let s = v == null ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheets from running formulas
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const rows = [['pinned', d.pinned], ...d.replies.map((r) => ['reply', r])]
      .map(([type, c]) => cols.map((k) => esc(k === 'type' ? type : c[k])).join(','));
    return '﻿' + cols.join(',') + '\r\n' + rows.join('\r\n') + '\r\n';
  }
  function toTXT(d) {
    const line = (c) => `${c.author}${c.authorIsCreator ? ' (creator)' : ''} · ${c.published} · ${c.likes} likes${c.hearted ? ' · ♥ by creator' : ''}`;
    const out = [
      `Video:    ${d.title}`, `Channel:  ${d.channel}`, `URL:      ${d.videoUrl}`, `Exported: ${new Date().toLocaleString()}`, '',
      '=== PINNED COMMENT ===', line(d.pinned), d.pinned.text, '',
      `=== REPLIES (${d.replies.length}) ===`, '',
    ];
    d.replies.forEach((r, i) => out.push(`[${i + 1}] ${line(r)}`, r.text, ''));
    return out.join('\n');
  }
  function download(name, content, mime) {
    const href = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = el('a', { href, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 15000);
  }

  // ---------- on-page panel (DOM API only; YouTube blocks innerHTML) ----------
  function el(tag, props = {}, ...kids) {
    const { style, ...rest } = props;
    const e = Object.assign(document.createElement(tag), rest);
    if (style) e.style.cssText = style;
    for (const k of kids) if (k != null) e.append(k);
    return e;
  }
  function makePanel() {
    document.getElementById('ypce-panel')?.remove();
    const btnCss = 'background:#3ea6ff;color:#0f0f0f;border:0;border-radius:18px;padding:7px 14px;font:500 13px Roboto,Arial,sans-serif;cursor:pointer;margin:0 6px 6px 0';
    const status = el('div', { style: 'margin:8px 0;line-height:1.4;white-space:pre-wrap' });
    const actions = el('div', { style: 'margin-top:6px' });
    const close = el('button', { textContent: '×', title: 'Close', style: 'position:absolute;top:6px;right:10px;background:none;border:0;color:#aaa;font-size:20px;cursor:pointer' });
    const panel = el('div', {
      id: 'ypce-panel',
      style: 'position:fixed;right:20px;bottom:20px;z-index:2147483647;width:340px;background:#212121;color:#f1f1f1;' +
        'border-radius:12px;padding:14px 16px;box-shadow:0 8px 28px rgba(0,0,0,.5);font:14px Roboto,Arial,sans-serif',
    }, close, el('div', { textContent: 'Pinned Comment Exporter', style: 'font-weight:600;font-size:15px' }), status, actions);
    close.onclick = () => panel.remove();
    document.body.append(panel);
    return {
      status: (t) => { status.textContent = t; },
      error: (t) => { status.textContent = '⚠ ' + t; status.style.color = '#ff8a80'; },
      buttons: (list) => { actions.replaceChildren(...list.map(([label, fn]) => { const b = el('button', { textContent: label, style: btnCss }); b.onclick = fn; return b; })); },
    };
  }

  // ---------- run ----------
  const ui = makePanel();
  (async () => {
    const vid = getVideoId();
    if (!vid) throw new Error('Open a YouTube video (watch or Shorts page) first.');
    const d = await collect(vid, ui.status);
    if (!d.pinned) { ui.status('This video has no pinned comment.'); return; }
    const shown = Number(String(d.pinned.replyCount).replace(/[^\d]/g, '')) || 0;
    ui.status(
      `Pinned comment by ${d.pinned.author}${d.pinned.authorIsCreator ? ' (the creator)' : ''}\n` +
      `Replies exported: ${d.replies.length}` +
      (shown && /^\d+$/.test(String(d.pinned.replyCount).trim()) && shown !== d.replies.length
        ? ` (YouTube shows ${shown}; hidden or removed replies can't be fetched)` : '')
    );
    const base = `pinned-comment_${vid}_${stamp()}`;
    ui.buttons([
      ['Download JSON', () => download(base + '.json', toJSON(d), 'application/json')],
      ['Download CSV', () => download(base + '.csv', toCSV(d), 'text/csv;charset=utf-8')],
      ['Download TXT', () => download(base + '.txt', toTXT(d), 'text/plain;charset=utf-8')],
    ]);
  })()
    .catch((e) => { console.error('[Pinned Comment Exporter]', e); ui.error(e.message || String(e)); })
    .finally(() => { window.__ypceRunning = false; });
})();
