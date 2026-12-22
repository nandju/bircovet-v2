import type {AdministeredItem,DemoDB,VaccineGiven,ActionCtx,BillableAct} from "./types";
import {fail} from "./services/core";

export type QuickProcedures={care:(AdministeredItem & {kind:"Soin"|"Déparasitage"})[];vaccines:VaccineGiven[]};
export function prepareProcedures(db:DemoDB,ctx:ActionCtx,channel:string,p?:QuickProcedures,manual:BillableAct[]=[]){
 const acts=manual.map(a=>({...a}));
 if(!p||(!p.care.length&&!p.vaccines.length))return;
 if(channel!=="sur place"||!["dg","vet"].includes(ctx.user.roleId)||ctx.offline)fail("Soins sur place uniquement, en ligne, par un vétérinaire ou le DG.");
 const ids=new Set(acts.map(x=>x.id));
 for(const x of [...p.care,...p.vaccines]){
  if(!x.id||ids.has(x.id)||!Number.isFinite(x.qty)||x.qty<=0||!Number.isFinite(x.price)||x.price<0)fail("Vérifiez les quantités et les prix des soins.");
  ids.add(x.id);
  const item=db.products.find(y=>y.id===x.productId&&y.status==="actif"&&!y.deleted);
  if(!item||("kind" in x?(!item.clinicUse||item.category==="vaccin"):item.category!=="vaccin"))fail("Sélectionnez un produit actif et adapté à chaque acte.");
 }
 const administered=p.care.map(({id,kind,productId,qty,route,price})=>{
  const product=db.products.find(x=>x.id===productId)!;
  if(!route.trim()||!["Soin","Déparasitage"].includes(kind))fail("Précisez le soin et la voie.");
  acts.push({id,label:kind+" — "+product.name+" ("+qty+" "+product.clinicUse!.unit+", "+route+")",qty:1,unitPrice:price});
  return {id,productId,qty,route,price,kind};
 });
 return {acts,administered,vaccines:p.vaccines.map(x=>({...x,draws:undefined,vaccinationId:undefined}))};
}
