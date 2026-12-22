"use client";
import {OwnerReport} from "./OwnerReport";
import {useDemo} from "@/context/DemoStoreContext";
import {userName,patientName,clientName} from "@/lib/calc";
import type {Consultation,Prescription} from "@/lib/types";
import type {ConsultationInput} from "@/lib/services/consultationsService";
import type {RxDraft} from "./RxDraftEditor";
import {rxClinicTotal} from "./RxDraftEditor";
import {CONTEXT_LABELS,examModule} from "@/lib/consultationExam";
import {examSystems} from "@/lib/systemExam";
import {nacKind} from "@/lib/nacGuide";
import {vitalsText} from "@/lib/vitals";
import {lifestyleText} from "@/lib/lifestyle";
import {formatXOF,formatDateTime} from "@/lib/format";
import {ExamFileList} from "./ExamFiles";

type ClinicalValue=ConsultationInput & Partial<Consultation>;
export function clinicalLines(v:ClinicalValue,species?:string){
 const systems=examSystems(species);
 const name=(key:string)=>systems.find(x=>x.key===key)?.label||key;
 const lines=(v.systemExam||[]).map(e=>name(e.key)+" — "+[e.normal?"Normal":"Anomalie",...e.chips,e.note].filter(Boolean).join(" · "));
 for(const [k,t] of Object.entries(v.examLimits||{}))if(t)lines.push(name(k)+" — "+t);
 for(const m of v.examModules||[]){
  const def=examModule(m.key);
  const fields=Object.entries(m.values).filter(([,val])=>val?.trim()).map(([key,val])=>(def?.fields.find(f=>f.key===key)?.label||key)+" — "+val);
  if(fields.length)lines.push([def?.label||m.key,...fields].join("\n"));
 }
 return [...lines,v.exam].filter(Boolean);
}
export function ClinicalReview({v,rx,existingRx,owner=false}:{v:ClinicalValue;rx?:RxDraft;existingRx?:Prescription[];owner?:boolean}){
 const {db,user,can}=useDemo();
 if(owner)return <OwnerReport key={v.patientId} v={v} rx={rx} existingRx={existingRx}/>;
 const p=db.patients.find(x=>x.id===v.patientId);
 const kind=nacKind(p?.nacKind);
 const product=(id:string)=>db.products.find(x=>x.id===id)?.name||id;
 const lines=(existingRx??(v.id?db.prescriptions.filter(x=>x.consultationId===v.id):[])).filter(x=>x.status!=="annulee");
 const draft=(rx?.lines||[]).filter(x=>x.productId||x.molecule||x.dose||x.frequency||x.duration||x.instructions||x.form||x.route);
 const rows:[string,string][]=[];
 const add=(label:string,...values:(string|undefined|false)[])=>{
  const text=values.filter(x=>x&&x.trim()).join("\n");
  if(text)rows.push([label,text]);
 };
 const pairs=(obj?:Record<string,string>)=>Object.entries(obj||{}).filter(([,x])=>x?.trim()).map(([k,x])=>k+" — "+x);
 const prices=!owner&&can("facturation","read");
 const prev=db.consultations.find(x=>x.id===v.followsId);
 add("Consultation",[v.code,formatDateTime(v.date),v.context&&CONTEXT_LABELS[v.context],v.visitKind,v.status==="valide"?"Validée":"Document de travail · non validé"].filter(Boolean).join(" · "));
 add("Patient et propriétaire",[patientName(db,v.patientId),p?.code,p?.species,kind?.label,p?.breed,p?.sex,clientName(db,v.clientId)].filter(Boolean).join(" · "));
 add("Groupe",...(v.groupIds??[]).map(id=>patientName(db,id)));
 add("Responsable",v.vetId&&userName(db,v.vetId));
 if(!owner){
 add("Équipe",v.seenById&&"Reçu par "+userName(db,v.seenById),...(v.teamIds||[]).map(id=>userName(db,id)),v.authorId?"Saisie par "+userName(db,v.authorId):user?.name,v.validatedById&&"Validé par "+userName(db,v.validatedById)+(v.validatedAt?" · "+formatDateTime(v.validatedAt):""));
 add("Origine",v.heardVia,prev&&"Suite de "+prev.code+" · "+prev.reason,v.paperScanUrl);
 }
 add("Motif",v.reason);
 if(!owner){
 add("Anamnèse",...pairs(v.interview),v.anamnesis);
 add("Évolution",...pairs(v.progressNotes));
 const life=v.lifestyle;
 add("Mode de vie et alimentation",...lifestyleText(life),life?.foodNotes&&!life.foodName&&!life.foodQuantity&&!life.mealsPerDay?life.foodNotes:"");
 }
 add("Constantes",vitalsText(v),v.glycemia===0&&"Glycémie 0 g/L",v.clinicalHeight!=null&&"Garrot "+v.clinicalHeight+" cm",v.weightMethod,...Object.entries(v.measures||{}).map(([k,x])=>{
 const def=kind?.measures?.find(y=>y.key===k);
 const standard:Record<string,string>={chest:"Tour de poitrine",length:"Longueur du corps"};
 return (def?.label||standard[k]||k)+" · "+x+" "+(def?.unit||(standard[k]?"cm":""));
 }));
 if(!owner){
 add("Signes vérifiés",...pairs(v.signReview));
 add("Points vérifiés · NAC et oiseaux",...v.checklistDone||[]);
 add("Examen clinique",...clinicalLines(v,p?.species));
 add("Hypothèses",v.hypotheses);
 add("Examens envisagés",...(v.pendingTests||[]).map(x=>x.label+" · "+x.decision));
 for(const x of v.examRequests||[])add(x.label,[x.type,x.result||x.files?.length?"Résultat disponible":"Résultat attendu",x.resultAt&&formatDateTime(x.resultAt),x.resultById&&userName(db,x.resultById)].filter(Boolean).join(" · "),x.result);
 add("Remarques sur les examens",v.complementaryExams);
 add("Proposition",v.diagnosisProposed,...(v.diagnosisAmends||[]).map(x=>[formatDateTime(x.at),userName(db,x.byId),x.from+" → "+x.to,x.reason].join(" · ")));
 }
 add(v.status==="valide"?"Conclusion":"Conclusion à confirmer",v.diagnosis);
 if(!owner)add("Pronostic",v.prognosis);
 for(const x of [...(v.administered||[]),...(v.vaccines||[])]){
 const lot=x.draws?.map(y=>y.lotRef).join(", ")||("lotId" in x&&x.lotId?db.lots.find(l=>l.id===x.lotId)?.ref||x.lotId:"");
 add("route" in x?"Soin réalisé":"Vaccination",[product(x.productId),"Qté "+x.qty,"route" in x?x.route:x.nextDue&&"Rappel "+x.nextDue,lot&&"Lot "+lot,prices&&formatXOF(x.price)].filter(Boolean).join(" · "));
 }
 if(!owner)add("Traitement proposé",v.rxProposal);
 for(const x of [...lines,...draft])add("Ordonnance",["code" in x&&x.code,owner?rxDrugName(db,x):product(x.productId),!owner&&x.molecule,x.form,x.route,"Qté "+x.quantity,x.dose,x.frequency,x.duration,x.care,x.external&&"Achat externe",x.genericOnly&&"DCI",x.repeat&&"Tous les "+x.repeat.afterDays+" j × "+x.repeat.times,prices&&x.unitPrice!=null&&formatXOF(x.unitPrice)].filter(Boolean).join(" · "),x.instructions);
 add("Consigne générale",...new Set([rx?.note,...lines.map(x=>x.orderNote)]));
 for(const advice of new Map([...(v.advice||[]),...lines.flatMap(x=>x.orderAdvice||[])].map(x=>[x.id,x])).values())add(advice.title||"Conseil",advice.body);
 if(!owner)add("Mise en observation",v.watchNote);
 add("Consignes au propriétaire",v.carePlan);
 add("Suivi",...(v.careSteps||[]).map(x=>"J"+x.day+" · "+x.kind+" · "+x.days+" j · "+x.text),v.followUpDate&&"Contrôle le "+v.followUpDate);
 if(!owner){
 const bill=db.invoices.find(i=>i.id===v.invoiceId&&i.clientId===v.clientId);
 if(bill)add("Vente liée · "+bill.code,...bill.lines.filter(l=>l.kind==="produit").map(x=>x.label+" × "+x.qty));
 add("Observations",v.observations);
 add("Notes internes",v.clinicalPrivate);
 add("Actes",...v.acts.map(x=>[x.label,"× "+x.qty,prices&&formatXOF(x.unitPrice),prices&&formatXOF(x.qty*x.unitPrice)].filter(Boolean).join(" · ")));
 if(prices)add("Montants","Actes "+formatXOF(v.acts.reduce((a,x)=>a+x.qty*x.unitPrice,0)),"Produits de l’ordonnance fournis par la clinique "+formatXOF(rxClinicTotal(db,[...lines,...draft])),v.financialStatus);
 }
 return <div className="space-y-3 text-sm text-gray-800 dark:text-gray-200 print:text-gray-900" style={{overflowWrap:"anywhere"}}>
 {rows.map(([label,text],i)=><div key={i}><strong className="block text-theme-xs text-brand-700 dark:text-brand-300">{label}</strong><div style={{whiteSpace:"pre-wrap"}}>{text}</div></div>)}
 {!owner&&[...(v.photos||[]),...(v.lifestyle?.photos||[]),...(v.systemExam||[]).flatMap(e=>e.photos||[])].map((x,i)=><figure key={i}><img loading="lazy" style={{maxHeight:300,objectFit:"contain"}} src={x.dataUrl} alt={x.caption||"Photo"}/><figcaption>{"section" in x?x.section:"kind" in x?x.kind:""} {x.caption} {"takenAt" in x&&x.takenAt&&formatDateTime(x.takenAt)} {"byId" in x&&x.byId&&userName(db,x.byId)}</figcaption></figure>)}
 {!owner&&v.examRequests?.map(x=>x.files?.length?<div key={x.id}><strong>{x.label} · pièces jointes</strong><ExamFileList files={x.files}/></div>:null)}
 </div>;
}

