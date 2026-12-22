import type {DemoDB,ActionCtx} from "./types";
import {fail} from "./services/core";
export const removalLabels={dette:"Annuler une dette fournisseur",facture:"Supprimer une facture provisoire",produit:"Supprimer un produit",consultation:"Supprimer une consultation",client:"Archiver un client"};
export type RemovalKind=keyof typeof removalLabels;
export type RemovalMode="role"|"demande"|"bloque";
export function removalMode(db:DemoDB,user:{id:string;roleId:string}|null|undefined,kind:RemovalKind){
 return !user||user.roleId==="dg"?"role":db.settings?.removalRules?.[user.id]?.[kind]??"role";
}
export function guardRemoval(db:DemoDB,ctx:ActionCtx,kind:RemovalKind){
 const mode=removalMode(db,ctx.user,kind);
 if(mode!=="role")fail(mode==="demande"?"Demandez la suppression au DG depuis la fiche.":"Suppression désactivée par le DG.");
}
