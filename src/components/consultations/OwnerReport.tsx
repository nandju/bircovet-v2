"use client";
import {waitText} from "@/lib/waiting";
import {useState} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import type {Consultation,DemoDB,Prescription} from "@/lib/types";
import type {ConsultationInput} from "@/lib/services/consultationsService";
import type {RxDraft} from "./RxDraftEditor";
import {waNumber} from "@/lib/followup";
import {rxDrugName} from "@/lib/services/prescriptionsService";
import {userName} from "@/lib/calc";
import {examModule} from "@/lib/consultationExam";
import {examSystems} from "@/lib/systemExam";
import {lifestyleText} from "@/lib/lifestyle";
import {LAB_PARAMS} from "@/lib/labRefs";
import {formatDate} from "@/lib/format";
import {labelOf} from "@/lib/labels";
import {clinicContacts} from "@/lib/clinicContacts";
import {legalLine,websiteOf} from "@/lib/docIdentity";
import {footerText} from "@/lib/docText";
import {clivaMention,MENTION_TEXT} from "@/lib/docMention";
import {necText} from "@/lib/condition";

type VisitForOwner=ConsultationInput & Partial<Consultation>;
export type OwnerItem={id:string;group:string;title:string;text:string;image?:string;pdf?:string;initial:boolean};
type OwnerProps={v:VisitForOwner;rx?:RxDraft;existingRx?:Prescription[]};
const ownerJoin=(...items:unknown[])=>items.filter(x=>x!==undefined&&x!==null&&x!==false&&x!=="").join(" · ");

