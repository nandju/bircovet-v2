"use client";
import {RemovalGate} from "@/components/approvals/RemovalTools";
import {uid} from "@/lib/format";
import {setActs} from "@/lib/services/consultationsService";
import type {Patient,DemoDB,Consultation} from "@/lib/types";
import type {ExamField} from "@/lib/consultationExam";
import type {ConsultationInput} from "@/lib/services/consultationsService";
import {tariffPrice,patientProfile} from "@/lib/tariffs";
import {updatePatient} from "@/lib/services/patientsService";
import {validateInvoice,cancelInvoice} from "@/lib/services/invoicesService";
import {hasDuty,baseRole} from "@/lib/permissions";
import {CreditNoteModal,DocumentEditorModal} from "../billing/BillingModals";
import {defaultWhy,productPitch} from "@/lib/followupAction";
import {invoiceBalance,invoicePaid} from "@/lib/calc";
import {ownInvoice} from "./Figures";
import { FarmIcon } from "../farms/FarmIcon";
import {useState,type ReactNode} from "react";
import {useTranslations} from "next-intl";
import Link from "next/link";
import {useDemo} from "@/context/DemoStoreContext";
import {NAV_GROUPS, canOpenPath} from "@/layout/navigation";
import type {ModuleId} from "@/lib/permissions";
import type {Farm,HerdSlice,Invoice,Lifestyle,Product} from "@/lib/types";
import {assignTeamTask,completeTeamTask} from "@/lib/services/teamTasksService";
import {saveHerdRound,currentHeadcount} from "@/lib/services/farmsService";
import {recordChoices,updateInvoiceDraft} from "@/lib/services/invoicesService";
import {herdGroups} from "@/lib/herd";
import AppModal from "@/components/common/AppModal";
import Button from "@/components/ui/button/Button";
import ComponentCard from "@/components/common/ComponentCard";

type QuickTool={module:ModuleId;label:string;href:string;action?:"update"|"create";icon:ReactNode};
/** `first` : actions propres à la vue (rural, gestion). Elles précèdent la liste habituelle de la personne, sans l’effacer. */
export function PersonalActions({defaults,first=[],view="clinique"}:{defaults:QuickTool[];first?:QuickTool[];view?:string}){
 const {user,can,establishment}=useDemo();
 const t=useTranslations("sidebar");
 const base="cliva.shortcuts."+establishment?.id+"."+user?.id;
 const key=view==="clinique"?base:base+"."+view;
 const [config,setConfig]=useState<{key:string;list:string[]}|null>(null);
 const [editing,setEditing]=useState(false);
 const [query,setQuery]=useState("");
 const [warning,warn]=useState(false);
 const lead=first.filter(x=>can(x.module,x.action??"create")&&canOpenPath(can,x.href));
 const tools=defaults.filter(x=>can(x.module,x.action??"create")&&canOpenPath(can,x.href));
 const pages=NAV_GROUPS.flatMap(g=>g.items.flatMap(i=>(i.subItems?.length?i.subItems:i.path?[{path:i.path,key:i.key}]:[]).filter(s=>s.path!=="/"&&canOpenPath(can,s.path)).map(s=>({href:s.path,label:s.path==="/stock/calculateur"?"Calculateur de dose":s.path==="/stock"?t("items.stock"):t("items."+s.key),icon:i.icon}))));
 const calc=pages.find(p=>p.href==="/stock/calculateur");
 const all=[...new Map([...pages,...tools,...lead].map(x=>[x.href,x])).values()];
 const starter=[...tools];if(calc)starter.splice(Math.min(8,starter.length),0,{...calc,module:"stock",label:"Calculateur de dose"});
 let usual=starter.map(x=>x.href);
 if(lead.length)try{if(typeof window!=="undefined"){const list=JSON.parse(localStorage.getItem(base)??"null");if(Array.isArray(list))usual=list;}}catch{}
 const initial=[...new Set([...lead.map(x=>x.href),...usual])].filter(h=>all.some(x=>x.href===h)).slice(0,9);
 let stored=config?.key===key?config.list:null;
 try{if(!stored&&typeof window!=="undefined"){const list=JSON.parse(localStorage.getItem(key)??"null");if(Array.isArray(list))stored=list;}}catch{}
 const current=[...new Set(stored??initial)].filter(h=>all.some(x=>x.href===h)).slice(0,9);
 const save=(v:string[])=>{if(v.length>9)return;setConfig({key,list:v});try{localStorage.setItem(key,JSON.stringify(v));warn(false)}catch{warn(true)}};
 const move=(i:number,j:number)=>{const v=[...current];[v[i],v[j]]=[v[j],v[i]];save(v)};
 return <ComponentCard title="Actions rapides" actions={<button className="text-sm underline" onClick={()=>setEditing(true)}>Personnaliser</button>}>
 <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">{current.map(h=>{const x=all.find(a=>a.href===h)!;return <Link key={h} href={h} className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 px-2 py-3 text-center text-theme-xs font-medium hover:border-brand-300 dark:border-gray-800 [&_svg]:size-5"><span className="text-brand-500">{x.icon}</span>{h==="/stock/calculateur"?"Calculateur de dose":x.label}</Link>})}</div>
 {editing&&<AppModal isOpen title={"Mes raccourcis · "+current.length+"/9"} description="Enregistrement automatique pour votre compte sur ce navigateur. Retirez une rubrique pour libérer une place." onClose={()=>setEditing(false)} footer={<><button onClick={()=>save(initial)}>Réinitialiser</button><Button size="sm" onClick={()=>setEditing(false)}>Terminer</Button></>}>
 <div className="cr-form">{warning&&<p>Stockage indisponible sur ce poste.</p>}{current.map((h,i)=><div className="cr-line" key={h}><strong>{all.find(x=>x.href===h)?.label}</strong><div className="flex gap-3"><button aria-label="Monter" disabled={!i} onClick={()=>move(i,i-1)}>↑</button><button aria-label="Descendre" disabled={i===current.length-1} onClick={()=>move(i,i+1)}>↓</button><button onClick={()=>save(current.filter(x=>x!==h))}>Retirer</button></div></div>)}
 <input type="search" placeholder="Rechercher une rubrique" value={query} onChange={e=>setQuery(e.target.value)}/>
 <div className="flex flex-wrap gap-2">{all.filter(x=>!current.includes(x.href)&&x.label.toLowerCase().includes(query.toLowerCase())).map(x=><button className="cr-chip disabled:opacity-50" disabled={current.length>=9} key={x.href} onClick={()=>save([...current,x.href])}>+ {x.label}</button>)}</div></div></AppModal>}
 </ComponentCard>
}

