"use client";
import {useState} from "react";
import {useDemo} from "@/context/DemoStoreContext";
import AppModal from "@/components/common/AppModal";
import Button from "@/components/ui/button/Button";
import {GroupTarget} from "@/components/common/WorkTools";
import {uid} from "@/lib/format";
import {roleIn,RESPONSIBLE_VET_ROLES} from "@/lib/permissions";
import type {Farm,CounterTarget,FarmDocument,FeedProgram,DocumentLine} from "@/lib/types";
import {saveHerdRound} from "@/lib/services/farmsService";
import {certificateKinds,dossierRows,feedSummary,iUnit} from "@/lib/farmDossier";
import {FarmIcon} from "./FarmIcon";
import {fieldExport} from "./HerdRound";

export function FarmDossier({farm:f}:{farm:Farm}){
  const [tab,open]=useState(""),[text,write]=useState("");
  const {can}=useDemo();
  return <div className="cr-panel"><div className="flex flex-wrap gap-1">{["Rapport et exports","Certificats","Programmes alimentaires","Messages de suivi","Ventes au comptoir"].map((label,i)=>
    <button type="button" key={label} className="cr-chip" onClick={()=>{write("");open(label)}}><FarmIcon label={["Rapports","Santé et prises","Alimentation","Messages","Facture"][i]}/>{label}</button>)}</div>
    {tab&&<AppModal isOpen title={tab+" · "+f.name} size="xl" onClose={()=>open("")}>
      <div className="cr-form space-y-3" style={{overflowWrap:"anywhere"}}>
      {tab.startsWith("Rapport")||tab==="Certificats"?<FarmPaper f={f} cert={tab==="Certificats"}/>:
       tab.startsWith("Programmes")?<FarmFeeding f={f} share={v=>{write(v);open("Messages de suivi")}}/>:
       tab.startsWith("Messages")?<FarmMail f={f} initial={text}/>:<FarmPurchases f={f}/>}
      {!can("exploitations","update")&&<p>Accès en lecture seule au dossier.</p>}
      </div></AppModal>}
  </div>
}

