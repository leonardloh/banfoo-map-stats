---
name: sharepoint-downloader
description: Download xlsx attendance files from the Ban Foo (BFMY) SharePoint 【全马出席表】 folders. Use when the user asks to download files from SharePoint, sync attendance data, or refresh xlsx files from the Ban Foo organization's OneDrive. Requires Chrome open with the SharePoint page authenticated.
---

# SharePoint Attendance File Downloader

Download xlsx files from the BFMY SharePoint `【全马出席表】` folder tree into local directories matching the branch folder names.

## Prerequisites

Before running, ensure:
1. Google Chrome is open with the SharePoint page loaded and authenticated
2. Chrome has "Allow JavaScript from Apple Events" enabled (View > Developer > Allow JavaScript from Apple Events)
3. Identify which Chrome tab number has the SharePoint page open

## How to Use

Run the bundled script from this skill's directory:

```bash
# Download all folders
python3 .claude/skills/sharepoint-downloader/scripts/download-sharepoint.py --tab <N> --output <dir> --all

# Download specific folders
python3 .claude/skills/sharepoint-downloader/scripts/download-sharepoint.py --tab <N> --output <dir> --folders "BF【万福寺】,SK【雪隆】"

# Include summary files (excluded by default)
python3 .claude/skills/sharepoint-downloader/scripts/download-sharepoint.py --tab <N> --output <dir> --all --include-summary

# Change year subfolder (default: 2026)
python3 .claude/skills/sharepoint-downloader/scripts/download-sharepoint.py --tab <N> --output <dir> --all --year 2025
```

## Available Folders

BF【万福寺】, BG【武吉甘蜜】, IP【怡保】, JB【新山】, KA【巴生】, KG【居銮】, KN【甘马挽】, MK【马六甲】, MU【麻坡】, PG【槟城】, PH【彭亨】, PK【北干那那】, RR【玻璃市】, SA【古晋】, SK【雪隆】, ST【昔加末】, TR【地不佬】

## How It Works

1. Navigates Chrome to each folder's year subfolder via AppleScript
2. Reads the file list from the SharePoint DOM
3. Fetches each xlsx file using the browser's authenticated session via `fetch()`
4. Converts to base64 in-browser, reads back via AppleScript, decodes and saves locally

## Troubleshooting

- **"No xlsx files found"**: Increase wait time — the page may not have loaded. Re-run the same folder.
- **"ERR:Failed to fetch"**: Session may have expired. Re-authenticate in Chrome and retry.
- **AppleScript error**: Ensure "Allow JavaScript from Apple Events" is enabled in Chrome.