export function RecordJump({value}:{value:string}){
 const {can}=useDemo();
 const [kind,id]=value.split(":");
 const base=kind==="patient"?"/patients/":kind==="client"?"/clients/":kind==="farm"?"/exploitations/":"";
 const href=base+encodeURIComponent(id);
 return base&&id&&canOpenPath(can,href)?<Link href={href} className="text-sm underline">Ouvrir le dossier</Link>:null;
}
export function RecordActions({recordKey,name}:{recordKey:string;name:string}){
 const {db,user,run,today}=useDemo();
 const [open,show]=useState(false),[title,setTitle]=useState(""),[owner,setOwner]=useState(user?.id??""),[due,setDue]=useState(today);
 if(!user||["confrere","editeur"].includes(user.roleId))return null;
 const pending=db.tasks.filter(t=>t.recordKey===recordKey&&(t.status!=="termine"||t.review?.status==="a_verifier"));
 return <div className={pending.length?"cr-panel border-l-4 border-warning-500 bg-warning-50 dark:bg-warning-500/10":"flex justify-end"}>
 {pending.length>0&&<div role="status"><strong>⚑ Actions à suivre · {pending.length}</strong>{pending.map(t=><div key={t.id} className="cr-line"><div><b>{t.title}</b><p className="text-sm">{db.users.find(u=>u.id===t.assigneeId)?.name} · {t.dueDate.split("-").reverse().join("/")}{t.status==="termine"?" · À vérifier":t.dueDate<today?" · En retard":""}</p></div>
 {t.status!=="termine"&&t.assigneeId===user.id?<label><input type="checkbox" checked={false} onChange={()=>run(completeTeamTask,{id:t.id,note:"Fait depuis le dossier"})}/> Fait</label>:<Link className="underline" href={"/equipe/taches?tache="+encodeURIComponent(t.id)}>{t.review?.status==="a_verifier"&&t.assignedById===user.id?"Vérifier":"Suivre"}</Link>}</div>)}</div>}
 <button className="text-sm font-medium underline" onClick={()=>show(true)}>+ Note à suivre</button>
 {open&&<AppModal isOpen title={"Action à mener · "+name} description="Visible sur cette fiche et dans les tâches d’équipe. Évitez toute information confidentielle." onClose={()=>show(false)} footer={<Button size="sm" onClick={()=>{if(run(assignTeamTask,{recordKey,title,description:"Dossier · "+name,assigneeId:owner,dueDate:due,priority:"haute",category:"equipe"}).ok){show(false);setTitle("")}}}>Enregistrer</Button>}>
 <div className="cr-form"><label>Une action par ligne<textarea rows={5} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Responsable<select value={owner} onChange={e=>setOwner(e.target.value)}>{db.users.filter(u=>u.active&&!["confrere","editeur"].includes(u.roleId)).map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label><label>Échéance<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label></div></AppModal>}</div>
}

export function InvoiceRecords({inv}:{inv:Invoice}){
 const {db,can,run}=useDemo();
 const [open,show]=useState(false),[keys,setKeys]=useState<string[]>([]),[query,search]=useState("");
 if(inv.kind!=="facture"||["annulee","ancien"].includes(inv.status))return null;
 const options=recordChoices(db,inv).filter(x=>can(x.key.split(":")[0] as ModuleId,"read"));
 const linked=options.filter(x=>x.invoice===inv.id);
 const free=options.filter(x=>!x.invoice&&x.label.toLowerCase().includes(query.toLowerCase()));
 return <div className="cr-form">{linked.length>0&&<details><summary>Dossiers liés ({linked.length})</summary>{linked.map(x=><p key={x.key}>{x.label}</p>)}</details>}
 {!inv.dispatchRefs?.length&&!inv.pairId&&can("facturation","create")&&<div><Button size="sm" variant="outline" onClick={()=>show(true)}>Lier des dossiers</Button></div>}
 {open&&<AppModal isOpen title={"Lier à "+inv.code} onClose={()=>show(false)} description="Sélectionnez uniquement les dossiers déjà couverts par cette facture. Ils seront marqués comme facturés, sans modifier les montants ni sortir de produits." footer={<Button size="sm" disabled={!keys.length} onClick={()=>{if(window.confirm("Confirmer la liaison de "+keys.length+" dossier(s) déjà facturés ?")&&run(updateInvoiceDraft,{id:inv.id,attach:keys}).ok){show(false);setKeys([])}}}>Lier la sélection ({keys.length})</Button>}>
 <div className="cr-form"><input type="search" placeholder="Patient, numéro, date ou produit" value={query} onChange={e=>search(e.target.value)}/>{!free.length&&<p>Aucun dossier disponible pour ce client.</p>}
 {free.map(x=><button key={x.key} className="cr-chip text-start" aria-pressed={keys.includes(x.key)} onClick={()=>setKeys(keys.includes(x.key)?keys.filter(k=>k!==x.key):[...keys,x.key])}>{keys.includes(x.key)?"✓ ":"+ "}{x.label}</button>)}</div></AppModal>}</div>
}

export function groupIdentity(f:Farm,label:string){
 const name=label.trim();
 for(const h of herdGroups(f)){
   if(name===h.species)return {species:h.species};
   for(const sex of ["F","M"])if(name===h.species+" · "+(sex==="F"?"Femelles":"Mâles"))return {species:h.species,sex};
   for(const l of h.lots)if(name===l.name)return {species:h.species,lotId:l.id};
   for(const a of h.animals)if(name===(h.species+" · "+a.tag+" "+(a.name??"")).trim())return {species:h.species,lotId:a.lotId,animalId:a.id};
   for(const c of f.composition??[])if(c.species===h.species){
     const prefix=h.species+" · "+(h.lots.find(l=>l.id===c.lotId)?.name??"Hors lot");
     for(const r of c.rows)if(name===prefix+" · "+r.label+" ("+r.sex+")")return {species:h.species,lotId:c.lotId||undefined,category:r.label,sex:r.sex};
   }
 }
 return undefined;
}
export function GroupRations({farm,subject}:{farm:Farm;subject:string}){
 const {db}=useDemo();
 const list=(db.farmRations??[]).filter(r=>r.farmId===farm.id&&r.groupLabel&&r.groupLabel===subject.trim());
 return list.length?<details className="cr-panel mb-3"><summary className="cursor-pointer"><FarmIcon label="Rations" />Rations de ce groupe ({list.length}) · {list[0].title}</summary>{list.map(r=><div className="mt-2" key={r.id}><strong>{r.title} · {r.date.slice(0,10)}</strong><p>{r.items.map(i=>i.name+" "+i.qty+" "+r.unit).join(" · ")}</p></div>)}</details>:null;
}
export function groupOptions(f:Farm){
 return [...new Set(herdGroups(f).flatMap(h=>{
   const result=[h.species,h.species+" · Femelles",h.species+" · Mâles",...h.lots.map(l=>l.name)];
   for(const c of f.composition??[])if(c.species===h.species){
     const prefix=h.species+" · "+(h.lots.find(l=>l.id===c.lotId)?.name??"Hors lot");
     for(const r of c.rows)result.push(prefix+" · "+r.label+" ("+r.sex+")");
   }
   for(const a of h.animals)result.push((h.species+" · "+a.tag+" "+(a.name??"")).trim());
   return result;
 }))];
}
export function GroupTarget({farm,value,change}:{farm:Farm;value:string;change:(v:string)=>void}){
 return <div className="cr-form"><label>Destinataire de la ration<input value={value} list="cliva-groups" placeholder="Cheptel, lot, animal ou groupe précis" onChange={e=>change(e.target.value)}/></label><datalist id="cliva-groups">{groupOptions(farm).map(x=><option key={x} value={x}/>)}</datalist></div>
}
export function HerdEditor({farm,species}:{farm:Farm;species:string}){
 const {run,can}=useDemo();
 const [draft,set]=useState<{lotId:string;rows:HerdSlice[]}|null>(null);
 const h=herdGroups(farm).find(x=>x.species===species);
 if(!h)return null;
 const lots=h.lots.map(x=>({id:x.id,label:x.name,total:currentHeadcount(farm,x.id)}));
 if(h.total>h.heads)lots.push({id:"",label:"Hors lot",total:h.total-h.heads});
 const slot=lots.find(x=>x.id===draft?.lotId);
 const rows=(id:string)=>farm.composition?.find(x=>x.lotId===id&&x.species===species)?.rows??[];
 const all=lots.flatMap(l=>rows(l.id));
 const sum=(a:HerdSlice[],sex?:string)=>a.reduce((s,r)=>s+(!sex||sex===r.sex?r.count:0),0);
 const update=(i:number,patch:Partial<HerdSlice>)=>draft&&set({...draft,rows:draft.rows.map((x,j)=>i===j?{...x,...patch}:x)});
 const fresh=():HerdSlice[]=>["Femelles reproductrices","Autres femelles adultes","Jeunes femelles","Mâles reproducteurs","Autres mâles adultes","Jeunes mâles"].map((label,i)=>({label,sex:i<3?"F":"M",count:0,age:""}));
 return <div className="cr-panel"><strong><FarmIcon label="Répartition" />Répartition · {species}</strong><p>{sum(all,"F")} femelles · {sum(all,"M")} mâles · {sum(all,"?")} de sexe inconnu · {Math.max(0,h.total-sum(all))} à répartir</p>
 {lots.map(l=><div className="cr-line" key={l.id}><div><strong>{l.label} · {l.total} animaux</strong>
 {rows(l.id).map((r,i)=><p className="text-sm" key={i}>{r.label} ({r.sex}) · {r.count}{r.age?" · "+r.age:""}{r.kg?" · ≈ "+r.kg+" kg/tête":""}</p>)}
 {sum(rows(l.id))>l.total&&<b>Répartition à corriger après comptage</b>}</div>
 {can("exploitations","update")&&<Button size="xs" variant="outline" onClick={()=>set({lotId:l.id,rows:rows(l.id).length?rows(l.id):fresh()})}>Modifier la répartition</Button>}</div>)}
 {draft&&slot&&<AppModal isOpen size="xl" title={species+" · "+slot.label+" · "+sum(draft.rows)+"/"+slot.total} description="Une seule catégorie par animal, y compris les animaux identifiés. Utilisez le comptage pour changer le total." onClose={()=>set(null)} footer={<Button size="sm" disabled={sum(draft.rows)>slot.total} onClick={()=>{if(run(saveHerdRound,{farmId:farm.id,species,lotId:draft.lotId,composition:draft.rows}).ok)set(null)}}>Enregistrer la répartition</Button>}>
 <div className="cr-form">{draft.rows.map((r,i)=><div key={i} className="cr-grid">
 <label>Catégorie<input value={r.label} onChange={e=>update(i,{label:e.target.value})}/></label>
 <label>Sexe<select value={r.sex} onChange={e=>update(i,{sex:e.target.value as HerdSlice["sex"]})}><option value="F">Femelle</option><option value="M">Mâle</option><option value="?">Inconnu</option></select></label>
 <label>Effectif<input type="number" min="0" value={r.count||""} onChange={e=>update(i,{count:Number(e.target.value)})}/></label>
 <label>Âge estimé<input value={r.age} placeholder="Ex. 3 à 5 mois" onChange={e=>update(i,{age:e.target.value})}/></label>
 <label>Poids moyen estimé (kg)<input type="number" min="0" step="any" value={r.kg??""} onChange={e=>update(i,{kg:e.target.value?Number(e.target.value):undefined})}/></label>
 <button className="underline" onClick={()=>set({...draft,rows:draft.rows.filter((_,j)=>j!==i)})}>Retirer</button></div>)}
 <Button size="xs" variant="outline" onClick={()=>set({...draft,rows:[...draft.rows,{label:"",count:0,age:"",sex:"?"}]})}>+ Groupe</Button></div></AppModal>}
 </div>
}

export function speciesHabits(sp=""){
 const s=(sp??"").toLowerCase();
 if(/cheva|équi|equi|poney|jument|âne/.test(s))return [["Box","Paddock","Pâture","Écurie collective"],["Au travail","Au repos","En groupe"],["Tic à l’appui","Balancement","Réaction au sanglage"],["Foin","Herbe","Son de blé","Mélasse","Granulés"]];
 if(/lapin|cunic/.test(s))return [["Clapier","Enclos","Liberté surveillée"],["Se cache","Explore","Vit en groupe"],["Ronge les barreaux","Agressivité","Isolement"],["Foin","Verdure","Granulés"]];
 if(/perroquet|perruche|psitt|oiseau|ara\b|gris du gabon/.test(s)&&!/volaille|poule|canard/.test(s))return [["Cage","Volière","Sorties"],["Vocalise","Interagit","Joue"],["Arrachage de plumes","Cris inhabituels","Morsures"],["Graines","Extrudés","Fruits","Légumes"]];
 if(/volaille|poule|poulet|dinde|canard|pintade|aviaire/.test(s))return [["Poulailler","Parcours","Bâtiment fermé"],["En bande","En ponte","En couvaison"],["Picage","Isolement","Agitation"],["Aliment complet","Maïs","Son","Compléments"]];
 return null;
}
export function MealFields({sp,value,change}:{sp?:string;value:Lifestyle;change:(patch:Partial<Lifestyle>)=>void}){
 const meals=value.meals??[];
 const hints=speciesHabits(sp)?.[3]??["Croquettes","Pâtée","Ration ménagère"];
 return <div className="cr-panel cr-form"><strong>Aliments et eau · {sp}</strong><p>Consommation rapportée par le propriétaire</p>
 <datalist id="meal-hints">{hints.map(x=><option key={x} value={x}/>)}</datalist>
 {meals.map((r,i)=><div key={i} className="cr-grid">{(["food","amount","frequency"] as const).map((k,j)=><label key={k}>{["Aliment","Quantité et unité","Fréquence"][j]}<input list={j===0?"meal-hints":undefined} placeholder={[hints[0],"g, kg ou ml","Par jour ou semaine"][j]} value={r[k]} onChange={e=>change({meals:meals.map((m,n)=>n===i?{...m,[k]:e.target.value}:m)})}/></label>)}<button type="button" className="underline" onClick={()=>change({meals:meals.filter((_,j)=>j!==i)})}>Retirer</button></div>)}
 <div><Button size="xs" variant="outline" onClick={()=>change({meals:[...meals,{food:"",amount:"",frequency:""}]})}>+ Aliment</Button></div>
 <label>Eau · quantité et fréquence<input placeholder="L/jour, ml/jour ou à volonté" value={value.waterIntake??""} onChange={e=>change({waterIntake:e.target.value})}/></label></div>
}

export function productMatches(p:Product|undefined,query:string,extra=""){
 if(!query.trim())return true;
 if(!p)return false;
 const clean=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"");
 const text=clean([p.name,p.code,p.brandName,p.activeIngredient,p.category,p.subCategory,p.indications,p.description,p.laboratory,extra].filter(Boolean).join(" "));
 const words=[["antiemetique","antivomitif","vomissement"],["antiinflammatoire","inflammation"],["antiparasitaire","vermifuge","deparasitage"]];
 const q=clean(query);
 return !!q&&(text.includes(q)||words.some(w=>w.includes(q)&&w.some(x=>text.includes(x))));
}
export function ProductFilter({value,change}:{value:string;change:(q:string)=>void}){
 return <div className="cr-form mb-3"><input type="search" aria-label="Filtrer les produits" placeholder="Nom, molécule, utilité… Ex. anti-vomitif" value={value} onChange={e=>change(e.target.value)}/></div>
}

