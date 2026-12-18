# TreeLens — Automatic JSON, CSV & XML Interactive Viewer

> Automatically formats raw JSON APIs and CSV files into collapsible trees, sortable tables, and 1-click TypeScript interfaces.

**Manifest V3 (`v1.1.0`)** · Local-First · Zero Login · Zero Tracking

![TreeLens Preview](docs/preview.png)

## What It Can Do (Screenshots)

| 1. Auto-Formatted JSON Tree | 2. Raw / Copy TS / Export CSV |
| :---: | :---: |
| ![1. Auto-Formatted JSON Tree](docs/01-overview.png)<br>_Automatically transforms raw JSON responses into a collapsible explorer._ | ![2. Raw / Copy TS / Export CSV](docs/02-action.png)<br>_Switch cleanly between Tree and Raw view, copy TypeScript interfaces, or export CSV._ |

| 3. Sortable CSV Table Viewer | 4. Scratch Formatter & TS Generator |
| :---: | :---: |
| ![3. Sortable CSV Table Viewer](docs/03-controls.png)<br>_Turns raw .csv URLs directly into clean sortable HTML tables._ | ![4. Scratch Formatter & TS Generator](docs/04-result.png)<br>_Paste JSON in the popup to prettify, minify, infer TypeScript, or reset._ |

## Overview
Formats raw JSON & CSV responses into searchable collapsible trees and sortable tables with recursive TypeScript inference. Built using `Toolbar Action Popup, Content Script Page Integration, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- `<1ms` fast-exit raw JSON & CSV/TSV page detector (supports modern Chrome JSON wrappers, `text/plain` CSV, multiline quoted cells, and `,` / `;` / `\t` delimiters)
- Searchable, collapsible syntax-highlighted JSON tree with Expand/Collapse All, paginated chunk expansion (`+200` / `+500`), click-to-copy JSONPath, and Raw toggle
- Recursive TypeScript interface generator (nested interfaces & union array types)
- 1-click JSON Array -> CSV export + sortable CSV table viewer
- Popup inspector with active tab JSON/CSV detection, global & per-site Auto-Viewer toggles, Clear Editor, and Reset Settings

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Reset`
- `Clear Editor`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `activeTab, scripting, storage, clipboardWrite`

- **`activeTab`**: Grants temporary access to the currently active tab solely upon explicit toolbar or shortcut invocation.
- **`scripting`**: Injects local styles or reader/helper scripts into pages when requested.
- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`clipboardWrite`**: Copies formatted text, citations, markdown, or images cleanly to the system clipboard.

- **Host access (`<all_urls>`)**: Used solely for local DOM integration without sending page data off-device.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/treelens.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `treelens` folder.

## Project Structure
```text
treelens/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
content/
  json_viewer.js
docs/
  preview.png
  01-overview.png
  02-action.png
  03-controls.png
  04-result.png
icons/
  icon128.png
  icon16.png
  icon48.png
popup/
  popup.css
  popup.html
  popup.js
utils/
  treelens_core.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
