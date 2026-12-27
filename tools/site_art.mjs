#!/usr/bin/env node
/* site_art.mjs — THE SITE'S COVER ART, derived by the engine and asserted before it is drawn (After Hours, 2026-12-16).
 *
 *   node tools/site_art.mjs            write site/assets/art/*.svg and the home page's chord row
 *   node tools/site_art.mjs --check    fail, by name, if a written file is not what this script draws now
 *
 * Every dot is a note the engine placed: its pitch is checked against its chord or its field, and its colour is the degree
 * family read against its root (Spec §2.1): the chord's root where a cover shows chords by themselves, the KEY's root on the
 * home page's neck, which is one étude in Bb — there a note keeps its colour while the chords pass, and a lit note's number is its role in the chord (Daniel, 2026-12-17). On the black ground a 5 wears the white outer ring the
 * Spec gives a dot on a black key. Nothing here is drawn by hand, and nothing here is edited: change this script, run it again.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FAM, FAM_COLOR } from "../engine/degree-palette.mjs";
import { tetradPass, tetradOnDegree, romanOf } from "../engine/tetrad-sequence.mjs";
import { field, notesOn, OPEN_MIDI } from "../engine/field.mjs";
import { triadCandidates } from "../engine/triad-voicings.mjs";
import { parseChord } from "../engine/chord.mjs";
import { positionOf, regionOf, materialIn } from "../engine/position.mjs";
import { progressionOf, chordAt } from "../engine/progression.mjs";
import { oneOfEach, UNCAPPED } from "../engine/selection.mjs";
import { placeChain } from "../engine/grips.mjs";
import { resolvePreset } from "../engine/chart-link.mjs";
import { songChart } from "../engine/song-forms.mjs";
import { scaleNotes } from "../engine/chord.mjs";
import { compVoicings } from "../engine/riff-comp.mjs";
import { alteredDegree } from "../engine/chord.mjs";

const mod=(n,m=12)=>((n%m)+m)%m, MAJ=[0,2,4,5,7,9,11];
const DARKTEXT=new Set(["4","6","7"]);
let asserted=0; const ok=(c,m)=>{asserted++; if(!c) throw new Error("art: "+m)};
const fam=l=>({b9:"2","9":"2",b3:"3","3":"3","11":"4",b5:"5","5":"5","#5":"5","6":"6",b7:"7","7":"7",R:"R"})[l];
// a note read against a root inside a key: family = scale-degree distance, accidental = semitones off the major degree
function read(fld,n){const iv=mod(n.midi-fld.refNote.pc),acc=iv-MAJ[n.deg]; ok(Math.abs(acc)<=1,"accidental "+acc);
  ok(mod(MAJ[n.deg]+acc)===iv,"interval"); return {f:FAM[n.deg],l:(acc<0?"b":acc>0?"#":"")+(FAM[n.deg]==="R"?"R":FAM[n.deg])}}
const r1=x=>Math.round(x*10)/10;
function dot(x,y,r,f,l,th,{sq=false,op=1}={}){
  const fill=FAM_COLOR[f]; ok(/^#/.test(fill),"family "+f);
  const edge=th.dark&&f==="5"?`stroke="#fff" stroke-width="${r1(r*.13)}"`:th.gap?`stroke="${th.gap}" stroke-width="${r1(r*.16)}"`:"";
  const s=sq?`<rect x="${r1(x-r)}" y="${r1(y-r)}" width="${r1(2*r)}" height="${r1(2*r)}" rx="${r1(r*.3)}" fill="${fill}" ${edge}/>`:`<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}" ${edge}/>`;
  return `<g opacity="${op}">${s}${l?`<text x="${r1(x)}" y="${r1(y+r*.36)}" text-anchor="middle" font-size="${r1(r*1.0)}" font-weight="700" fill="${DARKTEXT.has(f)?"#212126":"#fff"}">${l}</text>`:""}</g>`}
const svg=(w,h,b)=>`<svg viewBox="0 0 ${r1(w)} ${r1(h)}" xmlns="http://www.w3.org/2000/svg" font-family="Helvetica,Arial,sans-serif" width="${Math.round(w)}" height="${Math.round(h)}">${b}</svg>`;
// the neck: string 1 on top, as the apps draw it
function grid(th,{f0,f1,cw,rh,x0,y0,strings=[1,2,3,4,5,6]}){let b="";const n=strings.length,H=(n-1)*rh;
  for(let f=f0;f<=f1;f++)b+=`<line x1="${x0+(f-f0)*cw}" x2="${x0+(f-f0)*cw}" y1="${y0}" y2="${y0+H}" stroke="${th.fret}" stroke-width="${f===0?rh*.16:rh*.035}" ${f===0?`style="stroke:${th.nut}"`:""}/>`;
  if(n===6)for(let f=f0+1;f<=f1;f++){const m=mod(f);if([3,5,7,9].includes(m))b+=`<circle cx="${x0+(f-f0-.5)*cw}" cy="${y0+H/2}" r="${rh*.13}" fill="${th.inlay}"/>`;if(m===0)for(const k of[1.5,3.5])b+=`<circle cx="${x0+(f-f0-.5)*cw}" cy="${y0+k*rh}" r="${rh*.13}" fill="${th.inlay}"/>`}
  strings.forEach((s,i)=>b+=`<line x1="${x0-(f0===0?cw*.0:0)}" x2="${x0+(f1-f0)*cw}" y1="${y0+i*rh}" y2="${y0+i*rh}" stroke="${th.string}" stroke-width="${r1(rh*(.018+.008*s))}"/>`);
  return b}
/* HERO: Multetudes' own opening étude — Bb major, tetrads, cycling 4ths, strings 4-3-2-1, the window framed from the 5th near fret 3 —
 * placed by the modules the app's neck uses. Its three rules (Daniel, 2026-12-17): COLOUR is function against the key, so the map stands
 * still; the NUMBER on a lit note is its role in the chord passing (R 3 5 7); and every chord stays inside ONE window. */
