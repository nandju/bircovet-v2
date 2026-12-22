"use client";
import {useState,type ReactNode} from "react";
import AppModal from "@/components/common/AppModal";
import {useDemo} from "@/context/DemoStoreContext";
import {removalLabels,removalMode,type RemovalKind,type RemovalMode} from "@/lib/removal";
import {setRemovalMode,requestRemoval} from "@/lib/services/approvalsService";

export function RemovalSettings(){
 const {db,user,run}=useDemo();
 const [selected,pick]=useState("");
 if(user?.roleId!=="dg")return null;
 const team=db.users.filter(x=>x.active&&x.roleId!=="dg");
 const person=team.find(x=>x.id===selected);
 return <details className="cr-panel cr-form cv-box"><summary>Autorisations de suppression</summary>
 <label>Collaborateur<select value={selected} onChange={e=>pick(e.target.value)}><option value="">Choisir une personne</option>{team.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 {person&&<><small>« Selon le profil » conserve les droits habituels, y compris une éventuelle suppression directe. « Accord du DG » exige votre validation. L’accès aux dossiers reste celui du profil.</small>
 <div className="cr-grid">{(Object.keys(removalLabels) as RemovalKind[]).map(kind=><label key={kind}>{removalLabels[kind]}<select value={removalMode(db,person,kind)} onChange={e=>run(setRemovalMode,{userId:person.id,kind,mode:e.target.value as RemovalMode})}><option value="role">Selon le profil</option><option value="demande">Accord du DG</option><option value="bloque">Interdit</option></select></label>)}</div></>}
 </details>
}
export function RemovalGate({kind,id,children}:{kind:RemovalKind;id:string;children?:ReactNode}){
 const {db,user,run}=useDemo();
 const [open,toggle]=useState(false),[reason,write]=useState("");
 const mode=removalMode(db,user,kind);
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
