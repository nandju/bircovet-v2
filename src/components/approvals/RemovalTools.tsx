"use client";
import {useEffect,useState,type ReactNode} from "react";
import AppModal from "@/components/common/AppModal";
import {useDemo} from "@/context/DemoStoreContext";
import {removalLabels,removalMode,type RemovalKind,type RemovalMode} from "@/lib/removal";
import {extendedTarget} from "@/lib/removalOps";
import {removalRows,removalCatalog,removalAllowed,type ExtendedKind} from "@/lib/removalCatalog";
import {setRemovalMode,requestRemoval,directorRemoval} from "@/lib/services/approvalsService";

export function RemovalSettings(){
 const {db,user,run}=useDemo();
 const [selected,pick]=useState("");
 const [query,search]=useState(""),[bulk,all]=useState<RemovalMode>("demande");
 if(user?.roleId!=="dg")return <RemovalDesk/>;
 const team=db.users.filter(x=>x.active&&x.roleId!=="dg");
 const person=team.find(x=>x.id===selected);
 return <><details className="cr-panel cr-form cv-box"><summary>Autorisations de suppression</summary>
 <label>Collaborateur<select value={selected} onChange={e=>pick(e.target.value)}><option value="">Choisir une personne</option>{team.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 {person&&<><small>« Selon le profil » conserve les droits habituels, y compris une éventuelle suppression directe. « Accord du DG » exige votre validation. L’accès aux dossiers reste celui du profil.</small>
 <div className="cr-grid"><label>Toutes les rubriques<select value={bulk} onChange={e=>all(e.target.value as RemovalMode)}><option value="demande">Accord du DG</option><option value="bloque">Interdit</option><option value="role">Selon le profil</option></select></label>
 <button type="button" className="cr-chip" onClick={()=>{if(window.confirm("Remplacer les réglages de "+person.name+" pour toutes les rubriques, y compris les exceptions ?"))run(setRemovalMode,{userId:person.id,kind:"all",mode:bulk})}}>Appliquer à toutes les rubriques</button>
 <label>Filtrer les autorisations<input value={query} onChange={e=>search(e.target.value)} placeholder="Dépense, rapport, stock…"/></label></div>
 <div className="cr-grid" style={{maxHeight:380,overflowY:"auto"}}>{(Object.keys(removalLabels) as RemovalKind[]).filter(k=>reviewSearch(removalLabels[k]+" "+k,query)).map(kind=><label key={kind}>{removalLabels[kind]}<select value={removalMode(db,person,kind)} onChange={e=>run(setRemovalMode,{userId:person.id,kind,mode:e.target.value as RemovalMode})}><option value="role">Selon le profil</option><option value="demande">Accord du DG</option><option value="bloque">Interdit</option></select></label>)}</div></>}
 </details><RemovalDesk/></>
}
export function RemovalGate({kind,id,children}:{kind:RemovalKind;id:string;children?:ReactNode}){
 const {db,user,run}=useDemo();
 const [open,toggle]=useState(false),[reason,write]=useState("");
 const mode=removalMode(db,user,kind);
 if(user?.roleId==="dg"&&Object.prototype.hasOwnProperty.call(removalCatalog, kind)&&!children)return <ExtraButton kind={kind as ExtendedKind} id={id}/>;
 if(mode==="demande"&&Object.prototype.hasOwnProperty.call(removalCatalog, kind))return <ExtraButton kind={kind as ExtendedKind} id={id}/>;
 if(mode==="role")return <>{children}</>;
 if(mode==="bloque")return null;
 const waiting=db.approvals?.find(x=>x.removal?.kind===kind&&x.refId===id&&["en_attente","info_demandee"].includes(x.status));
 if(waiting)return <span className="cr-chip">{waiting.status==="info_demandee"?"Précisions demandées":"En attente du DG"} · {waiting.code}</span>;
 const close=()=>{toggle(false);write("")};
 return <><button className="cr-chip" type="button" onClick={()=>toggle(true)}>{kind==="dette"?"Demander l’annulation":kind==="client"?"Demander l’archivage":"Demander la suppression"}</button>
 <AppModal isOpen={open} onClose={close} title={removalLabels[kind]} description="Aucun changement avant l’accord du DG." footer={<><button type="button" className="cr-chip" onClick={close}>Retour</button><button className="cr-chip" type="button" disabled={reason.trim().length<3} onClick={()=>{if(run(requestRemoval,{kind,id,reason}).ok)close()}}>Envoyer au DG</button></>}>
 <label className="cr-form">Motif obligatoire<textarea rows={4} maxLength={800} value={reason} onChange={e=>write(e.target.value)} placeholder="Ex. Doublon de la facture…"/></label>
 </AppModal></>
}

function reviewSearch(label:string,q:string){
 const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 return norm(label).includes(norm(q.trim()));
}
type ReviewItem={kind:ExtendedKind;id:string;reason?:string};
function showRemoval(kind:ExtendedKind,id:string){
 window.dispatchEvent(new CustomEvent("cliva-removal",{detail:{kind,id}}));
}
function ExtraButton({kind,id}:ReviewItem){
 const {db,user}=useDemo();
 if(!user||!removalAllowed(user,kind))return null;
 const pending=db.approvals?.find(a=>a.removal?.kind===kind&&a.refId===id&&["info_demandee","en_attente"].includes(a.status));
 if(pending)return <span className="cr-chip">En attente · {pending.code}</span>;
 const direct=user.roleId==="dg";
 return <button type="button" className="cr-chip" title={removalLabels[kind]} onClick={e=>{e.stopPropagation();showRemoval(kind,id)}}>{direct?(kind==="mouvement"?"Contrepasser":kind==="depense"||kind==="encaissement"?"Annuler":"Retirer"):kind==="mouvement"?"Demander la correction":kind==="depense"||kind==="encaissement"?"Demander l’annulation":"Demander le retrait"}</button>
}
function RemovalDesk(){
 const {db,user}=useDemo();
 const [choice,pick]=useState<ExtendedKind| "">(""),[query,search]=useState(""),[limit,more]=useState(20);
 if(!user)return null;
 const dg=user.roleId==="dg";
 const kinds=(Object.keys(removalCatalog) as ExtendedKind[]).filter(k=>(dg||removalMode(db,user,k)==="demande")&&removalAllowed(user,k));
 if(!kinds.length)return null;
 const list=choice&&kinds.includes(choice)?removalRows(db,user,choice).filter(x=>reviewSearch(x.label,query)):[];
 return <details className="cr-panel cr-form cv-box"><summary>{dg?"Retraits et corrections":"Demander une suppression"}</summary>
 <div className="cr-grid"><label>Rubrique<select value={choice} onChange={e=>{pick(e.target.value as ExtendedKind);search("");more(20)}}><option value="">Choisir une opération</option>{kinds.map(k=><option key={k} value={k}>{removalLabels[k]}</option>)}</select></label>
 <label>Recherche<input value={query} onChange={e=>{search(e.target.value);more(20)}} placeholder="Référence, nom, date…"/></label></div>
 <small>Les demandes sur les consultations, les clients, les produits, les factures et les dettes se font depuis leurs fiches. Les statistiques se recalculent à partir des opérations enregistrées.</small>
 {choice&&<><small>{list.length} résultat(s)</small>{list.slice(0,limit).map(x=><div key={x.id} className="cv-line"><span style={{overflowWrap:"anywhere",flex:1}}>{x.label}</span><ExtraButton kind={choice} id={x.id}/></div>)}
 {list.length>limit&&<button type="button" className="cr-chip" onClick={()=>more(limit+30)}>Afficher la suite</button>}</>}
 </details>
}
export function RemovalPrompt(){
 const {db,user,run}=useDemo();
 const [item,set]=useState<(ReviewItem&{label:string;impact:string;version:string})|null>(null),[reason,write]=useState(""),[error,warn]=useState("");
 useEffect(()=>{
  function receive(event:Event){
   const detail=(event as CustomEvent<ReviewItem>).detail;
   if(!user||!detail||!Object.prototype.hasOwnProperty.call(removalCatalog, detail.kind))return;
   try{
    const target=extendedTarget(db,user,detail.kind,detail.id);
    set({...detail,...target});write(detail.reason||"");warn("");
   }catch(e){set(null);warn(e instanceof Error?e.message:"Fiche indisponible.")}
  }
  window.addEventListener("cliva-removal",receive);
  return ()=>window.removeEventListener("cliva-removal",receive);
 },[db,user]);
 if(!item&&!error)return null;
 const direct=user?.roleId==="dg";
 const close=()=>{set(null);warn("");write("")};
 function send(){
  if(!item||!user)return;
  const {kind,id,version}=item;
  try{
   if(extendedTarget(db,user,kind,id).version!==version){warn("La fiche a changé. Rouvrez-la avant de continuer.");return}
   const r=direct?run(directorRemoval,{kind,id,reason,version}):run(requestRemoval,{kind,id,reason});
   if(r.ok)close();else warn(r.error);
  }catch(e){warn(e instanceof Error?e.message:"Opération indisponible.")}
 }
 return <AppModal isOpen onClose={close} title={item?removalLabels[item.kind]:"Demande indisponible"} description={direct?"Application immédiate après confirmation.":"Aucun changement avant la validation du DG."} footer={<><button className="cr-chip" type="button" onClick={close}>Retour</button>{item&&<button className="cr-chip" type="button" disabled={reason.trim().length<3} onClick={send}>{direct?"Confirmer et appliquer":"Envoyer au DG"}</button>}</>}>
 <div className="cr-form">{error&&<p role="alert">{error}</p>}{item&&<><strong>{item.label}</strong><p>{item.impact}</p><label>Motif obligatoire<textarea value={reason} onChange={e=>write(e.target.value)} rows={3} maxLength={800}/></label></>}</div></AppModal>
}
