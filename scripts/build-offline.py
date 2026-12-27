#!/usr/bin/env python3
"""Build a standalone offline browser demo from the same app sources.
The generated CSP permits only exact script hashes; no inline-script exemption.
"""
import argparse, base64, hashlib, re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument("output", type=Path)
parser.add_argument("--probe", type=Path, help="CI only: insert a test script; never use for delivery")
args=parser.parse_args()
html=(ROOT/"neopozdai.html").read_text(encoding="utf-8")
css=(ROOT/"css/style.css").read_text(encoding="utf-8")
assert not re.search(r"</style",css,re.I), "CSS contains a closing style tag"
assert html.count('<link rel="stylesheet" href="css/style.css">')==1
html=html.replace('<link rel="stylesheet" href="css/style.css">','<style>'+css+'</style>')
hashes=[]
def inline(text):
    if re.search(r"</script",text,re.I): raise ValueError("Script contains a closing script tag")
    digest=base64.b64encode(hashlib.sha256(text.encode("utf-8")).digest()).decode()
    hashes.append("'sha256-"+digest+"'")
    return "<script>"+text+"</script>"
scripts=0
def replace(match):
    global scripts
    text=(ROOT/match.group(1)).read_text(encoding="utf-8")
    scripts+=1
    return inline(text)
if args.probe:
    probe=inline(args.probe.read_text(encoding="utf-8"))
    html=html.replace('<script src="js/i18n.js"></script>',probe+'\n<script src="js/i18n.js"></script>',1)
html=re.sub(r'<script src="(js/[a-z0-9-]+\.js)"></script>',replace,html)
assert scripts>=14 and '<script src=' not in html, "Missing script bundling"
assert html.count("script-src 'self' file:;")==1
html=html.replace("script-src 'self' file:;","script-src "+" ".join(hashes)+";")
# A visible demo notice; no extra script, navigation or dependency.
html=html.replace('<main id="main"></main>','<p class="note" style="margin:0 0 8px">Автономная демонстрация · локальные данные. Облачный ИИ и системные Android-уведомления здесь недоступны.</p>\n  <main id="main"></main>',1)
args.output.parent.mkdir(parents=True,exist_ok=True)
args.output.write_text(html,encoding="utf-8",newline="\n")
print(f"Standalone HTML: {args.output.stat().st_size} bytes, {scripts} app scripts, {len(hashes)} CSP hashes")
