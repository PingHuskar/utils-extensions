# Screenshot Saver

Screenshot the visible part of the current page and save it straight into a folder you choose.

## Use

- Click the toolbar icon, then **Capture visible area**. Or press `Alt+Shift+S` (change it at `chrome://extensions/shortcuts`).
- Click **Copy to clipboard** in the popup to copy the screenshot instead of saving it, ready to paste. No folder needed; it is always copied as PNG.
- The popup shows where the file went.

## Settings (popup → *Change folder & settings*)

- **Any folder on this computer**: pick a folder with the system folder picker. Chrome may ask once per browser session to allow editing it; clicking **Capture** in the popup asks for you.
- **A folder inside Downloads**: saves to `Downloads/<subfolder>/`, with an optional Save As dialog each time.
- **Name**: template with `{host}`, `{title}`, `{date}`, `{time}`. Existing files are never overwritten; a number is added.
- **Format**: PNG, or JPEG with a quality setting.

## Notes

- With the keyboard shortcut, if the chosen folder needs permission again, the screenshot goes to the Downloads subfolder instead and the badge shows **DL**. Open the popup and capture once to re-allow the folder.
- Browser pages (`chrome://…`) and the Chrome Web Store cannot be captured.
- Permissions: `activeTab` (capture the current tab when you click or use the shortcut), `downloads` (Downloads mode and fallback), `storage` (settings).
