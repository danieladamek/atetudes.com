import json
from playwright.sync_api import sync_playwright
L={'.hero h1 .l1':('SEE THE SHAPES.',93.3),'.hero h1 .l2':('HEAR THE RELATIONSHIPS.',93.3),'.hero h1 .l3':('UNDERSTAND THE FRETBOARD.',93.3)}
C={'multetudes':['MULTETUDES'],'triadetudes':['TRIADETUDES'],'tetradetudes':['TETRADETUDES'],'metronome':['METRONOME'],'riffraft':['RIFFRAFT'],'tetrad-voice-leading':['TETRAD VOICE','LEADING'],'modes-from-pentatonic-boxes':['MODES FROM','PENTATONIC','BOXES'],'slog':['CYCLE OF 4THS','ON 3RDS AND 7THS']}
with sync_playwright() as p:
    g=p.chromium.launch().new_page()
    m=lambda t:g.evaluate("""t=>{const s=document.createElement('span');s.style='position:absolute;white-space:nowrap;font:900 100px "Avenir Next Condensed";letter-spacing:-.035em';s.textContent=t;document.body.append(s);return s.getBoundingClientRect().width}""",t)
    css=''.join(f"{k}{{font-size:{100*w/m(t)*.985:.2f}vw}}" for k,(t,w) in L.items())
    css+=''.join(f".cover strong.t-{k}{{font-size:{min(25,100*85/max(map(m,v))):.2f}cqw}}" for k,v in C.items())
    ph=''.join(f"{k}{{font-size:{100*89.5/m(t)*.985:.2f}vw}}" for k,(t,w) in L.items())
json.dump({'css':css+'@media(max-width:700px){'+ph+'}'},open('fit.json','w'));print(css)
