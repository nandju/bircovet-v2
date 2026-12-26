"use client";
import {BillControl} from "../payables/BillControl";
import {useState,useEffect,useRef,type ReactNode} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import {Link} from "@/i18n/navigation";
import {openBills} from "@/lib/payables";
import {accountBalance} from "@/lib/calc";
import {formatXOF,formatDate} from "@/lib/format";
import {supplierProjection,vialPlan,type VialRow,type VialMode} from "@/lib/fieldTools";

export function SupplierView(){
 const {db,today,can}=useDemo();
 const [scope,select]=useState("all");
 const [period,choose]=useState("all");
 if(!can("finances","figures"))return null;
 const accounts=db.accounts.filter(a=>!a.closedAt&&a.type!=="avance");
 const target=accounts.find(a=>scope==="id:"+a.id);
 const base=target?[target]:accounts.filter(a=>scope!=="cash"||a.type==="caisse");
 const bills=openBills(db,today).filter(x=>x.remaining>0).sort((a,b)=>a.bill.dueDate.localeCompare(b.bill.dueDate));
 const selected=bills.filter(x=>period==="all"||x.overdue||(period==="week"&&x.bill.kind!=="depot_vente"&&x.daysToDue<=7));
 const total=(list:typeof bills)=>list.reduce((s,x)=>s+x.remaining,0);
 const sim=supplierProjection(base.reduce((s,a)=>s+accountBalance(db,a.id,today),0),total(selected));
 const groups=new Map<string,typeof bills>();
 for(const row of selected){const id=row.bill.supplierId;groups.set(id,[...(groups.get(id)||[]),row])}
 return <section className="cr-panel cr-form cv-box" aria-label="Dettes fournisseurs">
 <div className="cv-line"><strong>Dettes fournisseurs et prestataires</strong>{can("achats","figures")&&<Link href="/achats/dettes" className="cr-chip">Plan de règlement ↗</Link>}</div>
 <div className="cr-grid"><label>Source du paiement<select value={target?scope:scope==="cash"?"cash":"all"} onChange={e=>select(e.target.value)}><option value="all">Caisses, banques et mobile money</option><option value="cash">Espèces en caisse uniquement</option>{accounts.map(a=><option value={"id:"+a.id} key={a.id}>{a.name}</option>)}</select></label>
 <label>Factures à régler<select value={period} onChange={e=>choose(e.target.value)}><option value="all">Toutes les dettes</option><option value="overdue">En retard</option><option value="week">En retard et sous 7 jours</option></select></label></div>
 <div className="cr-grid" aria-live="polite">{[["Solde disponible",sim.balance],["À régler",sim.debt],[sim.after<0?"Manque à couvrir":"Reste après paiement",Math.abs(sim.after)]].map(([name,v],i)=><div key={name} className="cv-stat" data-result={i===2?sim.after<0?"bad":"ok":undefined}>{name}<strong>{formatXOF(Number(v))}</strong></div>)}</div>
 <small>Simulation tous établissements, apports inclus, hors avances au personnel et comptes clôturés. Aucun impayé client ajouté. Dépôts-ventes limités aux ventes dues.</small>
 <details><summary>{groups.size} fournisseur(s) · {selected.length} facture(s) · dont {formatXOF(total(selected.filter(x=>x.overdue)))} en retard</summary>
 {[...groups.entries()].map(([id,list])=><details key={id}><summary>{list[0].supplier?.name||"Fournisseur non identifié"} · {formatXOF(total(list))}</summary>
 {list.map(x=><div className="cv-line" key={x.bill.id}><span>{x.bill.code} · {x.bill.label} {x.bill.ref} · {x.bill.kind==="depot_vente"?"Dépôt-vente":(x.overdue?"En retard · ":"Échéance · ")+formatDate(x.bill.dueDate)}</span><b>{formatXOF(x.remaining)}</b><BillControl bill={x.bill}/></div>)}</details>)}</details>
 </section>
}

