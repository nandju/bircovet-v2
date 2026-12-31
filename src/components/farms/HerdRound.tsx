"use client";
import {waitsInText} from "@/lib/waiting";
import { fitsSpecies, programSpecies, speciesText } from "@/lib/speciesTag";
import {RuralDesk} from "../prescriptions/RuralDesk";
import {RuralPDF} from "./RuralPDF";
import AssignModal,{type AssignPrefill} from "@/components/prophylaxis/AssignModal";
import ProgramEditor from "@/components/prophylaxis/ProgramEditor";
import PlanDetail from "@/components/prophylaxis/PlanDetail";
import type {ProgramInput} from "@/lib/services/prophylaxisService";
import { useState } from "react";
import { useDemo } from "@/context/DemoStoreContext";
import { useOptions } from "@/hooks/useOptions";
import { roleLabel } from "@/lib/permissions";
import Link from "next/link";
import { uid, formatXOF } from "@/lib/format";
import { userName,invoiceTotal,invoiceBalance } from "@/lib/calc";
import AppModal from "@/components/common/AppModal";
import Button from "@/components/ui/button/Button";
import PhotoStrip from "@/components/common/PhotoStrip";
import {makeZip} from "@/utils/zip";
import type { Farm,FarmVisit,FarmReview,Mission,FarmIntervention } from "@/lib/types";
import { type RuralAction,type RecoveryAct,farmReviewItems,visitStates,adviceStates,farmTaskState,fieldSections,currentHeadcount, saveHerdRound, roundLabel, type DosePlan, doseQuantity, templateReady, templateCharge, type RoundCharge, type RoundRow, type RoundInput, type RoundUpdate, type Prevention } from "@/lib/services/farmsService";
import { FarmIcon } from "./FarmIcon";

export function VisitTeam({lead,value=[],change}:{lead?:string;value?:string[];change:(ids:string[])=>void}) {
  const opts=useOptions();
  const {db}=useDemo();
  return <fieldset className="sm:col-span-2">
    <legend className="mb-2 text-sm font-medium"><FarmIcon label="Équipe" />{lead!==undefined?"Accompagnants":"Équipe sur place"}</legend>
    <div className="flex flex-wrap gap-2">{opts.staff.filter(x=>x.value!==lead).map(x=>
      <button type="button" key={x.value} className="cr-chip" aria-pressed={value.includes(x.value)} onClick={()=>change(value.includes(x.value)?value.filter(i=>i!==x.value):[...value,x.value])}>
        {value.includes(x.value)?"✓ ":"+ "}{x.label} · {roleLabel(db.users.find(u=>u.id===x.value)?.roleId)}
      </button>)}</div>
  </fieldset>;
}

function DoseEditor({line,plan,change,remove,preparing=false}:{preparing?:boolean;line:RoundCharge;plan:DosePlan;change:(v:Partial<RoundCharge>)=>void;remove:()=>void}){
  const {db,today,establishment}=useDemo();
  const {groups,items,mode}=plan;
  const bundle=mode==="bundle";
  const products=db.products.filter(p=>p.status==="actif"&&p.clinicUse?.perStockUnit&&p.clinicUse.perStockUnit>0).sort((a,b)=>a.name.localeCompare(b.name));
  const patch=(v:Partial<DosePlan>)=>change({plan:{...plan,...v}});
  const group=(i:number,v:Partial<DosePlan["groups"][number]>)=>patch({groups:groups.map((g,j)=>i===j?{...g,...v}:g)});
  const item=(i:number,v:Partial<DosePlan["items"][number]>)=>patch({items:items.map((x,j)=>i===j?{...x,...v}:x)});
  const unit=products.find(p=>p.id===items[0]?.productId)?.clinicUse?.unit??"unité";
  const nb=groups.reduce((s,g)=>s+g.count,0);
  return <div className="cr-panel cr-form">
    <div className="flex justify-between gap-2"><strong><FarmIcon label="Facturation" />{preparing?"Composition du forfait":bundle?"Forfait par animal":"Facturation à la quantité utilisée"}</strong>{!preparing&&<button type="button" className="underline" onClick={remove}>Retirer</button>}</div>
    <p>{preparing?"Définissez les doses par animal. Les effectifs seront saisis à chaque visite.":bundle?"Comptez chaque animal une seule fois. Laissez vide toute catégorie absente.":"Choisissez un produit et renseignez la quantité réellement utilisée par animal."}</p>
    <div className="cr-grid">
      {bundle&&<label>Libellé du forfait<input value={line.label} onChange={e=>change({label:e.target.value})}/></label>}
      <label>Prix par {bundle?"animal":unit} (FCFA)<input type="number" min="0" value={line.unitPrice||""} onChange={e=>change({unitPrice:Number(e.target.value)})}/></label>
    </div>
    {groups.map((g,i)=><div key={i} className="cr-grid">
      <label>Catégorie<input value={g.label} onChange={e=>group(i,{label:e.target.value})}/></label>
      {!preparing&&<label>Animaux concernés<input type="number" min="0" value={g.count||""} onChange={e=>group(i,{count:Number(e.target.value)})}/></label>}
      {groups.length>1&&<button type="button" className="underline" onClick={()=>patch({groups:groups.filter((_,j)=>j!==i),items:items.map(x=>({...x,doses:x.doses.filter((_,j)=>j!==i)}))})}>Retirer la catégorie</button>}
    </div>)}
    <div><Button size="xs" variant="outline" onClick={()=>patch({groups:[...groups,{label:"",count:0}],items:items.map(x=>({...x,doses:[...x.doses,0]}))})}>+ Catégorie</Button></div>
    {(bundle||!items.length)&&<label>{bundle?"Produits compris dans le forfait":"Produit fractionné"}<select value="" onChange={e=>{
      const p=products.find(x=>x.id===e.target.value);if(!p)return;
      change({plan:{...plan,items:[...items,{productId:p.id,unit:p.clinicUse?.unit,capacity:p.clinicUse?.perStockUnit,doses:groups.map(()=>0),remainder:""}]},...(!bundle&&p.clinicUse?.pricing==="unite"?{unitPrice:p.clinicUse.defaultPrice}:{})});
    }}><option value="">+ Choisir un flacon</option>{products.map(p=><option key={p.id} value={p.id} disabled={items.some(x=>x.productId===p.id)}>{p.name} · {p.clinicUse!.perStockUnit} {p.clinicUse!.unit}</option>)}</select></label>}
    <p>Seuls les produits avec un usage clinique configuré apparaissent ici. Vérifiez la contenance, l’unité et les conditions de conservation sur la notice.</p>
    {items.map((x,i)=>{
      const p=products.find(y=>y.id===x.productId);
      const cu=p?.clinicUse;
      if(!p||!cu||(x.unit!==undefined&&(cu.unit!==x.unit||cu.perStockUnit!==x.capacity)))return <div key={i}>
        <p>{db.products.find(v=>v.id===x.productId)?.name??x.productId} · Produit indisponible ou conditionnement modifié. Vérifiez les doses avant de le remplacer.</p>
        <button type="button" className="underline" onClick={()=>patch({items:items.filter((_,j)=>j!==i)})}>Retirer le produit</button></div>;
      const qty=doseQuantity(groups,x.doses);
      const lots=db.lots.filter(l=>l.productId===p.id&&l.establishmentId===establishment?.id&&l.status==="disponible"&&l.expiryDate>=today);
      const open=(db.openContainers??[]).filter(c=>!c.closedAt&&!c.missionId&&(!c.useBy||c.useBy>=today)&&lots.some(l=>l.id===c.lotId));
      const rest=open.reduce((s,c)=>s+c.remaining,0);
      const full=lots.reduce((s,l)=>s+l.qtyAvailable,0);
      const available=Math.round((rest+full*cu.perStockUnit)*1000)/1000;
      return <div className="cr-panel cr-form" key={p.id}>
        <div className="flex justify-between gap-2"><strong>{p.name} · {cu.perStockUnit} {cu.unit} par flacon</strong><button type="button" onClick={()=>patch({items:items.filter((_,j)=>j!==i)})} className="underline">Retirer le produit</button></div>
        <div className="cr-grid">{groups.map((g,j)=><label key={j}>{g.label} · {cu.unit} par animal<input type="number" min="0.001" step="0.001" value={x.doses[j]||""} onChange={e=>item(i,{doses:x.doses.map((v,k)=>k===j?Number(e.target.value):v)})}/></label>)}</div>
        {!preparing&&<><strong>{qty} {cu.unit} utilisés · {available} {cu.unit} disponibles {qty>available?"· Stock insuffisant":""}</strong>
        <label>Reste du flacon<select value={x.remainder} onChange={e=>item(i,{remainder:e.target.value as typeof x.remainder})}><option value="">Choisir selon la notice</option><option value="keep">Conserver en stock clinique</option><option value="discard">Écarter et enregistrer la perte</option></select></label>
        {x.remainder==="keep"&&<p>{cu.inUseDays?"Durée configurée après ouverture · "+cu.inUseDays+" j":"Aucune durée après ouverture configurée. Pas de blocage automatique lié à cette durée."}</p>}</>}
      </div>;
    })}
    {!preparing&&<strong>{bundle?nb+" animaux":(items.length?doseQuantity(groups,items[0].doses):0)+" "+unit} × {formatXOF(line.unitPrice)}</strong>}
  </div>;
}

function HerdTemplates(){
  const {db,run}=useDemo();
  const [open,setOpen]=useState(false);
  const [editing,setEditing]=useState<{id?:string;line:RoundCharge}|null>(null);
  const [history,setHistory]=useState(false);
  const close=()=>{setEditing(null);setOpen(false)};
  const models=(db.herdTemplates??[]).filter(x=>x.archived===history);
  return <>
    <Button variant="outline" size="sm" onClick={()=>setOpen(true)}><FarmIcon label="Documents" />Mes forfaits</Button>
    {open&&<AppModal isOpen size="xl" title={editing?(editing.id?"Modifier le forfait":"Nouveau forfait"):"Forfaits du troupeau"} onClose={close}
      description="Ces modèles sont disponibles dans toutes les exploitations de la clinique. Leur création ne modifie ni le stock ni les factures."
      footer={editing?<><Button size="sm" variant="outline" onClick={()=>setEditing(null)}>Annuler</Button>
        <Button size="sm" onClick={()=>{if(run(saveHerdRound,{id:editing.id,template:editing.line}).ok){setEditing(null);setHistory(false)}}}>Enregistrer le forfait</Button></>:<Button size="sm" onClick={close}>Fermer</Button>}>
      {editing?<DoseEditor preparing line={editing.line} plan={editing.line.plan!} change={v=>setEditing({...editing,line:{...editing.line,...v}})} remove={()=>setEditing(null)}/>:
      <div className="cr-form">
        <div className="flex flex-wrap gap-3"><Button size="sm" onClick={()=>setEditing({line:{label:"",unitPrice:1000,qty:1,plan:{mode:"bundle",groups:[{label:"Adultes",count:0},{label:"Jeunes",count:0}],items:[]}}})}>+ Nouveau forfait</Button>
          <button type="button" className="underline" onClick={()=>setHistory(!history)}>{history?"Voir les forfaits actifs":"Voir les archives"}</button></div>
        {!models.length&&<p>{history?"Aucun forfait archivé.":"Créez un forfait pour le retrouver dans chaque bilan."}</p>}
        {models.map(m=><div key={m.id} className="cr-panel cr-form">
          <strong>{m.label} · {formatXOF(m.unitPrice)} par animal</strong>
          {!history&&!templateReady(m,db.products)&&<p>Produit indisponible ou conditionnement modifié. Mettez le modèle à jour.</p>}
          {m.items.map(x=><p key={x.productId}>{x.name} · {m.categories.map((c,i)=>c+" "+x.doses[i]+" "+x.unit).join(" · ")}</p>)}
          <div className="flex flex-wrap gap-3">{!history&&<><Button size="xs" variant="outline" onClick={()=>setEditing({id:m.id,line:templateCharge(m)})}>Modifier</Button>
            <Button size="xs" variant="outline" onClick={()=>setEditing({line:{...templateCharge(m),label:m.label+" (copie)"}})}>Dupliquer</Button></>}
            <button type="button" className="underline" onClick={()=>run(saveHerdRound,{archiveTemplate:m.id,archived:!history})}>{history?"Réactiver":"Archiver"}</button></div>
        </div>)}
      </div>}
    </AppModal>}
  </>;
}

