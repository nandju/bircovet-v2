"use client";
import {useState} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import {bdCards,bdPeriod,type BdPoint} from "@/lib/bandStandards";
import {birdStart,birdPoint,birdPreset,birdFactor,type BirdProfile,bdShots,bdValid,bdBases,bdAmount,bdCheck,bdLedger,bdRound,type BandDose} from "@/lib/bandDose";
import type {ProphyProduct,ProphyPlanStep,ProphyStepTemplate,ProphylaxisPlan,FeedLog} from "@/lib/types";

export function BdText({label,value,set}:{label:string;value:string;set:(s:string)=>void}){
 function fit(el:HTMLTextAreaElement|null){if(el){el.style.height="auto";el.style.height=(el.scrollHeight+6)+"px"}}
 return <textarea className="w-full rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90" style={{minWidth:label==="Action"?235:145,resize:"both",lineHeight:1.45,minHeight:42}} aria-label={label} placeholder={label} rows={2} ref={fit} onFocus={e=>fit(e.currentTarget)} value={value} onChange={e=>{fit(e.target);set(e.target.value)}}/>
}
export function bdFeed(log:FeedLog):BdPoint{
 return [0,log.avgWeightKg?1000*log.avgWeightKg:null,log.headcount&&log.feedKg!=null?1000*log.feedKg/log.headcount:null,log.headcount&&log.waterL!=null?1000*log.waterL/log.headcount:null];
}
export function BdLibrary({logs=[],count=1,choose,index}:{logs?:FeedLog[];count?:number;choose?:(r:BdPoint,label:string,days?:number)=>void;index?:number}){
 const [sel,pick]=useState(0),[search,filter]=useState("");
 const cards=bdCards.filter(c=>(c.species+" "+c.name).toLowerCase().includes(search.toLowerCase().trim()));
 const c=cards[sel]||cards[0];
 const [totals,change]=useState(false);
 const [start,begin]=useState(""),[stop,finish]=useState(""),[ratio,waterRatio]=useState("");
 const avg=c&&bdPeriod(c,Number(start),Number(stop));
 if(avg&&avg[3]==null&&avg[2]&&+ratio>0&&Number.isFinite(+ratio))avg[3]=avg[2]*Number(ratio);
 const measured=logs.filter(x=>x.headcount&&x.waterL&&x.feedKg).sort((a,b)=>b.date.localeCompare(a.date))[0];
 const zone="J"+start+"–J"+stop;
 function row(r:BdPoint,name:string,key:string,origin:string){
  return <tr key={key}><td>{name}</td>{r.slice(1).map((x,i)=><td key={i} style={{textAlign:"right",padding:6}}>{x==null?"—":Number((x*(totals&&i?count/1000:1)).toFixed(3)).toLocaleString("fr-FR")}</td>)}{choose&&<td><button type="button" className="cr-chip" disabled={!index||!r[index]} onClick={()=>choose(r,origin)}>Utiliser</button></td>}</tr>
 }
 return <details className="cr-panel cr-form" style={{gridColumn:"1/-1",minWidth:0}}>
 <summary style={{cursor:"pointer"}}>Fiches techniques · poids, aliment et eau ({bdCards.length})</summary>
 <div className="cr-grid"><label>Espèce ou souche<input placeholder="Volaille, porc, lapin…" value={search} onChange={e=>{filter(e.target.value);pick(0)}}/></label><label>Référence<select value={sel} onChange={e=>pick(+e.target.value)}>{cards.map((x,i)=><option key={x.name} value={i}>{x.species} · {x.name}</option>)}</select></label></div>
 {c?<><p>{c.note} <a className="underline" href={c.ref} rel="noopener noreferrer" target="_blank">Source ↗</a></p>
 {count>1&&<button className="cr-chip" type="button" onClick={()=>change(!totals)}>{totals?"Par sujet":"Voir pour "+count+" sujets"}</button>}
 <div style={{overflowX:"auto"}}><table className="w-full text-sm"><thead><tr><th>{c.axis||"Âge (j)"}</th><th>Poids (g)</th><th>Aliment ({totals?"kg":"g"}/j)</th><th>Eau ({totals?"L":"ml"}/j)</th>{choose&&<th>Base</th>}</tr></thead>
 <tbody>{c.rows.map(r=>row(r,String(r[0]),String(r[0]),c.name+" · "+(c.axis||"âge en jours")+" "+r[0]))}
 {logs.length>0&&<tr><th colSpan={5}>Derniers relevés de la bande · {totals?"ramenés à "+count+" sujets":"par sujet"}</th></tr>}
 {[...logs].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8).map(l=>row(bdFeed(l),l.date,l.id,"Relevé du "+l.date))}
 </tbody></table></div>
 {!c.axis&&c.rows.length>1&&<details><summary style={{cursor:"pointer"}}>Estimer une période pour {count} sujet(s)</summary>
 <div className="cr-grid"><label>Âge initial (jours)<input type="number" value={start} min={1} onChange={e=>begin(e.target.value)}/></label>
 <label>Âge final inclus (jours)<input type="number" value={stop} min={1} onChange={e=>finish(e.target.value)}/></label>
 <label>Si eau absente · litres par kg d’aliment<input type="number" value={ratio} step="any" min={0} onChange={e=>waterRatio(e.target.value)}/></label></div>
 {measured&&<button className="cr-chip" type="button" onClick={()=>waterRatio(String(bdRound(measured.waterL!/measured.feedKg!)))}>Reprendre le ratio mesuré le {measured.date}</button>}
 {avg&&avg.slice(1).some(x=>x!=null)?<p>{zone} · {avg[0]} j · {avg[1]!=null?"Poids moyen estimé "+Math.round(avg[1])+" g · ":""}{avg[2]!=null?"Aliment "+Number((avg[2]*avg[0]*count/1000).toFixed(3))+" kg · ":""}{avg[3]!=null?"Eau "+Number((avg[3]*avg[0]*count/1000).toFixed(3))+" L":"Eau non estimée"}</p>:<p>Saisissez une période comprise dans les repères publiés.</p>}
 {avg&&index&&avg[index]&&choose?<button className="cr-chip" type="button" onClick={()=>choose(avg,c.name+" · estimation "+zone+(ratio?" · ratio saisi "+ratio:""),avg[0])}>Reprendre la moyenne et la durée</button>:null}
 <small>Interpolation linéaire entre repères à effectif constant. Pour une variation de dose ou des pertes, découpez la période. Vérifiez les relevés avant usage.</small></details>}
 {logs.length>0&&<p>Somme des relevés saisis · {logs.length} relevé(s) · {logs.some(x=>x.feedKg!=null)?bdRound(logs.reduce((a,x)=>a+(x.feedKg||0),0))+" kg d’aliment":"aliment non renseigné"} · {logs.some(x=>x.waterL!=null)?bdRound(logs.reduce((a,x)=>a+(x.waterL||0),0))+" L d’eau":"eau non renseignée"} · {logs.reduce((a,x)=>a+(x.morts||0),0)} mort(s) signalé(s)</p>}
 <small>— Donnée non fournie. Repères indicatifs à adapter à la souche, à l’âge et au climat. Aucun dosage n’est déduit automatiquement.</small></>:<p>Aucune fiche correspondante. Saisissez vos relevés dans le suivi.</p>}
 </details>
}
export function BdEdit({line,count,set,plan}:{line:ProphyProduct;count:number;set:(l:Partial<ProphyProduct>)=>void;plan?:ProphylaxisPlan}){
 const {db,can}=useDemo();
 const p=db.products.find(x=>x.id===line.productId),cu=p?.clinicUse,d=line.measure;
 const logs=plan?.lotId?(db.feedLogs||[]).filter(x=>x.lotId===plan.lotId&&x.farmId===plan.farmId):[];
 const last=[...logs].sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(line.role!=="principal")return null;
 if(!d)return <button className="cr-chip" style={{gridColumn:"1/-1"}} type="button" onClick={()=>set({basis:"forfait",qty:1,measure:{unit:cu?.unit||"ml",capacity:cu?.perStockUnit||0,mode:"water",rate:0,days:1,life:cu?.inUseDays}})}>Calculer par dose · contenance et consommation</button>
 const update=(patch:Partial<BandDose>)=>set({measure:{...d,...patch}});
 const n=d.heads||count;
 const axis=d.mode==="weight"?1:d.mode==="feed"?2:d.mode==="water"?3:0;
 const field=(k:"rate"|"capacity"|"factor"|"heads"|"days"|"life"|"ratio"|"buy",label:string,hint="")=><label>{label}<input type="number" step="any" min={0} placeholder={hint} value={d[k]??""} onChange={e=>update({[k]:e.target.value===""?undefined:Number(e.target.value),...(k==="factor"?{source:undefined,auto:false}:{})})}/></label>;
 const amount=bdValid(d)?bdAmount(d,count):0;
 return <div className="cr-panel cr-form" style={{gridColumn:"1/-1",minWidth:0}}>
 <div className="cr-line"><strong>{line.name||"Produit"} · calcul par dose</strong><button className="cr-chip" type="button" onClick={()=>set({measure:undefined})}>Revenir aux unités entières</button></div>
 <div className="cr-grid">
 <label>Unité du produit<select value={d.unit} onChange={e=>update({unit:e.target.value,rate:0,capacity:0,ratio:undefined})}>{[...new Set(["ml","L","mg","g","kg","dose",cu?.unit||"ml",d.unit])].map(u=><option key={u}>{u}</option>)}</select></label>
 {field("capacity","Contenance par unité de stock ("+d.unit+")")}
 <label>Mode<select value={d.mode} onChange={e=>update({mode:e.target.value as BandDose["mode"],factor:undefined,rate:0,source:undefined,auto:false,shot:undefined})}>{Object.entries(bdBases).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 {field("rate","Dose ("+(d.ratio?"mg de principe actif":d.unit)+") "+bdBases[d.mode])}
 {axis>0&&field("factor",axis===1?"Poids moyen (kg)":axis===2?"Aliment (g/sujet/j)":"Eau (ml/sujet/j)")}
 {d.mode==="group"&&field("factor","Nombre de sujets par groupe")}
 {field("heads","Effectif présent · vide = bande",String(count))}
 {field("days","Durée (jours à dose constante)")}
 {field("life","Utilisation après ouverture (jours)","Selon la notice")}
 {d.mode==="weight"&&["ml","l","g","kg"].includes(d.unit.toLowerCase())&&field("ratio","Si dose en mg/kg · concentration (mg/"+d.unit+")","Vide si dose en "+d.unit+"/kg")}
 {can("finances")&&field("buy","Achat par contenant (F)",String(p?.purchasePrice??""))}
 </div>
 {axis>0&&!d.auto&&<button type="button" className="cr-chip" onClick={()=>update({factor:undefined,auto:true,source:undefined})}>Reprendre la courbe volaille</button>}
 {["weight","head","group"].includes(d.mode)&&<div className="cr-grid"><label>Facturation<select value={d.shot==null?"volume":"shot"} onChange={e=>update({shot:e.target.value==="shot"?(cu?.pricing==="injection"?cu.defaultPrice:0):undefined})}><option value="volume">Au prorata du produit</option><option value="shot">Prix fixe par injection</option></select></label>
 {d.shot!=null&&<><label>F CFA par injection<input type="number" min={0} step={1} value={d.shot||""} placeholder="0" onChange={e=>update({shot:Number(e.target.value)})}/></label><div>{[2000,3000,4000].map(x=><button className="cr-chip" type="button" key={x} onClick={()=>update({shot:x})}>{x} F</button>)}</div>
 <p>1 injection par sujet et par jour · {bdShots(d,count)} × {d.shot} F = {(bdShots(d,count)*d.shot).toLocaleString("fr-FR")} F, quel que soit le volume.</p></>}</div>}
 {last?.headcount&&<button type="button" className="cr-chip" onClick={()=>update({heads:last.headcount})}>Reprendre l’effectif du {last.date} · {last.headcount}</button>}
 {axis>0&&<BdLibrary count={n} logs={logs} index={axis} choose={(r,source,days)=>update({auto:false,factor:bdRound(r[axis]!/(axis===1?1000:1)),source,...(days?{days}:{})})}/>}
 {d.source&&<small>{d.source}</small>}
 <p aria-live="polite">{amount>0?(d.mode==="water"?bdRound(n*d.factor!*d.days/1000)+" L d’eau · ":d.mode==="feed"?bdRound(n*d.factor!*d.days/1000)+" kg d’aliment · ":"")+amount+" "+d.unit+" pour "+n+" sujets sur "+d.days+" j":"Complétez les valeurs positives."}</p>
 <small>Quantité par jour. Ajoutez une action à chaque changement de dose ou d’effectif. Vérifiez les unités, la notice et la conservation. Le tarif fixe remplace le prix au prorata.</small></div>
}
export function BdSummary({steps,count,live=false}:{steps:ProphyStepTemplate[];count:number;live?:boolean}){
 const {db,establishment,today,can}=useDemo();
 const groups=bdLedger(db,steps,count,establishment?.id||"",today,live);
 if(!groups.length)return null;
 const money=(x:number)=>x.toLocaleString("fr-FR",{maximumFractionDigits:2})+" F";
 const finance=can("finances");
 return <section className="cr-panel" style={{gridColumn:"1/-1"}}><strong>Bilan des produits dosés</strong>
 {finance&&groups.every(g=>g.buy!=null)&&<p>Budget des produits dosés {live?"à acheter":"à prévoir"} · {money(groups.reduce((s,g)=>s+(live?g.order:g.packs)*g.buy!,0))} · Coût au prorata · {money(groups.reduce((s,g)=>s+(g.used+g.planned)*g.buy!/g.cap,0))}</p>}
 {groups.map((g,i)=>{
 const q=bdRound(g.planned+g.used);
 return <details key={i} open><summary style={{cursor:"pointer"}}>{g.name} · {q} {g.unit} · {g.packs} contenant(s) à prévoir de {g.cap} {g.unit}</summary>
 <p>Déjà réalisé · {bdRound(g.used)} {g.unit} · Prévu · {bdRound(g.planned)} {g.unit} · Entamé disponible · {bdRound(g.opened)} {g.unit}</p>
 {!g.life&&<small>Simulation sous réserve de conservation. Renseignez la durée indiquée par le fabricant avant de confirmer la réutilisation.</small>}
 {g.timeline.map((x,j)=><p key={j}>{x}</p>)}
 {live&&<p>Contenants pleins mobilisables · {g.available} · À acheter · {g.order}{finance&&g.buy!=null?" · "+money(g.order*g.buy):""}</p>}
 {g.loss>0&&<p>Reliquat hors délai avant réutilisation · {bdRound(g.loss)} {g.unit}</p>}
 {(!g.volume||g.sale!=null)&&<p>{g.shots?g.shots+" injection(s)"+(g.volume?" et vente au prorata":""):"Vente au prorata"} · {money(g.revenue)} · {money(g.revenue/count)} par sujet initial</p>}
 {finance&&(g.buy!=null?<p>Budget des contenants à prévoir · {money(g.packs*g.buy)} · Coût consommé sur le programme · {money(q*g.buy/g.cap)} · {money(q*g.buy/g.cap/count)} par sujet initial · Reliquat valorisé {money(g.balance*g.buy/g.cap)}{(!g.volume||g.sale!=null)?" · Marge brute avant pertes "+money(g.revenue-q*g.buy/g.cap):""}</p>:<p>Prix d’achat à renseigner</p>)}
 </details>})}
 <small>Prévision sans réservation. Le stock mobilisable est vérifié dans les programmes appliqués. Les utilisations sur plusieurs jours sont préparées au début de l’action. Aucune sortie avant confirmation.</small></section>
}
export function bdSubmit(step:ProphyPlanStep,count:number,form:Record<string,string|boolean>){
 return {bandStock:form.bandStock===true,bandUses:(step.products||[]).filter(l=>l.measure&&l.role==="principal").map(l=>({id:l.id,shots:l.measure?.shot!=null?Number(form["shots:"+l.id]??bdShots(l.measure,count)):undefined,amount:Number(form["used:"+l.id]??bdAmount(l.measure!,count))}))};
}
export function BdDone({step,count,form,set}:{step:ProphyPlanStep;count:number;form:Record<string,string|boolean>;set:(k:string)=>(v:string|boolean)=>void}){
 const {db,establishment}=useDemo();
 const items=(step.products||[]).filter(l=>l.measure&&l.role==="principal");
 if(!items.length)return null;
 const problem=items.map(l=>bdCheck(db,l.productId,l.measure!,establishment?.id||"",String(form.date))).find(Boolean);
 return <div className="cr-panel cr-form" style={{gridColumn:"1/-1"}}><strong>Prélèvement réel · vérifier avant de valider</strong>
 {items.filter(l=>l.measure?.shot!=null).map(l=><label key={l.id}>{l.name} · injections réalisées à {l.measure!.shot} F<input type="number" min={1} value={String(form["shots:"+l.id]??bdShots(l.measure!,count))} onChange={e=>set("shots:"+l.id)(e.target.value)}/></label>)}
 {items.map(l=><label key={l.id}>{l.name} ({l.measure!.unit})<input type="number" min={0} step="any" value={String(form["used:"+l.id]??bdAmount(l.measure!,count))} onChange={e=>set("used:"+l.id)(e.target.value)}/></label>)}
 <label><input type="checkbox" disabled={!!problem} checked={form.bandStock===true} onChange={e=>set("bandStock")(e.target.checked)}/> Prélever les produits dosés sur le stock du poste et conserver les reliquats utilisables</label>
 <small>{problem||"Entamés compatibles en priorité. Confirmez la réutilisation selon la notice et la biosécurité. Laissez décoché si déjà prélevé ou fourni par l’éleveur."}</small></div>
}

export function BdBird({profile:p,steps,count,change,start}:{profile?:BirdProfile;steps:ProphyStepTemplate[];count:number;change?:(p:BirdProfile)=>void;start?:string}){
 const [open,toggle]=useState(false);
 if(!p||!change&&p.kind==="manual")return null;
 const field=(key:"period"|"feed"|"age"|"water",label:string)=><label>{label}<input type="number" step={key==="age"||key==="period"?1:"any"} min={0} value={p[key]||""} onChange={e=>change?.({...p,[key]:Number(e.target.value)})}/></label>;
 const actions=steps.flatMap(s=>(s as ProphyPlanStep).status==="annule"?[]:(s.products||[]).flatMap(l=>l.role==="principal"&&l.measure?[{name:l.name,d:l.measure,off:birdStart(s,steps,start)}]:[]));
 const days=Math.max(p.period,...actions.map(a=>a.off+(a.d.days||1)));
 const rows=Array.from({length:Math.min(days,730)},(_,i)=>birdPoint(p,i));
 const fmt=(x:number)=>x.toLocaleString("fr-FR",{maximumFractionDigits:5});
 const layer=p.kind==="layer";
 const valid=rows.filter(Boolean).length;
 return <section className="cr-panel cr-form" style={{gridColumn:"1/-1",minWidth:0}}>
 {change&&<label>Estimation sans souche<select value={p.kind} onChange={e=>change(birdPreset(e.target.value))}><option value="manual">Saisie manuelle</option><option value="layer">Pondeuse</option><option value="broiler">Poulet de chair</option></select></label>}
 {p.kind!=="manual"&&<>
 {change&&<div className="cr-grid">{field("age","Âge au départ (J1 = premier jour)")}{field("period","Durée à afficher (jours, max. 730)")}{field("water","Eau (L/kg d’aliment)")}{field("feed","Aliment (% du repère)")}</div>}
 <strong>{layer?"Pondeuse":"Poulet de chair"} · {count} sujet(s) · {valid} jours estimés</strong>
 <p>{fmt(rows.reduce((s,r)=>s+(r?.feed||0),0)*count/1000)} kg d’aliment · {fmt(rows.reduce((s,r)=>s+(r?.water||0),0)*count/1000)} L d’eau</p>
 {(valid!==days||actions.some(a=>a.off<0))&&<p role="alert">Prévision partielle. Hors courbe ou période, compléter manuellement.</p>}
 <details onToggle={e=>toggle(e.currentTarget.open)}><summary style={{cursor:"pointer"}}>Prévision jour par jour · eau, aliment et produits</summary>
 {open&&<div style={{overflow:"auto",maxHeight:330}}><table className="w-full text-sm"><thead><tr><th>Âge</th><th>Poids/sujet (g)</th><th>Aliment (kg)</th><th>Eau (L)</th><th>Produits prévus</th></tr></thead><tbody>
 {rows.map((r,i)=><tr key={i}><td>J{p.age+i} {start&&Number.isFinite(Date.parse(start))?new Date(Date.parse(start)+86400000*i).toLocaleDateString("fr-FR",{timeZone:"UTC"}):""}</td><td>{r?.weight?fmt(r.weight*1000):"—"}</td><td>{r?fmt(r.feed*count/1000):"—"}</td><td>{r?fmt(r.water*count/1000):"—"}</td><td>{actions.filter(a=>i>=a.off&&i<a.off+a.d.days).map(({d,name},j)=>{
 const daily={...d,days:1,factor:d.auto?birdFactor(p,i,d.mode):d.factor};
 return <div key={j}>{name} · {bdValid(daily)?fmt(bdAmount(daily,count))+" "+d.unit:"À compléter"}</div>
 })}</td></tr>)}</tbody></table></div>}
 <small>Effectif constant. Les lignes calculées par dose reprennent uniquement le taux saisi. Vérifiez l’âge, la notice et les consommations réelles, surtout par forte chaleur. Les corrections manuelles des produits restent prioritaires.</small>
 <p>{layer?<>Repères hebdomadaires <a className="underline" target="_blank" rel="noreferrer" href="https://lohmann-breeders.com/media/2020/07/ManagementGuideLBClassicCage-EN.pdf#page=15">Lohmann Brown Classic</a> puis hypothèse de <a className="underline" target="_blank" rel="noreferrer" href="https://lohmann-breeders.com/media/strains/cage/management/LOHMANN-Brown-Classic-Cage.pdf#page=22">95 à 115 g/j</a> de S20 à S26 puis 115 g. <a className="underline" target="_blank" rel="noreferrer" href="https://lohmann-breeders.com/media/2020/07/ManagementGuideBrownLiteNorthAmerica.pdf#page=29">Eau · Brown Lite</a> par défaut 1,9 L/kg.</>:<>Interpolation J1–56 · <a className="underline" target="_blank" rel="noreferrer" href="https://ar.aviagen.com/assets/Tech_Center/Ross_Broiler/RossxRoss308-BroilerPerformanceObjectives2022-EN.pdf#page=4">Ross 308 (2022)</a> · <a className="underline" target="_blank" rel="noreferrer" href="https://aviagen.com/assets/Tech_Center/Broiler_Breeder_Tech_Articles/English/AviagenBrief-WaterUtilizationInBroilers-EN.pdf#page=6">Eau</a> par défaut 1,7 L/kg à 21 °C.</>}</p>
 </details></>}
 </section>
}
