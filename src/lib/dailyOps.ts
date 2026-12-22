import type {DemoDB,Product} from "./types";

export function clFamily(p?:Product){
 if(p?.reportFamily?.trim())return p.reportFamily.trim();
 const labels=[p?.category,p?.subCategory,p?.shelf,/^(antibiotique|vaccin)\b/i.test(p?.description||"")?p?.description?.split(" ")[0]:null].filter(Boolean).join(" ").toLowerCase();
 if(/\bvaccin/.test(labels))return "Vaccins";
 if(/antibioti|antibact|\batb\b/.test(labels))return "Antibiotiques";
 const key=p?.category?.trim();
 if(!key)return "Non classés";
 if(key==="medicament")return p?.subCategory||"Médicaments à préciser";
 return key.charAt(0).toUpperCase()+key.slice(1).replaceAll("_"," ");
}
export function clFamilies(db:DemoDB,from:string,to:string,site?:string){
 const products=new Map(db.products.map(p=>[p.id,p]));
 const groups=new Map<string,Map<string,{name:string;qty:number;unit:string;value:number}>>();
 for(const m of db.movements){
  const day=m.date.slice(0,10);
  if(day<from||day>to||m.qty>=0||m.type==="transfert_sortie"||site&&site!==m.establishmentId)continue;
  const p=products.get(m.productId),family=clFamily(p);
  if(!groups.has(family))groups.set(family,new Map());
  const rows=groups.get(family)!;
  const row=rows.get(m.productId)||{name:p?.name||m.productId,qty:0,unit:p?.stockUnit||"",value:0};
  row.qty-=m.qty;
  row.value-=m.qty*(p?.salePrice||0);
  rows.set(m.productId,row);
 }
 return Array.from(groups,([family,items])=>({family,rows:Array.from(items.values()).sort((a,b)=>a.name.localeCompare(b.name,"fr"))})).sort((a,b)=>a.family.localeCompare(b.family,"fr"));
}
export function clFamilyText(groups:ReturnType<typeof clFamilies>){
 return groups.map(g=>g.family+" · "+g.rows.map(r=>r.name+" × "+Number(r.qty.toFixed(4))+" "+r.unit+" ("+Math.round(r.value).toLocaleString("fr-FR")+" F)").join(" · ")).join("\n");
}
export function clStaffDay(db:DemoDB,day:string){
 const isDay=(s?:string)=>s?.slice(0,10)===day;
 const products=new Map(db.products.map(p=>[p.id,p]));
 return db.users.filter(u=>!["editeur","confrere"].includes(u.roleId)).map(u=>{
  const actions=db.audit.filter(a=>a.userId===u.id&&isDay(a.date)).sort((a,b)=>a.date.localeCompare(b.date));
  const visits=db.consultations.filter(c=>!c.legacy&&c.vetId===u.id&&isDay(c.date));
  const pay=db.payments.filter(p=>p.userId===u.id&&isDay(p.date));
  const moves=db.movements.filter(m=>m.userId===u.id&&isDay(m.date));
  const field=db.missions.filter(m=>isDay(m.date)&&(m.leaderId===u.id||m.teamIds?.includes(u.id))||m.reportById===u.id&&isDay(m.reportUpdatedAt));
  const tasks=db.tasks.flatMap(t=>(t.history||[]).filter(h=>h.userId===u.id&&isDay(h.date)).map(h=>h.action+" · "+t.title));
  const pending=db.tasks.filter(t=>t.assigneeId===u.id&&t.dueDate<=day&&t.status!=="termine");
  const parts:string[]=[];
  function section(title:string,lines:string[]){if(lines.length)parts.push(title+" ("+lines.length+")\n"+lines.join("\n"))}
  section("Consultations sous sa responsabilité",visits.map(c=>[c.code,c.status,c.reason].join(" · ")));
  section("Paiements enregistrés",pay.map(p=>[p.code,p.method,p.amount.toLocaleString("fr-FR")+" F"].join(" · ")));
  section("Missions affectées ou rapportées",field.map(m=>[m.code,m.objective,m.status,m.reportById===u.id&&isDay(m.reportUpdatedAt)?"Rapport rédigé":""].filter(Boolean).join(" · ")));
  section("Mouvements de stock",moves.map(m=>[clFamily(products.get(m.productId)),products.get(m.productId)?.name||m.productId,m.type,m.qty+" "+(products.get(m.productId)?.stockUnit||"")].join(" · ")).sort());
  section("Suivi des tâches",tasks);
  section("Journal chronologique",actions.map(a=>[a.date.slice(11,16),a.module,a.action,a.target,a.reason].filter(Boolean).join(" · ")));
  const active=parts.length>0;
  if(!active)parts.push("Aucune activité enregistrée pour cette journée.");
  section("Échéances ouvertes au moment du relevé",pending.map(t=>t.dueDate+" · "+t.title));
  return {id:u.id,name:u.name,role:u.roleId,include:active||u.active||!!pending.length,summary:actions.length+" actions · "+visits.length+" consultations · "+pay.reduce((n,p)=>n+p.amount,0).toLocaleString("fr-FR")+" F encaissés",text:parts.join("\n\n")};
 }).filter(r=>r.include);
}
export function clCloseDay(db:DemoDB,now:string,hour=20){
 const date=new Date(now);
 if(date.getUTCHours()<hour)date.setUTCDate(date.getUTCDate()-1);
 const day=date.toISOString().slice(0,10);
 if(db.staffBriefs?.some(b=>b.day===day))return false;
 const recipients=db.users.filter(u=>u.roleId==="dg"&&u.active).map(u=>u.id);
 if(!recipients.length)return false;
 const rows=clStaffDay(db,day);
 db.staffBriefs=[{day,at:now,rows},...(db.staffBriefs||[])].slice(0,90);
 db.notifications.unshift({id:"staff:"+day,date:now,title:"Rapports individuels · "+day.split("-").reverse().join("/"),body:rows.length+" fiches disponibles dans Rapports › Journée.",link:"/rapports/journee?jour="+day,level:"info",toRoles:["dg"],toUserIds:recipients,push:true,read:false});
 return true;
}
