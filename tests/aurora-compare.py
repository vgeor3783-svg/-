import html, json, pathlib, re, sys
def read(path):
    dom=pathlib.Path(path).read_text()
    m=re.search(r'<pre[^>]*id="np-benchmark"[^>]*>(.*?)</pre>',dom,re.S)
    if not m: raise RuntimeError(f"No browser probe output: {path}")
    d=json.loads(html.unescape(m.group(1)))
    if 'error' in d: raise RuntimeError(f"{path}: {d['error']}")
    return d
a,b=map(read,sys.argv[1:3])
assert a['candidate'] is False and b['candidate'] is True
assert a['root_childlist_mutations']>0 and b['root_childlist_mutations']==0
assert a['idle_exam_intervals']==1 and b['idle_exam_intervals']==0
assert b['ring_preserved'] and b['nav_preserved'] and b['task_preserved']
assert b['focus_pause_resume'] and b['now_card'] and b['graphics_modes']==3
print(json.dumps({'method':'Headless Chromium, deterministic simulated five-minute interval; DOM operations, not wall-clock CPU/RAM','baseline':a,'candidate':b},ensure_ascii=False,indent=2))