export function VaccineVials({children}:{children:ReactNode}){
 const {db}=useDemo();
 const [show,switchTab]=useState(false);
 const [id,pick]=useState("");
 const [mode,change]=useState<VialMode>("dose");
 const [size,capacity]=useState("1"),[ratio,convert]=useState("");
 const [rows,update]=useState<VialRow[]>([{label:"Animal",heads:"1",qty:"1"}]);
 const products=db.products.filter(x=>x.status==="actif"&&/vaccin/i.test([x.category,x.name,x.reportFamily,x.subCategory].join(" ")));
 const product=products.find(x=>x.id===id);
 const unit=mode==="dose"?"dose(s)":"mL";
 const plan=vialPlan(mode,+size,+ratio,rows);
 const fmt=(x:number)=>x.toLocaleString("fr-FR",{maximumFractionDigits:8});
 function reset(next:VialMode){
  change(next);capacity("");convert("");update(rows.map(x=>({...x,qty:next==="dose"?"1":""})));
 }
 return <div className="space-y-3">
 <div className="cv-line print:hidden" role="group" aria-label="Mode de calcul"><div>{["Molécules","Vaccins · doses et flacons"].map((name,i)=><button type="button" className="cr-chip" key={name} aria-pressed={show===!!i} onClick={()=>switchTab(!!i)}>{name}</button>)}</div></div>
 <div hidden={show}>{children}</div>
 <section hidden={!show}><div className="cr-panel cr-form cv-box">
 <strong>Préparer les flacons pour une séance</strong>
 <div className="cr-grid"><label>Vaccin<select value={id} onChange={e=>{
  const prod=products.find(x=>x.id===e.target.value);
  pick(e.target.value);const cu=prod?.clinicUse;
  const u=cu?.unit.toLowerCase();
  reset(u==="ml"?"ml":"dose");
  if(cu&&["ml","dose","doses"].includes(u||""))capacity(String(cu.perStockUnit));
 }}><option value="">Saisie libre</option>{products.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 <label>Indication sur le flacon<select value={mode} onChange={e=>reset(e.target.value as VialMode)}><option value="dose">Nombre de doses</option><option value="ml">Volume en mL</option><option value="both">Doses avec équivalence en mL</option></select></label>
 <label>{mode==="ml"?"mL par flacon":"Doses par flacon"}<input type="number" min="0" step={mode==="ml"?"any":1} value={size} onChange={e=>capacity(e.target.value)}/></label>
 {mode==="both"&&<label>mL par dose selon la notice<input type="number" step="any" min="0" value={ratio} onChange={e=>convert(e.target.value)}/></label>}</div>
 {product?.posologie&&<details><summary>Posologie enregistrée · vérifier sur la notice</summary>{product.posologie}</details>}
 {rows.map((x,i)=>{
 const field=(key:keyof VialRow,label:string)=><label>{label}<input type={key==="label"?"text":"number"} min={0} step={key==="qty"&&mode!=="dose"?"any":1} value={x[key]} onChange={e=>update(rows.map((r,j)=>i===j?{...r,[key]:e.target.value}:r))}/></label>;
 return <div className="cr-grid" key={i}>{field("label","Groupe "+(i+1))}{field("heads","Effectif")}{field("qty",unit+" par animal")}<div className="cv-line"><b>{plan?fmt(plan.lines[i])+" "+unit:"—"}</b>{rows.length>1&&<button type="button" className="cr-chip" onClick={()=>update(rows.filter((_,j)=>j!==i))}>Retirer</button>}</div></div>
 })}
 <div><button type="button" className="cr-chip" onClick={()=>update([...rows,{label:"",heads:"",qty:""}])}>+ Ajouter une catégorie</button></div>
 {plan?<div className="cv-stat" data-result="ok" aria-live="polite">{plan.heads} sujet(s) · {fmt(plan.amount)} {unit} au total<strong>{plan.packs} flacon(s) de {fmt(plan.capacity)} {unit}</strong>Reste théorique · {fmt(plan.rest)} {unit}</div>:<p role="status">Précisez la contenance et les quantités positives de chaque groupe. Doses et effectifs en nombres entiers.</p>}
 <small>Calcul logistique, sans ordonnance ni mouvement de stock. Vérifiez la notice du vaccin pour chaque catégorie et la conservation après ouverture. Aucune équivalence dose/mL par défaut.</small>
 </div></section></div>
}

export function CompactBlock({title,editing,label=true,children}:{title:string;editing:boolean;/** Faux si le bloc affiche déjà son propre titre. */label?:boolean;children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);
 const [folded,setFolded]=useState(false);
 useEffect(()=>{
  const node=ref.current,parent=node?.parentElement,grid=parent?.parentElement;
  if(!node||!parent||!grid||editing||typeof ResizeObserver==="undefined")return;
  const resize=()=>{
   const h=node.offsetHeight;
   parent.style.gridRowEnd=h?"span "+Math.ceil((h+12)/4):"";
   grid.classList.add("cv-fit");
  };
  const watch=new ResizeObserver(resize);
  watch.observe(node);
  resize();
  return ()=>{watch.disconnect();parent.style.gridRowEnd="";grid.classList.remove("cv-fit")};
 },[editing,children]);
 return <div ref={ref} className="cv-block">
 {!editing&&label&&<button className="cv-fold print:hidden" type="button" aria-expanded={!folded} onClick={()=>setFolded(!folded)}>{folded?"▸ ":"▾ "}{title}</button>}
 <div className={editing?"pointer-events-none select-none":folded?"cv-hide":""}>{children}</div>
 </div>
}
