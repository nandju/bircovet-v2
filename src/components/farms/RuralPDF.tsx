"use client";
import type {Farm,FarmVisit} from "@/lib/types";
import {OwnerSelection,type OwnerItem} from "../consultations/OwnerReport";
export function RuralPDF({farm,visit}:{farm:Farm;visit:FarmVisit}){
 const items:OwnerItem[]=[];
 function add(group:string,title:string,text:string,initial=false,image?:string){
  items.push({id:String(items.length),group,title,text,initial,image});
 }
 add("Visite","Exploitation",farm.name+" · "+farm.code,true);
 add("Visite","Motif",visit.purpose,true);
 if(visit.examined)add("Visite","Sujets examinés",String(visit.examined),true);
 for(const block of visit.report.split(/\n\s*\n/)){
  const lines=block.split("\n").map(x=>x.trim()).filter(Boolean);
  const group=lines.length>1&&lines[0].length<90?lines.shift()!:"Bilan";
  lines.forEach((x,i)=>add(group,"Point "+(i+1),x));
 }
 for(const x of farm.interventions||[]){
  if(visit.roundId&&x.roundToken===visit.roundId&&x.lab?.result)add("Résultats d’examens",x.note||x.lab.test||"Examen",x.lab.result);
 }
 for(const x of visit.fieldVisit?.orders||[])add("Ordonnances",x.code+" · "+x.subject,[x.body,x.review].filter(Boolean).join("\n"));
 for(const x of visit.fieldVisit?.photos||[])add("Photos",x.caption||"Photo",x.caption||"",false,x.dataUrl);
 return <OwnerSelection rural items={items} v={{id:visit.id,date:visit.date,clientId:farm.clientId,patientId:"",code:farm.code}}/>;
}
