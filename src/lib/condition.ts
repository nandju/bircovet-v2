/** Les scores observés et le poids de référence sont des informations distinctes. */
export type Condition={species:string;scale:string;scores:number[];low?:number;high?:number;note?:string;reference?:string;assessment?:string};
export const necScales={
 pet:{title:"Chien et chat · 1–9",min:1,max:9,step:1,hint:"Palper les côtes, observer la taille de dessus et le profil abdominal. Grille Arginine / AAHA."},
 horse:{title:"Cheval · IFCE 0–5",min:0,max:5,step:0.5,hint:"Observer et palper l’encolure, les côtes, le garrot, l’arrière de l’épaule et l’attache de queue. Adapter à l’activité et au stade physiologique."},
 dairy:{title:"Bovin laitier · 1–5",min:1,max:5,step:0.25,hint:"Hanches, pointes des fesses, lombes et attache de queue. Interpréter selon le stade de lactation (Penn State)."},
 pig:{title:"Porcin · 1–5",min:1,max:5,step:0.5,hint:"Observer le dos et le bassin, palper les reliefs osseux. Confirmer selon la grille de l’élevage."},
 sheep:{title:"Ovin · 1–5",min:1,max:5,step:0.5,hint:"Palper les reliefs lombaires sous la laine. Préciser le stade physiologique."},
 rabbit:{title:"Lapin · 1–5",min:1,max:5,step:1,hint:"Palper les côtes, la colonne et les hanches. Grille Rabbit Size-O-Meter."},
 five:{title:"Grille clinique · 1–5",min:1,max:5,step:0.5,hint:"Indiquer la grille spécifique retenue et la conclusion clinique."},
 zero:{title:"Grille clinique · 0–5",min:0,max:5,step:0.5,hint:"Préciser la grille et ses repères pour cette espèce."},
 nine:{title:"Grille clinique · 1–9",min:1,max:9,step:1,hint:"Préciser la grille et ses repères pour cette espèce."},
 free:{title:"Autre espèce · appréciation clinique",min:0,max:0,step:1,hint:"Préciser les critères, le barème éventuel et l’appréciation vétérinaire. Aucune conversion automatique."}
};
export function necProfile(species:string){
 const s=species.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 if(/^(chien|chat|canin|felin|chiot|chaton)s?$/.test(s))return "pet";
 if(/^(cheval|chevaux|poney|equide|equin|jument)/.test(s))return "horse";
 if(/^(bovin|vache|veau|taureau)/.test(s))return "dairy";
 if(/^(porcs?$|porcin|truie|verrat|cochons?$)/.test(s))return "pig";
 if(/^(mouton|ovin|brebis|belier|agneau)/.test(s))return "sheep";
 if(/^lapin/.test(s))return "rabbit";
 if(/^(caprin|chevre|bouc|oiseau|perroquet|volaille|poule|poulet)/.test(s))return "five";
 return "free";
}
export function necLabel(scale:string,x:number){
 if(scale==="pet")return x<=3?"Maigre":x<=5?"État idéal":x===6?"Surpoids":x===7?"Surpoids marqué":"Obésité";
 if(scale==="horse")return x===0?"Émacié":x<=1.5?"Maigre":x<2.5?"État insuffisant":x<=3.5?"Zone usuelle":x===5?"Obésité":"Gras";
 if(scale==="rabbit")return x<=2?"Maigre":x===3?"État idéal":x===4?"Surpoids":"Obésité";
 if(["dairy","pig","sheep"].includes(scale))return x<=1.5?"Très maigre":x<=2?"Maigre":x>=4.5?"Très gras":x>=4?"Gras":"Intermédiaire";
 return "À interpréter";
}
export function necError(c:Condition|undefined,species:string,n=1){
 if(!c)return "";
 const scale=necScales[c.scale as keyof typeof necScales];
 if(!scale||c.species!==species||![necProfile(species),"free","five","nine","zero"].includes(c.scale))return "Vérifiez la grille et l’espèce.";
 if(!Array.isArray(c.scores)||c.scores.length>n||c.scores.some(v=>!Number.isFinite(v)||v<scale.min||v>scale.max||v%scale.step!==0||c.scale==="free"))return "Vérifiez les notes et le nombre de sujets évalués.";
 if([c.low,c.high].some(x=>x!=null&&(!Number.isFinite(x)||x<=0))||c.high!=null&&c.low!=null&&c.low>c.high)return "Intervalle de poids invalide.";
 return "";
}
export function necText(c?:Condition,kg?:number){
 if(!c)return "";
 const scale=necScales[c.scale as keyof typeof necScales];
 if(!scale)return "";
 const counts=new Map<string,number>();
 for(const score of c.scores){const label=necLabel(c.scale,score);counts.set(label,(counts.get(label)||0)+1)}
 const sum=c.scores.length===1?"NEC "+c.scores[0]+"/"+scale.max+" · "+necLabel(c.scale,c.scores[0]):c.scores.length?"Échantillon de "+c.scores.length+" · "+Array.from(counts,([k,v])=>v+" "+k.toLowerCase()).join(", ")+" · notes /"+scale.max+" ("+c.scores.join(" · ")+")":"NEC non cotée";
 const ref=c.low!=null||c.high!=null?"Repère "+(c.low??"…")+"–"+(c.high??"…")+" kg":"";
 const delta=kg&&kg>0&&ref?(c.low&&kg<c.low?"Poids inférieur de "+(c.low-kg).toFixed(2)+" kg":c.high&&kg>c.high?"Poids supérieur de "+(kg-c.high).toFixed(2)+" kg":c.low&&c.high?"Poids dans la plage":"Seuil non franchi"):"";
 return [sum,c.assessment,ref,delta,c.reference,c.note].filter(Boolean).join(" · ");
}
