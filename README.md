<p align="center"><img src="logo.png" width="120" alt="utils-extensions logo"></p>

# utils-extensions

A collection of small Chromium (Manifest V3) browser extensions for everyday utility tasks. Each extension lives in its own folder and can be loaded independently.

| Extension | What it does |
| --- | --- |
| [copy-and-mark](copy-and-mark/) | Re-enables text selection, right-click and copy on sites that block them, with a floating Copy button and per-paragraph copy icons. Also marks page elements Pass/Fail with notes and copies stamped screenshots. |
| [CopyHeader](CopyHeader/) | Stores key-value variables, copies them with one click, and keeps a copy history. Also runs saved CSS selectors against the current page and copies the result. |
| [RepoQR](RepoQR/) | Shows a locally generated QR code above a GitHub repository's About section that points to the repo's website. |
| [RepoParty](RepoParty/) | Makes GitHub's empty-repo Quick setup page fun: confetti, a rocket mascot, and click-to-copy command lines. |
| [screenshot-saver](screenshot-saver/) | Screenshots the visible part of the current page and saves it to a folder you choose (any folder, or a subfolder of Downloads), from the popup or `Alt+Shift+S`. Can also copy it to the clipboard from the popup. |
| [yt-pinned-comment-exporter](yt-pinned-comment-exporter/) | Exports a YouTube video's pinned comment and all of its replies to JSON, CSV or TXT. |
| [orange-filter-extension](orange-filter-extension/) | Overlays a translucent orange tint on every page. Manifest V2; the popup toggle is not wired up yet. |

## Install (any extension)

1. Open `chrome://extensions` in Chrome (or `edge://extensions` in Edge, or another Chromium browser).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the extension's folder (e.g. `copy-and-mark`).
4. After changing the code, click the reload icon on the extension's card.

No build step is needed to load them. RepoQR has an optional one for rebuilding its bundled QR generator (see its README).

## Extensions

### copy-and-mark

- Overrides `user-select: none` and stops pages from cancelling `copy`, `cut`, `contextmenu`, `selectstart` and `dragstart`.
- Floating **Copy** button on text selection; ⧉ icon on hover for paragraphs, list items, headings, quotes, code blocks, table cells and captions.
- Pick mode (`Alt+H`): mark any element Pass / Fail / Check later / Not sure with a number and note, then copy an element or full-screen screenshot (stamped with name and time) or a text report.
- Per-site on/off toggle from the toolbar popup.
- Permissions: `storage`, and access to all sites so it can run on any page.

See [copy-and-mark/README.md](copy-and-mark/README.md).

### CopyHeader

- **Variables** tab: add, search and copy name/value pairs.
- **History** tab: the last 50 copies.
- **Query** tab: run a CSS selector on the active page, read a property (`textContent`, `value`, `innerHTML`, `href`, `src`, `outerHTML`, or any attribute), copy the result, and save selectors for reuse.
- Data is stored locally with `chrome.storage.local`.
- Permissions: `storage`, `clipboardWrite`, `activeTab`, `scripting`.

### RepoQR

- Adds a QR code on GitHub repository main pages when the About section lists a website.
- QR codes are generated in the browser; no browsing data goes to a QR service.
- Runs only on `https://github.com/*`.
- Optional development: `npm install`, `npm run build`, `npm test`.

See [RepoQR/README.md](RepoQR/README.md).

### screenshot-saver

- Captures the visible part of the current tab from the popup or with `Alt+Shift+S`.
- Saves to any folder you pick, or to a subfolder of Downloads.
- File name template (`{host}`, `{title}`, `{date}`, `{time}`), PNG or JPEG; existing files are never overwritten.
- Permissions: `activeTab`, `downloads`, `storage`.

See [screenshot-saver/README.md](screenshot-saver/README.md).

### yt-pinned-comment-exporter

- Click the icon on any YouTube video (watch, Shorts or live) to export the pinned comment and every reply.
- Download as JSON, CSV (UTF-8 with BOM, opens cleanly in Excel and Google Sheets) or TXT.
- Uses YouTube's own comment API from the page, signed out; only public data.
- Permissions: `activeTab`, `scripting`, and access to `youtube.com`.

See [yt-pinned-comment-exporter/README.md](yt-pinned-comment-exporter/README.md).

## Repository layout

```text
utils-extensions/
├── copy-and-mark/  # copy-unblocker + element marking
├── CopyHeader/   # variable manager + selector query
├── RepoQR/       # GitHub repo QR code
├── RepoParty/    # fun empty-repo Quick setup page
├── screenshot-saver/ # screenshot to a chosen folder
├── yt-pinned-comment-exporter/ # YouTube pinned comment + replies export
└── orange-filter-extension/   # orange page tint (MV2)
```
