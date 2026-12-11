const $ = (id) => document.getElementById(id);
const FONT = '"Times New Roman", Times, "Liberation Serif", serif';
const monthNames = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
let selected = new Date();
selected = new Date(selected.getFullYear(), selected.getMonth(), 1);
let state = {};
let availableVisible=false;

function keyFor(date){ return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`; }
function capital(s){ return s.charAt(0).toUpperCase()+s.slice(1); }
function emptyCharge(){ return {detail:"",q:"",pu:""}; }
function emptyRevenue(){ return {type:"",amount:""}; }
// Première ligne fixe : détail « 1/10 », Qté et P.U. vides, P.T. = 1/10 du total des revenus du mois
function fixedCharge(){ return {fixed:true,detail:"1/10",q:"",pu:""}; }
function incomeTotal(){ return state.revenues.reduce((s,r)=>s+numeric(r.amount),0); }
function chargePT(r){ return r.fixed ? incomeTotal()/10 : numeric(r.q)*numeric(r.pu); }
function loadMonth(){
  const key=keyFor(selected);
  try{state=JSON.parse(localStorage.getItem("bien-gerer-"+key))||{};}catch(e){state={};}
  if(!Array.isArray(state.charges))state.charges=[];
  if(!Array.isArray(state.revenues))state.revenues=[];
  if(!state.revenues.length)state.revenues=[emptyRevenue()];
  if(state.charges.length&&state.charges[0].fixed){state.charges[0].detail="1/10";state.charges[0].q="";state.charges[0].pu="";}
  else state.charges.unshift(fixedCharge());
  ensureNext("charges");
}
function save(){try{localStorage.setItem("bien-gerer-"+keyFor(selected),JSON.stringify(state));}catch(e){}}
const nf = new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
function money(n){return nf.format(Number(n)||0).replace(/\u202f/g,"\u00a0")+"\u00a0Ar";}
function plain(s){return String(s).replace(/[\u00a0\u202f]/g," ");}
function numeric(v){const n=Number(String(v??"").replace(/\s/g,"").replace(",","."));return Number.isFinite(n)?n:0;}
function escapeAttr(v){return String(v??"").replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");}

function render(){
  const label=capital(monthNames[selected.getMonth()])+" "+selected.getFullYear();
  $("monthLabel").textContent=label;$("revenueMonth").textContent=label;
  renderCharges();renderRevenues();updateSummary();
}
function numInput(kind,i,field,label,value,locked){
  return `<input class="cell-input number-input${locked?" locked":""}" type="text" inputmode="decimal" autocomplete="off" dir="ltr" placeholder="${locked?"":"0"}"${locked?' readonly tabindex="-1"':""} data-kind="${kind}" data-index="${i}" data-field="${field}" aria-label="${label}" value="${escapeAttr(value)}">`;
}
function renderCharges(){
  let cumulative=0;
  $("chargesBody").innerHTML=state.charges.map((r,i)=>{
    const pt=chargePT(r);cumulative+=pt;
    return `<tr><td data-label="N°">${i+1}</td>`+
      `<td data-label="Détails"><input class="cell-input detail-input${r.fixed?" locked":""}" type="text" autocomplete="off" placeholder="Détails"${r.fixed?' readonly tabindex="-1"':""} data-kind="charges" data-index="${i}" data-field="detail" aria-label="Détails" value="${escapeAttr(r.detail)}"></td>`+
      `<td data-label="Qté">${numInput("charges",i,"q","Quantité",r.q,r.fixed)}</td>`+
      `<td data-label="P.U.">${numInput("charges",i,"pu","Prix unitaire",r.pu,r.fixed)}</td>`+
      `<td class="calculated pt-cell${r.done?" done":""}" data-label="P.T." data-pt="${i}" tabindex="0" role="button" aria-pressed="${r.done?"true":"false"}" title="Cliquer pour sélectionner">${money(pt)}</td>`+
      `<td class="calculated" data-label="Total cumulé" data-cum="${i}">${money(cumulative)}</td></tr>`;
  }).join("");
  $("chargesTotal").textContent=money(cumulative);
}
function renderRevenues(){
  let cumulative=0;
  $("revenuesBody").innerHTML=state.revenues.map((r,i)=>{
    cumulative+=numeric(r.amount);
    return `<tr><td data-label="N°">${i+1}</td>`+
      `<td data-label="Type"><input class="cell-input detail-input" type="text" autocomplete="off" placeholder="Type de revenu" data-kind="revenues" data-index="${i}" data-field="type" aria-label="Type de revenu" value="${escapeAttr(r.type)}"></td>`+
      `<td data-label="Revenu">${numInput("revenues",i,"amount","Revenu",r.amount)}</td>`+
      `<td class="calculated" data-label="Total cumulé" data-rcum="${i}">${money(cumulative)}</td></tr>`;
  }).join("");
  $("revenuesTotal").textContent=money(cumulative);
}
// Met à jour uniquement les montants calculés (le champ en cours de saisie n'est pas recréé)
function updateComputed(){
  let c=0;
  state.charges.forEach((r,i)=>{
    const pt=chargePT(r);c+=pt;
    const a=document.querySelector(`[data-pt="${i}"]`),b=document.querySelector(`[data-cum="${i}"]`);
    if(a)a.textContent=money(pt);if(b)b.textContent=money(c);
  });
  $("chargesTotal").textContent=money(c);
  let rc=0;
  state.revenues.forEach((r,i)=>{
    rc+=numeric(r.amount);
    const b=document.querySelector(`[data-rcum="${i}"]`);if(b)b.textContent=money(rc);
  });
  $("revenuesTotal").textContent=money(rc);
  updateSummary();
}
function totals(){
  return {
    expenses:state.charges.reduce((s,r)=>s+chargePT(r),0),
    income:incomeTotal()
  };
}
function updateSummary(){
  const t=totals(),available=t.income-t.expenses;
  const days=new Date(selected.getFullYear(),selected.getMonth()+1,0).getDate();
  $("incomeSummary").textContent=money(t.income);
  $("expenseSummary").textContent=money(t.expenses);
  $("availableSummary").textContent=availableVisible?money(available):"\u00a0";
  $("availableCard").setAttribute("aria-pressed",String(availableVisible));
  const daily=available/days;
  $("dailySummary").textContent=daily<0?"Courage":money(daily);
}
function ensureNext(kind){
  const arr=state[kind];
  if(!arr.length){arr.push(kind==="charges"?emptyCharge():emptyRevenue());return;}
  const last=arr[arr.length-1];
  const filled=kind==="charges" ? (last.fixed||String(last.detail||"").trim()!==""&&last.q!==""&&last.pu!=="") : String(last.type||"").trim()!==""&&last.amount!=="";
  if(filled)arr.push(kind==="charges"?emptyCharge():emptyRevenue());
}
document.addEventListener("input",e=>{
  const el=e.target;if(!el.matches("[data-kind]"))return;
  const kind=el.dataset.kind,index=Number(el.dataset.index),field=el.dataset.field;
  // Champs numériques : chiffres et un seul séparateur décimal, saisie de gauche à droite
  if(el.classList.contains("number-input")){
    const before=el.value,pos=el.selectionStart;
    let v=before.replace(/[^\d.,]/g,"");
    const first=v.search(/[.,]/);
    if(first>-1)v=v.slice(0,first+1)+v.slice(first+1).replace(/[.,]/g,"");
    if(v!==before){const p=Math.max(0,pos-(before.length-v.length));el.value=v;try{el.setSelectionRange(p,p)}catch(_){}}
  }
  state[kind][index][field]=el.value;
  const count=state[kind].length;
  ensureNext(kind);save();
  if(state[kind].length!==count){
    const pos=el.selectionStart;
    render();
    const again=document.querySelector(`[data-kind="${kind}"][data-index="${index}"][data-field="${field}"]`);
    if(again){again.focus();try{again.setSelectionRange(pos,pos)}catch(_){}}
  }else{
    updateComputed();
  }
});
document.querySelectorAll(".nav-btn").forEach(btn=>btn.addEventListener("click",()=>{
  setMenu(false);
  document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b===btn));
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===btn.dataset.page));
}));
$("prevMonth").addEventListener("click",()=>{selected=new Date(selected.getFullYear(),selected.getMonth()-1,1);loadMonth();render();});
$("nextMonth").addEventListener("click",()=>{selected=new Date(selected.getFullYear(),selected.getMonth()+1,1);loadMonth();render();});

/* ---------- Export JPG ---------- */
function setFont(ctx,size,bold){ctx.font=`${bold?"bold ":""}${size}px ${FONT}`;}
// Réduit la taille de police jusqu'à ce que le texte tienne dans la colonne
function fitText(ctx,text,maxW,size,bold,min){
  let s=size;setFont(ctx,s,bold);
  while(s>min&&ctx.measureText(text).width>maxW){s-=1;setFont(ctx,s,bold);}
  return s;
}
// Découpe un texte en lignes qui tiennent dans maxW (3 lignes maximum, puis « … »)
function wrapLines(ctx,text,maxW,maxLines){
  const out=[];let cur="";
  const tokens=String(text).trim().split(/\s+/).filter(Boolean);
  for(const tok of tokens){
    let t=tok;
    while(ctx.measureText(t).width>maxW){
      let n=t.length;while(n>1&&ctx.measureText(t.slice(0,n)).width>maxW)n--;
      if(cur){out.push(cur);cur="";}
      out.push(t.slice(0,n));t=t.slice(n);
    }
    const test=cur?cur+" "+t:t;
    if(ctx.measureText(test).width<=maxW)cur=test;
    else{if(cur)out.push(cur);cur=t;}
  }
  if(cur)out.push(cur);
  if(!out.length)out.push("");
  if(out.length>maxLines){
    out.length=maxLines;let last=out[maxLines-1];
    while(last.length>1&&ctx.measureText(last+"…").width>maxW)last=last.slice(0,-1);
    out[maxLines-1]=last+"…";
  }
  return out;
}
$("exportJpg").addEventListener("click",()=>{
  const rows=state.charges.filter(r=>r.fixed||String(r.detail||"").trim()||r.q!==""||r.pu!=="");
  const t=totals();
  let S=2;const W=1400,PAD=60,CELL=16,LH=30,ROWPAD=18;
  const NAVY="#0b2a43",BLUE="#145f94",GOLD="#c9a24a",INK="#16222e",MUTED="#6a7480",GRID="#8a8a8a",DARK="#111111",GREY="#f1f1f1";
  // Colonnes : N°, Détails, Qté, P.U., P.T., Total cumulé (total = 1280)
  const widths=[70,380,130,220,240,240];
  const cols=[];let x=PAD;widths.forEach(w=>{cols.push({x,w});x+=w;});
  const TW=W-2*PAD;
  const heads=["N°","Détails","Qté","P.U.","P.T.","Total cumulé"];

  // 1) Mesure : hauteur de chaque ligne selon le nombre de lignes de texte
  const m=document.createElement("canvas").getContext("2d");
  setFont(m,24,false);
  let cum=0;
  const data=rows.map((r,i)=>{
    const pt=chargePT(r);cum+=pt;
    const detailLines=wrapLines(m,r.detail||"",cols[1].w-2*CELL,3);
    return {
      n:String(i+1),detailLines,
      q:r.q===""?"":nf.format(numeric(r.q)),
      pu:r.fixed?"":plain(money(r.pu)),pt:plain(money(pt)),cum:plain(money(cum)),done:!!r.done,
      h:Math.max(detailLines.length*LH,LH)+2*ROWPAD
    };
  });
  const r=52,TX=PAD+2*r+30,HEAD_H=190,TITLE_Y=282,TABLE_Y=320,TH_H=66,FOOT_H=80;
  const bodyH=data.length?data.reduce((s,d)=>s+d.h,0):90;
  const tableH=TH_H+bodyH+FOOT_H;
  const H=TABLE_Y+tableH+70;
  // Échelle adaptée : une seule image, quelle que soit la longueur de la liste (limites mémoire du canvas)
  S=Math.max(.5,Math.min(2,Math.sqrt(16e6/(W*H)),30000/H));

  // 2) Dessin
  const canvas=document.createElement("canvas");
  canvas.width=Math.round(W*S);canvas.height=Math.round(H*S);
  const ctx=canvas.getContext("2d");
  ctx.scale(S,S);ctx.textBaseline="alphabetic";
  ctx.fillStyle="#f6f4ef";ctx.fillRect(0,0,W,H);

  // Bandeau
  const g=ctx.createLinearGradient(0,0,W,HEAD_H);g.addColorStop(0,NAVY);g.addColorStop(.55,"#123f63");g.addColorStop(1,BLUE);
  ctx.fillStyle=g;ctx.fillRect(0,0,W,HEAD_H);
  const rg=ctx.createRadialGradient(W-180,-20,0,W-180,-20,520);rg.addColorStop(0,"rgba(255,255,255,.20)");rg.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=rg;ctx.fillRect(0,0,W,HEAD_H);
    ctx.textAlign="left";ctx.fillStyle="#fff";setFont(ctx,50,true);
  // Le texte épouse la courbe du logo : plus la ligne est loin du centre, plus elle se rapproche du cercle
  const edge=(dy)=>Math.sqrt(Math.max(0,r*r-dy*dy)),LCX=PAD+r,GAP=18;
  ctx.fillText("Bien Gérer",LCX+edge(6)+GAP,86);
  // Logo BG (à gauche, à côté du titre)
  {const cx=PAD+r,cy=92;
   const lg=ctx.createRadialGradient(cx-r*.3,cy-r*.4,0,cx,cy,r*1.6);lg.addColorStop(0,"#2a6fa3");lg.addColorStop(1,NAVY);
   ctx.save();ctx.shadowColor="rgba(0,0,0,.4)";ctx.shadowBlur=18;ctx.shadowOffsetY=8;
   ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fillStyle=lg;ctx.fill();ctx.restore();
   ctx.lineWidth=4;ctx.strokeStyle=GOLD;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
   ctx.lineWidth=1.5;ctx.strokeStyle="rgba(201,162,74,.55)";ctx.beginPath();ctx.arc(cx,cy,r-9,0,Math.PI*2);ctx.stroke();
   setFont(ctx,46,true);const wB=ctx.measureText("B").width,wG=ctx.measureText("G").width,x0=cx-(wB+wG)/2;
   ctx.fillStyle="#fff";ctx.fillText("B",x0,cy+16);ctx.fillStyle="#e0bd6a";ctx.fillText("G",x0+wB,cy+16);}
  ctx.font=`italic 26px ${FONT}`;ctx.fillStyle="#e8d7a8";ctx.fillText("Mitantana tsara izay ananana",LCX+edge(19)+GAP,130);

  // Titre
  ctx.fillStyle=NAVY;setFont(ctx,40,true);
  ctx.fillText("Charges fixes — "+capital(monthNames[selected.getMonth()])+" "+selected.getFullYear(),PAD,TITLE_Y);
  ctx.textAlign="right";ctx.fillStyle=MUTED;ctx.font=`italic 22px ${FONT}`;
  ctx.fillText("Édité le "+new Date().toLocaleDateString("fr-FR"),W-PAD,TITLE_Y);
  ctx.textAlign="left";
  ctx.fillStyle=GOLD;ctx.fillRect(PAD,TITLE_Y+16,70,4);

  // Fond du tableau (blanc), en-tête et pied en gris neutre
  const bodyTop=TABLE_Y+TH_H,footTop=bodyTop+bodyH;
  ctx.save();ctx.shadowColor="rgba(11,42,67,.18)";ctx.shadowBlur=30;ctx.shadowOffsetY=10;
  ctx.fillStyle="#fff";ctx.fillRect(PAD,TABLE_Y,TW,tableH);ctx.restore();
  ctx.fillStyle=GREY;ctx.fillRect(PAD,TABLE_Y,TW,TH_H);ctx.fillRect(PAD,footTop,TW,FOOT_H);
  // Cellules P.T. sélectionnées (vert)
  {let gy=bodyTop;data.forEach(d=>{if(d.done){ctx.fillStyle="#bfe8cf";ctx.fillRect(cols[4].x,gy,cols[4].w,d.h);}gy+=d.h;});}

  // Quadrillage (bordures neutres)
  ctx.strokeStyle=GRID;ctx.lineWidth=1;ctx.beginPath();
  let ly=bodyTop;data.forEach(d=>{ly+=d.h;if(ly<footTop){ctx.moveTo(PAD,ly);ctx.lineTo(PAD+TW,ly);}});
  for(let c=1;c<6;c++){ctx.moveTo(cols[c].x,TABLE_Y);ctx.lineTo(cols[c].x,c===5?TABLE_Y+tableH:footTop);}
  ctx.stroke();
  ctx.strokeStyle=DARK;ctx.lineWidth=2;ctx.beginPath();
  ctx.moveTo(PAD,bodyTop);ctx.lineTo(PAD+TW,bodyTop);
  ctx.moveTo(PAD,footTop);ctx.lineTo(PAD+TW,footTop);ctx.stroke();
  ctx.strokeRect(PAD,TABLE_Y,TW,tableH);

  // En-têtes
  ctx.fillStyle=DARK;
  heads.forEach((h,i)=>{
    fitText(ctx,h,cols[i].w-2*CELL,22,true,14);
    ctx.textAlign=i===0?"center":"left";
    ctx.fillText(h,i===0?cols[0].x+cols[0].w/2:cols[i].x+CELL,TABLE_Y+42);
  });

  // Lignes
  if(!data.length){
    ctx.textAlign="left";ctx.fillStyle=MUTED;ctx.font=`italic 24px ${FONT}`;
    ctx.fillText("Aucune charge saisie pour ce mois.",cols[1].x+CELL,bodyTop+52);
  }
  let y=bodyTop;
  data.forEach(d=>{
    const base=y+ROWPAD+23;
    ctx.textAlign="center";ctx.fillStyle=MUTED;setFont(ctx,24,false);ctx.fillText(d.n,cols[0].x+cols[0].w/2,base);
    ctx.textAlign="left";ctx.fillStyle=INK;setFont(ctx,24,false);
    d.detailLines.forEach((ln,k)=>ctx.fillText(ln,cols[1].x+CELL,base+k*LH));
    [[d.q,2,false],[d.pu,3,false],[d.pt,4,true],[d.cum,5,true]].forEach(([txt,ci,bold])=>{
      fitText(ctx,txt,cols[ci].w-2*CELL,24,bold,14);
      ctx.fillStyle=(ci===4&&d.done)?"#0f5132":(bold?NAVY:INK);
      ctx.fillText(txt,cols[ci].x+CELL,base);
    });
    y+=d.h;
  });

  // Pied : total
  ctx.fillStyle=NAVY;setFont(ctx,28,true);ctx.textAlign="left";
  ctx.fillText("TOTAL DES CHARGES FIXES",cols[0].x+CELL,footTop+FOOT_H/2+10);
  const tot=plain(money(t.expenses));
  fitText(ctx,tot,cols[5].w-2*CELL,26,true,14);
  ctx.fillStyle=BLUE;ctx.fillText(tot,cols[5].x+CELL,footTop+FOOT_H/2+10);

  const fileName=`charges-fixes-${keyFor(selected)}.jpg`;
  const dataUrl=canvas.toDataURL("image/jpeg",.92);
  showExport(dataUrl,fileName);
});
/* Aperçu de l'image exportée : pincer pour zoomer, puis enregistrer */
function showExport(dataUrl,fileName){
  let ov=$("exportView");
  if(!ov){
    ov=document.createElement("div");ov.id="exportView";
    ov.innerHTML='<div class="ev-bar"><button type="button" class="ghost-btn" id="evClose">Fermer</button><button type="button" class="primary-btn" id="evSave">Enregistrer</button></div><div class="ev-scroll"><img id="evImg" alt="Export JPG"></div>';
    document.body.appendChild(ov);
    $("evClose").addEventListener("click",()=>{ov.classList.remove("open");});
  }
  $("evImg").src=dataUrl;
  $("evSave").onclick=()=>saveJpg(dataUrl,fileName);
  ov.classList.add("open");
}
function saveJpg(dataUrl,fileName){
  if(window.AndroidBridge&&typeof window.AndroidBridge.saveJpg==="function"){
    try{window.AndroidBridge.saveJpg(dataUrl.split(",")[1],fileName);return;}catch(e){}
  }
  const a=document.createElement("a");a.download=fileName;a.href=dataUrl;
  document.body.appendChild(a);a.click();a.remove();
}
// P.T. : un clic demande confirmation, puis colore la cellule en vert (ou retire la couleur)
const confirmModal=$("confirmModal");
let pendingIndex=null,pendingSelect=false,lastCell=null,pendingAction=null;
function paintCell(i){
  const td=document.querySelector(`[data-pt="${i}"]`);if(!td)return;
  const on=!!state.charges[i].done;
  td.classList.toggle("done",on);td.setAttribute("aria-pressed",String(on));
}
function openConfirm(i,cell,selecting){
  pendingAction=null;pendingIndex=i;lastCell=cell;pendingSelect=!!selecting;
  $("confirmTitle").textContent=selecting?"Efa voaloha marina ve io?":"mbola tsy voaloha marina ve io?";
  $("confirmText").textContent="";$("confirmText").hidden=true;
  $("confirmOk").textContent=selecting?"Oui, sélectionner":"Oui, désélectionner";
  confirmModal.hidden=false;$("confirmCancel").focus();
}
function closeConfirm(){
  confirmModal.hidden=true;pendingIndex=null;pendingAction=null;
  if(lastCell&&document.body.contains(lastCell))lastCell.focus();
}
function togglePT(cell){
  const i=Number(cell.dataset.pt);
  if(!state.charges[i])return;
  openConfirm(i,cell,!state.charges[i].done);
}
document.addEventListener("click",e=>{const c=e.target.closest("td.pt-cell");if(c)togglePT(c);});
document.addEventListener("keydown",e=>{
  if(e.target.matches&&e.target.matches("td.pt-cell")&&(e.key==="Enter"||e.key===" ")){e.preventDefault();togglePT(e.target);}
  if(e.key==="Escape"&&!confirmModal.hidden)closeConfirm();
});
$("confirmCancel").addEventListener("click",closeConfirm);
$("confirmOk").addEventListener("click",()=>{
  if(pendingAction){const f=pendingAction;pendingAction=null;f();closeConfirm();return;}
  if(pendingIndex!==null&&state.charges[pendingIndex]){state.charges[pendingIndex].done=pendingSelect;save();paintCell(pendingIndex);}
  closeConfirm();
});
confirmModal.addEventListener("click",e=>{if(e.target===confirmModal)closeConfirm();});

// Menu : un clic sur le logo BG affiche / masque les boutons
const menu=$("menu"),logoBtn=$("logoBtn");
function setMenu(open){menu.classList.toggle("open",open);logoBtn.setAttribute("aria-expanded",String(open));}
logoBtn.addEventListener("click",e=>{e.stopPropagation();setMenu(!menu.classList.contains("open"));});
document.addEventListener("click",e=>{if(!menu.contains(e.target))setMenu(false);});
document.addEventListener("keydown",e=>{if(e.key==="Escape")setMenu(false);});
loadMonth();render();

// Argent disponible : masqué par défaut ; l'afficher demande confirmation, le masquer non
const availableCard=$("availableCard");
function toggleAvailable(){
  if(availableVisible){availableVisible=false;updateSummary();return;}
  pendingIndex=null;lastCell=availableCard;
  pendingAction=()=>{availableVisible=true;updateSummary();};
  $("confirmTitle").textContent="Hijery anio marina ve ianao?";
  $("confirmText").textContent="";$("confirmText").hidden=true;
  $("confirmOk").textContent="Oui, afficher";
  confirmModal.hidden=false;$("confirmCancel").focus();
}
availableCard.addEventListener("click",toggleAvailable);
availableCard.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();toggleAvailable();}});
