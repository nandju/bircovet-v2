"use client";
import {useState} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import {Link} from "@/i18n/navigation";
import {uid,formatDate} from "@/lib/format";
import {injectionPrice} from "@/lib/clinicUse";
import {NumberField,SelectField} from "@/components/form/Field";
import Button from "@/components/ui/button/Button";
import {HerdRound} from "../farms/HerdRound";
import {RuralDesk} from "./RuralDesk";
import {RuralPDF} from "../farms/RuralPDF";
import VaccinesEditor from "../consultations/VaccinesEditor";
import type {QuickProcedures} from "@/lib/fastVisit";


export function FastCare({value,change,species}:{value:QuickProcedures;change:(v:QuickProcedures)=>void;species?:string}){
 const {db,today}=useDemo();
 const products=db.products.filter(x=>x.status==="actif"&&!x.deleted&&x.clinicUse&&x.category!=="vaccin");
 type Care=QuickProcedures["care"][number];
 const add=(kind:Care["kind"])=>change({...value,care:[...value.care,{kind,id:uid("adm"),productId:"",route:"",qty:1,price:0}]});
 const patch=(line:Care,updates:Partial<Care>)=>{
  const next={...line,...updates};
  const cu=products.find(x=>x.id===next.productId)?.clinicUse;
  if(cu&&updates.productId)next.qty=cu.defaultQty||1;
  if(cu&&(updates.productId||updates.qty!==undefined&&cu.pricing==="unite"))next.price=injectionPrice(cu,species,next.qty);
  change({...value,care:value.care.map(x=>x.id===line.id?next:x)});
 };
 return <div className="space-y-3 rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-700">
 <strong>Réalisé sur place</strong>
 <p>Le stock est débité à l’enregistrement. Ces actes sont transmis au comptoir. Ajoutez à l’ordonnance uniquement ce qui reste à délivrer.</p>
 <div className="flex flex-wrap gap-2">{(["Soin","Déparasitage"] as const).map(k=><Button key={k} size="sm" variant="outline" onClick={()=>add(k)}>+ {k}</Button>)}</div>
 {value.care.map(line=><div key={line.id} className="space-y-2 border-t pt-2">
 <button type="button" className="float-right text-error-500" onClick={()=>change({...value,care:value.care.filter(x=>x.id!==line.id)})}>Retirer</button>
 <strong>{line.kind}</strong>
 <SelectField label="Produit utilisé" value={line.productId} placeholder="Sélectionner un produit clinique" options={products.map(x=>({label:x.name,value:x.id}))} onChange={productId=>patch(line,{productId})}/>
 <Link className="text-xs underline" href="/stock/usage-clinique">Gérer les produits disponibles en usage clinique</Link>
 <div className="grid gap-2 sm:grid-cols-3">
 <NumberField label={"Quantité "+(products.find(x=>x.id===line.productId)?.clinicUse?.unit||"")} min={0} step={0.01} value={line.qty} onChange={qty=>patch(line,{qty})}/>
 <SelectField label="Voie" placeholder="Choisir" value={line.route} options={["Orale","Locale","IM","SC","IV","Intramammaire","Autre"].map(x=>({value:x,label:x}))} onChange={route=>patch(line,{route})}/>
 <NumberField label="Total (F)" min={0} value={line.price} onChange={price=>patch(line,{price})}/>
 </div></div>)}
 <VaccinesEditor items={value.vaccines} onChange={vaccines=>change({...value,vaccines})} species={species} date={today}/>
 </div>
}

export function FastFarm(){
 const {db,can}=useDemo();
 const [id,choose]=useState(""),[selected,pick]=useState("");
 const farms=db.farms.filter(f=>f.status==="actif");
 const farm=farms.find(f=>f.id===id);
 const visit=farm?.visits.find(v=>v.id===selected)??farm?.visits[0];
 return <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-800 dark:border-gray-800 dark:bg-gray-900 dark:text-white">
 <RuralDesk/>
 <details><summary className="cursor-pointer font-medium">Visites et rapports d’exploitation</summary>
 <SelectField label="Exploitation · éleveur" placeholder="Choisir l’exploitation" value={id} onChange={x=>{choose(x);pick("")}} options={farms.map(f=>({value:f.id,label:[f.name,f.code,db.clients.find(x=>x.id===f.clientId)?.name].filter(Boolean).join(" · ")}))}/>
 {farm&&<><Link className="block underline" href={"/exploitations/"+id}>Dossier de l’exploitation</Link>
 <p>Choisissez le lot ou le troupeau dans la visite. Renseignez les soins et les produits utilisés, puis vérifiez les lignes à facturer.</p>
 <HerdRound key={id} farm={farm} quick onOpen={()=>{}}/>
 {visit&&<details><summary className="cursor-pointer font-medium">Compte rendu de visite · PDF et WhatsApp</summary>
 <SelectField label="Visite" value={visit.id} onChange={pick} options={farm.visits.map(v=>({value:v.id,label:formatDate(v.date)+" · "+v.purpose}))}/>
 <RuralPDF key={visit.id} farm={farm} visit={visit}/></details>}</>}
 {!farms.length&&can("exploitations","create")&&<Link href="/exploitations">Créer une exploitation</Link>}
 </details></section>
}
