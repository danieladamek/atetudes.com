// art.mjs — cover art DERIVED by the At-Etudes engine; every dot asserted against its chord or field before it is drawn
const R=process.argv[2]; const im=f=>import("file://"+encodeURI(R+"/engine/"+f+".mjs").replace(/&/g,"%26"));
const {FAM,FAM_COLOR}=await im("degree-palette"),{tetradPass,tetradOnDegree}=await im("tetrad-sequence"),
 {field,notesOn,OPEN_MIDI}=await im("field"),{triadCandidates}=await im("triad-voicings"),{parseChord}=await im("chord");
const mod=(n,m=12)=>((n%m)+m)%m, MAJ=[0,2,4,5,7,9,11];
const DARKTEXT=new Set(["4","6","7"]);
let asserted=0; const ok=(c,m)=>{asserted++; if(!c) throw new Error("art: "+m)};
const fam=l=>({b9:"2","9":"2",b3:"3","3":"3","11":"4",b5:"5","5":"5","#5":"5","6":"6",b7:"7","7":"7",R:"R"})[l];
// a note read against a root inside a key: family = scale-degree distance, accidental = semitones off the major degree
function read(fld,n){const iv=mod(n.midi-fld.refNote.pc),acc=iv-MAJ[n.deg]; ok(Math.abs(acc)<=1,"accidental "+acc);
  ok(mod(MAJ[n.deg]+acc)===iv,"interval"); return {f:FAM[n.deg],l:(acc<0?"b":acc>0?"#":"")+(FAM[n.deg]==="R"?"R":FAM[n.deg])}}