function heroPass({key="Bb",strings=[4,3,2,1],startDeg=4,nearFret=3}={}){
  const fld=field({key,scale:"major"}),tonic=parseChord(key).root.pc;ok(fld.refNote.pc===tonic,"ref is the key's root");
  const pos=positionOf({field:fld,anchorString:Math.max(...strings),startDegree:startDeg,nearFret,strings}),reg=regionOf(pos,strings),pool=materialIn(pos,strings,fld);
  ok(pos.covered,"the window holds the whole key");
  const prog=progressionOf({source:"cycle",cycle:"fourths"},key),map=ns=>ns.map(n=>[n.string,n.fret,n.f,n.l].join(":")).join();let still=null;
  return prog.bars.map((_,i)=>{const deg=prog.chords[i].degree,cur=chordAt(prog,i,fld,"tetrad"),t=tetradOnDegree(key,"major",deg);ok(cur.rootPc===t.chord.root.pc,"one root");
    const r=oneOfEach(cur.tones,pool,{n:UNCAPPED,centre:pos.centre});ok(r.notes&&!r.missing?.length&&r.notes.length===4,"four tones placed");
    const lit=new Map(r.notes.map(n=>{ok(OPEN_MIDI[n.string]+n.fret===n.midi,"fret→pitch");
      ok(strings.includes(n.string)&&n.fret>=reg.fLo&&n.fret<=reg.fHi,"inside the window");
      ok(t.chord.pcs.includes(mod(n.midi)),"chord tone");
      const iv=mod(n.midi-t.chord.root.pc);ok(({R:[0],3:[3,4],5:[6,7],7:[10,11]})[n.role].includes(iv),"the role is the chord's");return [n.string+":"+n.fret,n.role]}));
    ok(new Set(r.notes.map(n=>mod(n.midi))).size===4,"all four tones");ok(new Set(r.notes.map(n=>n.string)).size===4,"a note a string");
    const notes=[1,2,3,4,5,6].flatMap(s=>notesOn(s,fld,15)).map(n=>({...n,...read(fld,n)})).map(n=>({...n,on:lit.has(n.string+":"+n.fret),role:lit.get(n.string+":"+n.fret)}));
    ok(notes.filter(n=>n.on).length===4,"four lit");notes.forEach(n=>ok(n.l===({0:"R",2:"2",4:"3",5:"4",7:"5",9:"6",11:"7"})[mod(n.midi-tonic)],"colour is the degree of the key"));
    ok(map(notes)===(still??=map(notes)),"the map stands still");return {sym:t.symbol,rom:romanOf(t),notes,win:reg}})}