// Liste explicite des données partageables. Ne jamais exporter l’objet de consultation.
export function ownerItems(db:DemoDB,{v,rx,existingRx}:OwnerProps){
 const out:OwnerItem[]=[];
 const patient=db.patients.find(x=>x.id===v.patientId);
 const client=db.clients.find(x=>x.id===v.clientId);
 const product=(id:string)=>db.products.find(x=>x.id===id);
 const wait=(id?:string,day?:string)=>{const t=waitText(db.products.find(x=>x.id===id),patient?.species,day);return t&&"Délai d'attente : "+t;};
 const add=(group:string,title:string,text?:string,initial=false,image?:string,pdf?:string)=>{
  if(!text?.trim()&&!image&&!pdf)return;
  out.push({id:JSON.stringify([group,title,out.filter(x=>x.group===group&&x.title===title).length]),group,title,text:text||"",initial,image,pdf});
 };
 const photos=(group:string,items?:{caption?:string;dataUrl:string}[])=>items?.forEach((x,i)=>add(group,"Photo "+(i+1),x.caption,false,x.dataUrl));
 add("Identification","Patient",ownerJoin(patient?.name,patient?.species,patient?.breed,patient?.sex&&patient.sex!=="inconnu"&&labelOf("sex",patient.sex)),true);
 add("Identification","Propriétaire",client?.name,true);
 add("Identification","Vétérinaire",v.vetId&&userName(db,v.vetId),true);
 add("Historique","Motif",v.reason,true);
 add("Historique","Anamnèse",v.anamnesis);
 for(const [k,x] of Object.entries(v.interview||{}))add("Historique",k,x);
 for(const [k,x] of Object.entries(v.progressNotes||{}))add("Évolution",k,x);
 lifestyleText(v.lifestyle).forEach((x,i)=>add("Mode de vie et alimentation","Élément "+(i+1),x));
 const vital=(label:string,n?:number,unit="")=>{if(n!=null&&Number.isFinite(n))add("Constantes",label,n.toLocaleString("fr-FR",{maximumFractionDigits:5})+" "+unit,true)};
 vital("Poids",v.weightKg,"kg");vital("Garrot",v.clinicalHeight,"cm");vital("Température",v.temperature,"°C");
 vital("Fréquence cardiaque",v.heartRate,"bpm");vital("Fréquence respiratoire",v.respRate,"mvt/min");
 vital("Déshydratation",v.dehydrationPct,"%");vital("TRC",v.crtSec,"s");vital("Douleur",v.painScore,"/10");vital("Glycémie",v.glycemia,"g/L");
 add("Constantes","Pouls",v.pulse,true);add("Constantes","Muqueuses",v.mucous,true);
 add("Constantes","État corporel",v.condition?necText(v.condition,v.weightKg):v.bodyCondition?String(v.bodyCondition)+"/9":"",true);
 const system=(key:string)=>examSystems(patient?.species).find(s=>s.key===key)?.label||key;
 add("Examen clinique","Examen général",v.exam);
 for(const [k,x] of Object.entries(v.signReview||{}))add("Examen clinique",k,x);
 for(const e of v.systemExam||[]){
  add("Examen clinique",system(e.key),ownerJoin(e.normal?"Normal":"Anomalie",...e.chips,e.note));
  photos("Photos · "+system(e.key),e.photos);
 }
 for(const [k,x] of Object.entries(v.examLimits||{}))add("Examen clinique",system(k),x);
 for(const m of v.examModules||[]){
  const def=examModule(m.key);
  for(const [key,val] of Object.entries(m.values))add(def?.label||m.key,def?.fields.find(x=>x.key===key)?.label||key,val);
 }
 photos("Photos de consultation",v.photos);photos("Photos du mode de vie",v.lifestyle?.photos);
 for(const r of v.examRequests||[]){
  add("Résultats d’examens",r.label,r.result?.trim()||(!r.files?.length?"Résultat attendu":""));
  for(const f of r.files||[]){
   if(f.kind==="image"&&f.dataUrl)add("Images · "+r.label,f.name,"",false,f.dataUrl);
   if(f.kind==="pdf"&&f.dataUrl)add("Annexes PDF · "+r.label,f.name,"Document joint séparément",false,undefined,f.dataUrl);
   if(f.kind==="lien"&&f.url?.startsWith("https://"))add("Liens de résultats · "+r.label,f.name,f.url);
  }
 }
 add("Résultats d’examens","Remarques",v.complementaryExams);
 const linked=(r:{consultationId?:string;patientId:string;clientId:string})=>v.id&&r.consultationId===v.id&&r.patientId===v.patientId&&r.clientId===v.clientId;
 for(const r of (db.examReports||[]).filter(x=>linked(x)&&x.status==="valide")){
  const g=ownerJoin(r.title,r.code);
  add(g,"Indication",r.indication);add(g,"Technique",r.technique);add(g,"Constatations",r.findings);add(g,"Conclusion",r.conclusion);
  photos("Images · "+g,r.images);for(const x of r.advice||[])add(g,x.title,x.body);
  add(g,"Suivi",ownerJoin(r.followUp?.date,r.followUp?.text));
 }
 for(const r of (db.labResults||[]).filter(linked)){
  const g=ownerJoin("Analyses",r.code,formatDate(r.date));
  add(g,"Laboratoire",r.lab);
  for(const [k,x] of Object.entries(r.values)){
   const param=LAB_PARAMS.find(y=>y.key===k);
   add(g,param?.label||k,x.value+" "+(x.unit||param?.unit||""));
  }
  add(g,"Commentaire",r.comment);photos("Bulletin · "+r.code,r.photos);
 }
 add("Bilan","Hypothèses",v.hypotheses);
 add("Bilan",v.status==="valide"?"Conclusion":"Conclusion à confirmer",v.diagnosis,true);
 add("Bilan","Pronostic",v.prognosis);
 for(const x of v.administered||[])add("Soins réalisés",product(x.productId)?.name||"Soin",ownerJoin(x.qty+" "+(product(x.productId)?.clinicUse?.unit||""),x.route,wait(x.productId,v.date)),true);
 for(const x of v.vaccines||[])add("Vaccinations",product(x.productId)?.name||"Vaccin",ownerJoin("Qté "+x.qty,x.draws?.map(y=>y.lotRef).join(", "),x.nextDue&&"Rappel le "+formatDate(x.nextDue)),true);
 const lines=(existingRx??db.prescriptions.filter(x=>linked(x))).filter(x=>x.status!=="annulee"&&x.patientId===v.patientId&&x.clientId===v.clientId);
 for(const x of [...lines,...(rx?.lines||[]).filter(x=>x.productId||x.molecule)]){
  const valid="status" in x&&["validee","delivree","partiellement_delivree"].includes(String(x.status));
  add(valid?"Ordonnance":"Prescription à valider",rxDrugName(db,x),ownerJoin(x.form,x.dose,x.route,x.frequency,x.duration,"Qté "+x.quantity,x.instructions,wait(x.productId),x.care,x.external&&"Achat externe",x.repeat&&"Tous les "+x.repeat.afterDays+" j × "+x.repeat.times),valid);
 }
 for(const note of new Set([rx?.note,...lines.map(x=>x.orderNote)]))add("Ordonnance","Consigne générale",note);
 for(const x of new Map([...(v.advice||[]),...lines.flatMap(y=>y.orderAdvice||[])].map(y=>[y.id,y])).values())add("Conseils",x.title,x.body,true);
 add("Suivi","Consignes",v.carePlan,true);
 for(const x of v.careSteps||[])add("Suivi","J"+x.day+" · "+x.days+" j",x.text,true);
 add("Suivi","Prochain contrôle",v.followUpDate&&formatDate(v.followUpDate),true);
 return out;
}

