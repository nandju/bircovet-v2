import {herdGroups} from "./herd";
import {speciesOf} from "./farmProfile";
import {can} from "./permissions";
import type {Farm,ActionCtx,DemoDB} from "./types";
import {audit,fail,produce,type Service} from "./services/core";
import type {OrderInput} from "./services/prescriptionsService";

export type RuralSubject={clientId:string;species:string;count:number;mark:string};
export type RuralOrder=RuralSubject & {farmId?:string;lotId?:string;target?:string;linkedAt?:string;linkedBy?:string};
export function ruralSubject(db:DemoDB,ctx:ActionCtx,input:OrderInput){
 const r=input.rural!;
 if(!can(ctx.user.roleId,"exploitations","update")||!can(ctx.user.roleId,"prescriptions","create"))fail("Accès aux ordonnances de rente requis.");
 if(input.patientId||input.consultationId||input.hospitalizationId||input.sale||input.litterId||input.lines.some(l=>l.care||l.repeat))fail("Utilisez une ordonnance indépendante pour le groupe.");
 if(!db.clients.some(c=>c.id===r.clientId&&c.status==="actif"&&!c.isWalkIn))fail("Choisissez un éleveur enregistré.");
 if(!r.species.trim()||!Number.isSafeInteger(r.count)||r.count<1)fail("Vérifiez l’espèce et le nombre de sujets.");
 const rural:RuralSubject={clientId:r.clientId,species:r.species.trim(),count:r.count,mark:r.mark.trim()};
 return {id:"",name:rural.species+" × "+r.count,ownerId:r.clientId,vitalStatus:undefined,rural};
}
export function ruralTargets(f:Farm,species:string){
 return herdGroups(f).filter(g=>g.species===speciesOf(species)).flatMap(g=>[
  {value:"herd",label:"Cheptel · "+g.species+" · "+g.total+" sujet(s)"},
  ...g.lots.map(l=>({value:l.id,label:"Bande · "+l.name+" · "+l.species+" · "+l.startDate}))
 ]);
}
export const attachRuralOrder:Service<{orderId:string;farmId:string;target:string}>= (db,ctx,input)=>produce(db,d=>{
 if(!can(ctx.user.roleId,"exploitations","update")||!can(ctx.user.roleId,"prescriptions","update"))fail("Modification non autorisée.");
 const lines=d.prescriptions.filter(x=>x.orderId===input.orderId);
 const r=lines[0]?.rural;
 const farm=d.farms.find(x=>x.id===input.farmId&&x.status==="actif");
 if(!r||!farm||!input.orderId||farm.clientId!==r.clientId||lines.every(x=>x.status==="annulee")||lines.some(x=>x.clientId!==farm.clientId||!x.rural||x.rural.farmId||x.rural.species!==r.species||x.rural.clientId!==r.clientId))return fail("Ordonnance indisponible, déjà rattachée ou autre éleveur.");
 const target=ruralTargets(farm,r.species).find(x=>x.value===input.target);
 if(!target)return fail("Cheptel ou bande incompatible ou clôturée.");
 const label=farm.name+" · "+(target.value==="herd"?"Cheptel "+speciesOf(r.species):target.label);
 for(const line of lines)line.rural={...r,farmId:farm.id,lotId:target.value==="herd"?undefined:target.value,target:label,linkedBy:ctx.user.id,linkedAt:ctx.now};
 audit(d,ctx,{module:"Prescriptions",action:"Rattachement à l’élevage",target:lines[0].orderCode||lines[0].code,newValue:label});
 return {message:"Ordonnance rattachée · "+label};
});

export function ruralLabel(r?:RuralOrder){
 return r?[r.species+" × "+r.count,r.mark,r.target||"À rattacher"].filter(Boolean).join(" · "):undefined;
}
