"use client";
import {useState} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import {useOptions} from "@/hooks/useOptions";
import {useToast} from "@/context/ToastContext";
import {Link} from "@/i18n/navigation";
import {formatDate} from "@/lib/format";
import {TextField,NumberField,SelectField} from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import type {Farm,Prescription} from "@/lib/types";
import {attachRuralOrder,ruralTargets} from "@/lib/ruralOrder";
import {createPrescriptionOrder,rxDrugName,validatePrescriptionOrder} from "@/lib/services/prescriptionsService";
import RxDraftEditor,{EMPTY_RX_LINE,rxFilled,rxProblem,type RxDraft} from "../consultations/RxDraftEditor";
import {OrderPrint} from "./OrderSheet";

function RuralLink({first,farm}:{first:Prescription;farm?:Farm}){
 const {db,run,can}=useDemo();
 const [id,choose]=useState(farm?.id||""),[target,pick]=useState("");
 const r=first.rural!;
 const farms=db.farms.filter(f=>f.clientId===first.clientId&&f.status==="actif"&&(!farm||f.id===farm.id));
 const current=farms.find(f=>f.id===id);
 const choices=current?ruralTargets(current,r.species):[];
 if(r.farmId)return <Link className="block underline" href={"/exploitations/"+r.farmId}>{r.target}</Link>;
 if(!can("prescriptions","update")||!can("exploitations","update"))return <span>À rattacher</span>;
 return <div className="space-y-2">
 {!farm&&<SelectField label="Exploitation de l’éleveur" value={id} placeholder="Choisir une exploitation" options={farms.map(f=>({value:f.id,label:f.name+" · "+f.code}))} onChange={x=>{choose(x);pick("")}}/>}
 {(!farms.length||current&&!choices.length)?<p>Aucun cheptel actif compatible. <Link className="underline" href={current?"/exploitations/"+id:"/exploitations"}>Ouvrir les exploitations</Link></p>:current&&<>
 <SelectField label="Cheptel ou bande" value={target} placeholder="Sélectionner le destinataire" options={choices} onChange={pick}/>
 <Button size="sm" disabled={!target} onClick={()=>{
  const choice=choices.find(x=>x.value===target);
  if(choice&&window.confirm("Rattacher "+first.orderCode+" à "+current.name+" · "+choice.label+" ?"))run(attachRuralOrder,{orderId:first.orderId!,farmId:id,target});
 }}>Rattacher l’ordonnance</Button></>}
 </div>;
}