import {useState} from "react";
import {EXAM_MODULES} from "@/lib/consultationExam";
import type {ExamModuleEntry} from "@/lib/types";
export const medPill="rounded-full border border-gray-300 px-3 py-1.5 text-theme-xs dark:border-gray-600 hover:border-brand-500";
export function ClinicalGrid({v,change,species,render,hints}:{v:ConsultationInput;change:(value:ConsultationInput)=>void;species?:string;render:(m:ExamModuleEntry)=>React.ReactNode;hints:string[]}){
 const systems=examSystems(species), entries=v.systemExam||[], modules=v.examModules||[];
 const link:Record<string,string>={peau:"dermato",oreilles:"otologie",bouche:"dentaire",yeux:"ophtalmo",urogenital:"urinaire",abdomen:"digestif",digestif:"digestif",cardio:"cardio",respiratoire:"respiratoire",locomoteur:"locomoteur",neuro:"neuro",general:"nutrition"};
 const [selected,select]=useState<string[]>([]);
 const limits=v.examLimits||{};
 const missing=systems.filter(s=>!entries.some(e=>e.key===s.key)&&!limits[s.key]);
 const picked=missing.filter(s=>selected.includes(s.key));
 const available=EXAM_MODULES.filter(m=>!modules.some(x=>x.key===m.key));
 const add=(key:string)=>change({...v,examModules:[...modules,{key,values:{}}]});
 const panel=(key:string)=>modules.filter(m=>m.key===key).map(render);
 const ordered=[...systems].sort((a,b)=>Number(hints.includes(link[b.key]))-Number(hints.includes(link[a.key])));
 return <div className="space-y-2 text-sm dark:text-gray-200">
 <div className="flex flex-wrap items-center gap-2"><strong>{entries.length} examinés · {missing.length} non renseignés</strong>
 <button type="button" className={medPill} disabled={!picked.length} onClick={()=>{change({...v,systemExam:[...entries,...picked.map(x=>({key:x.key,normal:true,chips:[]}))]});select([])}}>Confirmer normaux ({picked.length})</button></div>
 <p className="text-theme-xs">Cochez uniquement les appareils examinés sans anomalie. Une ligne vide reste non renseignée.</p>
 {ordered.map(s=>{
 const item=entries.find(x=>x.key===s.key),key=link[s.key],def=examModule(key);
 const active=modules.find(m=>m.key===key);
 const status=item?(item.normal?"Normal":"Anomalie"):limits[s.key]||"";
 const commit=(state:string)=>{
 if(state===status)return;
 const remove=state!=="Anomalie"&&!!item&&!item.normal;
 if(remove&&(item.chips.length||item.note||item.photos?.length)&&!window.confirm("Retirer les constats de cette ligne ? Les détails spécialisés restent à relire."))return;
 const next=entries.filter(x=>x.key!==s.key), rest={...limits};delete rest[s.key];
 if(state==="Normal"||state==="Anomalie")next.push({key:s.key,normal:state==="Normal",chips:[]});
 else if(state)rest[s.key]=state;
 select(selected.filter(k=>k!==s.key));
 change({...v,systemExam:next,examLimits:rest,examModules:state==="Anomalie"&&def&&!active?[...modules,{key,values:{}}]:modules});
 };
 const update=(patch:Partial<NonNullable<ConsultationInput["systemExam"]>[number]>)=>change({...v,systemExam:entries.map(e=>e.key===s.key?{...e,...patch}:e)});
 const details=Object.values(active?.values||{}).flatMap(t=>t.split(",").map(a=>a.trim()));
 const options=new Set(active?def?.fields.flatMap(f=>f.chips||[]):[]);
 return <div key={s.key} className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
 <div className="flex flex-wrap items-center gap-2">
 {!status&&<input type="checkbox" aria-label={"Confirmer normal · "+s.label} checked={selected.includes(s.key)} onChange={e=>select(e.target.checked?[...selected,s.key]:selected.filter(k=>k!==s.key))}/>}
 <strong className="min-w-40 flex-1">{s.label}{hints.includes(key)&&" · suggéré"}</strong>
 {["Normal","Anomalie"].map(t=><button key={t} type="button" aria-pressed={status===t} className={medPill+(status===t?(t==="Normal"?" bg-success-500 text-white":" bg-warning-500 text-white"):"")} onClick={()=>commit(t)}>{t}</button>)}
 <select className="rounded-lg bg-transparent p-1 text-theme-xs dark:bg-gray-900" aria-label={"État · "+s.label} value={status} onChange={e=>commit(e.target.value)}><option value="">À renseigner</option>{["Normal","Anomalie","Non examiné","Incomplet","Impossible","Non pertinent"].map(t=><option key={t}>{t}</option>)}</select>
 </div>
 {s.key==="general"&&<p className="text-theme-xs">{vitalsText(v)}</p>}
 {item&&!item.normal&&<><p className="text-theme-xs">{s.look}</p><div className="flex flex-wrap gap-1">{s.chips.filter(c=>item.chips.includes(c)||(!options.has(c)&&!details.includes(c))).map(c=><button key={c} type="button" className={medPill+(item.chips.includes(c)?" bg-warning-500 text-white":"")} onClick={()=>update({chips:item.chips.includes(c)?item.chips.filter(y=>y!==c):[...item.chips,c]})}>{c}</button>)}</div>
 <textarea className="w-full rounded-lg border bg-transparent p-2" rows={2} aria-label={"Précisions · "+s.label} placeholder="Précisions complémentaires" value={item.note||""} onChange={e=>update({note:e.target.value})}/></>}
 {def&&!active&&<button type="button" className={medPill} onClick={()=>add(key)}>+ {def.label}</button>}
 {active&&status!=="Anomalie"&&details.some(Boolean)&&<p className="text-theme-xs">Vérifier la cohérence du statut avec les détails ci-dessous.</p>}
 {key&&panel(key)}
 </div>
 })}
 {modules.filter(m=>!systems.some(x=>link[x.key]===m.key)).map(render)}
 <div className="flex flex-wrap gap-2">{available.filter(m=>!systems.some(x=>link[x.key]===m.key)).map(m=><button type="button" className={medPill} key={m.key} onClick={()=>add(m.key)}>+ {m.label}</button>)}</div>
 </div>
}

