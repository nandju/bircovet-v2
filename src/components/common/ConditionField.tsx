"use client";
import {useState} from "react";
import {necVisuals} from "@/lib/conditionVisuals";
import {type Condition,necScales,necText,necLabel,necProfile,necError} from "@/lib/condition";

export function ConditionField({species,kg,previous,value,legacy,count,change}:{species:string;kg?:number;previous?:number;value?:Condition;legacy?:number;count?:number;change:(v:Condition|undefined,bcs?:number)=>void}){
 const [picture,show]=useState("");
 const profile=necProfile(species),group=count!==undefined;
 const initial:Condition={species,scale:profile,scores:profile==="pet"&&legacy&&Number.isFinite(legacy)?[legacy]:[]};
 const c=value?.species===species?value:initial;
 const scale=necScales[c.scale as keyof typeof necScales]||necScales.free;
 const edit=(patch:Partial<Condition>)=>{
   const next={...c,...patch};
   change(next,next.scale==="pet"?next.scores[0]:undefined);
 };
 const images:Record<string,string>=profile==="pet"?(/chat|f[eé]lin/i.test(species)?{"cat-1":"Chat"}:{"dog-1":"< 4 kg","dog-2":"< 10 kg","dog-3":"11–25 kg","dog-4":"26–45 kg","dog-5":"> 45 kg"}):profile==="horse"?{horse:"Cheval · IFCE",neck:"Chignon seul, hors NEC",measures:"Mensurations"}:profile==="dairy"?{dairy:"Bovin",measures:"Mensurations"}:profile==="pig"?{pig:"Porc",sow:"Truie"}:{};
 const cat=/chat|f[eé]lin/i.test(species);
 const ranges:Record<string,string[]>={
   pet:["1–2","3","4–5","6–7","8–9"],horse:["0–1","1,5–2","2,5–3,5","4–4,5","5"],
   dairy:["1–1,5","1,75–2","2,25–3,75","4–4,25","4,5–5"],
   pig:["1–1,5","2","2,5–3,5","4","4,5–5"],rabbit:["1","2","3","4","5"]
 };
 ranges.sheep=ranges.pig;
 const bands=ranges[c.scale];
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
  {bands&&<div style={{gridColumn:"1/-1",minWidth:0}}>
    <p>Repères de silhouette · vue de dessus</p>
    <div style={{display:"grid",gridTemplateColumns:"repeat(5,minmax(84px,1fr))",gap:6,overflowX:"auto",paddingBottom:6}}>
    {bands.map((label,i)=>{
      const active=c.scores.some(x=>x>=marks[i]&&x<(marks[i+1]??Infinity));
      const horse=c.scale==="horse",pig=c.scale==="pig",rabbit=c.scale==="rabbit",cow=c.scale==="dairy";
      const w=[9,13,17,23,29][i]+(pig||cow?3:0),r=15+i*2+(pig?2:0),hip=13+i*2+(rabbit||horse?3:0);
      const y=horse?48:37;
      return <div key={i} style={{borderRadius:12,padding:"7px 2px",textAlign:"center",border:active?"2px solid currentColor":"1px solid color-mix(in srgb,currentColor 20%,transparent)",background:active?"color-mix(in srgb,currentColor 10%,transparent)":"transparent",fontSize:12}}>
        <strong>{label}</strong>
        <svg aria-hidden="true" viewBox="-40 0 80 116" style={{width:"100%",height:108,display:"block"}} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {!rabbit&&<path d={pig?"M0 99q-7 10 1 9t-1-6":cat?"M0 99Q25 125 31 91":horse?"M0 98l-4 15 6-3 1-12":"M0 98q1 12 12 14"}/>}
        {[1,-1].map(d=><g key={d} transform={"scale("+d+" 1)"}>
          <path stroke="none" fill="currentColor" opacity={0.12} d={`M0 25 L7 25 Q7 ${y-6} ${r-3} ${y} C${r+8} ${y+16} ${w} 66 ${w} 73 Q${hip+2} 78 ${hip} 89 Q${hip-2} 102 0 100Z`}/>
          <path d={`M7 25 Q7 ${y-6} ${r-3} ${y} C${r+8} ${y+16} ${w} 66 ${w} 73 Q${hip+2} 78 ${hip} 89 Q${hip-2} 102 0 100`}/>
          <path d={rabbit?"M5 17Q19 -13 12 20":cat||horse?"M5 13L14 7 11 22":pig?"M8 15L19 13 12 26":cow?"M9 17Q26 12 12 24":"M8 15Q25 12 15 31L10 24"}/>
          <path d={horse||cow?"M0 6L5 6Q14 21 7 26L0 28":"M0 12Q12 11 11 22Q10 29 0 29"}/>
          {pig&&<path d="M0 9Q9 9 6 14H0"/>}
          {i<2&&<g opacity={i===0?0.85:0.5}><path d="M0 42V92M3 82L10 79 12 86"/>{[0,5,10].map(a=><path key={a} transform={"translate(0 "+(y+6+a)+")"} d="M3 0Q9 1 12 5"/>)}</g>}
          {i>=3&&<path opacity=".45" d={`M${w-5} 63 q2 9 -2 14`}/>}
        </g>)}
        </svg>
        {active?"✓ ":""}{necLabel(c.scale,marks[i])}
      </div>
    })}</div>
    <small>Schémas indicatifs. Confirmer avec les repères anatomiques de la grille.</small>
  </div>}
  {Object.keys(images).length>0&&c.scale===profile&&<details style={{gridColumn:"1/-1",minWidth:0}}><summary style={{cursor:"pointer"}}>Planches originales · {species}</summary>{Object.entries(images).map(([k,label])=><button className="cr-chip" key={k} type="button" aria-pressed={picture===k} onClick={()=>show(picture===k?"":k)}>{label}</button>)}
  {images[picture]&&<div style={{maxHeight:"55vh",overflow:"auto"}}><img alt={images[picture]} src={necVisuals[picture]} style={{width:"100%",minWidth:680,maxWidth:"none",display:"block",background:"white"}}/></div>}</details>}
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
