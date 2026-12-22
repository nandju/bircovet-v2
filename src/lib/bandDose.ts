import type {DemoDB,ProphyProduct,ProphyPlanStep,ProphylaxisPlan,ActionCtx,AdministeredItem,ProphyStepTemplate} from "./types";
import {drawClinical,restoreDraws} from "./services/clinicUseService";
import {fail} from "./services/core";
import {uid} from "./format";

export const bdBases={water:"par litre d’eau",weight:"par kg vif",feed:"par tonne d’aliment",head:"par sujet",group:"pour N sujets",fixed:"pour la bande"};
export type BandDose={shot?:number;auto?:boolean;mode:keyof typeof bdBases;unit:string;capacity:number;rate:number;days:number;factor?:number;heads?:number;life?:number;ratio?:number;buy?:number;source?:string};
export type BandUse={shots?:number;id:string;amount:number;draws?:AdministeredItem["draws"]};
export function bdUnit(s:string){return s.trim().toLowerCase().replace(/^doses$/,"dose")}
export function bdRound(x:number){return Math.round(x*1e9)/1e9}
export function bdAmount(d:BandDose,count:number){
 const n=d.heads??count;
 const f=d.factor??0;
 const base=d.mode==="water"?n*f/1000:d.mode==="feed"?n*f/1e6:d.mode==="weight"?n*f:d.mode==="fixed"?1:d.mode==="group"?n/f:n;
 return bdRound(base*d.rate*d.days/(d.ratio??1));
}
export function bdValid(d:BandDose){
 const pos=(x?:number)=>typeof x==="number"&&Number.isFinite(x)&&x>0;
 return !!d&&Object.prototype.hasOwnProperty.call(bdBases,d.mode)&&typeof d.unit==="string"&&!!d.unit.trim()&&d.unit.length<=25&&pos(d.capacity)&&pos(d.rate)&&pos(d.days)&&Number.isSafeInteger(d.days)&&d.days<=366&&
 (["head","fixed"].includes(d.mode)||pos(d.factor))&&(d.mode!=="group"||Number.isSafeInteger(d.factor))&&
 (d.heads==null||pos(d.heads)&&Number.isSafeInteger(d.heads))&&(d.life==null||pos(d.life)&&Number.isSafeInteger(d.life)&&d.life<=3650)&&
 (d.shot==null||Number.isSafeInteger(d.shot)&&d.shot>=0)&&(d.ratio==null||pos(d.ratio))&&(d.buy==null||d.buy===0||pos(d.buy))&&(d.source==null||typeof d.source==="string"&&d.source.length<=180)&&
 pos(bdAmount(d,1))&&Number.isFinite(bdAmount(d,1)/d.capacity);
}
export function bdClean(d:BandDose|undefined,share=false){
 if(!d)return;
 if(!bdValid(d)&&share)throw new Error("Paramètres de dosage incomplets dans le fichier.");
 if(!bdValid(d))fail("Complétez la dose, la contenance, la durée et la base de consommation.");
 const {mode,unit,capacity,rate,days,factor,heads,life,ratio,source}=d;
 return {mode,unit:bdUnit(unit),capacity,rate,days,factor,heads,life,ratio,source,auto:d.auto===true,...(!share?{buy:d.buy,shot:d.shot}:{})};
}
export function bdCheck(db:DemoDB,id:string|undefined,d:BandDose,site:string,date:string){
 const p=db.products.find(x=>x.id===id),cu=p?.clinicUse;
 if(!p||!cu||!cu.inUseDays||cu.inUseDays!==d.life||bdUnit(cu.unit)!==bdUnit(d.unit)||cu.perStockUnit!==d.capacity)return "Vérifier dans Usage clinique l’unité, la contenance et la durée après ouverture. Réservé aux produits réutilisables.";
 if((db.openContainers||[]).some(c=>c.productId===id&&c.establishmentId===site&&!c.closedAt&&!c.missionId&&(!c.sealed&&!c.useBy||c.capacity!==d.capacity)))return "Contrôler les contenants ouverts sans date limite ou de capacité différente.";
 if(!date)return "Date requise.";
 return "";
}
export function bdTake(db:DemoDB,ctx:ActionCtx,p:ProphylaxisPlan,s:ProphyPlanStep,input:{date:string;bandUses?:BandUse[];bandStock?:boolean}){
 const lines=(s.products||[]).filter(l=>l.role==="principal"&&l.measure);
 if(!lines.length)return;
 if(s.status!=="a_faire"||s.fieldCount)fail("Vérifiez les interventions déjà saisies.");
 if(!input.bandUses||input.bandUses.length!==lines.length||new Set(lines.map(l=>l.id)).size!==lines.length)fail("Confirmez les quantités réellement utilisées dans le détail du programme.");
 const usage:BandUse[]=[];
 for(const l of lines){
  const d=l.measure!;
  const amount=input.bandUses!.find(x=>x.id===l.id)?.amount;
  if(typeof amount!=="number"||!Number.isFinite(amount)||amount<=0||!bdValid(d))fail("Quantité réelle invalide.");
  const row:BandUse={id:l.id,amount};
  if(d.shot!=null){
   const shots=input.bandUses!.find(x=>x.id===l.id)?.shots??bdShots(d,p.count||1);
   if(!Number.isSafeInteger(shots)||shots<1)fail("Nombre d’injections invalide.");
   row.shots=shots;
  }
  if(input.bandStock){
   const problem=bdCheck(db,l.productId,d,ctx.establishmentId,input.date);
   if(problem)fail(problem);
   if(input.date!==ctx.now.slice(0,10))fail("La sortie physique doit être saisie le jour du prélèvement.");
   if(amount/d.capacity>500||Math.round(amount*1000)/1000!==amount||Math.round(d.capacity*1000)/1000!==d.capacity)fail("Utilisez une unité plus petite (trois décimales) ou fractionnez au-delà de 500 contenants.");
   row.draws=drawClinical(db,ctx,l.productId!,amount,p.farmId?{kind:"exploitation",id:p.farmId}:{kind:"patient",id:p.patientId!},uid("ppdose"));
  }
  usage.push(row);
 }
 s.bandUses=usage;
}
export function bdUndo(db:DemoDB,s:ProphyPlanStep){
 for(const row of s.bandUses||[])restoreDraws(db,row.draws);
 delete s.bandUses;
}
export function bdLedger(db:DemoDB,steps:ProphyStepTemplate[],n:number,site:string,today:string,live:boolean){
 type Entry={shots:number;revenue:number;volume:number;available:number;order:number;life?:number;name:string;unit:string;cap:number;used:number;planned:number;packs:number;loss:number;balance:number;opened:number;buy?:number;sale?:number;timeline:string[];pool:{end:number;qty:number}[]};
 const entries=new Map<string,Entry>();
 const full=new Map<string,{end:number;qty:number}[]>();
 const allocated=new Set<string>();
 const rows=(steps as (ProphyStepTemplate&Partial<ProphyPlanStep>)[]).filter(s=>s.status!=="annule").sort((a,b)=>a.dueDate&&b.dueDate?a.dueDate.localeCompare(b.dueDate):a.day-b.day);
 for(const s of rows)for(const l of s.products||[]){
  const d=l.measure;if(!d||l.role!=="principal"||!bdValid(d))continue;
  const prod=db.products.find(x=>x.id===l.productId),unit=bdUnit(d.unit);
  const buy=d.buy??prod?.purchasePrice,sale=l.unitPrice??prod?.salePrice;
  const key=JSON.stringify([l.productId||l.name.trim().toLowerCase(),unit,d.capacity,d.life,buy,sale]);
  const when=s.dueDate?Math.max(Date.parse(today),Date.parse(s.dueDate))/86400000:s.day;
  if(!entries.has(key)){
   const pool=live&&site&&!allocated.has(l.productId||"")&&!bdCheck(db,l.productId,d,site,today)?(db.openContainers||[]).filter(c=>!c.sealed&&!c.closedAt&&!c.missionId&&c.productId===l.productId&&c.establishmentId===site&&c.useBy&&c.useBy>=today&&db.lots.some(x=>x.id===c.lotId&&x.expiryDate>=today&&x.status==="disponible")).sort((a,b)=>a.openedAt.localeCompare(b.openedAt)).map(c=>({end:Math.min(Date.parse(c.useBy!),Date.parse(db.lots.find(x=>x.id===c.lotId)!.expiryDate))/86400000,qty:c.remaining})):[];
   if(pool.length&&l.productId)allocated.add(l.productId);
   if(prod&&site&&live&&!full.has(prod.id)){
    const lots=db.lots.filter(x=>x.productId===prod.id&&x.establishmentId===site&&x.status==="disponible"&&x.expiryDate>=today);
    const closed=(db.openContainers||[]).filter(c=>c.productId===prod.id&&c.establishmentId===site&&c.sealed&&!c.closedAt&&!c.missionId&&c.capacity===d.capacity);
    full.set(prod.id,[...closed.flatMap(c=>lots.filter(x=>x.id===c.lotId).map(x=>({end:Date.parse(x.expiryDate)/86400000,qty:1}))),...lots.filter(x=>x.qtyAvailable>0).sort((a,b)=>a.expiryDate.localeCompare(b.expiryDate)).map(x=>({end:Date.parse(x.expiryDate)/86400000,qty:Math.floor(x.qtyAvailable)}))]);
   }
   entries.set(key,{shots:0,revenue:0,volume:0,available:0,order:0,life:d.life,name:l.name,unit,cap:d.capacity,buy,sale,used:0,planned:0,packs:0,loss:0,balance:0,opened:pool.reduce((a,c)=>a+c.qty,0),pool,timeline:[]});
  }
  const e=entries.get(key)!;
  const actual=s.bandUses?.find(x=>x.id===l.id);
  const amount=actual?.amount??bdAmount(d,n);
  if(d.shot!=null)e.shots+=bdShots(d,n,actual);else e.volume+=amount;
  e.revenue+=bdCharge(l,n,amount/d.capacity,sale,actual);
  const label=(s.dueDate||"J"+s.day)+(d.shot!=null?" · "+bdShots(d,n,actual)+" injection(s) × "+d.shot+" F":"");
  if(s.status==="fait"){
   e.used+=amount;if(!e.planned)e.balance=e.opened;
   e.timeline.push(label+" · "+amount+" "+unit+(actual?.draws?" · prélevé · lots "+[...new Set(actual.draws.map(x=>x.lotRef))].join(", "):actual?" · hors stock":" · estimation historique"));
   continue;
  }
  e.planned+=amount;
  let need=amount;
  for(const c of e.pool){
   if(c.end<when){e.loss+=c.qty;c.qty=0;continue}
   const take=Math.min(need,c.qty);need=bdRound(need-take);c.qty=bdRound(c.qty-take);
  }
  e.pool=e.pool.filter(c=>c.qty>0);
  const packs=need>0?Math.max(1,Math.ceil(bdRound(need/d.capacity))):0;
  e.packs+=packs;
  let missing=packs,end=Infinity;
  for(const lot of full.get(l.productId||"")||[]){
   if(!missing)break;
   if(lot.end<when||lot.qty<1)continue;
   const take=Math.min(missing,lot.qty);
   lot.qty-=take;missing-=take;end=lot.end;
  }
  e.available+=packs-missing;
  e.order+=missing;
  if(packs)e.pool.push({end:Math.min(missing?Infinity:end,when+(d.life??Infinity)),qty:Math.max(0,bdRound(packs*d.capacity-need))});
  e.balance=bdRound(e.pool.reduce((a,c)=>a+c.qty,0));
  const heads=d.heads??n;
  e.timeline.push(label+" · "+heads+" sujets"+(d.mode==="water"?" · "+bdRound(heads*d.factor!*d.days/1000)+" L d’eau":d.mode==="feed"?" · "+bdRound(heads*d.factor!*d.days/1000)+" kg d’aliment":"")+" · "+amount+" "+unit+" → reste "+e.balance+" "+unit+(d.life?"":" (théorique, durée inconnue)"));
 }
 return Array.from(entries.values());
}