function RoundCharges({lines,change,extra=0}:{extra?:number;lines:RoundCharge[];change:(lines:RoundCharge[])=>void}){
  const {db,today,establishment}=useDemo();
  const update=(i:number,patch:Partial<RoundCharge>)=>change(lines.map((l,j)=>j===i?{...l,...patch}:l));
  const products=db.products.filter(p=>p.status==="actif").sort((a,b)=>a.name.localeCompare(b.name));
  const addPlan=(mode:DosePlan["mode"])=>change([...lines,{qty:1,unitPrice:mode==="bundle"?1000:0,label:mode==="bundle"?"Forfait vaccination":"Prélèvement",plan:{mode,groups:mode==="bundle"?[{label:"Adultes",count:0},{label:"Jeunes",count:0}]:[{label:"Groupe",count:0}],items:[]}}]);
  const amount=(l:RoundCharge)=>Math.round(l.unitPrice*(!l.plan?l.qty:l.plan.mode==="bundle"?l.plan.groups.reduce((s,g)=>s+g.count,0):l.plan.items.length?doseQuantity(l.plan.groups,l.plan.items[0].doses):0));
  const tariffs=(db.tariffs??[]).filter(t=>t.status==="actif");
  return <div className="cr-panel cr-form">
    <strong><FarmIcon label="Facturation" />Actes et produits à facturer</strong>
    {db.herdTemplates?.some(m=>!m.archived)&&<label>Forfait enregistré<select value="" onChange={e=>{
      const m=db.herdTemplates?.find(x=>x.id===e.target.value);
      if(m&&templateReady(m,db.products))change([...lines,templateCharge(m)]);
    }}><option value="">+ Appliquer un forfait</option>
      {db.herdTemplates.filter(m=>!m.archived).map(m=>{
        const valid=templateReady(m,db.products);
        const duplicate=m.items.some(x=>lines.some(l=>l.productId===x.productId||l.plan?.items.some(y=>y.productId===x.productId)));
        return <option key={m.id} value={m.id} disabled={!valid||duplicate}>{m.label} · {formatXOF(m.unitPrice)} par animal{!valid?" · À mettre à jour":duplicate?" · Produit déjà ajouté":""}</option>;
      })}
    </select></label>}
    <p>Ajoutez ici les actes réalisés et les produits réellement sortis. Le texte du bilan ne modifie pas le stock. Ne reprenez pas les produits déjà déduits.</p>
    <div className="cr-grid">
      <label>Acte du tarif<select value="" onChange={e=>{const t=tariffs.find(x=>x.id===e.target.value);if(t)change([...lines,{tariffId:t.id,label:t.name,qty:1,unitPrice:t.price}])}}>
        <option value="">+ Choisir un acte</option>{tariffs.map(t=><option key={t.id} value={t.id}>{t.name} · {formatXOF(t.price)}</option>)}</select></label>
      <label>Produit entier de la pharmacie<select value="" onChange={e=>{const p=products.find(x=>x.id===e.target.value);if(p)change([...lines,{productId:p.id,label:p.name+" · "+p.stockUnit,qty:0,unitPrice:p.salePrice}])}}>
        <option value="">+ Choisir un produit</option>{products.map(p=><option key={p.id} value={p.id} disabled={lines.some(l=>l.productId===p.id)}>{p.name} · {p.stockUnit} · {formatXOF(p.salePrice)}</option>)}</select></label>
    </div>
    <div className="flex flex-wrap gap-2"><Button size="xs" variant="outline" onClick={()=>addPlan("bundle")}><FarmIcon label="Vaccination"/>+ Forfait par animal</Button><Button size="xs" variant="outline" onClick={()=>addPlan("volume")}>+ Facturer au ml ou à la dose</Button><Button size="xs" variant="outline" onClick={()=>change([...lines,{label:"",qty:1,unitPrice:0}])}>+ Acte hors tarif</Button></div>
    {lines.map((l,i)=>{
      if(l.plan)return <DoseEditor key={i} line={l} plan={l.plan} change={patch=>update(i,patch)} remove={()=>change(lines.filter((_,j)=>j!==i))}/>;
      const available=l.productId?db.lots.filter(x=>x.productId===l.productId&&x.establishmentId===establishment?.id&&x.status==="disponible"&&x.expiryDate>=today).reduce((n,x)=>n+x.qtyAvailable,0):0;
      return <div key={i} className="cr-grid">
        <label>{l.productId?"Produit · "+available+" disponible(s)":"Acte"}<input value={l.label} disabled={!!(l.productId||l.tariffId)} onChange={e=>update(i,{label:e.target.value})}/></label>
        <label>{l.productId?"Unités de stock utilisées":"Nombre d’actes"}<input type="number" min="1" step="1" value={l.qty||""} onChange={e=>update(i,{qty:Number(e.target.value)})}/>{l.productId&&l.qty>available&&<strong>Stock insuffisant pour valider</strong>}</label>
        <label>Prix unitaire (FCFA)<input type="number" min="0" disabled={!!l.productId} value={l.unitPrice} onChange={e=>update(i,{unitPrice:Number(e.target.value)})}/></label>
        <button type="button" className="underline" onClick={()=>change(lines.filter((_,j)=>j!==i))}>Retirer · {formatXOF(l.qty*l.unitPrice)}</button>
      </div>;
    })}
    {!!(lines.length||extra)&&<div className="cr-summary">Sous-total avant taxes · {formatXOF(lines.reduce((s,l)=>s+amount(l),extra))} · Sortie du stock à la validation de la facture</div>}
  </div>;
}

function VisitPart({n,title,icon,info,children}:{n:number;title:string;icon:string;info?:string;children:React.ReactNode}){
  return <details className="cr-panel" data-visit-section={n}>
    <summary className="cursor-pointer font-medium"><FarmIcon label={icon}/>{String(n).padStart(2,"0")} · {title}{info&&<span className="ml-2 text-sm font-normal"> · {info}</span>}</summary>
    <div className="cr-form mt-3">{children}</div>
  </details>
}

export function VisitReport({visit}:{visit:FarmVisit}){
  const {db}=useDemo();
  const [omit,setOmit]=useState<string[]>([]);
  const doc=visit.fieldVisit;
  if(!doc)return <span className="whitespace-pre-line">{visit.report}</span>;
  const date=(s:string)=>s.split("-").reverse().join("/");
  const blocks=visit.report.split("\n\n");
  const chip=(key:string,title:string)=><button key={key} type="button" className="cr-chip" aria-pressed={!omit.includes(key)} onClick={()=>setOmit(omit.includes(key)?omit.filter(k=>k!==key):[...omit,key])}>{title}</button>;
  const print=(order?:typeof doc.orders[number])=>{
    const win=window.open("","_blank");
    if(!win){window.alert("Autorisez la fenêtre d’impression.");return}
    win.opener=null;
    const page=win.document;
    const add=(tag:string,text:string,parent:HTMLElement=page.body)=>{
      const el=page.createElement(tag);
      el.textContent=text;parent.appendChild(el);return el;
    };
    const waits=(text:string,species:string)=>{
      const rows=waitsInText(db,text,species);
      if(!rows.length)return;
      const box=add("section","");
      add("h2","Délais d'attente à respecter",box);
      add("p",rows.map(r=>r.name+" : "+r.text).join("\n")+"\nNe pas vendre ni consommer avant la fin du délai.",box);
    };
    page.documentElement.lang="fr";
    page.title=(order?"Ordonnance "+order.code:"Rapport de visite")+" · "+doc.farmName;
    add("style",`@page{margin:18mm}body{font:15px/1.5 Arial;color:#163447;max-width:780px;margin:auto;padding:24px;overflow-wrap:anywhere}
      header{font-weight:bold;color:#04766c;border-bottom:2px solid;padding:10px 0}h1{font-size:24px}h2{font-size:16px;color:#07675f;margin:0}
      section,figure{break-inside:avoid;margin:16px 0}p{white-space:pre-wrap;margin:4px 0}img{max-width:100%;max-height:300px}footer{margin-top:45px;border-top:1px solid #ccd8df;padding:10px 0}`,page.head);
    add("header",doc.clinic+" · "+date(visit.date));
    add("h1",page.title);
    add("p",[doc.client,doc.location].filter(Boolean).join(" · "));
    add("p","Vétérinaire responsable — "+doc.vet);
    if(order){
      add("h2",order.subject);
      add("p",order.body);
      waits(order.body,order.subject.split(" · ")[0]);
      add("p","Contrôle prévu le "+date(order.review));
    }else{
      add("p","Équipe sur place — "+doc.team.join(", "));
      for(const [index,block] of blocks.entries()){
        if(omit.includes(String(index)))continue;
        const section=add("section","");
        const [title,...content]=block.split("\n");
        add(content.length?"h2":"p",title,section);
        if(content.length)add("p",content.join("\n"),section);
      }
      for(const photo of doc.photos){
        if(omit.includes(photo.id))continue;
        const fig=add("figure","");
        const img=page.createElement("img");img.src=photo.dataUrl;fig.appendChild(img);
        add("figcaption",photo.caption||"",fig);
      }
    }
    if(!order)waits(blocks.filter((_,i)=>!omit.includes(String(i))).join("\n"),db.farms.flatMap(x=>x.lots).find(l=>l.id===visit.lotId)?.species??"");
    add("footer","Signature et cachet · "+doc.vet);
    Promise.all(Array.from(page.images).map(img=>img.decode())).then(()=>win.print()).catch(()=>win.alert("Photo illisible. Vérifiez les images avant impression."));
  };
  return <div className="cr-form">
    <details><summary className="cursor-pointer font-medium">Lire le rapport · {date(visit.date)}</summary>
      <p>{doc.farmName} · {doc.client} · {doc.vet}</p>
      <p>Équipe sur place · {doc.team.join(", ")}</p>
      <p className="whitespace-pre-line">{visit.report}</p>
      {!!doc.photos.length&&<PhotoStrip readOnly photos={doc.photos}/>}
      <p>Rubriques et photos à imprimer · désélectionnez ce que vous souhaitez retirer de la copie client.</p>
      <div className="flex flex-wrap gap-2">{blocks.map((s,i)=>chip(String(i),s.split("\n")[0].slice(0,52)))}{doc.photos.map((p,i)=>chip(p.id,p.caption||"Photo "+(i+1)))}</div>
    </details>
    <div className="flex flex-wrap gap-2">
      <Button size="xs" variant="outline" onClick={()=>print()}>Imprimer / PDF · Rapport</Button>
      {doc.orders.map(o=><Button key={o.code} size="xs" variant="outline" onClick={()=>print(o)}>Ordonnance · {o.subject}</Button>)}
    </div>
  </div>
}

