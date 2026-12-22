import type {DemoDB,ActionCtx} from "./types";
import {fail} from "./services/core";
import {extendedLabels,removalIntercept} from "./removalCatalog";
export const removalLabels={...extendedLabels,dette:"Annuler une dette fournisseur",facture:"Supprimer une facture provisoire",produit:"Supprimer un produit",consultation:"Supprimer une consultation",client:"Archiver un client"};
export type RemovalKind=keyof typeof removalLabels;
export type RemovalMode="role"|"demande"|"bloque";
export function removalMode(db:DemoDB,user:{id:string;roleId:string}|null|undefined,kind:RemovalKind){
 return !user||user.roleId==="dg"?"role":db.settings?.removalRules?.[user.id]?.[kind]??"role";
}
/** Contrôle partagé (navigateur ET serveur) : aucun accès à window ici. */
export function removalRefusal(db:DemoDB,ctx:Pick<ActionCtx,"user">,name:string|undefined,input:unknown){
 const route=removalIntercept(name,input);
 if(!route)return;
 const mode=removalMode(db,ctx.user,route.kind);
 if(mode==="role")return;
 if(mode==="bloque")return "Suppression interdite pour votre compte.";
 if(!route.id)return "Demandez le retrait de chaque élément depuis Avals du directeur.";
 return "Demande de validation requise.";
}
export function reviewBeforeRun(db:DemoDB,ctx:ActionCtx,name:string|undefined,input:unknown){
 const refusal=removalRefusal(db,ctx,name,input);
 // La fenêtre de demande n'existe que dans le navigateur (jamais côté serveur).
 if(refusal==="Demande de validation requise."&&typeof window!=="undefined"){
  window.dispatchEvent(new CustomEvent("cliva-removal",{detail:removalIntercept(name,input)}));
 }
 return refusal;
}
export function guardRemoval(db:DemoDB,ctx:ActionCtx,kind:RemovalKind){
 const mode=removalMode(db,ctx.user,kind);
 if(mode!=="role")fail(mode==="demande"?"Demandez la suppression au DG depuis la fiche.":"Suppression désactivée par le DG.");
}