function neckStep(th,step,{cw=100,rh=58,r=.36,R=.47,faint=.26,f1=15,f0=0}={}){const x0=f0?cw*.12:cw*.75,y0=rh*.75,W=x0+(f1-f0)*cw+cw*.12,H=rh*6.5;
  const pos=n=>[n.fret===0?x0-cw*.36:x0+(n.fret-f0-.5)*cw,y0+(n.string-1)*rh];
  // a faint dot is see-through, so the strings stop at its edge: no line runs through a degree (Daniel, 2026-12-17)
  const holes=step.notes.filter(n=>!n.on&&n.fret>0&&n.fret<=f1&&(!f0||n.fret>f0)).map(n=>{const[x,y]=pos(n);return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(rh*r)}"/>`}).join("");
  let b=`<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${r1(W)}" height="${r1(H)}"><rect width="${r1(W)}" height="${r1(H)}" fill="#fff"/>${holes}</mask><g mask="url(#m)">${grid(th,{f0,f1,cw,rh,x0,y0})}</g>`;
  {const w=step.win,x=x0+(w.fLo-f0-1)*cw,y=y0+(w.strHi-1)*rh-rh*.5;   // the window, dashed, as the app draws it: one position, every chord inside it
    b+=`<rect x="${r1(x)}" y="${r1(y)}" width="${r1((w.fHi-w.fLo+1)*cw)}" height="${r1((w.strLo-w.strHi+1)*rh)}" rx="${r1(rh*.28)}" fill="none" stroke="${th.loop}" stroke-width="2.5" stroke-dasharray="9 6.6"/>`}
  for(const n of step.notes.filter(n=>!n.on&&n.fret<=f1&&(!f0||n.fret>f0))){const[x,y]=pos(n);b+=dot(x,y,rh*r,n.f,n.l,th,{op:faint})}
  for(const n of step.notes.filter(n=>n.on)){const[x,y]=pos(n);b+=dot(x,y,rh*R,n.f,n.role,th)}
  ok(step.notes.filter(n=>n.on).every(n=>n.fret<=f1&&(!f0||n.fret>f0)),"the window holds the chord");return svg(W,H,b)}
/* TRIADS: every closed inversion of one triad on the top three strings */
function triads(th,sym="D",{f1=15,rh=90,cw=84,r=27}={}){const ch=parseChord(sym),set=[3,2,1];
  const c=triadCandidates(ch,{set:set.map(s=>OPEN_MIDI[s]),strings:set,nfrets:f1,reach:0}).sort((a,b)=>a.notes[0].fret-b.notes[0].fret);
  const x0=cw*.7,y0=rh*.6;let b=grid(th,{f0:0,f1,cw,rh,x0,y0,strings:[1,2,3]});
  c.forEach(v=>{const P=v.notes.map(n=>[n.fret===0?x0-cw*.3:x0+(n.fret-.5)*cw,y0+(n.string-1)*rh]);
    b+=`<polygon points="${P.map(p=>p.map(r1).join()).join(" ")}" fill="${th.ink}" fill-opacity=".10" stroke="${th.ink}" stroke-width="3" stroke-linejoin="round"/>`;
    v.notes.forEach((n,i)=>{const iv=mod(n.midi-ch.root.pc);ok([0,4,7].includes(iv),"triad tone");b+=dot(P[i][0],P[i][1],r,{0:"R",4:"3",7:"5"}[iv],{0:"R",4:"3",7:"5"}[iv],th)})});
  return svg(x0+f1*cw+cw*.1,rh*3.2,b)}
/* RIBBONS: a pass as strands, one per voice; x is the chord, y is the pitch */
function ribbons(th,{key="C",cycle="thirds",setIndex=1,w=1000,h=620,only=null,labels=true,r=27}={}){const p=tetradPass({key,cycle,setIndex});
  const all=p.steps.flatMap(s=>s.voicing.notes.map(n=>n.midi)),lo=Math.min(...all),hi=Math.max(...all),px=60,py=60;
  const X=i=>px+i*(w-2*px)/(p.steps.length-1),Y=m=>h-py-(m-lo)/(hi-lo)*(h-2*py);let b="";const byKey={};
  p.steps.forEach((s,i)=>s.voicing.notes.forEach((n,j)=>{ok(s.chord.pcs.includes(mod(n.midi)),"chord tone");(byKey[s.keys[j]]??=[]).push([X(i),Y(n.midi),fam(s.labels[j]),s.labels[j].replace("b","b").replace("#","#"),i])}));
  for(const k in byKey){const q=byKey[k];let d=`M${q[0][0]},${r1(q[0][1])}`;for(let i=1;i<q.length;i++){const m=(q[i-1][0]+q[i][0])/2;d+=` C${r1(m)},${r1(q[i-1][1])} ${r1(m)},${r1(q[i][1])} ${r1(q[i][0])},${r1(q[i][1])}`}
    b+=`<path d="${d}" fill="none" stroke="${th.ink}" stroke-width="${r*.34}" stroke-linecap="round" opacity="${th.ribbon??.9}"/>`}
  for(const k in byKey)for(const[x,y,f,l]of byKey[k])b+=dot(x,y,r,f,labels?l:"",th);
  return svg(w,h,b)}
/* GRIPS: the eight chords of a pass as eight small necks */
function grips(th,{key="Bb",cycle="fourths",setIndex=1,cols=4,names=true}={}){const p=tetradPass({key,cycle,setIndex});const cw=44,rh=34,W=270,H=names?262:226;let b="";
  p.steps.forEach((s,i)=>{const ns=s.voicing.notes,m=Math.min(...ns.map(n=>n.fret)),M=Math.max(...ns.map(n=>n.fret));const f0=Math.max(0,Math.min(m-1,M-5)),ox=(i%cols)*W+24,oy=Math.floor(i/cols)*H+(names?58:24);
    ok(M-f0<=5,"grip fits five frets");
    if(names)b+=`<text x="${ox}" y="${oy-24}" font-size="25" font-weight="700" fill="${th.ink}">${s.symbol.replace("m7b5","m7b5").replace(/^([A-G])b/,"$1b")}</text>`;
    b+=grid({...th,inlay:"none"},{f0,f1:f0+5,cw,rh,x0:ox,y0:oy});
    ns.forEach((n,j)=>{b+=dot(n.fret===0?ox-13:ox+(n.fret-f0-.5)*cw,oy+(n.string-1)*rh,17.5,fam(s.labels[j]),s.labels[j].replace("b","b").replace("#","#"),th)})});
  return svg(cols*W,Math.ceil(8/cols)*H,b)}
/* BOX: A major, frets 3–7: the pentatonic core in squares, the two added tones in looped circles (Spec §2.2) */
function box(th,{key="A",f0=2,f1=7,rh=76,cw=112}={}){const fld=field({key}),x0=30,y0=56;let b=grid(th,{f0,f1,cw,rh,x0,y0});
  const ns=[1,2,3,4,5,6].flatMap(s=>notesOn(s,fld,f1)).filter(n=>n.fret>f0).map(n=>({...n,...read(fld,n)}));
  const core=ns.filter(n=>["R","2","3","5","6"].includes(n.f)),add=ns.filter(n=>["4","7"].includes(n.f));ok(core.length+add.length===ns.length,"core+added is the mode");
  const P=n=>[x0+(n.fret-f0-.5)*cw,y0+(n.string-1)*rh];const used=new Set();
  add.forEach((a,i)=>{if(used.has(i))return;const j=add.findIndex((c,k)=>k>i&&!used.has(k)&&Math.abs(c.string-a.string)<=1&&Math.abs(c.fret-a.fret)<=1);const[x,y]=P(a);const R=rh*.43;let x2=x,y2=y;used.add(i);if(j>0){used.add(j);[x2,y2]=P(add[j])}
    const L=Math.hypot(x2-x,y2-y),an=Math.atan2(y2-y,x2-x)*180/Math.PI;b+=`<rect x="${-R}" y="${-R}" width="${r1(L+2*R)}" height="${2*R}" rx="${R}" transform="translate(${x} ${y}) rotate(${r1(an)})" fill="none" stroke="${th.loop}" stroke-width="3" stroke-dasharray="9 6.6"/>`});
  core.forEach(n=>b+=dot(...P(n),rh*.33,n.f,n.l,th,{sq:true}));add.forEach(n=>b+=dot(...P(n),rh*.33,n.f,n.l,th));
  return svg(x0*2+(f1-f0)*cw,rh*5+112,b)}
/* CHART: Substitute Teacher's default preset — I-vi-ii-V in F, sevenths, voice-led on strings 4-3-2-1 — placed by the same
 * placeChain the app's preset panel calls. Colour is the degree in the key (F major, every chord's key here); the number is
 * the note's role in its chord (Spec v1.8 §2.1). */
function chart(th,{tonic="F",form="I-vi-ii-V",cols=4}={}){const list=resolvePreset(form,tonic,"sevenths"),key=parseChord(tonic).root.pc;
  const chain=placeChain(list.map(x=>x.symbol),{sets:[[4,3,2,1]]});ok(chain.length===list.length,"every chord placed");
  const cw=44,rh=34,W=270,H=262;let b="";
  chain.forEach((c,i)=>{const ch=parseChord(c.symbol),ns=c.notes,m=Math.min(...ns.map(n=>n.fret)),M=Math.max(...ns.map(n=>n.fret)),f0=Math.max(0,Math.min(m-1,M-5)),ox=(i%cols)*W+24,oy=Math.floor(i/cols)*H+58;
    ok(list[i].key&&list[i].key.tonic===tonic,"the chord is in the home key");ok(M-f0<=5,"grip fits five frets");ok(new Set(ns.map(n=>n.string)).size===ns.length,"a note a string");
    b+=`<text x="${ox}" y="${oy-24}" font-size="25" font-weight="700" fill="${th.ink}">${c.symbol}</text>`;
    b+=grid({...th,inlay:"none"},{f0,f1:f0+5,cw,rh,x0:ox,y0:oy});
    ns.forEach(n=>{ok(OPEN_MIDI[n.string]+n.fret===n.midi,"fret→pitch");ok(ch.pcs.includes(mod(n.midi)),"chord tone");
      const role=({0:"R",3:"b3",4:"3",6:"b5",7:"5",10:"b7",11:"7"})[mod(n.midi-ch.root.pc)],f=({0:"R",2:"2",4:"3",5:"4",7:"5",9:"6",11:"7"})[mod(n.midi-key)];
      ok(role&&f,"a role in the chord and a degree in the key");b+=dot(n.fret===0?ox-13:ox+(n.fret-f0-.5)*cw,oy+(n.string-1)*rh,17.5,f,role,th)})});
  return svg(cols*W,Math.ceil(chain.length/cols)*H,b)}
/* BARS (Daniel 2026-12-20: the full-width Substitute Teacher panel shows rhythm changes, the A section): the catalog's
 * eight bars in B♭, four to a row (Spec §7 rule 4), the chords of a bar side by side, voice-led on the top four strings;
 * each note's colour is its degree in the key that chord is heard in (the board's rule), its number its role in the chord */
function bars(th,{id="rhythm-a",tonic="Bb",perRow=4}={}){const list=songChart(id,tonic,"sevenths");const chain=placeChain(list.map(x=>x.symbol),{sets:[[4,3,2,1]]});ok(chain.length===list.length,"every chord placed");
  const cw=34,rh=26,DW=200,top=46,RH=236,nb=Math.max(...list.map(x=>x.bar))+1,BW=2*DW+20,W=perRow*BW+12;let b="";
  for(let r=0;r<Math.ceil(nb/perRow);r++)for(let k=0;k<=perRow;k++){const x=6+k*BW;b+=`<line x1="${x}" x2="${x}" y1="${r*RH+18}" y2="${r*RH+RH-30}" stroke="${th.fret}" stroke-width="${k===0||k===perRow?4:2}"/>`}
  chain.forEach((c,i)=>{const x=list[i],ch=parseChord(c.symbol),ns=c.notes,inBar=list.filter(y=>y.bar===x.bar),j=inBar.indexOf(x);
    ok(x.key,"the chord is heard in a key");const sc=scaleNotes(x.key.tonic,x.key.scale).map(n=>n.pc);
    const m=Math.min(...ns.map(n=>n.fret)),M=Math.max(...ns.map(n=>n.fret)),f0=Math.max(0,Math.min(m-1,M-5));ok(M-f0<=5,"grip fits five frets");ok(new Set(ns.map(n=>n.string)).size===ns.length,"a note a string");
    const ox=6+(x.bar%perRow)*BW+20+j*DW+(inBar.length===1?DW/2:0),oy=Math.floor(x.bar/perRow)*RH+top+40;
    b+=`<text x="${ox+2.5*cw}" y="${oy-30}" text-anchor="middle" font-size="22" font-weight="700" fill="${th.ink}">${ch.symbol.replace("b","♭").replace("dim7","°7")}</text>`;
    b+=grid({...th,inlay:"none"},{f0,f1:f0+5,cw,rh,x0:ox,y0:oy,strings:[1,2,3,4,5,6]});
    ns.forEach(n=>{ok(OPEN_MIDI[n.string]+n.fret===n.midi,"fret→pitch");ok(ch.pcs.map(p=>mod(p)).includes(mod(n.midi)),"chord tone");
      const deg=sc.indexOf(mod(n.midi));ok(deg>=0,`${ch.symbol}: every note is in the key it is heard in`);
      const role=({0:"R",3:"b3",4:"3",6:"b5",7:"5",9:"6",10:"b7",11:"7"})[mod(n.midi-ch.root.pc)];ok(role,"a role in the chord");
      b+=dot(n.fret===0?ox-11:ox+(n.fret-f0-.5)*cw,oy+(n.string-1)*rh,13.5,["R","2","3","4","5","6","7"][deg],ch.symbol.endsWith("dim7")&&role==="6"?"°7":role,th)})});
  return svg(W,Math.ceil(nb/perRow)*RH,b)}
/* ROLL: the pass arpeggiated low to high — RiffRaft's piano roll */
function roll(th,{key="F",cycle="fourths",w=1000,h=460}={}){const p=tetradPass({key,cycle,setIndex:1});const ev=p.steps.slice(0,4).flatMap((s,i)=>s.voicing.notes.map((n,j)=>({t:i*4+j,m:n.midi,f:fam(s.labels[j])})));
  const lo=Math.min(...ev.map(e=>e.m)),hi=Math.max(...ev.map(e=>e.m)),pad=2,rh=h/(hi-lo+1+2*pad),cw=w/16;let b="";
  for(let m=lo;m<=hi;m++)if([1,3,6,8,10].includes(mod(m)))b+=`<rect x="0" y="${r1((hi-m+pad)*rh)}" width="${w}" height="${r1(rh)}" fill="${th.ink}" opacity=".06"/>`;
  for(let i=0;i<=16;i++)b+=`<line x1="${i*cw}" x2="${i*cw}" y1="0" y2="${h}" stroke="${th.fret}" stroke-width="${i%4?1:3}"/>`;
  ev.forEach(e=>b+=`<rect x="${r1(e.t*cw+3)}" y="${r1((hi-e.m+pad)*rh-rh*.25)}" width="${r1(cw-6)}" height="${r1(rh*1.5)}" rx="6" fill="${FAM_COLOR[e.f]}" ${th.dark&&e.f==="5"?'stroke="#fff" stroke-width="2.5"':""}/>`);
  return svg(w,h,b)}
/* RIFF (Daniel 2026-12-27, on the comp-only cover: "let's make another image here that is better representative"): RiffRaft
 * Too's roll as the app draws it — a ii–V–I–VI in B♭ with the chords named over the bars and a keyboard down the side; the
 * picked track is a riff in full, the Comp faint behind it, the drums in ink in their strip below. Every note
 * is derived and asserted: the riff climbs each chord from its 3rd in 8ths (3 5 7 R, each a chord tone, rising), holds the
 * chord's 3rd an octave up, and leads into the next chord's 3rd by a half step; the backing is the engine's Comp. Each note
 * wears its degree in the KEY, as the app colors it once a riff has a key. The drums are a sound, not a pitch: kick on 1 and
 * 3, snare on 2 and 4, a hat on every 8th, drawn in ink. */
function riffCover(th,{w=1000,h=300,key="Bb"}={}){const syms=["Cm7","F7","Bbmaj7","G7"],cs=syms.map(parseChord),vs=compVoicings(cs),deg=alteredDegree(key,"major");
  const famOf=m=>FAM[deg(m).deg];const third=c=>{const iv=c.intervals.find(x=>x===3||x===4);ok(iv!==undefined,"a third");return c.root.pc+iv};
  const near=(pc,from)=>{let m=from+mod(pc-from);return m};   // the pitch class at or above `from`
  const lead=[];cs.forEach((c,i)=>{const tones=[...c.intervals].filter(x=>[3,4,7,10,11,0].includes(x)),order=[3,4,7,10,11,12].filter(x=>x===12||c.intervals.includes(x%12));
    let m=near(third(c),57);const up=[m];for(const iv of order.filter(x=>x>4)){m=near(c.root.pc+iv,m+1);up.push(m)}
    ok(up.length===4,"four tones up the chord");up.forEach((x,k)=>{ok(c.pcs.includes(mod(x)),"riff: a chord tone");if(k)ok(x>up[k-1],"riff: rising")});
    up.forEach((x,k)=>lead.push({t:i*4+k*.5,d:.5,m:x}));
    const held=up[0]+12;ok(c.pcs.includes(mod(held)),"held: the 3rd");lead.push({t:i*4+2,d:1.5,m:held});
    const nx=cs[(i+1)%4],to=near(third(nx),held-6),ap=Math.abs(to+1-held)<=Math.abs(to-1-held)?to+1:to-1;ok(Math.abs(ap-to)===1,"a half step into the next 3rd");lead.push({t:i*4+3.5,d:.5,m:ap})});
  const back=cs.flatMap((c,i)=>vs[i].map(m=>{ok(c.pcs.includes(mod(m)),"comp tone");return{t:i*4,d:4,m}}));   // the Comp track (its bass sits two octaves down, off this window)
  const all=[...lead,...back].map(e=>e.m),lo=Math.min(...all)-1,hi=Math.max(...all)+1,LANE=34,GUT=40,DR=3,DH=14,top=LANE,pH=h-LANE-DR*DH-10,rh=pH/(hi-lo+1),cw=(w-GUT)/16;
  const X=t=>GUT+t*cw,Y=m=>top+(hi-m)*rh;let b="";
  for(let m=lo;m<=hi;m++){const blk=[1,3,6,8,10].includes(mod(m));if(blk)b+=`<rect x="${GUT}" y="${r1(Y(m))}" width="${w-GUT}" height="${r1(rh)}" fill="${th.ink}" opacity=".05"/>`;
    b+=`<rect x="0" y="${r1(Y(m))}" width="${GUT-5}" height="${r1(rh)}" fill="${blk?"#3A3A42":"#D9D9DE"}" stroke="${th.dark?"#17171c":"#fff"}" stroke-width="1"/>`}
  const dTop=top+pH+10;for(let k=0;k<DR;k++)if(k%2===0)b+=`<rect x="${GUT}" y="${r1(dTop+k*DH)}" width="${w-GUT}" height="${DH}" fill="${th.ink}" opacity=".05"/>`;
  for(let i=0;i<=16;i++)b+=`<line x1="${r1(X(i))}" x2="${r1(X(i))}" y1="${i%4?top:4}" y2="${h}" stroke="${th.fret}" stroke-width="${i%4?1:2.5}"/>`;
  syms.forEach((s,i)=>{b+=`<text x="${r1(X(i*4)+8)}" y="24" font-size="13" fill="${th.ink}" opacity=".55">${i+1}</text><text x="${r1(X(i*4)+24)}" y="24" font-size="18" font-weight="700" fill="${th.ink}">${s.replace("b","♭")}</text>`});
  const bar=(e,full)=>{const f=famOf(e.m);ok(FAM_COLOR[f],"family");const y=Y(e.m)+(full?1:rh*.3),hh=full?rh-2:rh*.4;
    return `<rect x="${r1(X(e.t)+1.5)}" y="${r1(y)}" width="${r1(e.d*cw-3)}" height="${r1(hh)}" rx="${full?3:2}" fill="${FAM_COLOR[f]}" ${full?"":'opacity=".38"'} ${th.dark&&f==="5"&&full?'stroke="#fff" stroke-width="2"':""}/>`};
  back.forEach(e=>b+=bar(e,false));lead.forEach(e=>b+=bar(e,true));
  for(let t=0;t<16;t+=.5){const k=t%1===0&&t%2===0?0:t%1===0?1:-1;b+=`<rect x="${r1(X(t)+1.5)}" y="${r1(dTop+2*DH+3)}" width="${r1(cw/2-3)}" height="${DH-6}" rx="2" fill="${th.ink}" opacity=".45"/>`;
    if(k>=0)b+=`<rect x="${r1(X(t)+1.5)}" y="${r1(dTop+k*DH+3)}" width="${r1(cw/2-3)}" height="${DH-6}" rx="2" fill="${th.ink}" opacity=".7"/>`}
  ok(lead.length===24,"six notes a bar");return svg(w,h,b)}

/* GUIDE TONES: the 3rd and 7th of each chord of C major in fourths */
function guides(th,{w=1000,h=460}={}){let prev=null;const D=[0,3,6,2,5,1,4,0];const rows=D.map(d=>{const t=tetradOnDegree("C","major",d).chord;const pc=[t.intervals[1],t.intervals[3]].map(iv=>mod(t.root.pc+iv));
    const near=(pc,m)=>{let x=m-mod(m-pc);return m-x>6?x+12:x};let a;if(!prev)a=[near(pc[0],64),near(pc[1],71)];else{ /* each line moves to the nearest guide tone */
      const o=[[near(pc[0],prev[0]),near(pc[1],prev[1]),"3","7"],[near(pc[1],prev[0]),near(pc[0],prev[1]),"7","3"]].sort((x,y)=>Math.abs(x[0]-prev[0])+Math.abs(x[1]-prev[1])-Math.abs(y[0]-prev[0])-Math.abs(y[1]-prev[1]))[0];a=o}
    prev=[a[0],a[1]];const fs=a.length>2?[a[2],a[3]]:["3","7"];const lab=[0,1].map(i=>{const iv=mod(a[i]-t.root.pc);ok(t.intervals.includes(iv)&&(fs[i]==="3"?[3,4]:[10,11]).includes(iv),"guide tone");return({3:"b3",4:"3",10:"b7",11:"7"})[iv]});return{m:prev,fs,lab}});
  const all=rows.flatMap(r=>r.m),lo=Math.min(...all),hi=Math.max(...all),X=i=>70+i*(w-140)/7,Y=m=>h-70-(m-lo)/(hi-lo)*(h-140);let b="";
  for(const v of[0,1]){let d="";rows.forEach((r,i)=>{if(!i)d=`M${X(0)},${r1(Y(r.m[v]))}`;else{const m=(X(i-1)+X(i))/2;d+=` C${r1(m)},${r1(Y(rows[i-1].m[v]))} ${r1(m)},${r1(Y(r.m[v]))} ${r1(X(i))},${r1(Y(r.m[v]))}`}});b+=`<path d="${d}" fill="none" stroke="${th.ink}" stroke-width="10" opacity="${th.ribbon??.9}"/>`}
  rows.forEach((r,i)=>[0,1].forEach(v=>b+=dot(X(i),Y(r.m[v]),34,r.fs[v],r.lab[v],th)));return svg(w,h,b)}
/* METER: one bar of 4/4 in sixteenths — weight, not colour */
function meter(th,{w=1000,h=460}={}){let b="";for(let i=0;i<16;i++){const H=i===0?.92:i%4===0?.66:i%2===0?.36:.2;b+=`<rect x="${r1(40+i*(w-80)/16+8)}" y="${r1(h/2-H*h/2)}" width="${r1((w-80)/16-16)}" height="${r1(H*h)}" rx="8" fill="${th.ink}" opacity="${i%4===0?1:.5}"/>`}return svg(w,h,b)}

/* ---------------- what the site carries */
const STAGE = { dark: 1, ink: "#fff", fret: "#42424b", nut: "#fff", string: "#8a8a94", inlay: "#3a3a43", loop: "#c6c6cd", ribbon: .32 };
/* LIGHT MODE (Daniel, 2026-12-17: "toggle between after hours and a light mode"): every cover is drawn twice, once for the
 * black stage and once on paper, into art/paper/. On paper the 5 is the Spec's plain black dot — no ring. */
const PAPER = { ink: "#212126", fret: "#D2D2D7", nut: "#212126", string: "#8E8E97", inlay: "#DADADE", loop: "#8E8E97", ribbon: .28 };
const ART = fileURLToPath(new URL("../site/assets/art/", import.meta.url)), HOME = fileURLToPath(new URL("../site/index.html", import.meta.url));
const pass = heroPass();
const files = {};
for (const [dir, th] of [["", STAGE], ["paper/", PAPER]]) {
  pass.forEach((s, i) => { files[`${dir}neck-${i}`] = neckStep(th, s, { faint: .34 }); });
  Object.assign(files, Object.fromEntries(Object.entries({
    multetudes: neckStep(th, pass[4], { cw: 100, rh: 72, f1: 12, faint: .34 }),
    triadetudes: triads(th, "D", { f1: 12, rh: 120, cw: 84, r: 33 }),
    tetradetudes: grips(th), metronome: meter(th), "tetrad-voice-leading": ribbons(th, { r: 24 }),
    "modes-from-pentatonic-boxes": box(th), riffraft: roll(th, { h: 300 }), "riffraft-too": riffCover(th), slog: guides(th),
    "substitute-teacher": bars(th),
  }).map(([k, v]) => [dir + k, v])));
}
const tidy = (s) => s.replace(/-?\d+\.\d{3,}/g, (n) => String(Math.round(n * 100) / 100)) + "\n";
const want = Object.fromEntries(Object.entries(files).map(([k, v]) => [path.join(ART, k + ".svg"), tidy(v)]));
const row = pass.map((s, i) => `          <button type="button" data-neck="/assets/art/neck-${i}.svg" aria-pressed="${i === 0}"><b>${s.sym}</b><span>${s.rom}</span></button>\n`).join("");
const home = fs.readFileSync(HOME, "utf8"), MARK = /(<!-- CHORD ROW[^>]*-->\n)[\s\S]*?( *<!-- \/CHORD ROW -->)/;
ok(MARK.test(home), "the home page holds the chord row's place");
want[HOME] = home.replace(MARK, (_, a, b) => a + row + b);
const stale = Object.keys(want).filter((f) => !fs.existsSync(f) || fs.readFileSync(f, "utf8") !== want[f]);
const extra = ["", "paper/"].flatMap((d) => fs.existsSync(ART + d) ? fs.readdirSync(ART + d).filter((f) => f.endsWith(".svg") && !(path.join(ART, d + f) in want)).map((f) => d + f) : []);
const rel = (f) => path.relative(path.dirname(path.dirname(HOME)), f);
if (process.argv.includes("--check")) {
  for (const f of stale) console.log(`PROBLEM: ${rel(f)} is not what tools/site_art.mjs draws — run node tools/site_art.mjs`);
  for (const f of extra) console.log(`PROBLEM: site/assets/art/${f} is drawn by nothing — cover art comes only from tools/site_art.mjs`);
  console.log(`site art: ${Object.keys(want).length} file(s) compared, ${asserted} musical assertions, ${stale.length + extra.length} problem(s)`);
  process.exit(stale.length + extra.length ? 1 : 0);
}
fs.mkdirSync(path.join(ART, "paper"), { recursive: true });
for (const f of stale) fs.writeFileSync(f, want[f]);
console.log(`site art: ${asserted} musical assertions; wrote ${stale.map(rel).join(", ") || "nothing; all current"}`);
for (const s of pass) console.log(`  ${s.sym.padEnd(7)} ${s.rom.padEnd(7)} ` + s.notes.filter((n) => n.on).map((n) => `${n.role} (${n.l} of the key) string ${n.string} fret ${n.fret}`).join(" · "));
