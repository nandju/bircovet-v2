"use client";
import {useState} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import {clStaffDay,clFamilies} from "@/lib/dailyOps";
import type {Patient,Client} from "@/lib/types";

export function ClOwner({value,set}:{value?:Client["civility"];set:(x:Client["civility"])=>void}){
 return <label className="cr-form">Civilité<select value={value||""} onChange={e=>set(e.target.value as Client["civility"]||undefined)}><option value="">Non précisée</option><option value="M.">👨 Monsieur</option><option value="Mme">👩 Madame</option><option value="Mlle">👩 Mademoiselle</option></select></label>
}
export function ClHeight({value,set}:{value?:number;set:(x?:number)=>void}){
 return <label className="cr-form">Taille au garrot (cm)<input type="number" min="0.01" step="any" value={value??""} placeholder="Facultatif" onChange={e=>set(e.target.value?Number(e.target.value):undefined)}/></label>
}
export function clMaps(query:string){return /^https:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps|(?:www\.)?google\.com\/maps|maps\.google\.com\/)/i.test(query.trim())?query.trim():query.trim()?"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query.trim()):""}
export function ClMap({value,query,set}:{value?:string;query:string;set:(url:string,gps?:string)=>void}){
 const [state,tell]=useState(""),[point,pick]=useState("");
 const opening=value&&/^https:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps|(?:www\.)?google\.com\/maps|maps\.google\.com\/)/i.test(value)?value:clMaps(query)||"https://www.google.com/maps/";
 function locate(){
  if(!navigator.geolocation)return tell("Position indisponible. Collez un lien Maps.");
  tell("Recherche de la position…");
  navigator.geolocation.getCurrentPosition(({coords})=>{
   const gps=coords.latitude.toFixed(6)+", "+coords.longitude.toFixed(6);
   pick(gps);tell("Position trouvée · précision annoncée ± "+Math.round(coords.accuracy)+" m. Confirmez pour l’insérer.");
  },()=>tell("Position indisponible. Autorisez la localisation ou collez un lien Maps."),{timeout:15000,enableHighAccuracy:true});
 }
 function apply(){
  const match=point.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if(!match||Math.abs(Number(match[1]))>90||Math.abs(Number(match[2]))>180)return tell("Vérifiez la latitude et la longitude.");
  const gps=match[1]+", "+match[2];
  set(clMaps(gps),gps);tell("Position insérée. Enregistrez la fiche.");
 }
 return <details className="cr-panel cr-form" style={{gridColumn:"1/-1"}}><summary style={{cursor:"pointer"}}>Localisation · choisir une position</summary>
 <div className="cr-line"><button type="button" className="cr-chip" onClick={locate}>Ma position actuelle</button><a className="underline" href={opening} target="_blank" rel="noopener noreferrer">Google Maps ↗</a></div>
 <label>Latitude, longitude<input placeholder="5.3400, -4.0100" value={point} onChange={e=>{pick(e.target.value);tell("")}}/></label>
 <button className="cr-chip" type="button" onClick={apply}>Insérer cette position</button><small role="status">{state||"Ou choisissez un point dans Google Maps puis collez son lien dans le formulaire."}</small></details>
}
export function ClStaff({day}:{day:string}){
 const {db,user}=useDemo();
 const [live,toggle]=useState(false);
 if(user?.roleId!=="dg")return null;
 const saved=db.staffBriefs?.find(b=>b.day===day);
 const rows=saved&&!live?saved.rows:clStaffDay(db,day);
 return <section className="cr-panel"><div className="cr-line"><strong>Rapports individuels · tous établissements</strong>
 {saved&&<button type="button" className="cr-chip" onClick={()=>toggle(!live)}>{live?"Voir le relevé envoyé":"Voir les mises à jour"}</button>}</div>
 <p>{saved&&!live?"Relevé envoyé au DG le "+saved.at.slice(0,10).split("-").reverse().join("/")+" à "+saved.at.slice(11,16)+" UTC":"Aperçu recalculé avec les données disponibles"}</p>
 {rows.map(r=><details key={r.id} style={{padding:"10px 0",borderTop:"1px solid #8884"}}><summary style={{cursor:"pointer"}}><strong>{r.name}</strong> · {r.summary}</summary>
 <div style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",lineHeight:1.65}}>{r.text}</div></details>)}</section>
}
export function ClProducts({period}:{period:{from:string;to:string;establishmentId?:string}}){
 const {db}=useDemo();
 const groups=clFamilies(db,period.from,period.to,period.establishmentId);
 return <section className="cr-panel lg:col-span-2"><strong>Produits sortis par famille</strong><p>Hors transferts · quantités en unités de stock</p>
 {groups.length===0&&<small>Aucune sortie sur cette période.</small>}
 {groups.map(g=><details key={g.family} style={{padding:"8px 0"}}><summary style={{cursor:"pointer"}}>{g.family} ({g.rows.length})</summary>{g.rows.map((r,i)=><div className="cr-line" key={i}><span>{r.name}</span><strong>{Number(r.qty.toFixed(4))} {r.unit}</strong></div>)}</details>)}</section>
}
export function ClPatient({p}:{p:Patient}){
 const {db,today,user}=useDemo();
 const date=(s:string)=>s.slice(0,10).split("-").reverse().join("/");
 const recent=<T extends {date:string},>(items:T[])=>[...items].sort((a,b)=>b.date.localeCompare(a.date));
 const heat=recent(p.heats||[]),notes=recent(p.notes),vacc=recent(p.vaccinations);
 const due=new Map<string,string>();
 const seen=new Set<string>();
 for(const v of vacc){
  const key=v.name.trim().toLowerCase();
  if(!seen.has(key)&&v.nextDue)due.set(v.nextDue+" · "+v.name,v.nextDue);
  seen.add(key);
 }
 for(const plan of db.prophylaxisPlans||[])if(plan.patientId===p.id&&plan.status==="en_cours")for(const step of plan.steps)if(step.status==="a_faire")due.set(step.dueDate.slice(0,10)+" · "+step.label,step.dueDate.slice(0,10));
 for(const e of db.agendaEvents||[])if(e.patientId===p.id&&e.start.slice(0,10)>=today&&user&&(e.ownerId===user.id||e.participantIds?.includes(user.id)||e.visibility==="equipe"||e.visibility==="roles"&&e.roles?.includes(user.roleId)||e.visibility==="personnes"&&e.userIds?.includes(user.id)))due.set(e.start.slice(0,10)+" · "+e.title,e.start.slice(0,10));
 for(const a of db.appointments)if(a.patientId===p.id&&a.start.slice(0,10)>=today&&["planifie","confirme"].includes(a.status))due.set(a.start.slice(0,10)+" · "+a.reason,a.start.slice(0,10));
 const rows:[string,string[]][]=[
 ["Rappels et rendez-vous",[...due].sort(([a],[b])=>a.localeCompare(b)).map(([k,d])=>(d<today?"À vérifier · ":"")+date(d)+k.slice(10))],
 ["Vaccinations",vacc.map(v=>date(v.date)+" · "+v.name+(v.lotRef?" · lot "+v.lotRef:""))],
 ["Notes cliniques",notes.map(n=>date(n.date)+" · "+n.text)],
 ["Chaleurs",heat.map(h=>[date(h.date),h.endDate&&"fin "+date(h.endDate),h.signs.join(", "),h.pregnancy?.result,h.note].filter(Boolean).join(" · "))]
 ];
 return <section className="cr-panel"><strong>Aperçu du dossier{p.withersCm?" · "+p.withersCm+" cm au garrot":""}</strong>
 {rows.filter(([k,l])=>k!=="Chaleurs"||l.length||p.sex.startsWith("femelle")).map(([label,items])=><details key={label} style={{padding:"7px 0",overflowWrap:"anywhere"}}><summary style={{cursor:"pointer"}}><b>{label} ({items.length})</b> · {items.length?items[0]!.slice(0,90)+(items[0]!.length>90?"…":""):"Aucun élément"}</summary>{items.map((x,i)=><p key={i} style={{whiteSpace:"pre-wrap",margin:"6px 0"}}>{x}</p>)}</details>)}</section>
}
