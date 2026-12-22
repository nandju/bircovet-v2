/** Âge (jours), poids vif en g, aliment g/sujet/j, eau ml/sujet/j. null = non publié ici. */
export type BdPoint=[number,number|null,number|null,number|null];
export type BdCard={species:string;name:string;ref:string;note:string;rows:BdPoint[];axis?:string};
const cobb="https://www.cobbgenetics.com/assets/Cobb-Files/2022-Cobb500-Broiler-Performance-Nutrition-Supplement.pdf";
const water="https://www.ontario.ca/page/water-requirements-livestock";
export const bdCards:BdCard[]=[
 {species:"Volaille",name:"Ross 308 / FF · mixte",ref:"https://ar.aviagen.com/assets/Tech_Center/Ross_Broiler/RossxRoss308-BroilerPerformanceObjectives2022-EN.pdf#page=4",note:"Aviagen 2022, objectifs de performance, sexes mélangés.",rows:[[7,213,35,null],[14,533,67,null],[21,1012,105,null],[42,2998,207,null]]},
 {species:"Volaille",name:"Cobb 500 · mixte",ref:cobb+"#page=4",note:"Cobb 2022, objectifs métriques, sexes mélangés.",rows:[[7,202,null,null],[14,570,80,null],[21,1116,125,null],[28,1783,165,null],[35,2521,194,null],[42,3278,220,null],[49,4001,247,null],[56,4641,262,null]]},
 {species:"Volaille",name:"Cobb 500 · mâles",ref:cobb+"#page=5",note:"Cobb 2022, mâles.",rows:[[7,205,null,null],[14,603,90,null],[21,1188,131,null],[28,1904,173,null],[35,2694,204,null],[42,3503,230,null]]},
 {species:"Volaille",name:"Cobb 500 · femelles",ref:cobb+"#page=6",note:"Cobb 2022, femelles.",rows:[[7,199,null,null],[14,537,72,null],[21,1043,118,null],[28,1662,156,null],[35,2348,185,null],[42,3052,210,null]]},
 {species:"Volaille",name:"Lohmann Brown Classic · poulettes",ref:"https://lohmann-breeders.com/media/2020/07/ManagementGuideLBClassicCage-EN.pdf#page=15",note:"Lohmann, élevage en cages. Poids à la fin de la semaine et ingestion quotidienne moyenne de la semaine.",rows:[[7,75,11,null],[14,130,17,null],[21,195,22,null],[28,275,28,null],[35,371,35,null],[42,474,41,null],[49,578,47,null],[56,679,51,null],[63,775,55,null],[70,867,58,null],[77,956,60,null],[84,1042,64,null],[91,1126,65,null],[98,1207,68,null],[105,1286,70,null],[112,1363,71,null],[119,1437,72,null]]},
 {species:"Volaille",name:"Hy-Line Brown · démarrage",ref:"https://www.hyline.com/filesimages/Hy-Line-Products/Hy-Line-Product-PDFs/Brown/Brown%20Alt/BRN%20ALT%20COM%20AUS.pdf#page=3",note:"Hy-Line, systèmes alternatifs australiens. Milieux calculés des fourchettes publiées, semaines 1 à 4.",rows:[[7,72.5,14.5,26],[14,117.5,19,34.5],[21,180,24,43.5],[28,255,29,50.5]]},
 {species:"Porc",name:"DanBred · cochettes",ref:"https://danbred.com/tips/gilt-feeding-ad-libitum-feedin",note:"DanBred, croissance des futures reproductrices. Repères du tableau 1.",rows:[[28,7000,null,null],[56,17000,null,null],[70,25000,null,null],[84,30000,null,null],[112,48000,null,null],[140,71000,null,null],[168,96000,null,null],[196,121000,null,null],[224,143000,null,null],[245,160000,null,null]]},
 {species:"Porc",name:"Topigs Norsvin TN70 · cochettes",ref:"https://topigsnorsvin.com/wp-content/uploads/2020/02/Manual_TN70_ESP_v9_small.pdf#page=11",note:"Topigs Norsvin, guide TN70, tableau 1. Début de la période de renouvellement.",rows:[[63,25000,null,null],[70,29000,null,null],[77,34000,null,null]]},
 {species:"Porc",name:"Croissance et finition · Ontario",ref:"https://www.ontario.ca/page/providing-feed-and-water-pigs",note:"Ontario 25-007, 2025. Exemple par phase. Jours cumulés depuis 5 kg, poids de fin de phase et moyenne journalière de la phase. Toutes lignées.",axis:"J depuis 5 kg",rows:[[10,7000,200,null],[22,11000,600,null],[46,25000,900,null],[53,30000,1400,null],[73,45000,1700,null],[101,70000,2200,null],[123,90000,3000,null],[145,110000,2900,null],[168,130000,3200,null]]},
 {species:"Porc",name:"Eau par poids · Ontario",ref:water,note:"Ontario, exemples de consommation typique par poids vif. Plages publiées de 1 à 3,2 L (7–22 kg), 3,2 à 4,5 L (23–36 kg), 4,5 à 7,3 L (36–70 kg), 7,3 à 10 L (70–110 kg).",axis:"Poids (kg)",rows:[[10,10000,null,2000],[30,30000,null,4500],[50,50000,null,4500],[100,100000,null,9000]]},
 {species:"Lapin",name:"Néo-Zélandais blanc · mâles",ref:"https://www.fao.org/4/x5082e/X5082E05.htm",note:"FAO, tableau 18, Prud’hon 1975. Observation historique de 9 mâles. Aliment à 89 % de matière sèche. Eau convertie approximativement à 1 ml/g.",rows:[[42,null,98,153],[84,null,194,320],[126,null,160,297]]},
 {species:"Lapin",name:"Hycole · chair",ref:"https://www.hycole.com/wp-content/uploads/2022/03/HYCOLE-FR-QUOI-DE-NEUF-2022.pdf#page=1",note:"Hycole, résultats 2020 de 151 éleveurs. Poids standardisé à 73 jours, moyenne observée.",rows:[[73,2504,null,null]]},
 {species:"Lapin",name:"Hyplus PS 40 · chair",ref:"https://hypharm.fr/male-ps-40/",note:"Hypharm, croisement terminal PS 40. Repère de commercialisation précoce à 63–65 jours. Pas de poids vif ni de consommation déduits du poids de carcasse.",rows:[]}
];

/** Moyenne quotidienne, interpolation linéaire seulement entre observations renseignées. */
export function bdPeriod(card:BdCard,start:number,stop:number):BdPoint|undefined{
 if(card.axis||!Number.isInteger(start)||!Number.isInteger(stop)||start>stop||start<1||stop>730)return;
 const values:BdPoint=[stop-start+1,null,null,null];
 for(const col of [1,2,3]){
  const rows=card.rows.filter(r=>r[col]!=null);
  if(!rows.length||rows[0]![0]>start||rows[rows.length-1]![0]<stop)continue;
  let sum=0;
  for(let day=start;day<=stop;day++){
   const i=rows.findIndex(r=>r[0]>=day);
   const hi=rows[i]!,lo=rows[i-1]||hi;
   sum+=hi[0]===day?hi[col]!:lo[col]!+(hi[col]!-lo[col]!)*(day-lo[0])/(hi[0]-lo[0]);
  }
  values[col]=sum/values[0];
 }
 return values;
}