// Chaque page est composée localement puis encapsulée en image JPEG dans un PDF A4.
function ownerDocument(pages:Uint8Array[]){
 const chunks:BlobPart[]=[],offsets:number[]=[0];
 let length=0;
 const write=(s:string|Uint8Array)=>{
  const bytes=typeof s==="string"?new TextEncoder().encode(s):s;
  chunks.push(bytes as BlobPart);length+=bytes.byteLength;
 };
 function object(id:number,s:string){offsets[id]=length;write(id+" 0 obj\n"+s+"\nendobj\n")}
 write("%PDF-1.4\n%Cliva\n");
 object(1,"<< /Type /Catalog /Pages 2 0 R >>");
 object(2,"<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>");
 pages.forEach((bytes,i)=>{
  const n=3+i*3,draw="q 595 0 0 842 0 0 cm /PageImage Do Q\n";
  object(n,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /PageImage "+(n+2)+" 0 R >> >> /Contents "+(n+1)+" 0 R >>");
  object(n+1,"<< /Length "+draw.length+" >>\nstream\n"+draw+"endstream");
  offsets[n+2]=length;
  write((n+2)+" 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+bytes.length+" >>\nstream\n");
  write(bytes);write("\nendstream\nendobj\n");
 });
 const start=length;
 write("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
 for(const offset of offsets.slice(1))write(String(offset).padStart(10,"0")+" 00000 n \n");
 write("trailer\n<< /Root 1 0 R /Size "+offsets.length+" >>\nstartxref\n"+start+"\n%%EOF\n");
 return new Blob(chunks,{type:"application/pdf"});
}
const ownerBytes=(url:string)=>Uint8Array.from(atob(url.slice(url.indexOf(",")+1)),c=>c.charCodeAt(0));
/** Identité imprimée sur chaque page : logo, coordonnées, mentions légales, pied. */
export type PdfIdentity={clinic:string;logo?:string;contacts:string;legal:string;footer:string;mention:string};
export async function ownerPDF(id:PdfIdentity,ref:string,items:OwnerItem[],heading="Compte rendu de consultation"){
 const clinic=id.clinic;
 let logo:HTMLImageElement|undefined;
 if(id.logo)try{logo=new Image();logo.src=id.logo;await logo.decode()}catch{logo=undefined}
 const canvas=document.createElement("canvas");canvas.width=1190;canvas.height=1684;
 const ctx=canvas.getContext("2d")!;
 const pages:Uint8Array[]=[];
 const ink="#152f45",accent="#09695e";
 let y=0;
 function label(t:string,top:number,size:number,bold=false,color=ink){
  ctx.fillStyle=color;ctx.font=(bold?"bold ":"")+size+"px Arial, sans-serif";ctx.fillText(t,80,top,1030);
 }
 function start(){
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,1190,1684);
  let left=80;
  if(logo){
   const iw=logo.naturalWidth||300,ih=logo.naturalHeight||300,k=Math.min(260/iw,110/ih);
   ctx.drawImage(logo,80,56,iw*k,ih*k);left=80+iw*k+28;
  }
  const head=(t:string,top:number,size:number,bold:boolean,color:string)=>{ctx.fillStyle=color;ctx.font=(bold?"bold ":"")+size+"px Arial, sans-serif";ctx.fillText(t,left,top,1110-left)};
  head(clinic,86,30,true,ink);
  if(id.contacts)head(id.contacts,120,20,false,"#42576b");
  if(id.legal)head(id.legal,148,18,false,"#42576b");
  ctx.fillStyle=accent;ctx.fillRect(80,184,1030,5);
  label(heading,246,43,true);
  label(ref,292,23,false,"#42576b");y=324;
 }
 function finish(){
  ctx.fillStyle="#ccdad9";ctx.fillRect(80,1574,1030,2);
  label([clinic,id.contacts].filter(Boolean).join(" · "),1606,18,false,"#42576b");
  if(id.footer)label(id.footer,1632,17,false,"#42576b");
  if(id.mention)label(id.mention,1658,17,false,"#42576b");
  ctx.textAlign="right";ctx.fillStyle=accent;ctx.font="bold 19px Arial, sans-serif";ctx.fillText("Page "+(pages.length+1),1110,1658);ctx.textAlign="left";
  const jpeg=canvas.toDataURL("image/jpeg",0.92);
  if(!jpeg.startsWith("data:image/jpeg"))throw Error("Page indisponible");
  pages.push(ownerBytes(jpeg));
 }
 function need(h:number){if(y+h>1545){finish();start()}}
 function paragraph(text:string,bold=false,color=ink){
  const line=(t:string)=>{need(36);y+=34;label(t,y,25,bold,color)};
  for(const part of text.split(/\r?\n/)){
   let buf="";
   for(const word of part.split(/\s+/)){
    ctx.font=(bold?"bold ":"")+"25px Arial, sans-serif";
    if(buf&&ctx.measureText(buf+" "+word).width>1026){line(buf);buf=""}
    if(buf)buf+=" ";
    for(const ch of word){if(ctx.measureText(buf+ch).width>1026){line(buf);buf=""}buf+=ch}
   }
   line(buf);
  }
 }
 start();
 let group="";
 for(const x of items){
  let image:HTMLImageElement|undefined,w=0,h=0;
  if(x.image){
   if(!/^data:image\/(png|webp|jpeg|jpg|gif);base64,/i.test(x.image))throw Error("Format photo");
   image=new Image();image.src=x.image;await image.decode();
   const scale=Math.min(1030/image.naturalWidth,590/image.naturalHeight);
   w=image.naturalWidth*scale;h=image.naturalHeight*scale;
  }
  need((group===x.group?0:80)+100+h);
  if(group!==x.group){group=x.group;y+=18;paragraph(group.toUpperCase(),true,accent);y+=10}
  paragraph(x.title,true);
  if(image){need(h+16);ctx.drawImage(image,80,y+14,w,h);y+=h+16}
  if(x.text)paragraph(x.text);
  y+=14;
 }
 finish();canvas.width=0;
 return ownerDocument(pages);
}

function downloadOwner(file:File){
 const a=document.createElement("a"),url=URL.createObjectURL(file);
 a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function OwnerReport(props:OwnerProps){
 const {db}=useDemo(),{v}=props;
 return useOwnerSelection({v,items:ownerItems(db,props)});
}
export function OwnerSelection(props:Parameters<typeof useOwnerSelection>[0]){return useOwnerSelection(props)}
function useOwnerSelection({v,items,rural=false}:{v:Pick<VisitForOwner,"id"|"patientId"|"clientId"|"code"|"date"|"status">;items:OwnerItem[];rural?:boolean}){
 const {db,establishment,today}=useDemo();
 const cc=clinicContacts(db,establishment);
 const heading=rural?"Compte rendu de visite":"Compte rendu de consultation";
 const owner=db.clients.find(x=>x.id===v.clientId);
 const phone=owner?.phone?waNumber(owner.phoneCode,owner.phone):"";

 const groups=Array.from(new Set(items.map(x=>x.group)));
 const [options,setOptions]=useState<Record<string,boolean>>({});
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [prepared,prepare]=useState<{key:string;files:File[]}|null>(null);
 const [note,setNote]=useState("");
 const selected=(x:OwnerItem)=>options[x.id]??x.initial;
 const list=groups.flatMap(g=>items.filter(x=>x.group===g&&selected(x)));
 if(message.trim())list.push({id:"word",group:"Message du vétérinaire",title:"À votre attention",text:message.trim(),initial:true});
 const clinic=db.settings.clinicName||db.settings.legalName||"Cliva";
 const ref=ownerJoin(v.code,formatDate(v.date),rural?"Visite d’exploitation":v.status==="valide"?"Consultation validée":"Brouillon · non validé");
 const key=JSON.stringify([v.id,v.patientId,v.clientId,phone,clinic,ref,list]);
 const files=prepared?.key===key?prepared.files:undefined;
 const attach=files&&navigator.canShare?.({files})&&!!navigator.share;
 function reset(){prepare(null);setNote("")}
 function toggle(rows:OwnerItem[],checked:boolean){
  reset();setOptions({...options,...Object.fromEntries(rows.map(x=>[x.id,checked]))});
 }
 async function generate(){
  reset();setBusy(true);
  try{
   const blob=await ownerPDF({clinic,logo:db.settings.branding?.logoDataUrl,contacts:[cc.address,cc.phone,cc.email,websiteOf(db.settings)].filter(Boolean).join(" · "),legal:legalLine(db.settings),
    footer:footerText(db.settings).split("\n")[0]??"",mention:clivaMention(db.settings,today).show?MENTION_TEXT:""},ref,list,heading);
   const main=new File([blob],"Compte-rendu-"+(v.code||"consultation").replace(/[^\w-]/g,"-")+".pdf",{type:"application/pdf"});
   const other=list.filter(x=>x.pdf).map((x,i)=>{
    if(!/^data:application\/pdf;base64,/i.test(x.pdf!))throw Error("Annexe");
    return new File([ownerBytes(x.pdf!)],"Annexe-"+(i+1)+".pdf",{type:"application/pdf"});
   });
   prepare({files:[main,...other],key});
  }catch{setNote("Création impossible. Vérifiez les images et annexes sélectionnées ou utilisez l’impression du navigateur.")}
  finally{setBusy(false)}
 }
 async function share(){
  if(!files)return;
  try{await navigator.share({files});setNote("Vérifiez l’envoi dans WhatsApp.")}
  catch(error){setNote((error as Error).name==="AbortError"?"Partage annulé.":"Partage indisponible. Téléchargez les fichiers et joignez-les dans WhatsApp.")}
 }
 const pill="rounded-full border border-gray-300 px-3 py-1.5 text-theme-xs dark:border-gray-600";
 return <div className="space-y-4 text-sm dark:text-gray-200" style={{overflowWrap:"anywhere"}}>
 <div className="space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700 print:hidden">
 <strong>Personnaliser le compte rendu · {list.length} élément(s)</strong>
 <p className="text-theme-xs">Dépliez une rubrique pour choisir les détails. Vérifiez les textes libres et les images avant de partager. {rural?"Seuls les éléments cochés seront transmis.":"Notes internes et prix exclus."}</p>
 <div className="flex flex-wrap gap-2">
 <button type="button" className={pill} onClick={()=>{reset();setOptions({});setMessage("")}}>Sélection initiale</button>
 <button type="button" className={pill} onClick={()=>toggle(items,true)}>Tout sélectionner</button>
 <button type="button" className={pill} onClick={()=>{toggle(items,false);setMessage("")}}>Tout décocher</button></div>
 {groups.map(g=>{
  const rows=items.filter(x=>x.group===g),n=rows.filter(selected).length;
  return <div key={g} className="flex items-start gap-2 border-b border-gray-200 pb-2 dark:border-gray-700">
  <input type="checkbox" className="mt-1" aria-label={"Toute la rubrique "+g} ref={el=>{if(el)el.indeterminate=n>0&&n<rows.length}} checked={n===rows.length} onChange={e=>toggle(rows,e.target.checked)}/>
  <details className="min-w-0 flex-1"><summary className="cursor-pointer font-medium">{g} · {n}/{rows.length}</summary>
  {rows.map(x=><label key={x.id} className="mt-2 flex cursor-pointer items-start gap-2 rounded-lg bg-gray-50 p-2 dark:bg-white/5">
  <input type="checkbox" checked={selected(x)} aria-label={g+" · "+x.title} onChange={e=>toggle([x],e.target.checked)}/>
  {x.image&&<img loading="lazy" src={x.image} alt={x.title} style={{width:80,height:72,objectFit:"contain"}}/>}
  <span><strong>{x.title}</strong><span className="block whitespace-pre-wrap">{x.text}</span></span></label>)}
  </details></div>
 })}
 <textarea rows={2} className="w-full rounded-lg border bg-transparent p-2" placeholder="Message à ajouter au compte rendu (facultatif)" aria-label="Message au propriétaire" value={message} onChange={e=>{reset();setMessage(e.target.value)}}/>
 <div className="flex flex-wrap items-center gap-2">
 <button type="button" style={{background:"#09695e",color:"white"}} className={pill} disabled={busy||!list.length} onClick={generate}>{busy?"Préparation…":"Préparer le PDF"}</button>
 {files?.map((file,i)=><button type="button" key={i} className={pill} onClick={()=>downloadOwner(file)}>{i?"Annexe "+i:"Télécharger le PDF"}</button>)}
 </div>
 {files&&<div className="space-y-2 rounded-xl border border-gray-200 p-3">
 <strong>WhatsApp · {owner?.name} {phone&&" +"+phone}</strong>
 <p>{files.length} fichier(s). {attach?"Choisissez WhatsApp puis vérifiez le contact avant l’envoi.":"Téléchargez les fichiers ci-dessus, ouvrez WhatsApp puis joignez-les comme documents."}</p>
 {attach&&<button type="button" className={pill} style={{background:"#09695e",color:"white"}} onClick={share}>Partager les PDF · WhatsApp</button>}
 {phone&&<a className="block font-medium underline" href={"https://wa.me/"+phone+"?text="+encodeURIComponent("Bonjour, voici le "+heading.toLowerCase()+".")} target="_blank" rel="noreferrer">Ouvrir la conversation · joindre manuellement les PDF</a>}
 {!phone&&<p>Numéro absent du dossier. Choisissez le contact dans WhatsApp.</p>}
 </div>}
 <p role="status">{note}</p></div>
 <h2 className="text-lg font-semibold">{heading}</h2>
 <p>{clinic} · {ref}</p>
 {!list.length&&<p>Choisissez les éléments à afficher.</p>}
 {list.map((x,i)=><div key={x.id} style={{breakInside:x.image?"avoid":"auto"}}>
 {list[i-1]?.group!==x.group&&<h3 className="mb-2 border-b border-gray-200 pb-1 font-semibold text-brand-700 dark:text-brand-300">{x.group}</h3>}
 <strong>{x.title}</strong>
 {x.image&&<img src={x.image} alt={x.title} style={{maxWidth:"100%",maxHeight:345,objectFit:"contain"}}/>}
 <p style={{whiteSpace:"pre-wrap"}}>{x.text}</p>
 </div>)}
 </div>
}