function RecoveryBoard({farm,visit,change}:{farm:Farm;visit:RoundInput;change:(items:RecoveryAct[])=>void}){
  const {db,user,today,can}=useDemo();
  const opts=useOptions();
  const vet=opts.vets.some(v=>v.value===user?.id);
  const billing=can("facturation","create");
  const ready=(db.careCases??[]).filter(c=>c.farmId===farm.id&&(c.status==="gueri"||c.status==="en_cours"&&visit.review?.cases.some(x=>x.caseId===c.id&&x.state==="gueri")));
  const pending=ready.flatMap(c=>(c.deferred??[]).filter(p=>p.status==="review"||p.status==="plan").map(p=>({c,p})));
  if(!pending.length)return null;
  const items=visit.catchUp??[];
  const tariffs=(db.tariffs??[]).filter(t=>t.status==="actif");
  return <div className="cr-panel cr-form border-l-4 border-warning-500" role="region" aria-label="Actes reportés après guérison">
    <strong role="status"><FarmIcon label="Actes reportés"/>Après guérison · {pending.length} acte(s) à réévaluer</strong>
    <p>Confirmez uniquement les actes réellement effectués après réévaluation. Les autres restent dans l’agenda.</p>
    {pending.map(({c,p})=>{
      const match=(x:RecoveryAct)=>x.caseId===c.id&&x.kind===p.kind;
      const current=items.find(match);
      const title=roundLabel(p.kind);
      const update=(value?:RecoveryAct)=>change([...items.filter(x=>!match(x)),...(value?[value]:[])]);
      const price=current?.charge;
      const setPrice=(charge?:RoundCharge)=>current&&update({...current,charge});
      const basic={label:title,qty:c.count,unitPrice:0};
      return <div className="cr-panel cr-form" key={c.id+p.kind}>
        <strong><FarmIcon label={title}/>{title} · {c.fieldMark||c.species} · {c.code} × {c.count}</strong>
        {p.status==="plan"&&<p>Programmé le {p.date.split("-").reverse().join("/")} · {p.note}</p>}
        <label>Décision<select value={current?.action??""} onChange={e=>{
          const action=e.target.value;
          if(action==="plan")update({caseId:c.id,kind:p.kind,action,date:p.date>=today?p.date:"",note:""});
          else if(action==="done")update({caseId:c.id,kind:p.kind,action,date:visit.date,note:"",charge:billing?basic:undefined});
          else update();
        }}>
          <option value="">Conserver le rappel</option><option value="plan">Reprogrammer</option>
          {vet&&<option value="done">{billing?"Réalisé · ajouter à la facture":"Confirmer la réalisation"}</option>}
        </select></label>
        {current?.action==="plan"&&<div className="cr-grid">
          <label>Nouvelle date<input type="date" min={today} value={current.date} onChange={e=>update({...current,date:e.target.value})}/></label>
          <label>Consigne<input value={current.note} onChange={e=>update({...current,note:e.target.value})}/></label>
        </div>}
        {current?.action==="done"&&<>
          {billing&&<label>Facturation<select value={!price?"none":price.plan?"bundle":price.tariffId||"manual"} onChange={e=>{
            const id=e.target.value;
            const t=tariffs.find(t=>t.id===id);
            if(id==="none")setPrice();
            else if(id==="bundle")setPrice({...basic,plan:{mode:"bundle",groups:[{label:c.fieldMark||c.species,count:c.count}],items:[]}});
            else setPrice(t?{...basic,label:t.name,tariffId:t.id,unitPrice:t.price}:basic);
          }}>
            <option value="manual">Acte au prix saisi</option>
            <option value="bundle">Forfait avec produits et doses</option>
            {tariffs.map(t=><option value={t.id} key={t.id}>{t.name} · {formatXOF(t.price)}</option>)}
            <option value="none">Sans ligne supplémentaire · inclus ou offert</option>
          </select></label>}
          {price?.plan?<>{db.herdTemplates?.some(m=>templateReady(m,db.products))&&<label>Charger un forfait<select value="" onChange={e=>{
            const m=db.herdTemplates?.find(m=>m.id===e.target.value);
            if(m){const line=templateCharge(m);if(line.plan?.groups.length===1)line.plan.groups[0].count=c.count;setPrice(line)}
          }}><option value="">Choisir un modèle</option>{db.herdTemplates.filter(m=>templateReady(m,db.products)).map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>}
          <DoseEditor line={price} plan={price.plan} change={x=>setPrice({...price,...x})} remove={()=>setPrice(basic)}/></>:<>
          <div className="cr-grid">
            <label>Produit utilisé<input value={current.note} onChange={e=>update({...current,note:e.target.value})}/></label>
            {price&&<label>Prix par animal (FCFA)<input type="number" min={1} value={price.unitPrice||""} onChange={e=>setPrice({...price,unitPrice:Number(e.target.value)})}/></label>}
          </div>
          <p>Pour déduire le stock, ajoutez les produits en rubrique 11 ou choisissez un forfait avec doses.</p>
          </>}
          {price&&<strong>À facturer · {formatXOF(price.unitPrice*c.count)}</strong>}
        </>}
      </div>
    })}
  </div>
}

/** « 1 cas ouvert », « 2 cas ouverts ». */
const nb=(n:number,un:string,des:string)=>n+" "+(n>1?des:un);

function VisitReviewPanel({farm,review,date,change}:{farm:Farm;review:FarmReview;date:string;change:(r:FarmReview)=>void}){
  const {db}=useDemo();
  const [showAll,toggle]=useState(false);
  const {visits,items}=farmReviewItems(farm);
  const previous=visits.find(v=>v.id===review.previousId);
  if(!previous)return <p>Visite de référence introuvable.</p>;
  const fr=(x:string)=>x.slice(0,10).split("-").reverse().join("/");
  const tasks=db.tasks.filter(t=>t.recordKey==="farm:"+farm.id);
  const cases=(db.careCases??[]).filter(c=>c.farmId===farm.id).sort((a,b)=>b.openedAt.localeCompare(a.openedAt));
  const active=cases.filter(c=>c.status==="en_cours");
  const entries=items.map(item=>({...item,...review.checks.find(x=>x.key===item.key)}));
  const done=entries.filter(e=>e.status==="done").length;
  const check=(x:FarmReview["checks"][number])=>change({...review,checks:[...review.checks.filter(t=>t.key!==x.key),x]});
  const record=(caseId:string,x?:FarmReview["cases"][number])=>change({...review,cases:[...review.cases.filter(c=>c.caseId!==caseId),...(x?[x]:[])]});
  return <div className="cr-panel cr-form">
    <div><strong><FarmIcon label="Historique"/>Dernière visite · {fr(previous.date)}</strong>
      <p>{previous.purpose}</p>
      <details><summary className="cursor-pointer underline">Consulter le compte rendu précédent</summary><p className="whitespace-pre-line">{previous.report}</p></details>
    </div>
    <div className="cr-summary">{done} recommandation(s) réalisée(s) · {entries.length-done} à poursuivre · {active.length} dossier(s) en cours</div>
    <details open>
      <summary className="cursor-pointer font-medium"><FarmIcon label="Conseils"/>Recommandations des visites précédentes</summary>
      <div className="cr-form mt-3">
        {!entries.length&&<p>Aucune recommandation structurée. Consultez le compte rendu précédent.</p>}
        {entries.filter(e=>showAll||e.status!=="done"||review.checks.some(t=>t.key===e.key)).map(e=><div className="cr-form" key={e.key}>
          <p><strong>{e.text}</strong> · {fr(e.date)}</p>
          <div className="cr-grid">
            <label>Avancement<select value={e.status} onChange={ev=>check({key:e.key,status:ev.target.value as typeof e.status,note:e.note})}>
              {Object.entries(adviceStates).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
            <label>Constat ou obstacle<input value={e.note} onChange={ev=>check({key:e.key,status:e.status,note:ev.target.value})}/></label>
          </div>
        </div>)}
        {!!done&&<button type="button" className="underline" onClick={()=>toggle(!showAll)}>{showAll?"Masquer les recommandations déjà réalisées":"Afficher aussi les recommandations réalisées"}</button>}
      </div>
    </details>
    <details><summary className="cursor-pointer font-medium"><FarmIcon label="Programmes"/>Actions de l’équipe · {tasks.filter(t=>t.status!=="termine").length} à faire · {tasks.filter(t=>t.review?.status==="a_verifier").length} à valider · {tasks.filter(t=>t.status==="termine"&&t.review?.status!=="a_verifier").length} terminée(s)</summary>
      {tasks.map(t=><div key={t.id} className="mt-3"><b>{farmTaskState(t)} · {t.title}</b>
        <p>{userName(db,t.assigneeId)} · {fr(t.dueDate)}</p><p>{t.result}</p>
        <p>{t.review?.note&&"Retour du responsable · "+t.review.note}</p></div>)}
    </details>
    <details open><summary className="cursor-pointer font-medium"><FarmIcon label="Soins"/>Évolution des animaux suivis</summary>
      {!cases.length&&<p>Aucun dossier de soins.</p>}
      {cases.map(c=>{
        const edit=review.cases.find(x=>x.caseId===c.id);
        const closed=edit?.state==="gueri"||edit?.state==="deces";
        const last=c.followUps[c.followUps.length-1];
        return <details className="cr-panel mt-3" key={c.id}>
          <summary className="cursor-pointer font-medium">{c.code} · {c.fieldMark||farm.animals?.find(a=>a.id===c.animalId)?.tag||c.species} · {c.status==="en_cours"?(edit?visitStates[edit.state]:last?visitStates[last.state]:"En cours"):c.status==="cloture"?"Clôturé":visitStates[c.status]}{c.nextCheck&&" · Contrôle "+fr(c.nextCheck)}</summary>
          <div className="cr-form mt-3">
            <p>{fr(c.openedAt)} · {c.species} × {c.count} · {c.complaint}</p>
            {c.diagnosis&&<p>{c.diagnosis}</p>}
            {c.treatments.map(t=><p key={t.id}>Soin · {[t.product,t.dose,t.route,t.duration].filter(Boolean).join(" · ")}</p>)}
            {c.advice&&<p className="whitespace-pre-line">Consignes · {c.advice}</p>}
            {c.deferred?.map(x=><p key={x.kind}>{roundLabel(x.kind)} · {({review:"À réévaluer",plan:"Programmé",done:"Réalisé",cancel:"Annulé"})[x.status]} · {fr(x.date)}</p>)}
            {c.followUps.map(x=><p key={x.id}>{fr(x.date)} · {visitStates[x.state]} · {x.note}</p>)}
            {c.status==="en_cours"&&<label>Évolution constatée<select value={edit?.state??""} onChange={e=>record(c.id,e.target.value?{caseId:c.id,state:e.target.value as keyof typeof visitStates,note:edit?.note??"",next:edit?.next??""}:undefined)}>
              <option value="">Aucun changement à enregistrer</option>
              {Object.entries(visitStates).filter(([k])=>k!=="deces"||c.scope==="animal").map(([k,label])=><option value={k} key={k}>{label}</option>)}
            </select></label>}
            {edit?.state==="gueri"&&c.deferred?.some(p=>p.status==="review"||p.status==="plan")&&<p className="cr-summary">Des actes ont été reportés. Retrouvez-les en haut de la visite pour les réaliser ou les reprogrammer.</p>}
            {edit&&<><label>Observations du jour et soins réalisés<textarea value={edit.note} onChange={e=>record(c.id,{...edit,note:e.target.value})}/></label>
              {closed?<strong>Le dossier sera clôturé à l’enregistrement{edit.state==="deces"?" et l’animal identifié sera marqué mort":""}.</strong>:<label>Prochain contrôle<input type="date" min={date} value={edit.next} onChange={e=>record(c.id,{...edit,next:e.target.value})}/></label>}</>}
          </div>
        </details>
      })}
    </details>
    <p>Utilisez la rubrique 07 uniquement pour les nouveaux cas. Les soins à facturer se renseignent en rubrique 11.</p>
  </div>
}

export function ProgramPicker({farm,missionId,species}:{farm:Farm;missionId?:string;species?:string}){
  const {db,run,user}=useDemo();
  const [assign,setAssign]=useState<AssignPrefill|null>(null);
  const [edit,setEdit]=useState<ProgramInput|null>(null);
  const [plan,open]=useState<string|null>(null);
  const [id,pick]=useState(""),[group,target]=useState(""),[sp,select]=useState("");
  const programs=(db.prophylaxisPrograms??[]).filter(p=>p.active);
  const selected=programs.find(p=>p.id===id);
  const filter=sp||species||"";
  const models=programs.filter(p=>!filter||filter==="*"||fitsSpecies(programSpecies(p),filter));
  return <details className="cr-panel">
    <summary className="cursor-pointer font-medium"><FarmIcon label="Prophylaxie"/>Programme de prophylaxie</summary>
    <div className="cr-form mt-3">
      <p>Le programme est enregistré dès son application, indépendamment du brouillon de visite. Cochez les interventions effectuées en rubrique 06.</p>
      <div className="cr-grid">
        <label>Espèce<select value={filter||"*"} onChange={e=>{select(e.target.value);pick("")}}>
          <option value="*">Toutes les espèces</option>{Array.from(new Set([...farm.lots.map(l=>l.species),...programs.flatMap(programSpecies)])).map(s=><option key={s}>{s}</option>)}
        </select></label>
        <label>Programme enregistré<select value={id} onChange={e=>pick(e.target.value)}><option value="">Choisir</option>{models.map(p=><option key={p.id} value={p.id}>{p.name} · {speciesText(programSpecies(p))}</option>)}</select></label>
        <label>Groupe personnalisé (facultatif)<input value={group} placeholder="Ex. Génisses du parc B" onChange={e=>target(e.target.value)}/></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="xs" disabled={!selected} onClick={()=>setAssign({farmId:farm.id,programId:id})}>Appliquer au cheptel ou au groupe</Button>
        {["dg","vet"].includes(user?.roleId??"")&&<>
          <Button size="xs" variant="outline" onClick={()=>setEdit({name:"",category:"",description:"",species:filter&&filter!=="*"?filter:"Bovin",startLabel:"Début du programme",steps:[]})}>Créer un modèle</Button>
          {selected&&<Button size="xs" variant="outline" onClick={()=>setEdit({name:selected.name+" (copie)",category:selected.category,description:selected.description,species:selected.species,startLabel:selected.startLabel,steps:structuredClone(selected.steps)})}>Adapter une copie</Button>}
        </>}
      </div>
      {(db.prophylaxisPlans??[]).filter(p=>p.farmId===farm.id).map(p=><button key={p.id} type="button" className="text-left underline" onClick={()=>open(p.id)}>{p.code} · {p.name} · {p.groupLabel} · {p.steps.filter(s=>s.status==="a_faire").length} action(s) restante(s)</button>)}
      {assign&&<AssignModal prefill={assign} onClose={()=>setAssign(null)} onSaved={planId=>{run(saveHerdRound,{rural:"program",farmId:farm.id,missionId,id:planId,note:group});setAssign(null);open(planId)}}/>}
      {edit&&<ProgramEditor value={edit} onClose={()=>setEdit(null)} onSaved={programId=>{pick(programId);select("*");setEdit(null);setAssign({programId,farmId:farm.id})}}/>}
      {plan&&<PlanDetail id={plan} onClose={()=>open(null)}/>}
    </div>
  </details>
}
function RuralTests({v,set,farm}:{v:RoundInput;set:(patch:Partial<RoundInput>)=>void;farm:Farm}){
  const {db,can}=useDemo();
  const billing=can("facturation","create");
  const tests=v.tests??[];
  const patch=(i:number,a:Partial<typeof tests[number]>)=>set({tests:tests.map((t,j)=>i===j?{...t,...a}:t)});
  return <div className="cr-form">
    {tests.map((t,i)=><div className="cr-panel cr-form" key={i}>
      <label>Cas concerné<select value={t.subject} onChange={e=>patch(i,{subject:e.target.value})}>
        <option value="">Troupeau ou lot</option>{v.rows.map((r,j)=><option key={j} value={"new-"+j}>Nouveau cas {j+1} · {r.mark||r.signs}</option>)}
        {db.careCases?.filter(c=>c.farmId===farm.id&&c.status==="en_cours").map(c=><option key={c.id} value={c.id}>{c.code} · {c.fieldMark||c.complaint}</option>)}
      </select></label>
      <div className="cr-grid">
        {billing&&<label>Examen du tarif<select value={t.tariffId||""} onChange={e=>{const a=db.tariffs?.find(a=>a.id===e.target.value);patch(i,{tariffId:a?.id,name:a?.name||"",price:a?.price||0})}}><option value="">Saisie libre</option>{db.tariffs?.filter(t=>t.status==="actif").map(t=><option key={t.id} value={t.id}>{t.name} · {formatXOF(t.price)}</option>)}</select></label>}
        <label>Examen demandé<input disabled={!!t.tariffId} value={t.name} onChange={e=>patch(i,{name:e.target.value})}/></label>
        <label>Laboratoire<input value={t.lab} onChange={e=>patch(i,{lab:e.target.value})}/></label>
        <label>Hypothèse à vérifier<input value={t.suspicion} onChange={e=>patch(i,{suspicion:e.target.value})}/></label>
        {billing&&<label>À facturer (FCFA) · 0 si inclus<input type="number" min={0} value={t.price} onChange={e=>patch(i,{price:Number(e.target.value)})}/></label>}
      </div>
      <button type="button" className="underline" onClick={()=>set({tests:tests.filter((_,j)=>i!==j)})}>Retirer l’examen</button>
    </div>)}
    <div><Button size="xs" variant="outline" onClick={()=>set({tests:[...tests,{subject:"",name:"",lab:"",price:0,suspicion:""}]})}><FarmIcon label="Analyses"/>+ Examen complémentaire</Button></div>
  </div>
}
export function HerdRound({farm,onOpen,quick,missionId}:{farm:Farm;missionId?:string;quick?:boolean;onOpen:(id:string)=>void}) {
  const {db,run,can,today,user}=useDemo();
  const opts=useOptions();
  const [finished,finish]=useState("");
  const saved=finished?farm.visits.find(x=>x.roundId===finished):undefined;
  const [draft,setDraft]=useState<RoundInput|null>(null);
  const [edit,setEdit]=useState<RoundUpdate|null>(null);
  const [history,setHistory]=useState(false);
  const write=can("exploitations","update");
  const [bill,setBill]=useState<{farmId:string;roundId:string;charges:RoundCharge[]}|null>(null);
  const billing=write&&can("facturation","create");
  const vet=opts.vets.some(v=>v.value===user?.id);
  const missions=db.missions?.filter(m=>m.status==="en_cours"&&m.farmIds.includes(farm.id)&&can("missions","update"))??[];
  const attach=(id?:string):Partial<RoundInput>=>{
    const m=missions.find(x=>x.id===id);
    return {missionId:m?.id,results:m?.plannedInterventions.filter(x=>!m.interventionsDone.includes(x)).map(label=>({label,state:"reportée" as const,reason:""})),...(m?{teamIds:opts.staff.filter(u=>[m.leaderId,...m.teamIds].includes(u.value)).map(u=>u.value),vetId:opts.vets.some(u=>u.value===m.leaderId)?m.leaderId:vet?user!.id:""}:{})};
  };
  const fresh=():RoundInput=>({farmId:farm.id,token:uid("round"),field:{},tasks:[],minutes:60,date:today,vetId:vet?user!.id:"",teamIds:opts.staff.filter(s=>s.value===user?.id).map(s=>s.value),lotId:"",species:"",total:0,report:"",rows:[],actions:[],...attach(missionId)});
  const pending=(db.careCases??[]).filter(c=>c.farmId===farm.id&&c.roundId).flatMap(c=>(c.deferred??[]).map(p=>({p,c}))).sort((a,b)=>a.p.date.localeCompare(b.p.date));
  const active=pending.filter(({p})=>p.status==="review"||p.status==="plan");
  const v=draft;
  const linked=missions.find(m=>m.id===v?.missionId);
  const automatic=[...(v?.tests??[]).filter(t=>t.price).map(t=>({name:t.name,amount:t.price})),...(v?.actions??[]).filter(a=>a.price!==undefined).map(a=>({name:roundLabel(a.kind),amount:a.count*(a.price??0)}))];
  const set=(x:Partial<RoundInput>)=>setDraft(prev=>prev?{...prev,...x}:null);
  const row=(index:number,x:Partial<RoundRow>)=>v&&set({rows:v.rows.map((r,i)=>i===index?{...r,...x}:r)});
  const separate=v?.rows.reduce((n,r)=>n+r.count,0)??0;
  const rest=(v?.total??0)-separate;
  const kinds:Prevention[]=["vaccination","deparasitage"];
  const display=(s:string)=>s.split("-").reverse().join("/");
  const field=(key:keyof typeof fieldSections)=>v&&<label>{fieldSections[key]}<textarea rows={2} value={v.field?.[key]??""} onChange={e=>set({field:{...v.field,[key]:e.target.value}})}/></label>;
  const extras=v?.catchUp?.filter(x=>x.action==="done"&&x.charge)??[];
  const tasks=v?.tasks??[];
  const updateTask=(i:number,x:Partial<typeof tasks[number]>)=>set({tasks:tasks.map((t,j)=>j===i?{...t,...x}:t)});
  const invoice=saved&&billing?db.invoices.find(i=>i.herdRoundId===finished&&i.status!=="annulee"):undefined;
  const previous=farmReviewItems(farm).visits[0];
  const follow=write&&previous&&<Button size="sm" variant="outline" onClick={()=>setDraft({...fresh(),field:{purpose:"Visite de suivi"},review:{previousId:previous.id,checks:[],cases:[]}})}><FarmIcon label="Historique"/>Visite de suivi</Button>;
  if(!write&&!pending.length)return null;
  return <>
    {!quick&&<RuralDesk farm={farm}/>}
    {quick?write&&<><Button size="sm" onClick={()=>setDraft(fresh())}><FarmIcon label="Visite"/>Nouvelle visite d’exploitation</Button>{follow}</>:<section className="cr-panel">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-semibold"><FarmIcon label="Santé et prises en charge" />Suivi du troupeau</h3>
      <div className="flex flex-wrap gap-2">
        {billing&&(user?.roleId==="dg"||user?.roleId==="vet")&&<HerdTemplates/>}
        {write&&<Button size="sm" onClick={()=>setDraft(fresh())}>+ Bilan du troupeau</Button>}{follow}
      </div>
    </div>
    <p className="mt-2 text-sm text-gray-500">Bilan général, actes collectifs et soins séparés, avec ou sans numéro de boucle.</p>
    {billing&&farm.visits.filter(v=>v.roundId).map(visit=>{
      const invoice=db.invoices.find(i=>(i.herdRoundId===visit.roundId||i.ruralVisit===visit.id)&&i.status!=="annulee");
      return <div className="cr-line" key={visit.id}><div>{display(visit.date)} · {visit.purpose}
        {!!invoice?.herdUsage?.length&&<details className="text-sm"><summary><FarmIcon label="Produits et doses" />Produits et doses du bilan</summary>
          {invoice.herdUsage.map(u=><div key={u.productId}><strong>{u.name} · {u.qty} {u.unit}</strong>
            <p>{u.groups.map(g=>g.label+" "+g.count+" × "+g.dose+" "+u.unit).join(" · ")}</p>
            {u.draws&&<p>{u.draws.map(x=>"Lot "+x.lotRef+" · "+x.qty+" "+u.unit).join(" / ")} · Reste après bilan {u.left} {u.unit} · Perte {u.wasted} {u.unit}</p>}
          </div>)}
        </details>}</div>
        {invoice && invoice.authorId!==user?.id && !can("facturation","figures")?<span>Facture déjà créée</span>:invoice?<Link className="underline" href={"/facturation/factures/"+invoice.id}>{invoice.code} · {invoice.status==="brouillon"?"Ouvrir le brouillon":invoice.status.replaceAll("_"," ")}</Link>:
        <Button size="xs" variant="outline" onClick={()=>setBill({farmId:farm.id,roundId:visit.roundId!,charges:[]})}>Facturer ce bilan</Button>}
      </div>;
    })}
    {bill&&<AppModal isOpen size="xl" title="Facturer le bilan" onClose={()=>setBill(null)} footer={<Button size="sm" disabled={!bill.charges.length} onClick={()=>{if(run(saveHerdRound,bill).ok)setBill(null)}}>Créer le brouillon</Button>}>
      <p className="mb-4 whitespace-pre-line">{farm.visits.find(x=>x.roundId===bill.roundId)?.report}</p>
      <RoundCharges lines={bill.charges} change={charges=>setBill({...bill,charges})}/>
    </AppModal>}
    {pending.length>0&&<div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong><FarmIcon label="Actes reportés" />Actes reportés ({active.length})</strong>
        {pending.length>active.length&&<button type="button" className="text-sm underline" onClick={()=>setHistory(!history)}>{history?"Masquer les actes clos":"Voir les actes clos"}</button>}
      </div>
      {(history?pending:active).map(({c,p})=><div className="cr-line" key={c.id+p.kind}>
        <div><button type="button" onClick={()=>onOpen(c.id)} className="font-semibold underline">{c.code} · {c.fieldMark}</button> · {c.count} {c.species} · {farm.lots.find(l=>l.id===c.lotId)?.name??"Hors lot"}
          <p className="text-sm text-gray-500">Visite du {display(c.openedAt)} · {c.complaint} · {userName(db,c.vetId)}</p>
          <p className="text-sm"><FarmIcon label={roundLabel(p.kind)} />{roundLabel(p.kind)} · {({review:"À réévaluer",plan:"Programmé",done:"Réalisé",cancel:"Annulé"})[p.status]} · {display(p.date)} {p.date<=today&&["review","plan"].includes(p.status)&&<strong> · {p.date===today?"Aujourd’hui":"En retard"}</strong>}</p>
          {p.note&&<p className="text-sm text-gray-500">{p.note} · {userName(db,p.byId)}</p>}
        </div>
        {write&&["review","plan"].includes(p.status)&&<Button size="xs" variant="outline" onClick={()=>setEdit({farmId:farm.id,caseId:c.id,kind:p.kind,action:c.status==="deces"?"cancel":"plan",date:p.date>today?p.date:today,note:""})}>Mettre à jour</Button>}
      </div>)}
    </div>}
    {edit&&<AppModal isOpen onClose={()=>setEdit(null)} title={roundLabel(edit.kind)+" · "+pending.find(x=>x.c.id===edit.caseId)?.c.fieldMark} description="La date de contrôle ne confirme pas la réalisation. Notez la décision après réévaluation."
      footer={<Button size="sm" onClick={()=>{if(run(saveHerdRound,edit).ok)setEdit(null)}}>Enregistrer</Button>}>
      <div className="cr-form"><label>Décision<select value={edit.action} onChange={e=>setEdit({...edit,action:e.target.value as RoundUpdate["action"],date:today,note:""})}><option value="plan">Programmer ou déplacer</option>{vet&&<option value="done">Confirmer l’acte réalisé pour tout ce groupe</option>}<option value="cancel">Annuler avec motif</option></select></label>
      <label>Date<input type="date" value={edit.date} onChange={e=>setEdit({...edit,date:e.target.value})}/></label>
      <label>{edit.action==="done"?"Produit utilisé":"Décision ou motif"}<input value={edit.note} onChange={e=>setEdit({...edit,note:e.target.value})}/></label></div>
    </AppModal>}
    </section>}
    {saved&&<AppModal isOpen size="lg" title="Visite enregistrée" onClose={()=>finish("")}>
      <div className="cr-form"><VisitReport visit={saved}/><details><summary className="cursor-pointer">PDF et WhatsApp</summary><RuralPDF farm={farm} visit={saved}/></details>
      <p>Retrouvez le rapport dans Visites et historique, les contrôles dans l’agenda et les soins dans Santé et prises en charge.</p>
      {invoice?<Link className="underline" href={"/facturation/factures/"+invoice.id}>Ouvrir le brouillon · {invoice.code}</Link>:billing&&<p>Pour facturer ultérieurement, utilisez « Facturer ce bilan » dans Santé et prises en charge.</p>}</div>
    </AppModal>}
    {v&&<AppModal isOpen size="xl" title={v.review?"Visite de suivi":"Nouvelle visite d’exploitation"} onClose={()=>{if(window.confirm("Quitter sans enregistrer cette visite ?"))setDraft(null)}}
      description={farm.name+" · Ouvrez les rubriques utiles. Les contrôles sont ajoutés à l’agenda."}
      footer={<><Button size="sm" variant="outline" onClick={()=>setDraft(null)}>Annuler</Button><Button size="sm" disabled={rest<0} onClick={()=>{if(run(saveHerdRound,v).ok){finish(v.token);setDraft(null)}}}>{v.charges?.length||extras.length||automatic.length?"Enregistrer et créer la facture brouillon":"Enregistrer la visite"}</Button></>}>
      <div className="cr-form">
        {v.review&&<>
          <RecoveryBoard farm={farm} visit={v} change={catchUp=>set({catchUp})}/>
          <VisitReviewPanel farm={farm} review={v.review} date={v.date} change={review=>set({review,catchUp:v.catchUp?.filter(a=>review.cases.some(r=>r.caseId===a.caseId&&r.state==="gueri")||db.careCases?.some(c=>c.id===a.caseId&&c.status==="gueri"))})}/>
        </>}
        <VisitPart n={1} title="Visite et équipe" icon="Équipe" info={display(v.date)}>
        {field("purpose")}
        {!!missions.length&&<label>Mission associée<select disabled={!!missionId} value={v.missionId||""} onChange={e=>set(attach(e.target.value))}><option value="">Visite indépendante</option>{missions.map(m=><option key={m.id} value={m.id}>{m.code} · {m.objective}</option>)}</select></label>}
        <label>Durée sur place (minutes)<input type="number" min="0" value={v.duration??""} onChange={e=>set({duration:Number(e.target.value)})}/></label>
        {linked&&<p>{linked.objective} · {linked.teamDirectives}</p>}
        {v.results?.map((r,i)=><div key={i} className="cr-grid">
          <label>{r.label}<select value={r.state} onChange={e=>set({results:v.results?.map((x,j)=>i===j?{...x,state:e.target.value as typeof r.state}:x)})}><option>réalisée</option><option>partielle</option><option>reportée</option></select></label>
          <label>Précision ou motif<input value={r.reason} onChange={e=>set({results:v.results?.map((x,j)=>i===j?{...x,reason:e.target.value}:x)})}/></label>
        </div>)}
        <div className="cr-grid">
          <label>Date de visite<input type="date" max={today} value={v.date} onChange={e=>set({date:e.target.value})}/></label>
          <label>Vétérinaire responsable<select value={v.vetId} onChange={e=>set({vetId:e.target.value})}><option value="">Choisir</option>{opts.vets.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
        </div>
        <VisitTeam value={v.teamIds} change={teamIds=>set({teamIds})}/>
        </VisitPart>
        <VisitPart n={2} title="Infrastructures" icon="Établissements">{field("buildings")}{field("hygiene")}
          <PhotoStrip label="Photos du rapport" photos={v.photos??[]} max={6} onChange={photos=>set({photos})}/>
        </VisitPart>
        <VisitPart n={3} title="Superficie, environnement et pâturages" icon="Localisation">{field("area")}{field("pasture")}</VisitPart>
        <VisitPart n={4} title="Alimentation et abreuvement" icon="Aliment">{field("feed")}{field("water")}</VisitPart>
        <VisitPart n={5} title="Évaluation sanitaire du troupeau" icon="Cheptel" info={v.total?v.total+" examinés":undefined}>
        <p>Pour une visite technique sans examen d’animaux, laissez le lot et l’effectif vides.</p>
        <div className="cr-grid">
          <label>Lot<select value={v.lotId} onChange={e=>{const l=farm.lots.find(a=>a.id===e.target.value);set({lotId:e.target.value,species:l?.species??"",total:l?currentHeadcount(farm,l.id):0})}}><option value="">Sans lot enregistré</option>{farm.lots.filter(l=>l.status==="actif").map(l=><option value={l.id} key={l.id}>{l.name} · {l.species}</option>)}</select></label>
          <label>Espèce<input value={v.species} disabled={!!v.lotId} placeholder="Ex. Ovin" onChange={e=>set({species:e.target.value})}/></label>
          <label>Effectif examiné<input type="number" min="1" value={v.total||""} onChange={e=>set({total:Number(e.target.value)})}/></label>
        </div>
        <label>Bilan général<textarea value={v.report} placeholder="Constats, observations et consignes générales" onChange={e=>set({report:e.target.value})}/></label>
        <div className="cr-summary" aria-live="polite">{v.total} examinés · {separate} à part · {rest<0?"Effectif dépassé":rest+" dans le groupe restant"}</div>
        </VisitPart>
        <VisitPart n={6} title="Interventions collectives" icon="Vaccination" info={v.actions.length?v.actions.length+" ligne(s)":undefined}>
        <strong><FarmIcon label="Résultat" />Actes réalisés sur le groupe restant ({Math.max(0,rest)})</strong>
        <p>Pour plusieurs vaccins inclus dans un forfait, indiquez les produits ensemble et comptez chaque animal une fois. {billing?"Détaillez les volumes dans le forfait ci-dessous.":""}</p>
        {(db.prophylaxisPlans??[]).filter(p=>p.farmId===farm.id&&p.status==="en_cours").flatMap(p=>p.steps.filter(s=>s.status==="a_faire"&&["vaccination","deparasitage"].includes(s.kind)).map(s=>
          <Button key={p.id+s.id} size="xs" variant="outline" disabled={v.actions.some(a=>a.stepId===s.id)||!!v.species&&v.species!==p.species||!!p.lotId&&!!v.lotId&&p.lotId!==v.lotId}
            onClick={()=>set({species:p.species,lotId:p.lotId||v.lotId,total:v.total||p.count||0,actions:[...v.actions,{stepId:s.id,kind:s.kind as Prevention,group:p.groupLabel||p.name,count:(p.count??0)-(s.fieldCount??0),product:s.product||""}]})}>+ {p.code} · {s.label} · {display(s.dueDate)}{p.count?" · reste "+(p.count-(s.fieldCount||0)):""}</Button>))}
        {v.actions.map((a,i)=><div key={i} className="cr-grid">
          {(["male","female","age"] as const).map(k=><label key={k}>{k==="male"?"Mâles":k==="female"?"Femelles":"Classe d’âge"}<input type={k==="age"?"text":"number"} min="0" value={a[k]??""} onChange={e=>set({actions:v.actions.map((x,j)=>j===i?{...x,[k]:k==="age"?e.target.value:e.target.value===""?undefined:Number(e.target.value)}:x)})}/></label>)}
          {billing&&<label>Prix par sujet (vide si forfait en rubrique 11)<input type="number" min={0} value={a.price??""} onChange={e=>set({actions:v.actions.map((x,j)=>j===i?{...x,price:e.target.value===""?undefined:Number(e.target.value)}:x)})}/></label>}
          <label>{roundLabel(a.kind)} · nombre<input type="number" min="1" max={rest} value={a.count||""} onChange={e=>set({actions:v.actions.map((x,j)=>j===i?{...x,count:Number(e.target.value)}:x)})}/></label>
          <label>Groupe ou repère<input value={a.group??""} onChange={e=>set({actions:v.actions.map((x,j)=>j===i?{...x,group:e.target.value}:x)})}/></label>
          <label>Produit utilisé<input value={a.product} onChange={e=>set({actions:v.actions.map((x,j)=>j===i?{...x,product:e.target.value}:x)})}/></label>
          <button type="button" className="underline" onClick={()=>set({actions:v.actions.filter((_,j)=>j!==i)})}>Retirer cet acte</button>
        </div>)}
        <div className="flex flex-wrap gap-2">{kinds.map(k=><Button key={k} size="xs" variant="outline" disabled={rest<=0} onClick={()=>set({actions:[...v.actions,{kind:k,count:0,product:""}]})}><FarmIcon label={roundLabel(k)}/>+ {roundLabel(k)}</Button>)}</div>
        </VisitPart>
        <VisitPart n={7} title="Animaux malades et soins individuels" icon="Santé et prises" info={v.rows.length?v.rows.length+" dossier(s)":undefined}>
        <strong><FarmIcon label="Santé et prises" />Animaux à suivre séparément</strong>
        <p>Une ligne par animal ou sous-groupe distinct ayant les mêmes soins et échéances. Chaque ligne recevra un numéro de suivi. Sans boucle, notez un repère que l’éleveur pourra retrouver.</p>
        {v.rows.map((r,i)=><div key={i} className="cr-panel cr-form">
          <div className="flex justify-between"><strong>Cas {i+1}</strong><button type="button" className="underline" onClick={()=>set({rows:v.rows.filter((_,j)=>j!==i),tests:v.tests?.filter(t=>t.subject!=="new-"+i).map(t=>t.subject.startsWith("new-")&&Number(t.subject.slice(4))>i?{...t,subject:"new-"+(Number(t.subject.slice(4))-1)}:t)})}>Retirer</button></div>
          <div className="cr-grid">
            <label>Identification<select value={r.animalId??""} onChange={e=>row(i,{animalId:e.target.value||undefined,count:1})}><option value="">Sans boucle</option>{(farm.animals??[]).filter(a=>a.status==="present"&&a.species===v.species&&(!v.lotId||!a.lotId||a.lotId===v.lotId)).map(a=><option key={a.id} value={a.id}>{a.tag} {a.name}</option>)}</select></label>
            {!r.animalId&&<label>Repère sur place<input value={r.mark} placeholder="Enclos B, tache blanche" onChange={e=>row(i,{mark:e.target.value})}/></label>}
            <label>Nombre<input type="number" disabled={!!r.animalId} min="1" value={r.count||""} onChange={e=>row(i,{count:Number(e.target.value)})}/></label>
          </div>
          <div className="cr-grid">
            <label>Signes observés<input value={r.signs} onChange={e=>row(i,{signs:e.target.value})}/></label>
            <label>Soins réalisés, si applicable<input value={r.treatment} placeholder="Produit, dose, voie, durée" onChange={e=>row(i,{treatment:e.target.value})}/></label>
            <label>Contrôle prévu<input type="date" min={v.date} value={r.review} onChange={e=>row(i,{review:e.target.value})}/></label>
          </div>
          <div>Actes reportés à réévaluer {kinds.map(k=><button key={k} type="button" className="cr-chip" aria-pressed={r.pending.includes(k)} onClick={()=>row(i,{pending:r.pending.includes(k)?r.pending.filter(x=>x!==k):[...r.pending,k]})}>{r.pending.includes(k)?"✓ ":"+ "}{roundLabel(k)}</button>)}</div>
        </div>)}
        <div><Button size="xs" variant="outline" onClick={()=>set({rows:[...v.rows,{mark:"",count:1,signs:"",treatment:"",review:"",pending:[]}]})}>+ Animal ou sous-groupe</Button></div>
        <RuralTests farm={farm} v={v} set={set}/>
        </VisitPart>
        <VisitPart n={8} title="Prescriptions et traitements à poursuivre" icon="Produits et doses">
          {!v.rows.length?<p>Ajoutez d’abord un animal ou un sous-groupe dans la rubrique 07.</p>:<p>Le vétérinaire responsable renseigne les ordonnances à imprimer et à signer. Ajoutez les produits remis en rubrique 11 pour gérer le stock.</p>}
          {v.rows.map((r,i)=><label key={i}>Cas {i+1} · {farm.animals?.find(a=>a.id===r.animalId)?.tag||r.mark||"Repère à compléter"}
            <textarea rows={4} disabled={!vet||user?.id!==v.vetId} value={r.prescription??""} placeholder="Produit, dose, voie, fréquence, durée, consignes et délais d’attente éventuels" onChange={e=>row(i,{prescription:e.target.value})}/>
          </label>)}
        </VisitPart>
        <VisitPart n={9} title="Insuffisances et recommandations" icon="Conseils">{field("issues")}<p>Écrivez une nouvelle recommandation par ligne pour suivre son avancement séparément.</p>{field("advice")}
        {v.requests?.map((r,i)=><div key={i} className="cr-grid">
          <label>Objet<select value={r.category} onChange={e=>set({requests:v.requests?.map((x,j)=>i===j?{...x,category:e.target.value}:x)})}><option>Demande</option><option>Doléance</option><option>Devis</option><option>Urgence</option></select></label>
          <label>Parole de l’éleveur<textarea value={r.note} onChange={e=>set({requests:v.requests?.map((x,j)=>i===j?{...x,note:e.target.value}:x)})}/></label>
          <button type="button" onClick={()=>set({requests:v.requests?.filter((_,j)=>j!==i)})}>Retirer</button>
        </div>)}
        <div><Button size="xs" variant="outline" onClick={()=>set({requests:[...(v.requests??[]),{category:"Demande",note:""}]})}>+ Demande ou doléance</Button></div>
        </VisitPart>
        <VisitPart n={10} title="Plan d’action et délégation" icon="Programmes" info={tasks.length?tasks.length+" action(s)":undefined}>
          <ProgramPicker farm={farm} missionId={v.missionId} species={v.species}/>
          <p>Chaque action apparaît dans les tâches de l’équipe et le rapport remis à l’éleveur. Pour une note interne, utilisez « Note à suivre » sur la fiche.</p>
          {tasks.map((t,i)=><div className="cr-panel cr-form" key={i}>
            <label>Action<input value={t.title} onChange={e=>updateTask(i,{title:e.target.value})}/></label>
            <div className="cr-grid">
              <label>Responsable<select value={t.assigneeId} onChange={e=>updateTask(i,{assigneeId:e.target.value})}>
                <option value="">Choisir</option>{db.users.filter(u=>u.active&&!["confrere","editeur"].includes(u.roleId)).map(u=><option value={u.id} key={u.id}>{u.name}</option>)}
              </select></label>
              <label>Échéance<input type="date" min={v.date} value={t.dueDate} onChange={e=>updateTask(i,{dueDate:e.target.value})}/></label>
            </div>
            <button type="button" className="underline" onClick={()=>set({tasks:tasks.filter((_,j)=>j!==i)})}>Retirer cette action</button>
          </div>)}
          <div><Button size="xs" variant="outline" onClick={()=>set({tasks:[...tasks,{title:"",assigneeId:user?.id??"",dueDate:today}]})}>+ Ajouter une action</Button></div>
        </VisitPart>
        <VisitPart n={11} title="Facturation et gestion du stock" icon="Facturation" info={extras.length||v.charges?.length?((v.charges?.length??0)+extras.length)+" ligne(s)":undefined}>
          {billing?<>{!!extras.length&&<div className="cr-summary">Actes reportés déjà inclus · ne les ajoutez pas à nouveau
          {extras.map(a=>{const c=db.careCases?.find(c=>c.id===a.caseId);return <p key={a.caseId+a.kind}>{roundLabel(a.kind)} · {c?.code} · {a.charge?.label} · {formatXOF((a.charge?.unitPrice??0)*(c?.count??1))}</p>})}</div>}
          <label>Documents de vente<select value={v.split?"split":"one"} onChange={e=>set({split:e.target.value==="split"})}><option value="one">Facture globale</option><option value="split">Séparer actes et produits entiers</option></select></label>
          {automatic.map((x,i)=><p key={i}>Déjà inclus · {x.name} · {formatXOF(x.amount)}</p>)}
          {linked&&<div className="cr-summary">Stock emporté prioritaire · {linked.code}
            {linked.stock.map(s=><p key={s.id}>{db.products.find(p=>p.id===s.productId)?.name} · {s.reconciled?"rapproché":s.vol?(s.vol.out-s.vol.used-s.vol.billed-s.vol.back-s.vol.lost)+" "+s.vol.unit:s.transferred-s.delivered-s.returned-s.lost-s.consumed}</p>)}
            <p>Les produits absents du transfert seront pris en pharmacie. Déclarez les pertes et retours dans la mission.</p>
            {linked.estimate?.lines.map((l,i)=><button type="button" key={i} className="underline mr-3" disabled={v.charges?.some(c=>c.label===l.label)} onClick={()=>set({charges:[...(v.charges??[]),{label:l.label,qty:l.qty,unitPrice:l.unitPrice}]})}>+ {l.label} · estimation</button>)}
          </div>}
          <p>La validation de la facture déclenche la sortie de stock. Vérifiez les quantités avant de valider.</p><RoundCharges lines={v.charges??[]} change={charges=>set({charges})} extra={automatic.reduce((n,x)=>n+x.amount,0)+extras.reduce((sum,a)=>sum+(a.charge?.unitPrice??0)*(db.careCases?.find(c=>c.id===a.caseId)?.count??1),0)}/></>:<p>La facturation est réservée aux profils habilités.</p>}
        </VisitPart>
        <VisitPart n={12} title="Rapport et prochain rendez-vous" icon="Rapports">
          {can("agenda","create")&&<div className="cr-grid">
            <label>Prochaine visite du vétérinaire responsable (facultatif)<input type="datetime-local" min={today+"T00:00"} value={v.next??""} onChange={e=>set({next:e.target.value})}/></label>
            {v.next&&<label>Durée en minutes<input type="number" min={5} value={v.minutes||""} onChange={e=>set({minutes:Number(e.target.value)})}/></label>}
          </div>}
          <div className="cr-summary">{v.total} examinés · {v.actions.length} intervention(s) · {v.rows.length} dossier(s) · {tasks.length} action(s) · {v.photos?.length??0} photo(s)</div>
          <p>Le rapport et les ordonnances seront disponibles après enregistrement. Les montants figurent sur la facture séparée.</p>
        </VisitPart>
      </div>
    </AppModal>}
  </>
}

export function RuralHub({farm,mission}:{farm?:Farm;mission?:Mission}){
  const {db,can,user,today,run}=useDemo();
  const [fid,choose]=useState(mission?.farmIds[0]||farm?.id||"");
  const [review,setReview]=useState("");
  const [contact,edit]=useState<RuralAction>({rural:"contact",farmId:"",note:"",id:uid("int"),category:"Renseignements",channel:"appel",date:today,leader:user?.id,target:""});
  const [inv,pickInv]=useState(""),[vis,pickVisit]=useState("");
  const [test,setTest]=useState(""),[result,write]=useState(""),[dx,diagnose]=useState("");
  const f=farm||db.farms.find(x=>x.id===fid&&mission?.farmIds.includes(x.id));
  const m=mission;
  const approve=can("missions","update")&&m?.status==="en_cours";
  if(!can("exploitations","read")||!f)return null;
  const canEdit=can("exploitations","update");
  const canBill=can("facturation","create");
  const submit=(x:Pick<RuralAction,"rural"|"note">&Partial<RuralAction>)=>run(saveHerdRound,{farmId:f.id,missionId:m?.id,...x}).ok;
  const patch=(x:Partial<RuralAction>)=>edit({...contact,...x});
  const cases=(db.careCases??[]).filter(c=>c.farmId===f.id);
  const tests=f.interventions?.filter(i=>i.lab&&(!m||i.missionId===m.id))??[];
  const visits=f.visits.filter(v=>!m||v.missionId===m.id);
  const invoices=db.invoices.filter(i=>i.clientId===f.clientId&&i.kind==="facture"&&i.status!=="annulee"&&(can("facturation","figures")||i.authorId===user?.id));
  const related=invoices.filter(i=>m?i.ruralMission===m.id||i.lines.some(l=>l.source?.kind==="mission"&&l.source.id===m.id):i.ruralFarm===f.id||f.visits.some(v=>v.roundId&&v.roundId===i.herdRoundId));
  const messages=db.interactions.filter(i=>i.farmId===f.id&&(!m||i.missionId===m.id));
  const plans=db.prophylaxisPlans?.filter(p=>p.farmId===f.id&&p.status==="en_cours")??[];
  const tasks=db.tasks.filter(t=>t.recordKey==="farm:"+f.id&&t.status!=="termine");
  const team=db.users.filter(u=>u.active&&!["editeur","confrere"].includes(u.roleId));
  return <section className="cr-panel cr-form">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong><FarmIcon label="Cheptel"/>{m?"Dossier terrain · "+f.name:"Échanges, examens et factures liées"}</strong>
      {m&&m.farmIds.length>1&&<select aria-label="Exploitation de la mission" value={fid} onChange={e=>{choose(e.target.value);pickInv("");pickVisit("");setTest("");edit({...contact,note:""})}}>{db.farms.filter(x=>m.farmIds.includes(x.id)).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>}
      {m&&approve&&canEdit&&<HerdRound key={f.id} quick farm={f} missionId={m.id} onOpen={()=>{}}/>}
      {m&&can("missions","read")&&<Link className="underline" href="/missions/rapports">Rapports d’activités rurales</Link>}
    </div>
    {m&&<div className="flex flex-wrap gap-3">
      <span><FarmIcon label="Cheptel"/>{f.lots.filter(l=>l.status==="actif").reduce((n,l)=>n+currentHeadcount(f,l.id),0)} animaux</span>
      <span><FarmIcon label="Santé et prises"/>{nb(cases.filter(x=>x.status==="en_cours").length,"cas ouvert","cas ouverts")}</span>
      <span><FarmIcon label="Prophylaxie"/>{nb(plans.length,"programme actif","programmes actifs")}</span>
      <span><FarmIcon label="Analyses"/>{nb(tests.filter(t=>t.lab?.status!=="resultat").length,"résultat attendu","résultats attendus")}</span>
      <span><FarmIcon label="Programmes"/>{nb(tasks.length,"action en cours","actions en cours")}</span>
    </div>}
    <details><summary className="cursor-pointer font-medium"><FarmIcon label="Contacts"/>Échanges, demandes et urgences · {messages.length}</summary>
      {canEdit&&<div className="cr-form mt-3">
        <div className="cr-grid">
          <label>Canal<select value={contact.channel} onChange={e=>patch({channel:e.target.value as RuralAction["channel"]})}>{["appel","whatsapp","sms","email","visite"].map(x=><option key={x}>{x}</option>)}</select></label>
          <label>Objet<select value={contact.category} onChange={e=>patch({category:e.target.value,target:e.target.value==="Urgence"?"urgence":e.target.value==="Devis"?"quote":""})}>{["Renseignements","Prise de nouvelles","Visite","Devis","Doléance","Urgence"].map(x=><option key={x}>{x}</option>)}</select></label>
        </div>
        <label>Échange avec l’éleveur<textarea value={contact.note} onChange={e=>patch({note:e.target.value})}/></label>
        <div className="cr-grid">
          <label>Suite à donner<select value={contact.target} onChange={e=>patch({target:e.target.value as RuralAction["target"]})}>
            <option value="">Consigner seulement</option><option value="task">Déléguer ou rappeler</option><option value="quote">Confier la préparation du devis</option>{canBill&&<option value="estimate">Créer un devis brouillon</option>}
            {can("missions","create")&&<><option value="visite">Planifier une visite</option><option value="mission">Planifier une mission</option><option value="urgence">Ouvrir une urgence</option></>}
          </select></label>
          {contact.target==="estimate"&&<label>Montant du devis (FCFA)<input type="number" min={1} value={contact.amount||""} onChange={e=>patch({amount:Number(e.target.value)})}/></label>}
          {contact.target&&contact.target!=="estimate"&&<label>Responsable<select value={contact.leader} onChange={e=>patch({leader:e.target.value})}>{team.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
          {contact.target==="urgence"?<label>Gravité<select value={contact.severity||"moderee"} onChange={e=>patch({severity:e.target.value as RuralAction["severity"]})}><option value="moderee">Modérée</option><option value="grave">Grave</option><option value="vitale">Vitale</option></select></label>:contact.target&&contact.target!=="estimate"&&<label>Échéance<input type="date" value={contact.date} onChange={e=>patch({date:e.target.value})}/></label>}
        </div>
        <div><Button size="sm" disabled={!contact.note.trim()} onClick={()=>{if(submit({...contact,farmId:f.id}))edit({...contact,id:uid("int"),note:"",target:"",category:"Renseignements"})}}>Enregistrer l’échange et sa suite</Button></div>
      </div>}
      {messages.map(x=><div className="cr-line" key={x.id}><span>{x.urgent&&<strong>Urgence · </strong>}{x.date.slice(0,10)} · {x.channel} · {x.summary}</span>
        {x.quoteId&&canBill&&<Link className="underline" href={"/facturation/devis/"+x.quoteId}>Devis</Link>}
        {x.missionId&&can("missions","read")&&<Link className="underline" href={"/missions/"+x.missionId}>Mission</Link>}
        {canEdit&&<button className="underline" type="button" onClick={()=>patch({note:x.summary,target:"task"})}>Reprendre la demande</button>}</div>)}
    </details>
    {m&&<details><summary className="cursor-pointer font-medium"><FarmIcon label="Programmes"/>Actions et contrôles de l’exploitation</summary>
      {tasks.map(t=><p key={t.id}>{t.title} · {userName(db,t.assigneeId)} · {t.dueDate} · {farmTaskState(t)}</p>)}
      {cases.filter(c=>c.status==="en_cours").map(c=><Link key={c.id} className="block underline" href={"/exploitations/"+f.id+"?suivi="+c.id}>{c.code} · {c.fieldMark||c.species} · {c.complaint} · {c.nextCheck}</Link>)}
    </details>}
    {canEdit&&<ProgramPicker key={"program"+f.id} farm={f} missionId={m?.id}/>}
    <details><summary className="cursor-pointer font-medium"><FarmIcon label="Analyses"/>Examens et diagnostics · {tests.length}</summary>
      <p>Ajoutez un examen en rubrique 07 de la visite. La saisie du résultat ne crée aucune nouvelle facture.</p>
      {tests.map(t=>{const c=cases.find(c=>c.id===t.caseId);return <div className="cr-panel mt-3" key={t.id}>
        <b>{t.date} · {t.lab?.test} · {c?.code||t.species}</b><p>{t.lab?.name} · {t.problem} · {t.lab?.result||"Résultat attendu"}</p>
        {c?.diagnosis&&<p>Diagnostic retenu · {c.diagnosis}</p>}
        {canEdit&&["vet","dg"].includes(user?.roleId||"")&&<button className="underline" onClick={()=>{setTest(t.id);write(t.lab?.result||"");diagnose(c?.diagnosis||"")}}>Renseigner le résultat</button>}
        {test===t.id&&<div className="cr-form"><label>Résultat<textarea value={result} onChange={e=>write(e.target.value)}/></label>
          {c&&<label>Diagnostic réévalué<input value={dx} onChange={e=>diagnose(e.target.value)}/></label>}
          <Button size="xs" onClick={()=>{if(submit({rural:"lab",id:t.id,note:result,diagnosis:dx}))setTest("")}}>Valider le résultat</Button></div>}
      </div>})}
    </details>
    <details><summary className="cursor-pointer font-medium"><FarmIcon label="Historique"/>Chronologie et documents</summary>
      {[...visits.map(v=>({date:v.date,id:v.id,label:v.purpose,visit:v})),...messages.map(i=>({date:i.date,id:i.id,label:i.summary,visit:undefined})),...(f.interventions??[]).filter(i=>!m||i.missionId===m.id).map(i=>({date:i.date,id:i.id,label:[i.kind,i.count,i.species,i.product,i.lab?.test,i.lab?.result].filter(Boolean).join(" · "),visit:undefined}))].sort((a,b)=>b.date.localeCompare(a.date)).map(x=><div key={x.id} className="mt-3"><b>{x.date.slice(0,10)}</b> · {x.label}{x.visit&&<VisitReport visit={x.visit}/>}</div>)}
    </details>
    {canBill&&<details><summary className="cursor-pointer font-medium"><FarmIcon label="Facturation"/>Factures liées · {related.length}</summary>
      {related.map(i=><Link key={i.id} href={"/facturation/factures/"+i.id} className="block underline">{i.code} · {i.status.replaceAll("_"," ")}</Link>)}
      {canEdit&&<div className="cr-form mt-3">
        <p>Rattachez uniquement les prestations déjà couvertes. Aucun nouveau mouvement de stock ni encaissement.</p>
        <div className="cr-grid"><label>Facture existante<select value={inv} onChange={e=>pickInv(e.target.value)}><option value="">Choisir</option>{invoices.map(i=><option key={i.id} value={i.id}>{i.code} · {i.date}</option>)}</select></label>
        <label>Visite<select value={vis} onChange={e=>pickVisit(e.target.value)}><option value="">{m?"Mission entière":"Choisir une visite"}</option>{visits.map(v=><option key={v.id} value={v.id}>{v.date} · {v.purpose}</option>)}</select></label></div>
        <div><Button size="xs" disabled={!inv||!m&&!vis} onClick={()=>{if(submit({rural:"link",id:inv,round:vis,note:""})){pickInv("");pickVisit("")}}}>Lier la facture</Button></div>
      </div>}
    </details>}
    {m&&approve&&canEdit&&<div className="cr-form">
      <div className="cr-summary">{m.interventionsDone.length} action(s) réalisée(s) · {m.plannedInterventions.filter(x=>!m.interventionsDone.includes(x)).length} à revoir · {m.stock.filter(x=>!x.reconciled).length} ligne(s) de stock à rapprocher</div>
      {m.reviewNote&&<p className="cr-summary">Retour du DG · {m.reviewNote}</p>}
      {m.validation==="pending"?<><strong>Rapport en attente de validation</strong>
        {user?.roleId==="dg"&&<><label>Commentaire du DG<textarea value={review} onChange={e=>setReview(e.target.value)}/></label>
          <div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>submit({rural:"changes",note:review})}>Demander une correction</Button><Button size="sm" onClick={()=>submit({rural:"approve",note:review})}>Valider et clôturer</Button></div></>}
      </>:<div><Button size="sm" variant="outline" disabled={!m.report.trim()} onClick={()=>submit({rural:"submit",note:""})}>Soumettre au DG</Button></div>}
    </div>}
  </section>
}

export function ruralWorkbook(rows:(string|number)[][]){
  const esc=(s:string)=>s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const ns="http://schemas.openxmlformats.org/";
  const rel=ns+"officeDocument/2006/relationships";
  const sheet=ns+"spreadsheetml/2006/main";
  const refs=(type:string,path:string)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+path+'"/></Relationships>';
  const files={
    "[Content_Types].xml":'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels":refs("officeDocument","xl/workbook.xml"),
    "xl/workbook.xml":'<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="Activités" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":refs("worksheet","worksheets/sheet1.xml"),
    "xl/worksheets/sheet1.xml":'<worksheet xmlns="'+sheet+'"><cols><col min="1" max="24" width="22" customWidth="1"/></cols><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((x,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" '+(typeof x==="number"?'t="n"><v>'+x+'</v>':'t="inlineStr"><is><t xml:space="preserve">'+esc(x)+'</t></is>')+'</c>').join("")+'</row>').join("")+'</sheetData></worksheet>'
  };
  return makeZip(Object.entries(files).map(([name,xml])=>({name,data:new TextEncoder().encode(xml)})));
}

export function fieldExport(title:string,rows:(string|number)[][],excel:boolean){
  if(excel){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(ruralWorkbook([[title],...rows]));a.download="Cliva-activites.xlsx";a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);return;
  }
  const win=window.open("","_blank");
  if(!win){window.alert("Autorisez la fenêtre d’impression.");return}
  win.opener=null;
  const doc=win.document;
  doc.title=title;
  const add=(parent:HTMLElement,tag:string,text="")=>{const el=doc.createElement(tag);el.textContent=text;parent.appendChild(el);return el};
  add(doc.head,"style","@page{size:landscape;margin:12mm}body{font:12px Arial;color:#183746}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px;border:1px solid #bed3cc;white-space:pre-wrap;overflow-wrap:anywhere}th{color:#075950}tr{break-inside:avoid}");
  add(doc.body,"h1",title);
  const table=add(doc.body,"table");
  rows.forEach((r,i)=>{const tr=add(table,"tr");r.forEach(x=>add(tr,i?"td":"th",String(x)))});
  win.print();
}

export function RuralReports(){
  const {db,user,run,can,today}=useDemo();
  const [from,start]=useState(today.slice(0,4)+"-01-01"),[to,end]=useState(today);
  const [filters,filter]=useState<Record<string,string>>({});
  const [hidden,hide]=useState<string[]>([]);
  const [selected,pick]=useState<string[]>([]);
  const [mode,select]=useState("Activités sanitaires");
  const [correction,adjust]=useState<RuralAction|null>(null);
  if(!can("exploitations","read"))return null;
  const figures=can("facturation","figures")&&can("facturation","read");
  const labels={vaccination:"Vaccination",deparasitage:"Déparasitage",traitement:"Traitement",analyse:"Analyse",prelevement:"Prélèvement",autopsie:"Autopsie",conseil:"Conseil",autre:"Autre"};
  const rows=db.farms.flatMap(f=>(f.interventions??[]).map(i=>{
    const c=db.careCases?.find(c=>c.id===i.caseId);
    const mission=db.missions.find(m=>m.id===i.missionId);
    const animal=i.animalId||c?.animalId;
    const cells:Record<string,string|number>={Date:i.date.slice(0,10),Exploitation:f.name,Région:f.region||"",Localité:f.location||"",Espèce:i.species,Intervention:labels[i.kind],Groupe:i.group||f.lots.find(l=>l.id===i.lotId)?.name||"",Effectif:i.count,Mâles:i.male??"",Femelles:i.female??"","Sexe inconnu":i.count-(i.male||0)-(i.female||0),Âge:i.age||"",Produit:i.product||i.lab?.test||"",Pathologie:c?.diagnosis||i.problem||c?.complaint||"",Collaborateur:userName(db,i.byId),Mission:mission?.code||"",Programme:db.prophylaxisPlans?.find(p=>p.steps.some(s=>s.logId===i.id||s.fieldLogs?.includes(i.id)))?.name||"",Animal:f.animals?.find(a=>a.id===animal)?.tag||c?.fieldMark||"",Résultat:i.lab?.result||""};
    return {f,i,cells,animal:animal?f.id+"-"+animal:""};
  }));
  const match=(d:string)=>d.slice(0,10)>=from&&d.slice(0,10)<=to;
  const farms=db.farms.filter(f=>!selected.length||selected.includes(f.id));
  const base=rows.filter(r=>match(r.i.date)&&farms.includes(r.f));
  const data=base.filter(r=>Object.entries(filters).every(([k,v])=>!v||(k==="Sexe"?Number(r.cells[v])>0:String(r.cells[k])===v))).sort((a,b)=>b.i.date.localeCompare(a.i.date));
  const amount=(i:FarmIntervention)=>filters.Sexe==="Mâles"?i.male||0:filters.Sexe==="Femelles"?i.female||0:filters.Sexe?i.count-(i.male||0)-(i.female||0):i.count;
  const total=data.reduce((n,r)=>n+amount(r.i),0);
  const unique=new Set(data.filter(r=>r.animal).map(r=>r.animal)).size;
  const anon=data.filter(r=>!r.animal).reduce((n,r)=>n+amount(r.i),0);
  const ids=farms.map(f=>f.id);
  const missions=db.missions.filter(m=>m.farmIds.some(id=>ids.includes(id))&&match(m.date));
  const cases=db.careCases?.filter(c=>ids.includes(c.farmId)&&match(c.openedAt))??[];
  const visits=farms.flatMap(f=>f.visits.filter(v=>match(v.date)).map(v=>({f,v})));
  const invoices=figures?db.invoices.filter(i=>i.status!=="annulee"&&match(i.date)&&(i.ruralFarm?ids.includes(i.ruralFarm):i.lines.some(l=>l.source?.kind==="mission"&&missions.some(m=>m.id===l.source?.id&&farms.some(f=>f.clientId===i.clientId&&m.farmIds.includes(f.id)))))):[];
  const clinical=mode==="Activités sanitaires";
  const allHeaders=Object.keys(rows[0]?.cells??{});
  let headers=allHeaders.filter(h=>!hidden.includes(h));
  let body:(string|number)[][]=data.map(r=>headers.map(k=>r.cells[k]));
  if(mode==="Cas cliniques"){
    headers=["Date","Exploitation","Dossier","Espèce","Repère","Motif","Diagnostic","État","Contrôle"];
    body=cases.map(c=>[c.openedAt,farms.find(f=>f.id===c.farmId)?.name||"",c.code,c.species,c.fieldMark||"",c.complaint,c.diagnosis,c.status,c.nextCheck||""]);
  }else if(mode==="Visites techniques"){
    headers=["Date","Exploitation","Objet","Durée (min)","Rapport"];
    body=visits.map(({f,v})=>[v.date,f.name,v.purpose,v.minutes??"",v.report]);
  }else if(mode==="Missions internes"){
    headers=["Date","Mission","Responsable","Statut","Objectif","Actions","Rapport"];
    body=missions.map(m=>[m.date,m.code,userName(db,m.leaderId),m.validation||m.status,m.objective,m.actionItems.map(a=>a.label+(a.done?" ✓":"")).join("\n"),m.report]);
  }else if(mode==="Facturation"&&figures){
    headers=["Date","Facture","Client","Statut","Total FCFA","Solde FCFA"];
    body=invoices.map(i=>[i.date,i.code,i.payerName,i.status,invoiceTotal(i),invoiceBalance(db,i)]);
  }
  const grouped=Array.from(new Set(data.map(r=>r.i.kind))).map(k=>{
    const subset=data.filter(r=>r.i.kind===k);
    return [labels[k],subset.reduce((n,r)=>n+amount(r.i),0),new Set(subset.filter(r=>r.animal).map(r=>r.animal)).size,subset.filter(r=>!r.animal).reduce((n,r)=>n+amount(r.i),0)];
  });
  const title=mode+" · "+from+" — "+to+(clinical?" · "+Object.values(filters).filter(Boolean).join(" · "):"");
  const output=[headers,...body];
  if(clinical)output.push([],["Acte","Participations","Identifiés distincts","Sans identifiant"],...grouped,[],["Participations",total],["Animaux identifiés distincts",unique],["Participations sans identifiant",anon]);
  return <section className="cr-panel cr-form">
    <strong><FarmIcon label="Rapports"/>Rapports d’activités rurales</strong>
    <div className="cr-summary">{farms.length} exploitation(s) sélectionnée(s) · {missions.length} mission(s) · {visits.length} visite(s) · {cases.length} cas · {cases.filter(c=>c.status==="gueri").length} guérison(s) · {cases.filter(c=>c.status==="deces").length} décès</div>
    <div className="cr-grid"><label>Rapport<select value={mode} onChange={e=>select(e.target.value)}>{["Activités sanitaires","Cas cliniques","Visites techniques","Missions internes",...(figures?["Facturation"]:[])].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Du<input type="date" value={from} onChange={e=>start(e.target.value)}/></label><label>Au<input type="date" value={to} onChange={e=>end(e.target.value)}/></label>
    </div>
    <details><summary className="cursor-pointer">Exploitations · {selected.length||"Toutes"}</summary><div className="flex flex-wrap gap-2 mt-3">
      {db.farms.map(f=><button key={f.id} type="button" className="cr-chip" aria-pressed={selected.includes(f.id)} onClick={()=>pick(selected.includes(f.id)?selected.filter(id=>id!==f.id):[...selected,f.id])}>{f.name} · {f.code}</button>)}
    </div></details>
    {clinical&&<>
      <div className="cr-grid">{["Intervention","Espèce","Sexe"].map(k=><label key={k}>{k}<select value={filters[k]||""} onChange={e=>filter({...filters,[k]:e.target.value})}><option value="">Tous</option>{(k==="Sexe"?["Mâles","Femelles","Sexe inconnu"]:Array.from(new Set(base.map(r=>r.cells[k])))).map(v=><option key={v}>{v}</option>)}</select></label>)}</div>
      <details><summary className="cursor-pointer">Autres filtres et colonnes</summary>
        <div className="cr-grid mt-3">{["Région","Localité","Groupe","Âge","Pathologie","Produit","Collaborateur","Mission","Programme"].map(k=><label key={k}>{k}<select value={filters[k]||""} onChange={e=>filter({...filters,[k]:e.target.value})}><option value="">Tous</option>{Array.from(new Set(base.map(r=>r.cells[k]).filter(Boolean))).map(v=><option key={v}>{v}</option>)}</select></label>)}</div>
        <div className="flex flex-wrap gap-2 mt-3">{allHeaders.map(h=><button className="cr-chip" key={h} aria-pressed={!hidden.includes(h)} onClick={()=>hide(hidden.includes(h)?hidden.filter(x=>x!==h):[...hidden,h])}>{h}</button>)}</div>
      </details>
      <div className="cr-summary">{total} participations {filters.Sexe||""} · {unique} animaux identifiés distincts · {anon} participations sans identifiant</div>
      <div className="flex flex-wrap gap-3">{grouped.map(r=><strong key={r[0]}>{r[0]} · {r[1]}</strong>)}</div>
      <p>Un animal peut participer à plusieurs actes. Les effectifs sans identifiant ne permettent pas un décompte individuel. Les lignes conservent la composition complète des groupes.</p>
    </>}
    <div className="flex flex-wrap items-center gap-2">
      <b>{body.length} ligne(s)</b>
      <Button size="xs" disabled={!body.length||!headers.length} onClick={()=>fieldExport(title,output,false)}>Imprimer / PDF</Button>
      <Button size="xs" variant="outline" disabled={!body.length||!headers.length} onClick={()=>fieldExport(title,output,true)}>Excel</Button>
      <button className="underline" onClick={()=>{pick([]);filter({});hide([])}}>Tous les filtres par défaut</button>
    </div>
    <div className="overflow-x-auto max-h-96"><table className="w-full text-left text-sm"><thead><tr>{headers.map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{body.map((r,i)=><tr key={i}>{r.map((x,j)=><td className="p-2" key={j}>{x}</td>)}{clinical&&can("exploitations","update")&&<td><button className="underline" onClick={()=>{const {f,i:it}=data[i];adjust({rural:"correct",farmId:f.id,id:it.id,note:"",count:it.count,age:it.age,male:it.male,female:it.female})}}>Corriger</button></td>}</tr>)}</tbody></table></div>
    {correction&&<AppModal isOpen title="Corriger la répartition" onClose={()=>adjust(null)} footer={<Button size="sm" onClick={()=>{if(run(saveHerdRound,correction).ok)adjust(null)}}>Enregistrer</Button>}>
      <div className="cr-form">{(["count","male","female"] as const).map(k=><label key={k}>{{count:"Effectif",male:"Mâles",female:"Femelles"}[k]}<input type="number" min={0} value={correction[k]??""} onChange={e=>adjust({...correction,[k]:Number(e.target.value)})}/></label>)}
        <label>Classe d’âge<input value={correction.age??""} onChange={e=>adjust({...correction,age:e.target.value})}/></label>
        <label>Motif<input value={correction.note} onChange={e=>adjust({...correction,note:e.target.value})}/></label></div>
    </AppModal>}
  </section>
}
