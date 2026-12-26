"use client";
import {BodyPlate,BodyTop} from "@/components/common/BodyPlate";
import {PLATE_SIGNS,plateFor} from "@/lib/bodyPlates";
import {type Condition,necScales,necText,necLabel,necProfile,necError} from "@/lib/condition";

export function ConditionField({species,kg,previous,value,legacy,count,change}:{species:string;kg?:number;previous?:number;value?:Condition;legacy?:number;count?:number;change:(v:Condition|undefined,bcs?:number)=>void}){
 const profile=necProfile(species),group=count!==undefined;
 const initial:Condition={species,scale:profile,scores:profile==="pet"&&legacy&&Number.isFinite(legacy)?[legacy]:[]};
 const c=value?.species===species?value:initial;
 const scale=necScales[c.scale as keyof typeof necScales]||necScales.free;
 const edit=(patch:Partial<Condition>)=>{
   const next={...c,...patch};
   change(next,next.scale==="pet"?next.scores[0]:undefined);
 };
 const plate=plateFor(species);
 const ranges:Record<string,string[]>={
   pet:["1–2","3","4–5","6–7","8–9"],horse:["0–1","1,5–2","2,5–3,5","4–4,5","5"],
   dairy:["1–1,5","1,75–2","2,25–3,75","4–4,25","4,5–5"],
   pig:["1–1,5","2","2,5–3,5","4","4,5–5"],rabbit:["1","2","3","4","5"]
 };
 ranges.sheep=ranges.pig;
 if(plate==="chevre")ranges.five=ranges.pig;
 const bands=plate&&c.scale===profile?ranges[c.scale]:undefined;
 const marks=bands?c.scale==="pet"?[1,3,4,6,8]:c.scale==="horse"?[0,1.5,2.5,4,5]:c.scale==="rabbit"?[1,2,3,4,5]:[1,c.scale==="dairy"?1.75:2,c.scale==="dairy"?2.25:2.5,4,4.5]:[];
 const error=necError(c,species,count);
 const diff=previous&&kg&&kg>0&&previous>0?(kg-previous)*100/previous:undefined;
 const options=[...new Set([profile,"five","zero","nine","free"])] as (keyof typeof necScales)[];
 const scores=Array.from({length:(scale.max-scale.min)/scale.step+1},(_,i)=>scale.min+i*scale.step);
 return <details className="cr-panel cr-form" style={{gridColumn:"1/-1",minWidth:0}}>
  <summary style={{cursor:"pointer"}}>État corporel · {species||"Espèce à préciser"} · {value||c.scores.length?necText(c,kg):"Évaluer la NEC"}{diff!=null?" · "+(diff>=0?"+":"")+diff.toFixed(1)+" % depuis la pesée précédente":""}</summary>
  <p>{group?"Poids moyen de l’échantillon":"Poids recueilli"} · {kg&&kg>0?Number(kg.toFixed(3))+" kg":"non renseigné"}. Le poids seul ne détermine pas la NEC.</p>
  <label>Grille d’examen<select value={c.scale} onChange={e=>edit({scale:e.target.value,scores:[],assessment:""})}>{options.map(k=><option key={k} value={k}>{necScales[k].title}</option>)}</select></label>
  <p>{scale.hint}</p>
  {bands&&plate&&<div className="nec-plates">
    <p>Repères de silhouette · de profil et vue de dessus</p>
    <div className="nec-row" tabIndex={0} role="group" aria-label={"Silhouettes "+species}>
    {bands.map((label,i)=>{
      const active=c.scores.some(x=>x>=marks[i]&&x<(marks[i+1]??Infinity));
      return <div key={i} className="nec-card" data-active={active}>
        <strong>{label}</strong>
        <BodyPlate species={plate} level={i}/>
        <BodyTop species={plate} level={i}/>
        <b>{active?"✓ ":""}{c.scale==="five"?["Très maigre","Maigre","Intermédiaire","Gras","Très gras"][i]:necLabel(c.scale,marks[i])}</b>
        {["chien","chat","lapin"].includes(plate)&&<small>{PLATE_SIGNS[i].join(". ")}.</small>}
      </div>
    })}</div>
    <small>Dessins Cliva, indicatifs. La note se confirme à la palpation, avec les repères de la grille choisie.</small>
  </div>}
  {scale.max>0&&<><p>{group?"Une pression par sujet observé. Les résultats concernent seulement les sujets notés.":"Choisissez la note après observation et palpation."}</p>
    <div>{scores.map(x=><button key={x} type="button" className="cr-chip" aria-pressed={c.scores.includes(x)} disabled={group&&c.scores.length>=count} title={necLabel(c.scale,x)} onClick={()=>edit({scores:group?[...c.scores,x]:[x]})}>{String(x).replace(".",",")}{group&&c.scores.includes(x)?" × "+c.scores.filter(a=>a===x).length:""}</button>)}</div>
    {c.scores.length>0&&<button className="cr-chip" type="button" onClick={()=>edit({scores:c.scores.slice(0,-1)})}>Retirer la dernière note</button>}</>}
  <div className="cr-grid">{(["low","high"] as const).map(k=><label key={k}>{k==="low"?"Poids bas de référence":"Poids haut de référence"} (kg)<input type="number" step="any" min="0" value={c[k]??""} onChange={e=>edit({[k]:e.target.value?+e.target.value:undefined})}/></label>)}</div>
  <label>Référence et contexte<input placeholder="Race, âge, stade physiologique, grille locale…" value={c.reference||""} onChange={e=>edit({reference:e.target.value})}/></label>
  <label>Conclusion du praticien<select value={c.assessment||""} onChange={e=>edit({assessment:e.target.value})}><option value="">À préciser</option>{["Maigre","État satisfaisant","Surpoids","Obésité","Groupe hétérogène","Non interprétable"].map(x=><option key={x}>{x}</option>)}</select></label>
  <label>Observation et palpation<textarea rows={2} value={c.note||""} onChange={e=>edit({note:e.target.value})}/></label>
  <p className="cr-summary" aria-live="polite">{error||necText(c,kg)}</p>
  <button type="button" className="cr-chip" onClick={()=>change(undefined,undefined)}>Effacer cette évaluation</button>
 </details>
}
