"""search index: every word comes from the published pages and the shipped apps' own visible text"""
import json,re,sys,html
from pathlib import Path
from html.parser import HTMLParser
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]); out=Path(sys.argv[2]); base='http://localhost:8791'
docs=[]
class P(HTMLParser):
    def __init__(s): super().__init__(); s.t=[]; s.skip=0; s.secs=[['','',[]]]; s.h=None; s.m=0
    def handle_starttag(s,t,a):
        if t=='main': s.m=1
        if t in('script','style'): s.skip+=1
        if t in('h2','h3') and s.m: s.secs.append([dict(a).get('id',''),'',[]]); s.h=1
    def handle_endtag(s,t):
        if t=='main': s.m=0
        if t in('script','style'): s.skip-=1
        if t in('h2','h3'): s.h=None
    def handle_data(s,d):
        if s.skip or not s.m: return
        if s.h: s.secs[-1][1]+=d
        else: s.secs[-1][2].append(d)
def meta(src,n):
    m=re.search(r'<meta name="%s" content="([^"]*)"'%n,src); return html.unescape(m.group(1)) if m else ''
def title(src): return re.sub(r'\s*[–-] At-Etudes$','',html.unescape(re.search(r'<title>(.*?)</title>',src,re.S).group(1)).strip())
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1280,'height':1000})
    for slug in [d.name for d in sorted((site/'studies').iterdir()) if d.is_dir()]:
        src=(site/'studies'/slug/'index.html').read_text()
        pg.goto(f'{base}/studies/{slug}/study.html',wait_until='load'); pg.wait_for_timeout(900)
        txt=pg.evaluate("()=>[...document.querySelectorAll('h1,h2,h3,button,label,option,legend,summary,p,.hint')].map(e=>e.textContent.trim()).join(' ')")
        seen=dict.fromkeys(re.findall(r"[A-Za-z0-9#♭♯À-ÿ'’\-]{2,}",txt)); 
        docs.append(dict(u=f'/studies/{slug}/',k='Study',a=slug,t=title(src),d=meta(src,'description'),b=' '.join(seen)))
        print(slug,len(seen))
    b.close()
src=(site/'tools/index.html').read_text()
rr=re.search(r'<h2><a href="/tools/riffraft/">RiffRaft</a></h2>\s*<p>(.*?)</p>',src,re.S).group(1)
docs.append(dict(u='/tools/riffraft/',k='Tool',a='riffraft',t='RiffRaft',d=html.unescape(rr),b='MIDI'))
for d in sorted((site/'blog').iterdir()):
    f=d/'index.html'
    if not d.is_dir() or d.name=='page' or not f.exists(): continue
    s=f.read_text()
    if 'http-equiv="refresh"' in s or 'atetudes:listed" content="no"' in s: continue
    x=P(); x.feed(s); t=title(s)
    for i,(hid,hd,body) in enumerate(x.secs):
        bt=' '.join(' '.join(body).split())
        docs.append(dict(u=f'/blog/{d.name}/'+(f'#{hid}' if hid else ''),k='Slog',a='slog',t=t if not hd else f'{hd}',p='' if not hd else t,d=meta(s,'description') if not hd else '',b=bt))
out.write_text('window.ATE_INDEX='+json.dumps(docs,ensure_ascii=False)+';'); print(len(docs),out.stat().st_size,[(x['u'],x['t']) for x in docs])