export function oralFields(fields:ExamField[],key:string,species=""){
 if(key!=="dentaire")return fields;
 const chips=/oiseau|volaille|perroquet|tortue|psittac|poule|canari/i.test(species)?["Bec supérieur","Bec inférieur","Commissures","Langue","Palais"]:
 /équid|cheval|poney/i.test(species)?["Incisives","Dents de loup","Tables dentaires","Barres","Joues","Diastèmes"]:
 /lapin|rongeur|cobaye|chinchilla|hamster/i.test(species)?["Incisives","Dents jugales","Langue","Joues","Occlusion"]:
 /bovin|ovin|caprin/i.test(species)?["Bourrelet dentaire","Incisives inférieures","Molaires","Langue","Gencives"]:
 /porcin/i.test(species)?["Incisives","Canines","Molaires","Gencives","Occlusion"]:
 /serpent/i.test(species)?["Gueule","Gencives","Muqueuses","Glotte","Dents"]:
 /lezard|lézard/i.test(species)?["Mâchoires","Dents","Langue","Muqueuses"]:
 /herisson|hérisson/i.test(species)?["Dents","Gencives","Palais","Langue"]:
 /chien|chat/i.test(species)?["Denture temporaire","Denture permanente","Occlusion","Parodonte","Gencives","Couronnes","Langue",...(/chat/i.test(species)?["Région caudale"]:["Carnassières"])]:
 ["Ouverture buccale","Muqueuses","Mâchoires","Structures propres à l’espèce"];
 return fields.map(f=>f.key==="site"?{...f,chips}:f);
}

