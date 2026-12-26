"use client";
import {useState,useRef,useEffect} from "react";
import Link from "next/link";
import {useDemo} from "@/context/DemoStoreContext";
import {visibleTo,isRead} from "@/lib/notifications";
import {isAgendaAlert} from "@/lib/agendaAlerts";
import {hasDuty} from "@/lib/permissions";
import {saveAnnouncement,type AnnouncementInput} from "@/lib/services/adminService";
import {usePathname} from "@/i18n/navigation";
import AppModal from "./AppModal";
import Button from "@/components/ui/button/Button";

export function NewsBand(){
  const {db,user,today}=useDemo();
  const home=usePathname()==="/";
  const storage="cliva.band."+user?.id;
  const [hidden,hide]=useState<string[]>(()=>{
    try{const list=JSON.parse(localStorage.getItem(storage)||"[]");return Array.isArray(list)?list:[]}catch{return []}
  });
  const [focus,select]=useState(""),[expanded,expand]=useState("");
  const seen=useRef<Set<string>|null>(null);
  useEffect(()=>{
    const before=seen.current;
    seen.current=new Set(db.notifications.map(n=>n.id));
    if(!before||!user||expanded)return;
    const fresh=db.notifications.filter(n=>!before.has(n.id)&&n.push&&!isAgendaAlert(n)&&visibleTo(n,user)&&!isRead(n,user.id));
    if(!fresh.length)return;
    const next=fresh.find(n=>n.level==="critique")||fresh.find(n=>n.level==="alerte")||fresh[0];
    const task=db.tasks.find(t=>t.spotlight&&t.assigneeId===user.id&&t.status!=="termine"&&t.dueDate>=today&&next.link==="/equipe/taches?tache="+encodeURIComponent(t.id));
    select(task?"task."+task.id+"."+task.dueDate:"push."+next.id);
  },[db.notifications,db.tasks,expanded,user,today]);
  if(!user||user.roleId==="editeur"||user.roleId==="confrere")return null;
  const priorities=db.tasks.filter(t=>t.spotlight&&t.assigneeId===user.id&&t.status!=="termine"&&t.dueDate>=today)
    .map(t=>({key:"task."+t.id+"."+t.dueDate,label:"Priorité",title:t.title,body:"Jusqu’au "+t.dueDate.split("-").reverse().join("/"),link:"/equipe/taches?tache="+encodeURIComponent(t.id),rank:2,date:""}));
  const pushes=db.notifications.filter(n=>n.push&&!isAgendaAlert(n)&&visibleTo(n,user)&&!isRead(n,user.id)&&!priorities.some(t=>t.link===n.link))
    .map(n=>({key:"push."+n.id,label:n.level==="critique"?"Urgent":n.level==="alerte"?"Alerte":"Notification",title:n.title,body:n.body,link:n.link,rank:n.level==="critique"?0:n.level==="alerte"?1:3,date:n.date}));
  const announcements=(db.announcements||[]).filter(a=>!a.platform&&a.kind==="actualite"&&a.active&&a.placements.includes("bandeau")&&(!a.from||a.from<=today)&&(!a.to||a.to>=today))
    .sort((a,b)=>a.order-b.order).map(a=>({key:"news."+a.id+"."+JSON.stringify([a.title,a.text,a.from,a.to,a.link]),label:"Annonce",title:a.title,body:a.text,link:a.link,rank:2,date:"",image:a.imageDataUrl}));
  // v109 : hors de l’accueil, le bandeau garde les annonces, les priorités et ce qui vient d’arriver. Le reste est dans la cloche.
  const rows=[...announcements,...priorities,...pushes].filter(x=>!hidden.includes(x.key)&&(home||!x.key.startsWith("push.")||x.key===focus)).sort((a,b)=>a.rank-b.rank||b.date.localeCompare(a.date));
  if(!rows.length)return null;
  const position=Math.max(0,rows.findIndex(x=>x.key===focus)),item=rows[position],open=expanded===item.key;
  function close(){
    const next=[...hidden,item.key].slice(-500);
    hide(next);select("");expand("");
    try{localStorage.setItem(storage,JSON.stringify(next))}catch{/* Masquage limité à cette session. */}
  }
  const jump=(direction:number)=>{select(rows[(position+direction+rows.length)%rows.length].key);expand("")};
  const link=item.link;
  return <aside className="cliva-band" aria-label="Annonces et notifications" data-alert={item.rank<2}>
    <div className="cb-line">
      <button type="button" className="cb-message" aria-expanded={open} onClick={()=>expand(open?"":item.key)} title="Afficher ou réduire le message">
        <span aria-live="polite"><b>{item.label}</b> {item.title}{!open&&item.body?" · "+item.body:""}</span>
        <span aria-hidden="true">{open?"⌃":"⌄"}</span>
      </button>
      {rows.length>1&&<><button type="button" onClick={()=>jump(-1)} aria-label="Message précédent">‹</button><small>{position+1}/{rows.length}</small><button type="button" onClick={()=>jump(1)} aria-label="Message suivant">›</button></>}
      <button type="button" onClick={close} title="Masquer pour moi" aria-label="Masquer ce message pour moi">×</button>
    </div>
    {open&&<div className="cb-detail"><strong>{item.title}</strong>{item.body&&<p>{item.body}</p>}
      {"image" in item&&typeof item.image==="string"&&item.image.startsWith("data:image/")&&<img src={item.image} style={{maxHeight:150,maxWidth:"100%"}} alt={item.title}/>}
      {link&&(/^https?:\/\//i.test(link)?<a href={link} target="_blank" rel="noreferrer">Ouvrir le lien ↗</a>:/^\/(?!\/)/.test(link)&&!link.includes("\\")?<Link href={link} onClick={()=>expand("")}>Ouvrir →</Link>:null)}
    </div>}
  </aside>
}

export function BandPublisher(){
  const {db,user,today,run}=useDemo();
  const empty=():AnnouncementInput=>({kind:"actualite",placements:["bandeau"],active:true,title:"",text:"",from:today});
  const [open,show]=useState(false),[draft,set]=useState(empty);
  if(!user||user.roleId!=="dg"&&!hasDuty(db,user,"announcements"))return null;
  const list=(db.announcements||[]).filter(a=>!a.platform&&a.kind==="actualite"&&a.placements.length===1&&a.placements[0]==="bandeau");
  function save(a:AnnouncementInput){return run(saveAnnouncement,{...a,link:a.link?.trim()||undefined}).ok}
  return <>
    <button type="button" title="Publier une annonce" aria-label="Publier une annonce" className="cb-publish" onClick={()=>{set(empty());show(true)}}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d="M3 9h5l10-5v15L8 14H3zM8 9v5m-3 0 2 6h3l-2-6m13-5v5"/></svg>
    </button>
    {open&&<AppModal isOpen title="Bandeau de l’équipe" onClose={()=>show(false)} footer={<Button size="sm" disabled={!draft.title.trim()} onClick={()=>{if(save(draft))show(false)}}>{draft.id?"Enregistrer":"Publier"}</Button>}>
      <div className="cr-form">
        <p>Une ligne en haut de toutes les pages de l’équipe. Chacun peut la déplier ou la masquer.</p>
        <label>Titre<input value={draft.title} onChange={e=>set({...draft,title:e.target.value})} placeholder="Ex. Réunion d’équipe vendredi à 8 h"/></label>
        <label>Détails facultatifs<textarea rows={3} value={draft.text} onChange={e=>set({...draft,text:e.target.value})}/></label>
        <label>Lien facultatif<input value={draft.link||""} placeholder="https://… ou /agenda" onChange={e=>set({...draft,link:e.target.value})}/></label>
        <div className="cr-grid"><label>Début<input type="date" value={draft.from||""} onChange={e=>set({...draft,from:e.target.value||undefined})}/></label>
        <label>Fin incluse, facultative<input type="date" value={draft.to||""} onChange={e=>set({...draft,to:e.target.value||undefined})}/></label></div>
        {draft.id&&<div className="cr-line"><button className="cr-chip" onClick={()=>set({...draft,active:!draft.active})}>{draft.active?"Active · suspendre":"Suspendue · réactiver"}</button><button className="cr-chip" onClick={()=>set(empty())}>Nouvelle annonce</button></div>}
        {!!list.length&&<details><summary>Gérer les annonces du bandeau ({list.length})</summary>{list.map(a=><div key={a.id} className="cr-line"><span>{a.title} · {!a.active?"Suspendue":a.from&&a.from>today?"Programmée":a.to&&a.to<today?"Terminée":"Active"}</span>
          <button className="cr-chip" onClick={()=>set({...a})}>Modifier</button>
          <button className="cr-chip" onClick={()=>{if(save({...a,active:!a.active})&&draft.id===a.id)set(empty())}}>{a.active?"Suspendre":"Réactiver"}</button></div>)}</details>}
      </div>
    </AppModal>}
  </>
}