import {PrintHeader} from "@/components/print/PrintSheet";
import {rxDrugName} from "@/lib/services/prescriptionsService";
import ConsultationSheet from "./ConsultationSheet";
export function ClinicalPaper({v,client=false}:{v:Consultation;client?:boolean}){
 const [mode,setMode]=useState(client?"Synthèse propriétaire":"Dossier médical complet");
 return <article className="mx-auto bg-white p-4 text-gray-900 dark:bg-gray-900 dark:text-gray-100 print:bg-white print:text-gray-900" style={{maxWidth:"190mm"}}>
 <div className="mb-4 flex flex-wrap gap-2 print:hidden">{["Dossier médical complet","Synthèse propriétaire","Fiche classique"].map(x=><button type="button" className={medPill+(mode===x?" bg-brand-500 text-white":"")} key={x} onClick={()=>setMode(x)}>{x}</button>)}</div>
 {mode==="Synthèse propriétaire"?<OwnerReport v={v}/>:mode==="Fiche classique"?<ConsultationSheet c={v}/>:<><PrintHeader title={mode+" · "+v.code}/><ClinicalReview v={v}/><p className="mt-4 text-end">Signature et cachet</p></>}
 </article>
}
export function clinicalEmpty(d:{v:ConsultationInput;rx:RxDraft}){
 const v=d.v;
 return !v.patientId&&!v.clientId&&!d.rx.lines.length&&!d.rx.note&&!Object.entries(v).some(([key,value])=>{
 if(key==="acts")return v.acts.length!==1||v.acts[0]?.label!=="Consultation"||v.acts[0]?.unitPrice!==15000||v.acts[0]?.qty!==1;
 return !["date","financialStatus","context","vetId","seenById"].includes(key)&&value!=null&&value!==""&&(!Array.isArray(value)||value.length>0);
 });
}
