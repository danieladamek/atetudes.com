(function(){ // static search: one prebuilt index, no server. "/" or ⌘K opens it.
 const norm=s=>(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/♭/g,"b").replace(/♯/g,"#").replace(/[’']/g,"");
 const words=s=>norm(s).split(/[^a-z0-9#]+/).filter(Boolean);
 const IDX=window.ATE_INDEX.map(d=>({d,f:[[words(d.t),12],[words(d.d),5],[words(d.k+" "+(d.p||"")),3],[words(d.b),1]]}));
 const near=(a,b)=>{if(Math.abs(a.length-b.length)>1||a.length<4)return false;let i=0,j=0,e=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}}return e+(a.length-i)+(b.length-j)<=1};
 function find(q,fuzzy){const ts=words(q);if(!ts.length)return[];return IDX.map(x=>{let s=0;for(const t of ts){let b=0;for(const[ws,w]of x.f)for(const v of ws){const m=v===t?1:v.startsWith(t)?.7:(fuzzy&&near(t,v))?.4:0;if(m*w>b)b=m*w}if(!b)return null;s+=b}return{d:x.d,s}}).filter(Boolean).sort((a,b)=>b.s-a.s)}
 window.ateSearch=q=>{const r=find(q,false);return r.length?r:find(q,true)};
 const dlg=document.getElementById("search"),inp=dlg.querySelector("input"),out=dlg.querySelector(".results"),st=dlg.querySelector(".status");
 const esc=s=>s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const mark=(s,q)=>{const ts=words(q);return s.split(/(\s+)/).map(w=>ts.some(t=>words(w).some(v=>v.startsWith(t)))?"<mark>"+esc(w)+"</mark>":esc(w)).join("")};
 function snip(d,q){const ts=words(q),hit=s=>words(s).some(v=>ts.some(t=>v.startsWith(t)));if(d.k!=="Slog"){if(hit(d.d)||hit(d.t))return mark(d.d,q);const w=d.b.split(" ").filter(x=>hit(x)).slice(0,5);return w.length?esc(d.d)+' <span class="in">In the app: '+w.map(x=>"<mark>"+esc(x)+"</mark>").join(", ")+"</span>":esc(d.d)}
  const W=(d.d&&hit(d.d)?d.d:d.b).split(" "),i=Math.max(0,W.findIndex(hit));return(i>8?"… ":"")+mark(W.slice(Math.max(0,i-8),i+20).join(" "),q)+" …"}
 function draw(){const q=inp.value.trim();const r=q?ateSearch(q).slice(0,7).map(x=>x.d):window.ATE_INDEX.filter(d=>d.k!=="Slog"||!d.p);
  st.textContent=q?(r.length?r.length+(r.length===1?" result":" results"):"Nothing matches “"+q+"”. Try a chord type, a mode, or a study name."):"Everything on the site";
  out.innerHTML=r.map(d=>`<li><a href="${d.u}"><span class="thumb">${(document.getElementById("art-"+d.a)||{innerHTML:""}).innerHTML}</span><span><b>${mark(d.t,q)}</b><i>${d.k}${d.p?" · "+esc(d.p):""}</i><em>${snip(d,q)}</em></span></a></li>`).join("")}
 const open=()=>{dlg.showModal();draw();inp.select()};
 document.querySelectorAll("[data-search]").forEach(b=>b.addEventListener("click",open));
 addEventListener("keydown",e=>{const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);if((e.key==="k"&&(e.metaKey||e.ctrlKey))||(e.key==="/"&&!typing)){e.preventDefault();if(!dlg.open)open()}
  if(dlg.open&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault();const L=[...out.querySelectorAll("a")],i=L.indexOf(document.activeElement);const n=i+(e.key==="ArrowDown"?1:-1);(n<0?inp:L[Math.min(n,L.length-1)]).focus()}});
 inp.addEventListener("input",draw);dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
 dlg.querySelector("form").addEventListener("submit",e=>{const a=out.querySelector("a");e.preventDefault();if(a)location.href=a.href});
})();
