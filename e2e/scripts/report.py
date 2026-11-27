#!/usr/bin/env python3
"""Builds the QA report of one E2E run: <run>/index.html and <run>/summary.md.

  report.py <run-dir> <api-url> <device-name>

Reads report.xml (JUnit from Maestro), maestro/<flow>/ (videos and screenshots) and metro.log (the app's
[api], [screen] and [crash] lines). Standard library only; the HTML has no external files.
"""
import html
import os
import re
import sys
import xml.etree.ElementTree as ET
from datetime import datetime

run_dir, api_url, device = sys.argv[1], sys.argv[2], sys.argv[3]

# --- Flows from JUnit ------------------------------------------------------------------------
flows = []
report = os.path.join(run_dir, "report.xml")
if os.path.exists(report):
    for case in ET.parse(report).getroot().iter("testcase"):
        failure = case.find("failure")
        if failure is None:
            failure = case.find("error")
        flows.append({
            "name": case.get("name", "?"),
            "time": float(case.get("time") or 0),
            "passed": failure is None,
            "message": (failure.get("message") or failure.text or "").strip() if failure is not None else "",
        })

def evidence_for(name):
    """Maestro 2.x keeps a flow's recording and screenshots in its debug folder:
    maestro/<flow>/startRecording/*.mp4, takeScreenshot/*.png, and screenshots/ at a failure."""
    base = os.path.join(run_dir, "maestro", name)
    def listed(sub, ext):
        d = os.path.join(base, sub)
        return [f"maestro/{name}/{sub}/{f}" for f in sorted(os.listdir(d)) if f.endswith(ext)] if os.path.isdir(d) else []
    videos = listed("startRecording", ".mp4")
    shots = listed("takeScreenshot", ".png") + [p for p in listed("screenshots", ".png") if "FAILED" in p.upper() or "assert" in p]
    return (videos[0] if videos else None), shots

# --- The app's log ---------------------------------------------------------------------------
api_lines, crash_lines, error_lines = [], [], []
metro = os.path.join(run_dir, "metro.log")
if os.path.exists(metro):
    with open(metro, errors="replace") as f:
        lines = f.read().splitlines()
    for i, line in enumerate(lines):
        if "[api] " in line and "→" in line:
            m = re.search(r"→ (\d+)", line)
            status = int(m.group(1)) if m else 0
            detail = lines[i + 1].split("[api]", 1)[1].strip() if i + 1 < len(lines) and "[api]   " in lines[i + 1] else ""
            api_lines.append((status, line.split(" LOG ", 1)[-1].strip(), line[:8], detail))
        elif "[crash]" in line:
            crash_lines.append(line)
        elif re.search(r"\b(ERROR|WARN)\b", line):
            error_lines.append(line)

failed_calls = [c for c in api_lines if c[0] == 0 or c[0] >= 400]
server_errors = [c for c in api_lines if c[0] == 0 or c[0] >= 500]
passed = sum(f["passed"] for f in flows)

# --- summary.md ------------------------------------------------------------------------------
started = os.path.basename(run_dir.rstrip("/"))
md = [f"# Nvér E2E — {started}", "", f"- API: {api_url}", f"- Device: {device} (iOS simulator, Expo Go)",
      f"- Flows: {passed}/{len(flows)} passed", f"- API calls: {len(api_lines)}, refused or failed: {len(failed_calls)}, server errors or no answer: {len(server_errors)}",
      f"- Crashes: {len(crash_lines)}", "", "| Flow | Result | Time | Video |", "|---|---|---|---|"]
for fl in flows:
    video, _ = evidence_for(fl["name"])
    md.append(f"| {fl['name']} | {'passed' if fl['passed'] else 'FAILED'} | {fl['time']:.0f}s | {video or '—'} |")
for fl in flows:
    if not fl["passed"]:
        md += ["", f"## {fl['name']} failed", "", "```", fl["message"][:2000], "```"]
with open(os.path.join(run_dir, "summary.md"), "w") as f:
    f.write("\n".join(md) + "\n")

# --- index.html ------------------------------------------------------------------------------
e = html.escape
cards = []
for fl in flows:
    video, shots = evidence_for(fl["name"])
    media = f'<video controls preload="metadata" src="{e(video)}"></video>' if video else '<p class="muted">No video.</p>'
    thumbs = "".join(f'<a href="{e(s)}" target="_blank"><img src="{e(s)}" alt="{e(os.path.basename(s))}" loading="lazy"><span>{e(os.path.basename(s)[:-4])}</span></a>' for s in shots)
    msg = f'<pre class="fail">{e(fl["message"][:3000])}</pre>' if fl["message"] else ""
    cards.append(f'''<section class="flow {'ok' if fl['passed'] else 'bad'}">
  <header><h2>{e(fl['name'])}</h2><span class="pill">{'Passed' if fl['passed'] else 'Failed'}</span><span class="muted">{fl['time']:.0f} s</span></header>
  {msg}<div class="media">{media}<div class="shots">{thumbs}</div></div></section>''')

