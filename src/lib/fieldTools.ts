export type VialRow={label:string;heads:string;qty:string};
export type VialMode="dose"|"ml"|"both";
export function vialPlan(mode:VialMode,size:number,mlPerDose:number,rows:VialRow[]){
 const valid=(n:number)=>Number.isFinite(n)&&n>0;
 const capacity=mode==="both"?size*mlPerDose:size;
 if(!valid(size)||!valid(capacity)||(mode!=="ml"&&!Number.isSafeInteger(size))||!rows.length)return;
 let heads=0,amount=0;
 const lines=[];
 for(const row of rows){
  const n=Number(row.heads),q=Number(row.qty);
  if(!Number.isSafeInteger(n)||n<1||!valid(q)||mode==="dose"&&!Number.isSafeInteger(q))return;
  heads+=n;amount+=n*q;
  lines.push(n*q);
 }
 // Remove floating point noise near a whole number of containers.
 const ratio=amount/capacity;
 const packs=Math.ceil(ratio-Number.EPSILON*ratio*4);
 if(!Number.isSafeInteger(heads)||!Number.isSafeInteger(packs)||packs<1||!valid(amount))return;
 return {heads,amount,lines,capacity,packs,rest:Math.max(0,packs*capacity-amount)};
}
export function supplierProjection(balance:number,debt:number){
 return {balance,debt,after:balance-debt,shortfall:Math.max(0,debt-balance)};
}