export function bdInstructions(step:ProphyStepTemplate){
 const details=(step.products||[]).filter(l=>l.role==="principal"&&l.measure).map(l=>{
  const d=l.measure!;
  return l.name+" · "+d.rate+" "+(d.ratio?"mg de principe actif":d.unit)+" "+(d.mode==="group"?"pour "+d.factor+" sujets":bdBases[d.mode])+" · "+d.days+" j";
 });
 return [step.dose,...details].filter(Boolean).join(" / ");
}

// Les courbes sont des scénarios de planification. Les taux de produit sont toujours fournis par le praticien.
export type BirdProfile={kind:"layer"|"broiler"|"manual";age:number;water:number;feed:number;period:number};
export function birdPreset(label:string){
 const kind=/pondeu|ponte|poulette|layer/i.test(label)?"layer":/chair|broiler/i.test(label)?"broiler":"manual";
 return {kind,age:1,water:kind==="layer"?1.9:1.7,feed:100,period:kind==="layer"?140:42} as BirdProfile;
}
export function birdSafe(p?:BirdProfile){
 if(!p)return;
 if(!["manual","layer","broiler"].includes(p.kind)||!Number.isInteger(p.age)||p.age<1||p.age>1000||!Number.isInteger(p.period)||p.period<1||p.period>730||!Number.isFinite(p.water)||p.water<=0||!Number.isFinite(p.feed)||p.feed<=0)fail("Vérifiez l’âge, la période et les coefficients de la bande.");
 return {kind:p.kind,age:p.age,water:p.water,feed:p.feed,period:p.period};
}
const birdMeat=[[1,12,62],[4,24,125],[7,35,213],[10,48,330],[14,67,533],[17,83,720],[21,105,1012],[24,122,1258],[28,145,1616],[32,166,1999],[35,180,2296],[39,197,2697],[42,207,2998],[46,219,3393],[49,225,3681],[52,230,3961],[56,234,4318]];
const birdLayerFeed=[11,17,22,28,35,41,47,51,55,58,60,64,65,68,70,71,72,75,81];
const birdLayerWeight=[75,130,195,275,371,474,578,679,775,867,956,1042,1126,1207,1286,1363,1437,1509,1578];
export function birdPoint(p:BirdProfile,offset:number){
 const age=p.age+offset;
 if(p.kind==="manual"||!Number.isInteger(age)||age<1)return;
 let g=0,kg:number|undefined;
 if(p.kind==="broiler"){
  const i=birdMeat.findIndex(r=>r[0]!>=age);
  if(i<0)return;
  const hi=birdMeat[i]!,lo=birdMeat[i-1]||hi;
  const at=(j:number)=>age===hi[0]?hi[j]!:lo[j]!+(hi[j]!-lo[j]!)*(age-lo[0]!)/(hi[0]!-lo[0]!);
  g=at(1);kg=at(2)/1000;
 }else{
  const week=Math.ceil(age/7);
  g=birdLayerFeed[week-1]??(week<26?95+(week-20)*20/6:115);
  if(age>=7&&week<=19){
   const hi=birdLayerWeight[week-1]!,lo=birdLayerWeight[week-2]??hi;
   kg=(hi-(hi-lo)*(week*7-age)/7)/1000;
  }
 }
 const feed=bdRound(g*p.feed/100);
 return {age,feed,water:bdRound(feed*p.water),weight:kg};
}
type BirdStep=ProphyStepTemplate&Partial<ProphyPlanStep>;
export function birdStart(step:BirdStep,steps:BirdStep[],start?:string){
 if(start&&step.dueDate)return Math.round((Date.parse(step.dueDate)-Date.parse(start))/86400000);
 return step.day-(steps.some(x=>x.day===0)?0:1);
}
export function birdFactor(p:BirdProfile,off:number,mode:BandDose["mode"]){
 const r=birdPoint(p,off);
 return mode==="weight"?r?.weight:mode==="feed"?r?.feed:mode==="water"?r?.water:undefined;
}
export function birdAdjust<T extends BirdStep>(steps:T[],p?:BirdProfile,start?:string):T[]{
 if(!p)return steps;
 return steps.map(s=>{
  if(s.status==="fait"||s.status==="annule"||!s.products)return s;
  const off=birdStart(s,steps,start);
  const products=s.products.map(l=>{
   const d=l.measure;
   if(!d||!["feed","weight","water"].includes(d.mode)||(!d.auto&&d.factor!=null))return l;
   if(p.kind==="manual")return d.auto?{...l,measure:{...d,auto:false,source:"Valeur figée · à vérifier"}}:l;
   let total=0;
   if(!Number.isInteger(d.days)||d.days<1||d.days>366)return l;
   for(let j=0;j<d.days;j++){
    const value=birdFactor(p,off+j,d.mode);
    if(!value)return {...l,measure:{...d,auto:true,factor:undefined,source:"Hors courbe · saisir la valeur de la bande"}};
    total+=value;
   }
   return {...l,measure:{...d,factor:bdRound(total/d.days),auto:true,source:"Estimation · "+(p.kind==="layer"?"Pondeuse":"Poulet de chair")+" · âge J"+(p.age+off)+(d.days>1?" à J"+(p.age+off+d.days-1):"")}};
  });
  return {...s,products};
 });
}
export function birdRefresh(p:ProphylaxisPlan){
 if(!p.bird)return;
 p.steps=birdAdjust(p.steps,p.bird,p.startDate);
 if(p.steps.some(s=>s.status==="a_faire"&&s.products?.some(l=>l.measure&&!bdValid(l.measure))))fail("Action hors courbe. Indiquez une consommation ou un poids mesuré.");
}
export function bdShots(d:BandDose,n:number,actual?:BandUse){return actual?.shots??(d.heads??n)*d.days}
export function bdCharge(l:ProphyProduct,n:number,amount:number,price?:number,actual?:BandUse){
 const d=l.measure;
 return d?.shot!=null?d.shot*bdShots(d,n,actual):amount*(price??0);
}