export function examAct(db:DemoDB,v:ConsultationInput,id:string,label:string){
 const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase().replace(/\s+/g," ");
 const matches=(db.tariffs??[]).filter(t=>t.status==="actif"&&norm(t.name)===norm(label));
 if(matches.length!==1)return;
 const t=matches[0],pr=patientProfile(db,db.patients.find(p=>p.id===v.patientId));
 const {price,floor}=tariffPrice(t,{species:pr.species,weightKg:v.weightKg??pr.weightKg});
 return {id,label,qty:1,unitPrice:price,tariffId:t.id,floorUnit:floor};
}

export function PatientSetting({species,value,change}:{species:string;value?:Patient["setting"];change:(v:Patient["setting"])=>void}){
 if(!/équid|cheval|lapin|volaille|bovin|ovin|caprin|porcin/i.test(species))return null;
 return <label className="cr-form">Cadre de vie<select value={value??"rente"} onChange={e=>change(e.target.value as Patient["setting"])}><option value="compagnie">Animal à la maison</option><option value="rente">Exploitation / ranch</option></select></label>
}
export function GroupVisit({patient,ids,change}:{patient:Patient;ids:string[];change:(ids:string[])=>void}){
 const {db}=useDemo();
 const others=db.patients.filter(p=>p.ownerId===patient.ownerId&&p.species===patient.species&&p.id!==patient.id&&!p.archived&&p.vitalStatus==="vivant");
 return <details className="cr-panel sm:col-span-2"><summary>Consultation groupée · {ids.length+1} animal(aux)</summary>
 <p>Enregistrez chaque petit comme patient, même sans sa mère. Seuls le motif, la date et le praticien sont repris dans les autres brouillons. Complétez séparément les examens, actes et traitements.</p>
 <Link className="underline" href={"/consultations/groupe?client="+patient.ownerId}>Voir tous les animaux ensemble : ouvrir la visite groupée</Link>
 {others.map(p=><label key={p.id} className="cr-line"><input type="checkbox" checked={ids.includes(p.id)} onChange={e=>change(e.target.checked?[...ids,p.id]:ids.filter(id=>id!==p.id))}/>{p.name} · {p.code}</label>)}</details>
}
export function FamilyPanel({patient:p}:{patient:Patient}){
 const {db,can,run,user}=useDemo();
 const mother=db.patients.find(m=>m.id===p.motherId);
 const children=db.patients.filter(x=>x.motherId===p.id);
 const groups=new Set(db.consultations.filter(x=>x.patientId===p.id&&x.visitGroup).map(x=>x.visitGroup));
 const visits=db.consultations.filter(x=>x.visitGroup&&groups.has(x.visitGroup));
 const [id,select]=useState(p.motherId??"");
 if(user?.roleId==="confrere")return null;
 return <ComponentCard title="Famille et consultations groupées" collapsible="closed" summary={[mother?.name,children.length?children.length+" petit(s)":"",groups.size?groups.size+" groupe(s)":""].filter(Boolean).join(" · ")}>
 {mother&&<Link className="underline" href={"/patients/"+mother.id}>Mère · {mother.name}</Link>}
 {children.map(c=><Link className="block underline" key={c.id} href={"/patients/"+c.id}>Petit · {c.name} · {c.code}</Link>)}
 {!p.litterId&&can("patients","update")&&<div className="cr-form"><label>Relier à la mère<select value={id} onChange={e=>select(e.target.value)}><option value="">Mère non renseignée</option>
 {db.patients.filter(x=>x.ownerId===p.ownerId&&x.species===p.species&&x.id!==p.id&&x.sex.startsWith("femelle")&&(!x.birthDate||!p.birthDate||x.birthDate<p.birthDate)).map(x=><option key={x.id} value={x.id}>{x.name} · {x.code}</option>)}</select></label>
 <Button size="xs" disabled={id===(p.motherId??"")} onClick={()=>run(updatePatient,{id:p.id,patch:{motherId:id}})}>Enregistrer le lien</Button></div>}
 {can("consultations","read")&&visits.map(c=><Link key={c.id} className="block underline" href={"/consultations/"+c.id}>{c.date.slice(0,10)} · {db.patients.find(x=>x.id===c.patientId)?.name} · {c.code} · {c.status}</Link>)}
 </ComponentCard>
}
export function BillActions({inv}:{inv:Invoice}){
 const {run,can,user}=useDemo();
 const [mode,set]=useState(""),[reason,why]=useState("");
 const close=()=>{set("");why("")};
 if(inv.kind!=="facture"||["annulee","ancien"].includes(inv.status)||!(can("facturation","figures")||ownInvoice(inv,user?.id)))return null;
 const draft=["brouillon","a_valider"].includes(inv.status);
 const operator=user?.roleId==="dg"||baseRole(user?.roleId)==="accueil";
 return <div className="flex flex-wrap gap-2" onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
 {draft?<>{can("facturation","create")&&<>
 {!inv.dispatchRefs?.length&&!inv.herdUsage?.length&&<Button variant="outline" size="xs" onClick={()=>set("edit")}>Modifier</Button>}
 <RemovalGate kind="facture" id={inv.id}><Button variant="outline" size="xs" onClick={()=>set("remove")}>Supprimer</Button></RemovalGate></>}
 {(operator||can("facturation","validate"))&&<Button size="xs" onClick={()=>set("validate")}>Valider</Button>}</>:operator&&<Button variant="outline" size="xs" onClick={()=>set("credit")}>Corriger par avoir</Button>}
 {mode==="edit"&&<DocumentEditorModal isOpen onClose={close} kind="facture" invoice={inv}/>}
 {mode==="credit"&&<CreditNoteModal invoice={inv} onClose={close} onCreated={close}/>}
 {(mode==="remove"||mode==="validate")&&<AppModal isOpen onClose={close} title={inv.code} footer={<Button size="sm" disabled={mode==="remove"&&!reason.trim()} onClick={()=>{const result=mode==="remove"?run(cancelInvoice,{id:inv.id,reason:reason.trim(),remove:true}):run(validateInvoice,{id:inv.id});if(result.ok)close()}}>Confirmer</Button>}>
 {mode==="remove"?<label className="cr-form">Supprimer ce brouillon des listes et conserver sa trace annulée. Motif obligatoire<input value={reason} onChange={e=>why(e.target.value)}/></label>:<p>Valider cette facture ? Les corrections ultérieures passeront par un avoir.</p>}
 </AppModal>}
 </div>
}
export function PatientBills({patient}:{patient:Patient}){
 const {db,can,user}=useDemo();
 if(!can("facturation","read")&&!can("facturation","create"))return null;
 const related=[...db.consultations,...db.hospitalizations].filter(c=>c.patientId===patient.id);
 const rx=db.prescriptions.filter(p=>p.patientId===patient.id);
 const invoices=db.invoices.filter(i=>!i.removedAt&&(can("facturation","figures")||ownInvoice(i,user?.id))&&(related.some(c=>c.invoiceId===i.id)||rx.some(p=>p.billedInvoiceId===i.id||p.saleInvoiceId===i.id)||i.lines.some(l=>l.source?.kind==="consultation"&&related.some(c=>c.id===l.source?.id))));
 return <div className="space-y-3">{!invoices.length&&<p>Aucune facture liée accessible.</p>}{invoices.map(i=><div key={i.id} className="cr-panel"><Link className="underline" href={"/facturation/factures/"+i.id}>{i.code} · {i.date.slice(0,10)} · {i.status}</Link>
 {i.status!=="annulee"&&<p>Facture entière · réglé {invoicePaid(db,i.id).toLocaleString("fr-FR")} FCFA · solde {invoiceBalance(db,i).toLocaleString("fr-FR")} FCFA</p>}<BillActions inv={i}/></div>)}</div>
}
export function StaffNotice(){
 const {db,user,today}=useDemo();
 const list=db.tasks.filter(t=>t.spotlight&&t.assigneeId===user?.id&&t.status!=="termine"&&t.dueDate>=today);
 return list.length?<aside className="cr-panel print:hidden" role="status">{list.map(t=><Link key={t.id} className="block" href={"/equipe/taches?tache="+t.id}>⚑ {t.title} · jusqu’au {t.dueDate.split("-").reverse().join("/")}</Link>)}</aside>:null
}
export function Spotlight({product}:{product?:Product}){
 const {db,run,user,today}=useDemo();
 const [open,show]=useState(false),[days,duration]=useState(7),[act,pick]=useState(""),[ids,select]=useState<string[]>([]),[note,write]=useState("");
 if(!user||!(user.roleId==="dg"||hasDuty(db,user,"tasks")))return null;
 const staff=db.users.filter(u=>u.active&&!["editeur","confrere"].includes(u.roleId));
 const name=product?.name??db.tariffs?.find(t=>t.id===act)?.name;
 const dueDate=new Date(Date.parse(today)+(days-1)*86400000).toISOString().slice(0,10);
 return <div className="print:hidden"><Button variant="outline" size="xs" onClick={()=>show(true)}>Signaler {product?"ce produit":"un acte"} à l’équipe</Button>
 {open&&<AppModal isOpen title="Priorité de l’équipe" onClose={()=>show(false)} footer={<Button size="sm" disabled={!name||!ids.length} onClick={()=>{
 const failed=ids.filter(assigneeId=>!run(assignTeamTask,{spotlight:true,title:"À présenter si pertinent · "+name+(note.trim()?" — "+note.trim():""),assigneeId,description:"Vérifier les besoins de l’animal et l’avis vétérinaire avant toute proposition.",priority:"haute",category:"equipe",dueDate}).ok);
 select(failed);if(!failed.length)show(false);
 }}>Notifier ({ids.length})</Button>}>
 <div className="cr-form">{!product&&<label>Acte<select value={act} onChange={e=>pick(e.target.value)}><option value="">Choisir un acte</option>{db.tariffs?.filter(t=>t.status==="actif").map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
 <label>Durée<select value={days} onChange={e=>duration(+e.target.value)}><option value={7}>1 semaine</option><option value={14}>2 semaines</option></select></label>
 <label>Consigne interne<input value={note} maxLength={120} onChange={e=>write(e.target.value)}/></label>
 <button type="button" className="underline" onClick={()=>select(ids.length===staff.length?[]:staff.map(u=>u.id))}>Toute l’équipe / effacer</button>
 {staff.map(u=><label className="cr-line" key={u.id}><input type="checkbox" checked={ids.includes(u.id)} onChange={e=>select(e.target.checked?[...ids,u.id]:ids.filter(x=>x!==u.id))}/>{u.name}</label>)}</div></AppModal>}</div>
}

export function VisitActs({visit}:{visit:Consultation}){
 const {db,run,can}=useDemo();
 const [lines,set]=useState<Consultation["acts"]|null>(null);
 const others=visit.visitGroup?db.consultations.filter(x=>x.visitGroup===visit.visitGroup&&x.id!==visit.id):[];
 return <div className="print:hidden">
 {others.length>0&&<p><Link className="underline font-medium" href={"/consultations/groupe?visite="+visit.visitGroup}>Voir toute la visite groupée</Link> · {others.map(x=><Link key={x.id} className="underline mx-1" href={"/consultations/"+x.id}>{db.patients.find(p=>p.id===x.patientId)?.name} · {x.code}</Link>)}</p>}
 {!visit.invoiceId&&!visit.legacy&&(can("consultations","create")||can("facturation","create"))&&<Button variant="outline" size="xs" onClick={()=>set(visit.acts)}>Corriger les actes</Button>}
 {lines&&<AppModal isOpen title="Actes facturables" onClose={()=>set(null)} footer={<Button size="sm" onClick={()=>{if(run(setActs,{id:visit.id,acts:lines}).ok)set(null)}}>Enregistrer</Button>}>
 <div className="cr-form">{lines.map((line,i)=>{
 const patch=(values:Partial<typeof line>)=>set(lines.map((l,j)=>j===i?{...l,...values}:l));
 return <div className="cr-panel" key={line.id}><label>Acte<input value={line.label} onChange={e=>patch({label:e.target.value})}/></label>
 <div className="cr-grid"><label>Quantité<input type="number" min="1" value={line.qty} onChange={e=>patch({qty:+e.target.value})}/></label>
 <label>Prix unitaire (FCFA)<input type="number" min="0" value={line.unitPrice} onChange={e=>patch({unitPrice:+e.target.value})}/></label></div>
 <button type="button" className="underline" onClick={()=>set(lines.filter((_,j)=>i!==j))}>Retirer cette ligne</button></div>})}
 <Button variant="outline" size="xs" onClick={()=>set([...lines,{id:uid("act"),label:"",qty:1,unitPrice:0}])}>Ajouter un acte</Button>
 <p>Ces corrections concernent la facturation. Les soins réalisés et les mouvements de stock restent dans le dossier.</p></div>
 </AppModal>}</div>
}

export function AdviceInsert({clientId,patientId,farmId,append}:{clientId:string;patientId?:string;farmId?:string;append:(s:string)=>void}){
 const {db}=useDemo();
 const [q,search]=useState("");
 const patient=db.patients.find(p=>p.id===patientId&&p.ownerId===clientId);
 const target=patient?.name||db.farms.find(f=>f.id===farmId&&f.clientId===clientId)?.name||"votre animal";
 const matches=q.trim().length>=2?db.products.filter(p=>p.status==="actif"&&[p.name,p.brandName,p.category,p.indications].join(" ").toLowerCase().includes(q.trim().toLowerCase())).slice(0,10):[];
 return <details className="cr-panel"><summary>Ajouter un conseil personnalisé</summary>
 <div className="cr-form"><div className="flex flex-wrap gap-2">
 <Button size="xs" variant="outline" onClick={()=>append("Pour "+target+", apportez le carnet à la prochaine visite. Nous pourrons vérifier les vaccins déjà réalisés et planifier les rappels utiles. Répondez RAPPEL pour choisir un créneau.")}>Vaccination</Button>
 <Button size="xs" variant="outline" onClick={()=>append("Depuis notre dernier échange, avez-vous remarqué un changement chez "+target+" ? Une visite de contrôle nous permettra de faire le point et d’ajuster le suivi. Quel jour vous conviendrait ?")}>Visite de contrôle</Button></div>
 <label>Produit ou utilité<input value={q} onChange={e=>search(e.target.value)} placeholder="Deux lettres ou plus"/></label>
 {matches.map(p=><button key={p.id} type="button" className="underline text-start" onClick={()=>{
 const pitch=productPitch(db,clientId,[target],[{productId:p.id,targets:[],why:defaultWhy(db,p.id)}],false);
 append(pitch.join(" ")+" Souhaitez-vous en discuter avec notre vétérinaire avant de décider ?");search("");
 }}>+ {p.name}</button>)}
 <p className="text-sm">Relisez le message et vérifiez que le conseil convient au dossier avant l’envoi.</p></div></details>
}
