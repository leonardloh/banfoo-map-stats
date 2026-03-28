#!/usr/bin/env python3
"""
Download xlsx files from SharePoint folders via Chrome AppleScript automation.

Prerequisites:
- Google Chrome open with SharePoint page loaded and authenticated
- Chrome > View > Developer > Allow JavaScript from Apple Events enabled

Usage:
    python3 download-sharepoint.py --tab 1 --output ./output --folders "BF【万福寺】,BG【武吉甘蜜】"
    python3 download-sharepoint.py --tab 1 --output ./output --all
"""
import subprocess
import urllib.parse
import json
import time
import os
import base64
import argparse
import sys

BASE_HOST = "https://bfmy-my.sharepoint.com"
DOC_ROOT = "/personal/dharma_propagation_bf-m_org_my/Documents/【全马出席表】"

ALL_FOLDERS = [
    "BF【万福寺】",
    "BG【武吉甘蜜】",
    "IP【怡保】",
    "JB【新山】",
    "KA【巴生】",
    "KG【居銮】",
    "KN【甘马挽】",
    "MK【马六甲】",
    "MU【麻坡】",
    "PG【槟城】",
    "PH【彭亨】",
    "PK【北干那那】",
    "RR【玻璃市】",
    "SA【古晋】",
    "SK【雪隆】",
    "ST【昔加末】",
    "TR【地不佬】",
]


def run_js(tab, js_code, timeout=120):
    """Execute JavaScript in a Chrome tab via AppleScript."""
    escaped = js_code.replace('\\', '\\\\').replace('"', '\\"')
    applescript = f'''
tell application "Google Chrome"
    tell tab {tab} of first window
        execute javascript "{escaped}"
    end tell
end tell'''
    result = subprocess.run(
        ['osascript', '-e', applescript],
        capture_output=True, text=True, timeout=timeout
    )
    if result.returncode != 0:
        return None
    return result.stdout.strip()


def navigate_and_wait(tab, folder, year="2026"):
    """Navigate to a folder's year subfolder and wait for file list to render."""
    doc_path = f"{DOC_ROOT}/{folder}/{year}"
    encoded_path = urllib.parse.quote(doc_path)
    url = (
        f"{BASE_HOST}/personal/dharma_propagation_bf-m_org_my"
        f"/_layouts/15/onedrive.aspx?id={encoded_path}"
        f"&viewid=10715cf7-c6df-4731-89e4-5ec0dbd873fa"
    )
    run_js(tab, f"window.location.href='{url}'")
    time.sleep(10)
    for _ in range(10):
        result = run_js(tab,
            'var items=document.querySelectorAll(\'[data-automationid="field-LinkFilename"]\');'
            'items.length.toString()'
        )
        if result and int(result) > 1:
            return True
        time.sleep(2)
    return False


def get_xlsx_files(tab, skip_summary=True):
    """Get list of .xlsx filenames from the current SharePoint page."""
    result = run_js(tab,
        'var items=document.querySelectorAll(\'[data-automationid="field-LinkFilename"]\');'
        'var n=[];items.forEach(function(e){var t=e.textContent.trim();'
        'if(t!=="Name"&&t.endsWith(".xlsx"))n.push(t)});'
        'JSON.stringify(n)'
    )
    if not result or result == "[]":
        return []
    try:
        files = json.loads(result)
    except json.JSONDecodeError:
        return []
    if skip_summary:
        files = [f for f in files if '_summary_' not in f.lower()]
    return files


def fetch_and_save(tab, folder, filename, output_dir, year="2026"):
    """Fetch a single file from SharePoint via Chrome and save locally."""
    file_path = f"{DOC_ROOT}/{folder}/{year}/{filename}"
    encoded = urllib.parse.quote(file_path)

    # Fetch file as base64 via browser
    run_js(tab,
        f"fetch('{BASE_HOST}{encoded}')"
        ".then(r=>r.arrayBuffer())"
        ".then(buf=>{"
        "var bytes=new Uint8Array(buf);"
        "var binary='';"
        "for(var i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);"
        "window.__b64data=btoa(binary);"
        "document.title='READY:'+window.__b64data.length"
        "})"
        ".catch(e=>document.title='ERR:'+e.message);"
        "'fetching'"
    )

    # Wait for fetch to complete
    for _ in range(30):
        time.sleep(2)
        title = run_js(tab, "document.title")
        if title and title.startswith("READY:"):
            break
        if title and title.startswith("ERR:"):
            return False, title
    else:
        return False, "Timeout"

    # Read base64 data back from browser
    b64 = run_js(tab, "window.__b64data", timeout=120)
    if not b64:
        return False, "Failed to read base64 data"

    # Decode and save
    data = base64.b64decode(b64)
    local_dir = os.path.join(output_dir, folder)
    os.makedirs(local_dir, exist_ok=True)
    with open(os.path.join(local_dir, filename), 'wb') as f:
        f.write(data)
    return True, len(data)


def download_all(tab, folders, output_dir, year="2026", skip_summary=True):
    """Download xlsx files from all specified folders."""
    total = 0
    skipped = 0

    for folder in folders:
        print(f"\n=== {folder} ===")
        loaded = navigate_and_wait(tab, folder, year)
        if not loaded:
            print("  Page didn't load, retrying...")
            loaded = navigate_and_wait(tab, folder, year)

        files = get_xlsx_files(tab, skip_summary=skip_summary)
        if not files:
            print("  No xlsx files found")
            continue

        print(f"  Downloading {len(files)} file(s)...")
        for filename in files:
            ok, info = fetch_and_save(tab, folder, filename, output_dir, year)
            if ok:
                print(f"    Saved: {filename} ({info} bytes)")
                total += 1
            else:
                print(f"    FAILED: {filename} ({info})")
                skipped += 1

    print(f"\n=== Done: {total} files downloaded, {skipped} failed ===")
    return total


def main():
    parser = argparse.ArgumentParser(description="Download xlsx files from SharePoint via Chrome")
    parser.add_argument("--tab", type=int, default=1, help="Chrome tab number (default: 1)")
    parser.add_argument("--output", type=str, default=".", help="Output directory (default: current dir)")
    parser.add_argument("--year", type=str, default="2026", help="Year subfolder (default: 2026)")
    parser.add_argument("--folders", type=str, help="Comma-separated folder names (default: all)")
    parser.add_argument("--all", action="store_true", help="Download all folders")
    parser.add_argument("--include-summary", action="store_true", help="Include *_summary_* files")
    args = parser.parse_args()

    if args.folders:
        folders = [f.strip() for f in args.folders.split(",")]
    elif args.all:
        folders = ALL_FOLDERS
    else:
        parser.print_help()
        sys.exit(1)

    download_all(args.tab, folders, args.output, args.year, skip_summary=not args.include_summary)


if __name__ == "__main__":
    main()
