"use client";
import {useState} from "react";
import {Link} from "@/i18n/navigation";
type Entry={key:string;path?:string;subItems?:readonly Entry[]};
export function FastMenu({groups,label}:{groups:readonly {items:readonly Entry[]}[];label:(key:string)=>string}){
 const [query,set]=useState("");
 const clean=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const q=clean(query);
 const pages=groups.flatMap(g=>g.items.flatMap(it=>(it.subItems||[it]).map(x=>{
  const name=label(x.key),path=x.path||"";
  const words=clean([name,label(it.key),path,path==="/exploitations"?"animaux de rente troupeau élevage":""].join(" "));
  return {path,name,rank:clean(path.slice(1)).startsWith(q)&&!path.slice(1).includes("/")?-1:clean(name).startsWith(q)?0:words.split(/[^a-z0-9]+/).some(w=>w.startsWith(q))?1:2};
 })));
 const hits=q.length<2?[]:pages.filter(x=>x.path&&x.rank<2).sort((a,b)=>a.rank-b.rank||a.path.length-b.path.length);
 return <div className="mb-3 space-y-1 px-2" onKeyDown={e=>{if(e.key==="Escape")set("");if(e.key==="Enter"&&e.target instanceof HTMLInputElement){e.preventDefault();e.currentTarget.querySelector("a")?.click()}}}>
 <input type="search" className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white" placeholder="Rechercher un menu…" aria-label="Rechercher un menu" value={query} onChange={e=>set(e.target.value)}/>
 {q.length>=2&&<div className="max-h-64 overflow-y-auto rounded-lg bg-white p-1 text-sm text-gray-800 dark:bg-gray-900 dark:text-white">
 {!hits.length&&<p className="p-2">Aucune rubrique</p>}
 {hits.map((x,i)=><Link key={x.path+i} href={x.path} onClick={()=>set("")} className="block rounded-lg p-2 hover:bg-brand-50 hover:text-brand-700 focus:underline">{x.name}</Link>)}
 </div>}</div>
}
