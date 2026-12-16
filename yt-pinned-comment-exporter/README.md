# YouTube Pinned Comment Exporter (Chrome extension)

Exports the pinned comment on a YouTube video plus **all** of its replies to JSON, CSV or TXT.

## Install
1. Unzip this folder.
2. Open `chrome://extensions`, turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `yt-pinned-comment-exporter` folder.
4. Pin the extension from the puzzle-piece menu (optional).

## Use
1. Open any YouTube video (watch, Shorts or live page).
2. Click the extension icon, then **Export pinned comment**.
3. A panel appears at the bottom-right of the page with progress, then **Download JSON / CSV / TXT** buttons.

## What's exported
For the pinned comment and every reply: id, author (@handle), author channel id,
whether the author is the creator, verified flag, text, published time (relative, as YouTube shows it),
like count, whether the creator hearted it, and a direct link (`&lc=` comment URL).
The CSV opens correctly in Excel/Google Sheets (UTF-8 with BOM, so Thai and other scripts display properly).

## Notes
- Uses YouTube's own comment API from the page, signed out (public data only). No account data is sent.
- The exported reply count can be a little lower than YouTube's number, because held or removed replies are counted but can't be fetched.
- Creators can pin someone else's comment; `authorIsCreator` tells you whether the pinned comment was written by the creator.
- If YouTube changes its internal data format, the parser may need an update.
