"use client";
import {useState} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import {useRouter,Link} from "@/i18n/navigation";
import {formatXOF,formatDate,uid} from "@/lib/format";
import {patientName,clientName} from "@/lib/calc";
import {paperEligible,paperOrderKey} from "@/lib/paperVisit";
import {createConsultation} from "@/lib/services/consultationsService";
import {patientProfile,tariffPrice} from "@/lib/tariffs";
import type {BillableAct,Consultation,DemoDB} from "@/lib/types";
import {useOptions} from "@/hooks/useOptions";
import {NumberField,TextField,SelectField} from "@/components/form/Field";
import Button from "@/components/ui/button/Button";

export function QuickActs({acts,change,patientId}:{acts:BillableAct[];change:(a:BillableAct[])=>void;patientId?:string}){
 const {db}=useDemo();
 const patch=(i:number,x:Partial<BillableAct>)=>change(acts.map((a,j)=>i===j?{...a,...x}:a));
 return <div className="space-y-2 rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-700">
 <strong>Consultation papier · actes à encaisser</strong>
 <SelectField label="Tarif de la clinique" value="" placeholder="Ajouter un acte…" options={(db.tariffs||[]).filter(t=>t.status==="actif").map(t=>({label:t.name,value:t.id}))} onChange={id=>{
 const t=db.tariffs?.find(x=>x.id===id);if(!t)return;
 const i=acts.findIndex(x=>x.tariffId===id);if(i>=0){patch(i,{qty:acts[i].qty+1});return}
 const {price,floor,variant}=tariffPrice(t,patientProfile(db,db.patients.find(x=>x.id===patientId)));
 change([...acts,{id:uid("act"),label:t.name+(variant?" · "+variant.label:""),qty:1,unitPrice:price,tariffId:id,floorUnit:floor}]);
 }}/>
 {acts.map((a,i)=><div key={a.id} className="grid grid-cols-2 gap-2">
 <TextField label="Acte" value={a.label} onChange={label=>patch(i,{label})}/>
 <NumberField label="Quantité" min={1} value={a.qty} onChange={qty=>patch(i,{qty})}/>
 <NumberField label="Prix unitaire (FCFA)" min={a.floorUnit||0} value={a.unitPrice} onChange={unitPrice=>patch(i,{unitPrice})}/>
 <Button size="xs" variant="ghost" onClick={()=>change(acts.filter((_,j)=>i!==j))}>Retirer</Button></div>)}
 <Button size="xs" variant="outline" onClick={()=>change([...acts,{id:uid("act"),label:acts.length?"":"Consultation",qty:1,unitPrice:0}])}>+ Acte libre</Button>
 <p>Les produits à acheter ailleurs restent sur l’ordonnance. Retrouvez les actes et les produits de la clinique dans Vente pharmacie.</p>
 </div>
}
export function paperForBasket(db:DemoDB,lines:{rxId?:string}[]){
 const id=lines.find(l=>l.rxId)?.rxId;
 return id?db.prescriptions.find(x=>x.id===id)?.consultationId:undefined;
}
export function PaperBasket({client,id,choose}:{client?:string;id?:string;choose:(s:string)=>void}){
 const {db,can,establishment}=useDemo();
 if(!can("facturation","create"))return null;
 const visits=db.consultations.filter(c=>c.establishmentId===establishment?.id&&c.clientId===client&&c.fromQuickRx&&c.context==="clinique"&&!c.invoiceId&&c.acts.some(a=>a.unitPrice>0));
 const active=visits.find(x=>x.id===id);
 return <div className="space-y-2 text-sm dark:text-gray-200">
 {can("prescriptions","create")&&<Link className="font-medium text-brand-600" href="/prescriptions/rapide">Ordonnance rapide · consultation papier</Link>}
 {!!visits.length&&<SelectField label="Actes à inclure dans la vente" allowEmpty value={active?.id||""} onChange={choose} options={visits.map(c=>({value:c.id,label:ownerPaperLabel(db,c)}))}/>}
 {active&&<div className="rounded-xl border border-gray-200 p-3">{active.acts.map(x=><p key={x.id}>{x.label} × {x.qty} · {formatXOF(x.qty*x.unitPrice)}</p>)}<p>Les produits se chargent depuis « Ordonnances à servir ». Vérifiez le panier avant encaissement.</p></div>}
 </div>
}
function ownerPaperLabel(db:DemoDB,c:Consultation){return [c.code,patientName(db,c.patientId),formatDate(c.date),c.reason].join(" · ")}
export function PaperDesk({patientId}:{patientId:string}){
 const {db,run,user,can,establishment}=useDemo(),router=useRouter(),opts=useOptions();
 const [invoice,inv]=useState(""),[order,ord]=useState(""),[vet,setVet]=useState(opts.vets.find(x=>x.value===user?.id)?.value||"");
 const [reason,setReason]=useState("");
 const p=db.patients.find(x=>x.id===patientId);
 const prior=db.consultations.filter(c=>c.fromQuickRx&&c.status==="brouillon"&&c.establishmentId===establishment?.id&&(!p||p.id===c.patientId));
 const bills=p&&can("facturation","create")?db.invoices.filter(x=>x.establishmentId===establishment?.id&&paperEligible(db,x,p.ownerId,p.id)&&(can("facturation","figures")||x.authorId===user?.id||x.saleInfo?.sellerId===user?.id)):[];
 const orders=p&&can("prescriptions","create")?db.prescriptions.filter(x=>x.patientId===p.id&&x.clientId===p.ownerId&&!x.consultationId&&!x.hospitalizationId&&!x.litterId&&x.status!=="annulee"):[];
 const bill=bills.find(x=>x.id===invoice),rx=orders.find(x=>paperOrderKey(x)===order);
 const date=bill?.date||rx?.date;
 const [time,setTime]=useState("");
 const create=()=>{
 if(!p||!date||!vet||!time)return;
 const r=run(createConsultation,{patientId:p.id,clientId:p.ownerId,vetId:vet,date:time,reason:reason.trim()||"Reprise papier · "+(bill?.code||rx?.orderCode||rx?.code),anamnesis:"",exam:"",hypotheses:"",diagnosis:"",carePlan:"",observations:"",complementaryExams:"",financialStatus:"non_regle",context:"clinique",acts:[],paperOrigin:{invoice,order}});
 if(r.ok&&r.data)router.push("/consultations/"+r.data);
 };
 return <details className="mb-3 space-y-3 rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-700 dark:text-gray-200">
 <summary className="cursor-pointer font-semibold">Consultation papier · reprendre ou relier un document ({prior.length} à compléter)</summary>
 {can("prescriptions","create")&&<Link href="/prescriptions/rapide" className="block text-brand-600">Préparer l’ordonnance et les actes pour le comptoir</Link>}
 {prior.map(c=><Link className="block text-brand-600" key={c.id} href={"/consultations/"+c.id}>{ownerPaperLabel(db,c)} · {clientName(db,c.clientId)} · {c.invoiceId?"Facturée":"À vérifier"}</Link>)}
 <Link href="/stock/express" className="block text-brand-600">Vente express : encaisser d’abord, relier et remplir ensuite</Link>
 {!p?<p>Pour reprendre une ancienne vente ou une ordonnance isolée, choisissez le patient dans Accueil.</p>:<>
 <p>Pour {p.name}, choisissez les documents déjà saisis. La reprise ouvre un nouveau brouillon à partir des documents, sans encaissement ni sortie de stock. Effectuez-la avant la saisie clinique.</p>
 <SelectField label="Bon de livraison ou facture du propriétaire" allowEmpty value={invoice} onChange={inv} options={bills.map(x=>({value:x.id,label:x.code+" · "+formatDate(x.date)+" · "+x.lines.map(l=>l.label).join(", ")}))}/>
 <SelectField label="Ordonnance du patient sans consultation" allowEmpty value={order} onChange={ord} options={Array.from(new Map(orders.map(x=>[paperOrderKey(x),{value:paperOrderKey(x),label:(x.orderCode||x.code)+" · "+formatDate(x.date)}])).values())}/>
 {bill?.lines.map(x=><p key={x.id}>{x.label} × {x.qty}</p>)}
 {orders.filter(x=>paperOrderKey(x)===order).map(x=><p key={x.id}>{x.molecule||db.products.find(y=>y.id===x.productId)?.name} · {x.dose}</p>)}
 <SelectField label="Vétérinaire responsable" value={vet} onChange={setVet} options={opts.vets}/>
 <TextField label="Date et heure réelles de la consultation papier" required type="datetime-local" value={time} onChange={setTime}/>
 <TextField label="Motif (facultatif)" value={reason} onChange={setReason}/>
 <Button size="sm" disabled={!date||!vet||!time} onClick={create}>Créer le brouillon lié</Button></>}
 </details>
}