const r1=x=>Math.round(x*10)/10;
export function dot(x,y,r,f,l,th,{sq=false,op=1}={}){
  const fill=FAM_COLOR[f]; ok(/^#/.test(fill),"family "+f);
  const edge=th.dark&&f==="5"?`stroke="#fff" stroke-width="${r1(r*.13)}"`:th.gap?`stroke="${th.gap}" stroke-width="${r1(r*.16)}"`:"";
  const s=sq?`<rect x="${r1(x-r)}" y="${r1(y-r)}" width="${r1(2*r)}" height="${r1(2*r)}" rx="${r1(r*.3)}" fill="${fill}" ${edge}/>`:`<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}" ${edge}/>`;
  return `<g opacity="${op}">${s}${l?`<text x="${r1(x)}" y="${r1(y+r*.36)}" text-anchor="middle" font-size="${r1(r*1.0)}" font-weight="700" fill="${DARKTEXT.has(f)?"#212126":"#fff"}">${l}</text>`:""}</g>`}
const svg=(w,h,b,a="")=>`<svg viewBox="0 0 ${r1(w)} ${r1(h)}" xmlns="http://www.w3.org/2000/svg" font-family="Helvetica,Arial,sans-serif" aria-hidden="true" ${a}>${b}</svg>`;
// the neck: string 1 on top, as the apps draw it
function grid(th,{f0,f1,cw,rh,x0,y0,strings=[1,2,3,4,5,6]}){let b="";const n=strings.length,H=(n-1)*rh;
  for(let f=f0;f<=f1;f++)b+=`<line x1="${x0+(f-f0)*cw}" x2="${x0+(f-f0)*cw}" y1="${y0}" y2="${y0+H}" stroke="${th.fret}" stroke-width="${f===0?rh*.16:rh*.035}" ${f===0?`style="stroke:${th.nut}"`:""}/>`;
  if(n===6)for(let f=f0+1;f<=f1;f++){const m=mod(f);if([3,5,7,9].includes(m))b+=`<circle cx="${x0+(f-f0-.5)*cw}" cy="${y0+H/2}" r="${rh*.13}" fill="${th.inlay}"/>`;if(m===0)for(const k of[1.5,3.5])b+=`<circle cx="${x0+(f-f0-.5)*cw}" cy="${y0+k*rh}" r="${rh*.13}" fill="${th.inlay}"/>`}
  strings.forEach((s,i)=>b+=`<line x1="${x0-(f0===0?cw*.0:0)}" x2="${x0+(f1-f0)*cw}" y1="${y0+i*rh}" y2="${y0+i*rh}" stroke="${th.string}" stroke-width="${r1(rh*(.018+.008*s))}"/>`);
  return b}
const FL="C♯D♭";
/* HERO: the fourths pass in Bb; every step relights the neck, and every colour is read against that step's root */
export function heroPass(key="Bb",setIndex=2){const p=tetradPass({key,cycle:"fourths",setIndex});
  return p.steps.map(st=>{const fld=field({key,scale:"major",ref:st.degree}); ok(fld.refNote.pc===st.chord.root.pc,"ref is the root");
    const lit=st.voicing.notes.map((n,i)=>{ok(OPEN_MIDI[n.string]+n.fret===n.midi,"fret→pitch");ok(st.chord.pcs.includes(mod(n.midi)),"chord tone");return n.string+":"+n.fret});
    ok(new Set(st.voicing.notes.map(n=>mod(n.midi))).size===4,"all four tones");
    const notes=[1,2,3,4,5,6].flatMap(s=>notesOn(s,fld,15)).map(n=>({...n,...read(fld,n),on:lit.includes(n.string+":"+n.fret)}));
    ok(notes.filter(n=>n.on).length===4,"four lit"); return {sym:st.symbol.replace("m7b5","m7b5").replace(/^([A-G])b/,"$1b"),rom:st.roman,notes}})}
export function neckStep(th,step,{cw=100,rh=58,r=.36,R=.47,faint=.26,f1=15,f0=0}={}){const x0=f0?cw*.12:cw*.75,y0=rh*.75;let b=grid(th,{f0,f1,cw,rh,x0,y0});
  const pos=n=>[n.fret===0?x0-cw*.36:x0+(n.fret-f0-.5)*cw,y0+(n.string-1)*rh];
  for(const n of step.notes.filter(n=>!n.on&&n.fret<=f1&&(!f0||n.fret>f0))){const[x,y]=pos(n);b+=dot(x,y,rh*r,n.f,n.l,th,{op:faint})}
  for(const n of step.notes.filter(n=>n.on)){const[x,y]=pos(n);b+=dot(x,y,rh*R,n.f,n.l,th)}
  ok(step.notes.filter(n=>n.on).every(n=>n.fret<=f1&&(!f0||n.fret>f0)),"the window holds the chord");return svg(x0+(f1-f0)*cw+cw*.12,rh*6.5,b)}
/* TRIADS: every closed inversion of one triad on the top three strings */
export function triads(th,sym="D",{f1=15,rh=90,cw=84,r=27}={}){const ch=parseChord(sym),set=[3,2,1];
  const c=triadCandidates(ch,{set:set.map(s=>OPEN_MIDI[s]),strings:set,nfrets:f1,reach:0}).sort((a,b)=>a.notes[0].fret-b.notes[0].fret);
  const x0=cw*.7,y0=rh*.6;let b=grid(th,{f0:0,f1,cw,rh,x0,y0,strings:[1,2,3]});
  c.forEach(v=>{const P=v.notes.map(n=>[n.fret===0?x0-cw*.3:x0+(n.fret-.5)*cw,y0+(n.string-1)*rh]);
    b+=`<polygon points="${P.map(p=>p.map(r1).join()).join(" ")}" fill="${th.ink}" fill-opacity=".10" stroke="${th.ink}" stroke-width="3" stroke-linejoin="round"/>`;
    v.notes.forEach((n,i)=>{const iv=mod(n.midi-ch.root.pc);ok([0,4,7].includes(iv),"triad tone");b+=dot(P[i][0],P[i][1],r,{0:"R",4:"3",7:"5"}[iv],{0:"R",4:"3",7:"5"}[iv],th)})});
  return svg(x0+f1*cw+cw*.1,rh*3.2,b)}
/* RIBBONS: a pass as strands, one per voice; x is the chord, y is the pitch */
export function ribbons(th,{key="C",cycle="thirds",setIndex=1,w=1000,h=620,only=null,labels=true,r=27}={}){const p=tetradPass({key,cycle,setIndex});
  const all=p.steps.flatMap(s=>s.voicing.notes.map(n=>n.midi)),lo=Math.min(...all),hi=Math.max(...all),px=60,py=60;
  const X=i=>px+i*(w-2*px)/(p.steps.length-1),Y=m=>h-py-(m-lo)/(hi-lo)*(h-2*py);let b="";const byKey={};
  p.steps.forEach((s,i)=>s.voicing.notes.forEach((n,j)=>{ok(s.chord.pcs.includes(mod(n.midi)),"chord tone");(byKey[s.keys[j]]??=[]).push([X(i),Y(n.midi),fam(s.labels[j]),s.labels[j].replace("b","b").replace("#","#"),i])}));
  for(const k in byKey){const q=byKey[k];let d=`M${q[0][0]},${r1(q[0][1])}`;for(let i=1;i<q.length;i++){const m=(q[i-1][0]+q[i][0])/2;d+=` C${r1(m)},${r1(q[i-1][1])} ${r1(m)},${r1(q[i][1])} ${r1(q[i][0])},${r1(q[i][1])}`}
    b+=`<path d="${d}" fill="none" stroke="${th.ink}" stroke-width="${r*.34}" stroke-linecap="round" opacity="${th.ribbon??.9}"/>`}
  for(const k in byKey)for(const[x,y,f,l]of byKey[k])b+=dot(x,y,r,f,labels?l:"",th);
  return svg(w,h,b)}
/* GRIPS: the eight chords of a pass as eight small necks */
export function grips(th,{key="Bb",cycle="fourths",setIndex=1,cols=4,names=true}={}){const p=tetradPass({key,cycle,setIndex});const cw=44,rh=34,W=270,H=names?262:226;let b="";
  p.steps.forEach((s,i)=>{const ns=s.voicing.notes,m=Math.min(...ns.map(n=>n.fret)),M=Math.max(...ns.map(n=>n.fret));const f0=Math.max(0,Math.min(m-1,M-5)),ox=(i%cols)*W+24,oy=Math.floor(i/cols)*H+(names?58:24);
    ok(M-f0<=5,"grip fits five frets");
    if(names)b+=`<text x="${ox}" y="${oy-24}" font-size="25" font-weight="700" fill="${th.ink}">${s.symbol.replace("m7b5","m7b5").replace(/^([A-G])b/,"$1b")}</text>`;
    b+=grid({...th,inlay:"none"},{f0,f1:f0+5,cw,rh,x0:ox,y0:oy});
    ns.forEach((n,j)=>{b+=dot(n.fret===0?ox-13:ox+(n.fret-f0-.5)*cw,oy+(n.string-1)*rh,17.5,fam(s.labels[j]),s.labels[j].replace("b","b").replace("#","#"),th)})});
  return svg(cols*W,Math.ceil(8/cols)*H,b)}
/* BOX: A major, frets 3–7: the pentatonic core in squares, the two added tones in looped circles (Spec §2.2) */
export function box(th,{key="A",f0=2,f1=7,rh=76,cw=112}={}){const fld=field({key}),x0=30,y0=56;let b=grid(th,{f0,f1,cw,rh,x0,y0});
  const ns=[1,2,3,4,5,6].flatMap(s=>notesOn(s,fld,f1)).filter(n=>n.fret>f0).map(n=>({...n,...read(fld,n)}));
  const core=ns.filter(n=>["R","2","3","5","6"].includes(n.f)),add=ns.filter(n=>["4","7"].includes(n.f));ok(core.length+add.length===ns.length,"core+added is the mode");
  const P=n=>[x0+(n.fret-f0-.5)*cw,y0+(n.string-1)*rh];const used=new Set();
  add.forEach((a,i)=>{if(used.has(i))return;const j=add.findIndex((c,k)=>k>i&&!used.has(k)&&Math.abs(c.string-a.string)<=1&&Math.abs(c.fret-a.fret)<=1);const[x,y]=P(a);const R=rh*.43;let x2=x,y2=y;used.add(i);if(j>0){used.add(j);[x2,y2]=P(add[j])}
    const L=Math.hypot(x2-x,y2-y),an=Math.atan2(y2-y,x2-x)*180/Math.PI;b+=`<rect x="${-R}" y="${-R}" width="${r1(L+2*R)}" height="${2*R}" rx="${R}" transform="translate(${x} ${y}) rotate(${r1(an)})" fill="none" stroke="${th.loop}" stroke-width="3" stroke-dasharray="9 6.6"/>`});
  core.forEach(n=>b+=dot(...P(n),rh*.33,n.f,n.l,th,{sq:true}));add.forEach(n=>b+=dot(...P(n),rh*.33,n.f,n.l,th));
  return svg(x0*2+(f1-f0)*cw,rh*5+112,b)}
/* ROLL: the pass arpeggiated low to high — RiffRaft's piano roll */
export function roll(th,{key="F",cycle="fourths",w=1000,h=460}={}){const p=tetradPass({key,cycle,setIndex:1});const ev=p.steps.slice(0,4).flatMap((s,i)=>s.voicing.notes.map((n,j)=>({t:i*4+j,m:n.midi,f:fam(s.labels[j])})));
  const lo=Math.min(...ev.map(e=>e.m)),hi=Math.max(...ev.map(e=>e.m)),pad=2,rh=h/(hi-lo+1+2*pad),cw=w/16;let b="";
  for(let m=lo;m<=hi;m++)if([1,3,6,8,10].includes(mod(m)))b+=`<rect x="0" y="${r1((hi-m+pad)*rh)}" width="${w}" height="${r1(rh)}" fill="${th.ink}" opacity=".06"/>`;
  for(let i=0;i<=16;i++)b+=`<line x1="${i*cw}" x2="${i*cw}" y1="0" y2="${h}" stroke="${th.fret}" stroke-width="${i%4?1:3}"/>`;
  ev.forEach(e=>b+=`<rect x="${r1(e.t*cw+3)}" y="${r1((hi-e.m+pad)*rh-rh*.25)}" width="${r1(cw-6)}" height="${r1(rh*1.5)}" rx="6" fill="${FAM_COLOR[e.f]}" ${th.dark&&e.f==="5"?'stroke="#fff" stroke-width="2.5"':""}/>`);
  return svg(w,h,b)}
/* GUIDE TONES: the 3rd and 7th of each chord of C major in fourths */
export function guides(th,{w=1000,h=460}={}){let prev=null;const D=[0,3,6,2,5,1,4,0];const rows=D.map(d=>{const t=tetradOnDegree("C","major",d).chord;const pc=[t.intervals[1],t.intervals[3]].map(iv=>mod(t.root.pc+iv));
    const near=(pc,m)=>{let x=m-mod(m-pc);return m-x>6?x+12:x};let a;if(!prev)a=[near(pc[0],64),near(pc[1],71)];else{ /* each line moves to the nearest guide tone */
      const o=[[near(pc[0],prev[0]),near(pc[1],prev[1]),"3","7"],[near(pc[1],prev[0]),near(pc[0],prev[1]),"7","3"]].sort((x,y)=>Math.abs(x[0]-prev[0])+Math.abs(x[1]-prev[1])-Math.abs(y[0]-prev[0])-Math.abs(y[1]-prev[1]))[0];a=o}
    prev=[a[0],a[1]];const fs=a.length>2?[a[2],a[3]]:["3","7"];const lab=[0,1].map(i=>{const iv=mod(a[i]-t.root.pc);ok(t.intervals.includes(iv)&&(fs[i]==="3"?[3,4]:[10,11]).includes(iv),"guide tone");return({3:"b3",4:"3",10:"b7",11:"7"})[iv]});return{m:prev,fs,lab}});
  const all=rows.flatMap(r=>r.m),lo=Math.min(...all),hi=Math.max(...all),X=i=>70+i*(w-140)/7,Y=m=>h-70-(m-lo)/(hi-lo)*(h-140);let b="";
  for(const v of[0,1]){let d="";rows.forEach((r,i)=>{if(!i)d=`M${X(0)},${r1(Y(r.m[v]))}`;else{const m=(X(i-1)+X(i))/2;d+=` C${r1(m)},${r1(Y(rows[i-1].m[v]))} ${r1(m)},${r1(Y(r.m[v]))} ${r1(X(i))},${r1(Y(r.m[v]))}`}});b+=`<path d="${d}" fill="none" stroke="${th.ink}" stroke-width="10" opacity="${th.ribbon??.9}"/>`}
  rows.forEach((r,i)=>[0,1].forEach(v=>b+=dot(X(i),Y(r.m[v]),34,r.fs[v],r.lab[v],th)));return svg(w,h,b)}
/* METER: one bar of 4/4 in sixteenths — weight, not colour */
export function meter(th,{w=1000,h=460}={}){let b="";for(let i=0;i<16;i++){const H=i===0?.92:i%4===0?.66:i%2===0?.36:.2;b+=`<rect x="${r1(40+i*(w-80)/16+8)}" y="${r1(h/2-H*h/2)}" width="${r1((w-80)/16-16)}" height="${r1(H*h)}" rx="8" fill="${th.ink}" opacity="${i%4===0?1:.5}"/>`}return svg(w,h,b)}
export const count=()=>asserted;