function exportDossier(title:string,lines:DocumentLine[],excel:boolean){
  fieldExport(title,[["Rubrique","Sous-rubrique","Date","Détail"],...lines.map(x=>[x.section,x.title,x.date||"",x.value])],excel);
}
function printFarmCertificate(x:FarmDocument){
  if(x.status!=="valid")return;
  const win=window.open("","_blank");
  if(!win)return alert("Autorisez la fenêtre d’impression.");
  win.opener=null;
  const doc=win.document;
  doc.title=x.kind+" · "+x.code;
  function put(tag:string,text:string){
    const el=doc.createElement(tag);el.textContent=text;doc.body.appendChild(el);
  }
  put("style","@page{margin:18mm}body{font:14px/1.5 Arial;color:#183746;white-space:pre-wrap;overflow-wrap:anywhere}h1,h2{color:#075950;break-after:avoid}p{margin:6px 0}footer{margin-top:26px;break-inside:avoid;padding-bottom:26mm;border-top:1px solid #aac}");
  put("strong",x.clinic+" · "+x.code);put("h1",x.kind);
  put("p",x.farm+"\nPropriétaire · "+x.owner+"\nSujets concernés · "+x.scope+"\nExamen du "+x.date);
  put("h2","Constatations");put("p",x.findings);
  put("h2","Éléments du dossier du "+x.from+" au "+x.to);
  for(const l of x.lines)put("p",[l.title,l.date,l.value].filter(Boolean).join(" · "));
  put("h2","Conclusion vétérinaire");put("p",x.conclusion);
  if(x.limits)put("p","Réserves et restrictions · "+x.limits);
  put("footer","Validation du "+x.validatedAt?.slice(0,10)+" · "+x.signer+"\nSignature du vétérinaire et cachet");
  win.print();
}
function FarmPaper({f,cert}:{f:Farm;cert:boolean}){
  const {db,user,today,run,can}=useDemo();
  const [doc,set]=useState<FarmDocument>(()=>({id:uid("doc"),from:today.slice(0,4)+"-01-01",to:today,date:today,kind:certificateKinds[0],scope:"",lines:[],findings:"",conclusion:"",limits:""}));
  const [fields,pick]=useState<string[]|null>(null),[name,title]=useState(""),[ok,confirmVet]=useState(false);
  const [excluded,omit]=useState<string[]>([]);
  if(!user)return null;
  const edit=(patch:Partial<FarmDocument>)=>{set({...doc,...patch});confirmVet(false)};
  const rows=dossierRows(db,f,user.id,!cert,doc.from,doc.to,doc.lotId);
  const keyOf=(x:DocumentLine)=>JSON.stringify({section:x.section,key:x.key,title:x.title,value:x.value,date:x.date});
  const all=[...new Set(rows.map(r=>r.key))],chosen=fields??all.filter(k=>cert?!["owner","identity","address"].includes(k):!["billing","notes","journal","contact","access","messages","tasks","sales"].includes(k));
  const lines=rows.filter(r=>chosen.includes(r.key)&&!excluded.includes(keyOf(r)));
  const select=(keys:string[],on:boolean)=>{pick(on?[...new Set([...chosen,...keys])]:chosen.filter(k=>!keys.includes(k)));if(on)omit(excluded.filter(v=>!keys.includes(JSON.parse(v).key)));confirmVet(false)};
  const invalid=!doc.from||!doc.to||doc.from>doc.to||!lines.length;
  const heading=f.name+" · "+(f.lots.find(l=>l.id===doc.lotId)?.name||"Exploitation")+" · "+doc.from+" au "+doc.to;
  const save=(validate:boolean)=>{if(run(saveHerdRound,{dossier:"certificate",farmId:f.id,document:{...doc,lines},validate,confirmed:ok}).ok){
    set({...doc,id:uid("doc"),scope:"",findings:"",conclusion:"",limits:"",code:undefined});confirmVet(false);pick(null);omit([]);
  }};
  return <>
    {cert?<><details className="cr-panel" open={!!f.dossier?.documents.length}><summary>Historique des documents ({f.dossier?.documents.length||0})</summary>
      {f.dossier?.documents.map(x=><div key={x.id} className="cr-line">{x.code} · {x.kind} · {x.scope} · {x.date}
        {x.status==="draft"?<button className="cr-chip" onClick={()=>{set(x);confirmVet(false);pick(x.lines.map(r=>r.key));omit(dossierRows(db,f,user.id,false,x.from,x.to,x.lotId).filter(r=>!x.lines.some(l=>keyOf(l)===keyOf(r))).map(keyOf))}}>Reprendre le brouillon</button>:x.status==="valid"?<>
        <button className="cr-chip" onClick={()=>printFarmCertificate(x)}>Imprimer / PDF · {x.signer}</button>
        {(user.roleId==="dg"||x.vetId===user.id)&&<button className="cr-chip" onClick={()=>{const reason=prompt("Motif de l’annulation du document "+x.code);if(reason)run(saveHerdRound,{dossier:"revoke",farmId:f.id,id:x.id,reason})}}>Annuler le document</button>}</>:<>Annulé · {x.reason}</>}
      </div>)}</details>
      <label>Document {doc.code}<select value={doc.kind} onChange={e=>edit({kind:e.target.value})}>{certificateKinds.map(k=><option key={k}>{k}</option>)}</select></label>
      <p>{db.settings.clinicName} · {f.name} · {f.location} · {db.clients.find(c=>c.id===f.clientId)?.name}</p></>:
      <div className="cr-line">{f.dossier?.templates.filter(t=>t.by===user.id).map(t=><button className="cr-chip" key={t.name} onClick={()=>{title(t.name);pick(t.fields);omit([])}}>{t.name}</button>)}</div>}
    <div className="cr-grid"><label>Du<input type="date" value={doc.from} onChange={e=>edit({from:e.target.value})}/></label><label>Au<input type="date" value={doc.to} onChange={e=>edit({to:e.target.value})}/></label>
    <label>Périmètre<select value={doc.lotId||""} onChange={e=>{edit({lotId:e.target.value,scope:f.lots.find(l=>l.id===e.target.value)?.name||""});omit([])}}><option value="">Toute l’exploitation</option>{f.lots.map(l=><option key={l.id} value={l.id}>{l.name} · {l.species}</option>)}</select></label></div>
    <p>Identification et composition actuelles. Les événements sont filtrés par date{doc.lotId?" et par lot explicitement rattaché":""}.</p>
    <div className="cr-line"><button className="cr-chip" onClick={()=>select(all,true)}>Tout sélectionner</button><button className="cr-chip" onClick={()=>select(all,false)}>Tout retirer</button>{lines.length} éléments retenus</div>
    {[...new Set(rows.map(r=>r.section))].map(s=>{
      const sub=rows.filter(r=>r.section===s),keys=[...new Set(sub.map(r=>r.key))];
      return <details className="cr-panel" key={s}><summary>{s} · {lines.filter(r=>r.section===s).length}/{sub.length}</summary>
      <label><input style={{width:"auto",justifySelf:"start"}} type="checkbox" checked={keys.every(k=>chosen.includes(k))} onChange={e=>select(keys,e.target.checked)}/> Toute la rubrique</label>
      {keys.map(k=><div key={k}><label><input style={{width:"auto",justifySelf:"start"}} type="checkbox" checked={chosen.includes(k)} onChange={e=>select([k],e.target.checked)}/> {sub.find(r=>r.key===k)?.title}</label>
      {chosen.includes(k)&&<details><summary>Choisir les lignes</summary>{sub.filter(r=>r.key===k).map((r,i)=><label key={i} className="block"><input style={{width:"auto",justifySelf:"start"}} type="checkbox" checked={!excluded.includes(keyOf(r))} onChange={e=>{omit(e.target.checked?excluded.filter(v=>v!==keyOf(r)):[...excluded,keyOf(r)]);confirmVet(false)}}/> {r.date} {r.value}</label>)}</details>}</div>)}</details>
    })}
    <details className="cr-panel"><summary>Aperçu des données sélectionnées</summary>{lines.map((l,i)=><p key={i} className="whitespace-pre-wrap">{l.date} · {l.title} · {l.value}</p>)}</details>
    {cert?<><div className="cr-grid"><label>Date d’examen<input type="date" value={doc.date} max={today} onChange={e=>edit({date:e.target.value})}/></label><label>Animaux examinés, effectif et repères<input value={doc.scope} onChange={e=>edit({scope:e.target.value})}/></label></div>
      <label>Constatations<textarea value={doc.findings} onChange={e=>edit({findings:e.target.value})}/></label>
      <label>Conclusion du vétérinaire<textarea value={doc.conclusion} onChange={e=>edit({conclusion:e.target.value})}/></label>
      <label>Réserves et restrictions<textarea value={doc.limits} onChange={e=>edit({limits:e.target.value})}/></label>
      <Button size="sm" variant="outline" disabled={invalid} onClick={()=>save(false)}>Enregistrer le brouillon</Button>
      {roleIn(user.roleId,RESPONSIBLE_VET_ROLES)&&<><label><input style={{width:"auto",justifySelf:"start"}} type="checkbox" checked={ok} onChange={e=>confirmVet(e.target.checked)}/> Je confirme l’examen des sujets et j’ai vérifié les données retenues.</label>
      <Button size="sm" disabled={!ok||invalid} onClick={()=>save(true)}>Valider et archiver pour impression</Button></>}</>:
      <><div className="cr-line"><Button size="sm" disabled={invalid} onClick={()=>exportDossier(heading,lines,false)}>Imprimer / PDF</Button><Button size="sm" disabled={invalid} onClick={()=>exportDossier(heading,lines,true)}>Excel</Button></div>
      {can("exploitations","update")&&<div className="cr-line"><input placeholder="Nom du modèle de rubriques" value={name} onChange={e=>title(e.target.value)}/><button className="cr-chip" onClick={()=>run(saveHerdRound,{farmId:f.id,dossier:"template",name,fields:chosen})}>Mémoriser les rubriques</button></div>}</>}
  </>
}

