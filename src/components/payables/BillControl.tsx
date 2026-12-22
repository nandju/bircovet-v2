"use client";
import {RemovalGate} from "@/components/approvals/RemovalTools";
import {useState} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import {formatXOF,formatDate} from "@/lib/format";
import {cancelBill,correctSupplierBill} from "@/lib/services/payablesService";
import type {SupplierBill} from "@/lib/types";

export function BillControl({bill:b}:{bill:SupplierBill}){
 const {user,db,run}=useDemo();
 const [mode,choose]=useState(""),[reason,note]=useState("");
 const [form,set]=useState({label:b.label,ref:b.ref,amount:b.amount,dueDate:b.dueDate});
 if(b.status==="annulee")return <p className="mt-2 text-sm" style={{whiteSpace:"pre-wrap"}}>{b.notes}</p>;
 if(user?.roleId!=="dg")return b.status==="ouverte"&&!b.payments.length?<RemovalGate kind="dette" id={b.id}/>:null;
 if(b.payments.length)return <p className="mt-2 text-sm">Paiement enregistré · correction et annulation bloquées. Vérifiez le règlement avant toute intervention.</p>;
 if(b.status!=="ouverte")return null;
 const fixed=!!b.receptionId||b.lines.length>0||b.kind==="depot_vente";
 const cancel=mode==="cancel";
 function start(action:string){
  choose(action);note(action==="cancel"?"Doublon de saisie":"");
  set({label:b.label,ref:b.ref,amount:b.amount,dueDate:b.dueDate});
 }
 function submit(){
  const data={id:b.id,reason};
  const r=cancel?run(cancelBill,data):run(correctSupplierBill,{...data,...form});
  if(r.ok)start("");
 }
 return <div className="mt-2 print:hidden" style={{width:"100%"}}>
 {!mode?<><button type="button" className="cr-chip" onClick={()=>start("edit")}>Modifier</button><button type="button" className="cr-chip" onClick={()=>start("cancel")}>Annuler la dette</button></>:<div className="cr-form cr-panel">
 <strong>{db.suppliers.find(x=>x.id===b.supplierId)?.name} · {b.code} · {b.label} · {formatDate(b.date)} · {formatXOF(b.amount)}</strong>
 {cancel?<p>La dette sortira du reste à payer. Elle restera dans « Soldées / annulées ». Aucun mouvement de caisse ni de stock.</p>:<div className="cr-grid">
 <label>Libellé<input value={form.label} onChange={e=>set({...form,label:e.target.value})}/></label>
 <label>Référence<input value={form.ref} onChange={e=>set({...form,ref:e.target.value})}/></label>
 <label>Montant (F CFA)<input type="number" disabled={fixed} min={1} value={form.amount||""} onChange={e=>set({...form,amount:+e.target.value})}/></label>
 <label>Échéance<input type="date" min={b.date} value={form.dueDate} onChange={e=>set({...form,dueDate:e.target.value})}/></label></div>}
 {fixed&&<small>Montant lié aux articles ou au dépôt. Si la réception est aussi en double, vérifiez le stock séparément.</small>}
 <label>Motif obligatoire<input value={reason} onChange={e=>note(e.target.value)}/></label>
 <div><button className="cr-chip" type="button" onClick={()=>start("")}>Retour</button><button className="cr-chip" type="button" disabled={!reason.trim()} onClick={submit}>{cancel?"Confirmer l’annulation":"Enregistrer la correction"}</button></div>
 </div>}</div>
}