def api_row(c):
    status, text, time, detail = c
    cls = "bad" if status == 0 or status >= 500 else ("warn" if status >= 400 else "")
    return f'<tr class="{cls}"><td>{e(time)}</td><td><code>{e(text)}</code>{("<br><code class=muted>" + e(detail) + "</code>") if detail else ""}</td></tr>'

page = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nvér E2E {e(started)}</title><style>
:root{{--bg:#F7F4EF;--fg:#2B2925;--muted:#77716A;--card:#fff;--line:#E4DED5;--ok:#2F7D4F;--bad:#B3261E;--warn:#9A6B00}}
@media (prefers-color-scheme:dark){{:root{{--bg:#1C1B19;--fg:#EEE9E2;--muted:#A59E95;--card:#262522;--line:#3A3833}}}}
body{{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 -apple-system,system-ui,sans-serif}}
main{{max-width:1100px;margin:auto;padding:24px 16px}} h1{{margin:0 0 4px}} .muted{{color:var(--muted)}}
.stats{{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0 24px}} .stat{{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px}}
.stat b{{display:block;font-size:22px}} .flow{{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--ok);border-radius:10px;padding:14px 16px;margin:0 0 16px}}
.flow.bad{{border-left-color:var(--bad)}} .flow header{{display:flex;gap:12px;align-items:center}} .flow h2{{font-size:17px;margin:0}}
.pill{{font-size:12px;font-weight:600;border-radius:99px;padding:2px 10px;background:var(--ok);color:#fff}} .bad .pill{{background:var(--bad)}}
.media{{display:flex;gap:16px;margin-top:12px;flex-wrap:wrap}} video{{width:260px;max-width:100%;border-radius:8px;background:#000}}
.shots{{display:flex;gap:10px;flex-wrap:wrap;align-content:flex-start;flex:1}} .shots a{{width:110px;color:var(--muted);text-decoration:none;font-size:11px;word-break:break-all}}
.shots img{{width:110px;border-radius:6px;border:1px solid var(--line);display:block}} pre.fail{{white-space:pre-wrap;color:var(--bad);font-size:12px;margin:10px 0 0}}
table{{width:100%;border-collapse:collapse;background:var(--card);font-size:12px}} td{{border-top:1px solid var(--line);padding:4px 8px;vertical-align:top}}
tr.warn code{{color:var(--warn)}} tr.bad code{{color:var(--bad)}} code{{word-break:break-all}} details{{margin:16px 0}} summary{{cursor:pointer;font-weight:600}}
</style></head><body><main>
<h1>Nvér E2E</h1><div class="muted">{e(started)} · {e(device)} (iOS simulator, Expo Go) · API {e(api_url)} · built {datetime.now():%Y-%m-%d %H:%M}</div>
<div class="stats"><div class="stat"><b>{passed}/{len(flows)}</b>flows passed</div><div class="stat"><b>{len(api_lines)}</b>API calls</div>
<div class="stat"><b>{len(failed_calls)}</b>refused or failed (4xx expected in negative tests)</div><div class="stat"><b>{len(server_errors)}</b>server errors / no answer</div>
<div class="stat"><b>{len(crash_lines)}</b>crashes</div></div>
{''.join(cards) or '<p>No flows ran. See maestro.log.</p>'}
<details {'open' if server_errors or crash_lines else ''}><summary>Crashes and errors in the app log ({len(crash_lines) + len(error_lines)})</summary><pre>{e(chr(10).join(crash_lines + error_lines)[:20000]) or 'None.'}</pre></details>
<details {'open' if failed_calls else ''}><summary>Refused or failed API calls ({len(failed_calls)})</summary><table>{''.join(api_row(c) for c in failed_calls) or '<tr><td>None.</td></tr>'}</table></details>
<details><summary>Every API call ({len(api_lines)})</summary><table>{''.join(api_row(c) for c in api_lines)}</table></details>
<p class="muted">Each call carries the server's requestId: give it to the Backend owner to find the call in the server log. Full logs: metro.log, device.log, maestro.log, maestro/.</p>
</main></body></html>'''
with open(os.path.join(run_dir, "index.html"), "w") as f:
    f.write(page)
print(f"{passed}/{len(flows)} flows passed · {len(failed_calls)} refused/failed API calls · {len(crash_lines)} crashes")