export function RuralDesk({farm}:{farm?:Farm}){
 const {db,user,run,can}=useDemo(),opts=useOptions(),toast=useToast();
 const [clientId,select]=useState(""),[species,setSpecies]=useState(""),[count,setCount]=useState(1),[mark,setMark]=useState("");
 const [vetId,vet]=useState(opts.vets.find(x=>x.value===user?.id)?.value||"");
 const blank=()=>({lines:[{...EMPTY_RX_LINE}],note:""});
 const [rx,setRx]=useState<RxDraft>(blank);
 const [print,show]=useState(""),[recent,focus]=useState(""),[query,search]=useState("");
 if(!can("prescriptions")||!can("exploitations"))return null;
 const orders=new Map<string,Prescription[]>();
 for(const p of db.prescriptions){
  if(!p.orderId||!p.rural||p.status==="annulee")continue;
  if(farm&&(p.clientId!==farm.clientId||(p.rural.farmId?p.rural.farmId!==farm.id:!ruralTargets(farm,p.rural.species).length)))continue;
  if(!orders.has(p.orderId))orders.set(p.orderId,[]);
  orders.get(p.orderId)!.push(p);
 }
 const history=Array.from(orders,([id,lines])=>{
  lines.sort((a,b)=>(a.lineNo||0)-(b.lineNo||0));
  const first=lines[0],r=first.rural!,owner=db.clients.find(x=>x.id===first.clientId);
  const label=[first.orderCode,owner?.name,r.species+" × "+r.count,r.mark,formatDate(first.date)].filter(Boolean).join(" · ");
  return {id,lines,first,r,label};
 }).filter(x=>[x.label,x.r.target||"À rattacher"].join(" ").toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>Number(!a.r.farmId)-Number(!b.r.farmId)||a.first.date.localeCompare(b.first.date)).reverse();
 function save(){
  const issue=rxProblem(rx);
  if(issue)return toast.show("error",issue);
  const result=run(createPrescriptionOrder,{patientId:"",rural:{clientId,species,count,mark},vetId,lines:rxFilled(rx).map(x=>({...x,care:undefined,repeat:undefined})),note:rx.note});
  if(result.ok&&result.data){
   focus(result.data);show(result.data);search("");setRx(blank());setSpecies("");setMark("");setCount(1);select("");
  }
 }
 return <div className="space-y-3">
 {!farm&&can("prescriptions","create")&&<div className="space-y-3">
 <h3 className="font-semibold">Ordonnance de rente sans visite</h3>
 <p>Identifiez les sujets maintenant. Vous pourrez choisir l’exploitation et la bande plus tard.</p>
 <div className="grid gap-3 sm:grid-cols-2">
 <SelectField required label="Éleveur" value={clientId} onChange={select} options={opts.clients.filter(x=>!db.clients.find(c=>c.id===x.value)?.isWalkIn)} placeholder="Rechercher un client"/>
 <SelectField label="Vétérinaire" required value={vetId} onChange={vet} options={opts.vets}/>
 <label>Espèce *<input list="rural-species" className="mt-1 block w-full rounded-lg border bg-transparent p-2 dark:border-gray-700" value={species} onChange={e=>setSpecies(e.target.value)} placeholder="Ex. Bovin, Volaille…"/>
 <datalist id="rural-species">{Array.from(new Set(["Bovin","Volaille","Ovin","Caprin","Porcin","Lapin","Équidé","Poisson",...db.farms.filter(f=>f.clientId===clientId).flatMap(f=>f.lots.map(l=>l.species))])).map(x=><option value={x} key={x}/>)}</datalist></label>
 <NumberField label="Nombre de sujets concernés" value={count} min={1} step={1} onChange={setCount}/>
 <TextField label="Repère provisoire ou motif" value={mark} onChange={setMark} placeholder="Ex. Pondeuses du bâtiment 2"/>
 </div>
 <p className="text-xs">Saisissez les quantités pour tout le groupe. La création enregistre un brouillon. Vérifiez et validez l’ordonnance avant délivrance.</p>
 <RxDraftEditor rural value={rx} onChange={setRx}/>
 <div className="flex justify-end"><Button disabled={!clientId||!vetId||!species.trim()||!Number.isSafeInteger(count)||count<1||!rxFilled(rx).length} onClick={save}>Créer et imprimer</Button></div>
 </div>}
 <details open={!!recent||undefined} className="rounded-xl border p-3 dark:border-gray-700">
 <summary className="cursor-pointer font-medium">Ordonnances de rente · {orders.size} dont {Array.from(orders.values()).filter(a=>!a[0].rural?.farmId).length} à rattacher</summary>
 <TextField label="Rechercher une ordonnance" placeholder="Numéro, éleveur, repère, bande…" value={query} onChange={search}/>
 {history.map(({id,lines,first,r,label})=><details key={id} open={recent===id||undefined} className="mt-3 space-y-3 border-t pt-2">
 <summary className="cursor-pointer">{label} · {r.target||"À rattacher"}</summary>
 {lines.map(x=><p key={x.id}>{rxDrugName(db,x)} × {x.quantity} · {x.dose} · {x.status.replaceAll("_"," ")}</p>)}
 {can("facturation")&&Array.from(new Set(lines.map(x=>x.saleInvoiceId).filter(Boolean))).map(id=>{
  const invoice=db.invoices.find(x=>x.id===id&&x.clientId===first.clientId);
  return invoice&&(can("facturation","figures")||invoice.authorId===user?.id)?<Link key={id} className="block underline" href={"/facturation/factures/"+id}>Vente associée · {invoice.code}</Link>:null;
 })}
 <RuralLink first={first} farm={farm}/>
 <div className="flex flex-wrap items-center gap-3">
 <Button variant="outline" size="sm" onClick={()=>show(id)}>Imprimer</Button>
 {can("prescriptions","validate")&&lines.some(x=>x.status==="brouillon"||x.servedUnvalidated&&!x.servedUnvalidated.checkedAt)&&<Button size="sm" onClick={()=>run(validatePrescriptionOrder,{orderId:id})}>Valider</Button>}
 {!farm&&can("encaissement","create")&&lines.some(x=>!x.external&&x.status!=="delivree")&&<Link className="underline" href={"/stock/vente?client="+first.clientId}>Ouvrir le comptoir</Link>}
 </div></details>)}
 </details>
 <OrderPrint lines={orders.get(print)??null} onClose={()=>show("")}/>
 </div>;
}