function FarmFeeding({f,share}:{f:Farm;share:(s:string)=>void}){
  const {db,today,can,run}=useDemo();
  const blank=():FeedProgram=>({id:uid("feed"),name:"",stage:"",target:"",start:today,end:today,note:"",count:1,foods:[{name:"",qty:0,frequency:""}],checks:[]});
  const [p,set]=useState(blank),[checkId,track]=useState(""),[note,comment]=useState(""),[state,status]=useState("Appliqué");
  const prices=can("facturation","figures"),update=can("exploitations","update");
  const edit=(patch:Partial<FeedProgram>)=>set({...p,...patch});
  const rations=(db.farmRations||[]).filter(r=>!r.farmId||r.farmId===f.id);
  function outputs(text:string,label:string,table:(string|number)[][]){
    const rows=text.split("\n").map(v=>[v]);
    return <div className="cr-line">{[false,true].map(x=><button className="cr-chip" key={String(x)} onClick={()=>fieldExport(f.name+" · "+label,x?[...table,[],...rows]:rows,x)}>{x?"Excel":"PDF"}</button>)}<button className="cr-chip" onClick={()=>share(text)}>Partager par message</button></div>
  }
  return <>
    {f.dossier?.programs.map(a=><details key={a.id} className="cr-panel"><summary>{a.name} · {a.stage} · {a.target} · {a.start} au {a.end}</summary>
      <p className="whitespace-pre-wrap">{feedSummary(a,prices)}</p>{outputs(feedSummary(a,prices),"Programme alimentaire",[["Aliment","kg/tête/j","Fréquence","Effectif","kg/groupe/j",...(prices?["F/kg"]:[])],...a.foods.map(x=>[x.name,x.qty,x.frequency,a.count,x.qty*a.count,...(prices?[x.price??""]:[])])])}
      {a.checks.map((c,i)=><p key={i}>{c.date} · {c.state} · {c.note}</p>)}
      {update&&<><div className="cr-line"><button className="cr-chip" onClick={()=>{const next=new Date(Date.parse(a.end)+86400000).toISOString().slice(0,10);set({...a,id:uid("feed"),start:next,end:next,stage:"",checks:[]})}}>Reprendre pour la phase suivante</button>
      <button className="cr-chip" onClick={()=>{track(a.id);comment("")}}>Noter le suivi</button></div>
      {checkId===a.id&&<div className="cr-grid"><select value={state} onChange={e=>status(e.target.value)}>{["Appliqué","Partiel","Non appliqué"].map(s=><option key={s}>{s}</option>)}</select>
      <input placeholder="Observation, ingestion, poids…" value={note} onChange={e=>comment(e.target.value)}/><Button size="sm" onClick={()=>{if(run(saveHerdRound,{farmId:f.id,dossier:"check",id:a.id,state,note}).ok)track("")}}>Enregistrer le suivi</Button></div>}</>}
    </details>)}
    <details className="cr-panel"><summary>Rations enregistrées et modèles ({rations.length})</summary>
    {rations.map(r=>{
      const text=[r.title,r.groupLabel,r.target,...r.items.map(x=>x.name+" · "+x.qty+" "+iUnit(r)),r.note].filter(Boolean).join("\n");
      return <details key={r.id}><summary>{r.title} · {r.date}</summary><p className="whitespace-pre-wrap">{text}</p>{outputs(text,"Ration",[["Aliment",iUnit(r)],...r.items.map(x=>[x.name,x.qty])])}
      {update&&<button className="cr-chip" onClick={()=>{
        const count=r.kind==="journaliere"?Number(prompt("Effectif d’origine pour convertir le total en kg par tête",r.target.match(/(\d+) têtes/)?.[1]||"")):p.count;
        const kg=r.unit==="%"?Number(prompt("Quantité de mélange en kg par tête et par jour")):1;
        if(!Number.isSafeInteger(count)||count<1||!Number.isFinite(kg)||kg<=0)return;
        edit({rationId:r.id,lotId:r.recipient?.lotId,name:r.title,note:r.note||"",target:r.groupLabel||r.target,count,foods:r.items.map(x=>({name:x.name,qty:r.unit==="%"?kg*x.qty/100:r.kind==="journaliere"?x.qty/count:x.qty,frequency:""}))});
      }}>Utiliser dans le programme</button>}</details>
    })}</details>
    {update&&<><strong>Nouvelle phase alimentaire</strong><div className="cr-grid">
    <label>Programme<input value={p.name} onChange={e=>edit({name:e.target.value})}/></label>
    <label>Phase<input placeholder="Croissance, lactation…" value={p.stage} onChange={e=>edit({stage:e.target.value})}/></label>
    <label>Lot<select value={p.lotId||""} onChange={e=>{const l=f.lots.find(l=>l.id===e.target.value);edit({lotId:l?.id,target:l?.name||"",count:f.headcounts.filter(h=>h.lotId===l?.id).sort((a,b)=>b.date.localeCompare(a.date))[0]?.count||1})}}><option value="">Groupe libre</option>{f.lots.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
    <GroupTarget farm={f} value={p.target} change={target=>edit({target})}/>
    <label>Effectif<input type="number" min="1" value={p.count||""} onChange={e=>edit({count:+e.target.value})}/></label>
    <label>Eau en L/tête/j<input type="number" step="any" min="0" value={p.water??""} onChange={e=>edit({water:e.target.value===""?undefined:+e.target.value})}/></label>
    <label>Du<input type="date" value={p.start} onChange={e=>edit({start:e.target.value})}/></label><label>Au inclus<input type="date" value={p.end} onChange={e=>edit({end:e.target.value})}/></label></div>
    {p.foods.map((x,i)=>{
      const change=(patch:Partial<typeof x>)=>edit({foods:p.foods.map((y,j)=>i===j?{...y,...patch}:y)});
      return <div className="cr-grid cr-panel" key={i}><label>Aliment<input value={x.name} onChange={e=>change({name:e.target.value})}/></label>
      <label>kg/tête/j<input type="number" min="0" step="any" value={x.qty||""} onChange={e=>change({qty:+e.target.value})}/></label>
      <label>Fréquence<input value={x.frequency} onChange={e=>change({frequency:e.target.value})}/></label>
      {prices&&<label>FCFA/kg<input type="number" min="0" step="any" value={x.price??""} onChange={e=>change({price:e.target.value===""?undefined:+e.target.value})}/></label>}
      <button className="cr-chip" onClick={()=>edit({foods:p.foods.filter(y=>y!==x)})}>Retirer</button></div>
    })}
    <button className="cr-chip" onClick={()=>edit({foods:[...p.foods,...blank().foods]})}>+ Ajouter un aliment</button>
    <label>Consignes<textarea value={p.note} onChange={e=>edit({note:e.target.value})}/></label>
    {p.start&&p.end>=p.start&&<p className="cr-summary whitespace-pre-wrap">{feedSummary(p,prices)}</p>}
    <Button size="sm" onClick={()=>{if(run(saveHerdRound,{farmId:f.id,dossier:"program",program:p}).ok)set(blank())}}>Enregistrer la phase</Button></>}
  </>
}

function FarmMail({f,initial}:{f:Farm;initial:string}){
  const {db,run}=useDemo();
  const client=db.clients.find(c=>c.id===f.clientId);
  const [recipient,address]=useState(f.managerPhone||((client?.phoneCode||"")+(client?.phone||"")));
  const intro="Bonjour, concernant "+f.name+", ";
  const [body,write]=useState(initial?intro+"voici le programme convenu.\n"+initial:intro+"comment évolue le troupeau depuis notre dernière visite ?");
  const [name,title]=useState(""),[token,renew]=useState(()=>uid("msg"));
  const [channel,choose]=useState<"sms"|"whatsapp">("whatsapp");
  const models=[{name:"Visite",body:intro+"pouvons-nous convenir d’une date pour notre prochaine visite ?"}];
  const advice=f.visits.filter(v=>v.fieldVisit?.sections.advice).sort((a,b)=>b.date.localeCompare(a.date))[0];
  if(advice)models.push({name:"Recommandations",body:intro+"avez-vous pu appliquer les recommandations du "+advice.date+" ?\n"+advice.fieldVisit?.sections.advice+"\nQuelles difficultés rencontrez-vous ?"});
  for(const p of db.prophylaxisPlans||[])if(p.farmId===f.id&&p.status==="en_cours")for(const x of p.steps.filter(x=>x.status==="a_faire").sort((a,b)=>a.dueDate.localeCompare(b.dueDate)))models.push({name:x.dueDate+" · "+x.label,body:intro+"l’étape « "+x.label+" » du programme "+p.name+" ("+(p.groupLabel||p.species)+") est prévue le "+x.dueDate+". Pouvez-vous nous confirmer votre disponibilité ?"});
  for(const c of db.careCases||[])if(c.farmId===f.id&&c.status==="en_cours")models.push({name:c.code+" · "+(c.fieldMark||c.species),body:intro+"comment évolue le cas "+(c.fieldMark||c.code)+" ("+c.complaint+") ? Avez-vous constaté un changement ?"+(c.nextCheck?" Contrôle prévu le "+c.nextCheck+".":"")});
  for(const i of db.invoices)if(i.counterTarget?.farmId===f.id&&i.status!=="annulee"&&!i.removedAt)models.push({name:"Achat · "+i.code,body:intro+"suite à votre passage du "+i.date+" pour "+(i.counterTarget.problem||"le troupeau")+", avez-vous des nouvelles à nous communiquer ?"});
  for(const p of f.dossier?.programs||[])models.push({name:p.name+" · "+p.stage,body:intro+"avez-vous pu suivre la ration du groupe "+p.target+" prévue du "+p.start+" au "+p.end+" ?"});
  const digits=recipient.replace(/\D/g,"").replace(/^00(?=\d{11,})/,""),phone=digits.length===10?"225"+digits:digits;
  const allowed=!!body.trim()&&phone.length>=8&&phone.length<=15&&client?.commPrefs?.[channel]!==false;
  return <><div className="cr-line">{[...f.dossier?.texts||[],...models].map((m,i)=><button className="cr-chip" key={i} onClick={()=>write(m.body)}>{m.name}</button>)}</div>
    <div className="cr-grid"><label>Destinataire<input value={recipient} onChange={e=>address(e.target.value)} list="farmphones"/><datalist id="farmphones"><option value={f.managerPhone}>{f.managerName}</option><option value={(client?.phoneCode||"")+(client?.phone||"")}>{client?.name}</option></datalist></label>
    <label>Canal<select value={channel} onChange={e=>choose(e.target.value==="sms"?"sms":"whatsapp")}><option value="whatsapp">WhatsApp</option><option value="sms">SMS</option></select></label></div>
    <textarea rows={6} value={body} onChange={e=>write(e.target.value)}/>
    <details><summary>Enregistrer comme modèle de cette exploitation</summary><input placeholder="Nom du modèle" value={name} onChange={e=>title(e.target.value)}/><button className="cr-chip" onClick={()=>{if(run(saveHerdRound,{farmId:f.id,dossier:"text",name,body}).ok)title("")}}>Enregistrer</button></details>
    {allowed?<><p>Vérifiez le destinataire et le texte. Envoyez le message dans l’application choisie, puis confirmez ici.</p>
    <div className="cr-line"><a className="cr-chip" target="_blank" rel="noreferrer" href={channel==="sms"?"sms:+"+phone+"?body="+encodeURIComponent(body):"https://wa.me/"+phone+"?text="+encodeURIComponent(body)}>Ouvrir {channel==="sms"?"SMS":"WhatsApp"}</a>
    <button className="cr-chip" onClick={()=>{if(confirm("Confirmer que vous avez envoyé ce message ?")&&run(saveHerdRound,{farmId:f.id,dossier:"message",body,channel,recipient,token}).ok){renew(uid("msg"));write("")}}}>Confirmer l’envoi dans l’historique</button></div></>:<p>Vérifiez le numéro, le texte et les préférences du client.</p>}
    <details><summary>Historique des échanges</summary>{db.interactions.filter(i=>i.farmId===f.id).map(i=><p key={i.id}>{i.date.slice(0,10)} · {i.channel} · {i.summary}</p>)}</details>
  </>
}

function blankFarmSale(farmId:string):CounterTarget{
  return {farmId,species:"",group:"",problem:"",count:1,present:false};
}
export function CounterFarmLink({clientId,value,change,newFarm,species,purpose,fixed}:{clientId?:string;value?:CounterTarget;change:(v?:CounterTarget)=>void;newFarm?:boolean;species?:string;purpose?:string;fixed?:boolean}){
  const {db,user,today,can}=useDemo();
  const farms=db.farms.filter(f=>f.clientId===clientId);
  if(!can("exploitations","read")||!farms.length&&!newFarm)return null;
  const f=farms.find(f=>f.id===value?.farmId);
  function edit(patch:Partial<CounterTarget>){if(value)change({...value,...patch})}
  return <div className="cr-form cr-panel">
    {!fixed&&<label><input style={{width:"auto",justifySelf:"start"}} type="checkbox" checked={!!value} onChange={e=>change(e.target.checked?blankFarmSale(farms.length===1?farms[0].id:""):undefined)}/> Rattacher à une exploitation</label>}
    {value&&<>
    <p>Achat au comptoir · aucun acte clinique enregistré. {purpose}</p>
    <div className="cr-grid">
    {!fixed&&!!farms.length&&<label>Exploitation<select value={value.farmId} onChange={e=>change(blankFarmSale(e.target.value))}><option value="">Choisir</option>{farms.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
    {f&&<>
    <label>Lot<select value={value.lotId||""} onChange={e=>edit({lotId:e.target.value,animalId:"",caseId:"",species:f.lots.find(l=>l.id===e.target.value)?.species||""})}><option value="">Tous les lots</option>{f.lots.map(l=><option key={l.id} value={l.id}>{l.name} · {l.species}</option>)}</select></label>
    <label>Dossier de soins<select value={value.caseId||""} onChange={e=>{const c=db.careCases?.find(x=>x.id===e.target.value);edit({caseId:c?.id,animalId:c?.animalId,lotId:c?.lotId||value.lotId,species:c?.species||value.species,count:c?.count||1})}}><option value="">Sans dossier</option>{db.careCases?.filter(c=>c.farmId===f.id&&(!value.lotId||c.lotId===value.lotId)).map(c=><option value={c.id} key={c.id}>{c.code} · {c.fieldMark} · {c.complaint}</option>)}</select></label>
    <label>Animal<select value={value.animalId||""} onChange={e=>{const a=f.animals?.find(a=>a.id===e.target.value);edit({animalId:a?.id,lotId:a?.lotId||value.lotId,species:a?.species||value.species,count:1})}}><option value="">Sans identification</option>{f.animals?.filter(a=>!value.lotId||a.lotId===value.lotId).map(a=><option value={a.id} key={a.id}>{a.tag} · {a.species}</option>)}</select></label></>}
    <label>Espèce<input readOnly={!!species} value={species||value.species} onChange={e=>edit({species:e.target.value})}/></label>
    <label>Groupe ou repère<input value={value.group} onChange={e=>edit({group:e.target.value})}/></label>
    <label>Effectif concerné<input type="number" min="1" value={value.count||""} onChange={e=>edit({count:+e.target.value})}/></label>
    {fixed&&<label>Motif déclaré<input value={value.problem} onChange={e=>edit({problem:e.target.value})}/></label>}
    <label><input style={{width:"auto",justifySelf:"start"}} type="checkbox" checked={value.present} onChange={e=>edit({present:e.target.checked})}/> Animal présent</label>
    <label>Rappel facultatif<input type="date" min={today} value={value.due||""} onChange={e=>edit({due:e.target.value,owner:value.owner||user?.id})}/></label>
    {value.due&&<label>Responsable<select value={value.owner||""} onChange={e=>edit({owner:e.target.value})}>{db.users.filter(u=>u.active&&!["confrere","editeur"].includes(u.roleId)).map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
    </div></>}
  </div>
}

function FarmPurchases({f}:{f:Farm}){
  const {db,run,user,establishment,can}=useDemo();
  const [id,select]=useState(""),[target,edit]=useState<CounterTarget>();
  const eligible=db.invoices.filter(i=>i.clientId===f.clientId&&i.kind==="facture"&&i.channel==="comptoir"&&!i.removedAt&&i.status!=="annulee"&&i.establishmentId===establishment?.id&&(can("facturation","figures")||i.authorId===user?.id||i.saleInfo?.sellerId===user?.id));
  return <><label>Rattacher une vente existante sans nouvelle sortie de stock<select value={id} onChange={e=>{
    const i=eligible.find(x=>x.id===e.target.value);select(e.target.value);
    edit(i?{...blankFarmSale(f.id),species:i.saleInfo?.species||"",problem:i.saleInfo?.purpose||""}:undefined);
  }}><option value="">Choisir une vente du client</option>{eligible.filter(i=>!i.counterTarget&&!i.ruralFarm&&!i.ruralMission&&!i.ruralVisit).map(i=><option key={i.id} value={i.id}>{i.date} · {i.code} · {i.lines.map(l=>l.label).join(", ")}</option>)}</select></label>
  {target&&<><CounterFarmLink fixed clientId={f.clientId} value={target} change={edit}/><Button size="sm" onClick={()=>{if(run(saveHerdRound,{farmId:f.id,dossier:"sale",invoiceId:id,target}).ok){select("");edit(undefined)}}}>Rattacher la vente</Button></>}
  {eligible.filter(i=>i.counterTarget?.farmId===f.id).map(i=>{
    const t=i.counterTarget!;
    return <details className="cr-panel" key={i.id}><summary>{i.date} · {i.code} · {t.problem||t.species} · {t.present?"Animal présent":"Animal absent"}</summary>
      <p>{[t.species,f.lots.find(l=>l.id===t.lotId)?.name,t.group,f.animals?.find(a=>a.id===t.animalId)?.tag,db.careCases?.find(c=>c.id===t.caseId)?.code,t.count+" sujet(s)"].filter(Boolean).join(" · ")}</p>
      <p>{i.lines.map(l=>l.label+" × "+l.qty).join(", ")}</p>{t.due&&<p>Rappel du {t.due} · {db.users.find(u=>u.id===t.owner)?.name} · {db.tasks.find(a=>a.id===t.taskId)?.status}</p>}
    </details>
  })}</>
}
