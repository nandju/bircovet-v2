// Depuis la racine du projet, node scripts/update-html.cjs ancien.html nouveau.html
// Adaptateur pour le fichier autonome fourni avec la v106. Refuse toute base différente.
const fs = require("node:fs"), ts = require("typescript");
const read = p => fs.readFileSync(p,"utf8");
let html = read(process.argv[2]);
function swap(a,b,n=1) {
  if(html.split(a).length!==n+1) throw Error("Base incompatible : "+a);
  html=html.replaceAll(a,()=>b);
}
function compile(source, jsx=false) {
  const res = ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS},fileName:jsx?"entry.tsx":"entry.ts",reportDiagnostics:true});
  if(res.diagnostics.length) throw Error(res.diagnostics[0].messageText);
  return res.outputText;
}
function part(path,start,end) {
 const s=read("src/"+path);
 return s.slice(s.indexOf(start),s.indexOf(end,s.indexOf(start)));
}
function doseCompile(file,jsx=false,source=read("src/"+file)){
 return compile(source.replace(/^import .*$/gm,"").replace(/^"use client";/m,"").replaceAll("export default function","function").replaceAll("export ",""),jsx)
 .replaceAll('Object.defineProperty(exports, "__esModule", { value: true });','').replaceAll("jsx_runtime_1","Vc").replaceAll('const jsx_runtime_1 = require("react/jsx-runtime");','').replaceAll('const Vc = require("react/jsx-runtime");','')
 .replaceAll("useState(","kqe.useState(").replaceAll("useDemo()","B()").replaceAll("uid(","G(").replaceAll("drawClinical(","GL(").replaceAll("restoreDraws(","W2e(").replaceAll("fail(","q(");
}
if(require("node:crypto").createHash("sha256").update(html).digest("hex")!=="8c8f1adf71bd456f223a0728d7b7b6291e4b6ee6bb11acaab1e774eb98a09e58"){
if(require("node:crypto").createHash("sha256").update(html).digest("hex")!=="59d6322afd2b265b9d1df99889fd5fda6ac8c11790908e865fb1ba7a55b311da"){
const ownerBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="25470178180c174fb9342dce4aca37ea6f887294b326bce4766789ea0cfec5a0";
const medicalBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="1db9bbb7d9db645659a2513506542811e3a3824c94e6a9800cb8251a5bb7bf18";
if(!medicalBase&&!ownerBase){
const autoBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="775f55e58117e054aee09973b815f2e37e9dc4bac4dd66cb385865d459e40ae9";
const cashBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="a3fc14bddf9e0e93fa4a2fb542d6d421165cab73d7d10e5498e3a818b1a6898b";
const billBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="da029b39d7f6c95b4a2d500cafea36609dcbee161ff66aca8b537692594081b4";
const avalBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="db5bf6801ed8d6b62666fb46a5356077784366de090154c0be1e3947b0766dbf";
const fullBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="59fa3e8c37a2b4d3bf77ff91cf7871cf7942a656b80efb864b6d6edeac5532a5";
if(!fullBase&&!avalBase&&!billBase&&!cashBase&&!autoBase){
const doseBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="75653b6fd4cdcfee2e488364c0b9954f1d298d99d2472e6eb4922c7a97806e1a";
if(!doseBase){
const foodBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="3c050c03392a555ca6f04fca753087920675a82fdc320408b45e904d030dfd82";
if(!foodBase){
const intakeBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="78d32efc67fd55eb81c35844cdf0916617204872bd9ef725b315d832fa5ebed9";
const bandBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="e53c6249c5f99892b083d1abce2dc1eae401cd78af4873b7d9886c09a71f100c";
const dailyBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="c4490f393ab7ea28df5e356cd987e38f2ddf0450d5a47462923925afeaac0ecb";
if(!dailyBase){
if(!intakeBase){
if(!bandBase){
// Visites en équipe et dossiers de suivi du troupeau.
const roundSource=read("src/lib/services/farmsService.ts");
const roundLogic=compile(roundSource.slice(roundSource.indexOf("export type Prevention")).replaceAll("export ",""))
 .replaceAll("createQuote(","tM(").replaceAll("splitDraft(","oM(").replaceAll("createMission(","tte(").replaceAll("setMissionStatus(","Z$(").replaceAll("notify(","Ra(").replaceAll("logCareFollowUp(","BJ(").replaceAll("assignTeamTask(","ane(").replaceAll("createAppointment(","qM(").replaceAll("buildInvoice(","Bu(").replaceAll(/\bproduce\(/g,"X(").replaceAll(/\bcan\(/g,"bc(").replaceAll(/\broleIn\(/g,"al(")
 .replaceAll("RESPONSIBLE_VET_ROLES","vf").replaceAll(/\bmust\(/g,"W(").replaceAll(/\bfail\(/g,"q(")
 .replaceAll(/\bnextCode\(/g,"mt(").replaceAll(/\buid\(/g,"G(").replaceAll(/\baudit\(/g,"ne(");
const widget = path=> {
 const src=read("src/components/farms/"+path+".tsx");
 const out=compile(src.slice(src.indexOf("export function")).replaceAll("export function","function"),true);
 return out.slice(out.indexOf("function "+(path==="FarmIcon"?"FarmIcon":path==="FarmDossier"?"FarmDossier":"VisitTeam"))).replaceAll("PhotoStrip,","Kf,").replaceAll("AssignModal,","qw,").replaceAll("PlanDetail,","Rw,").replaceAll("ProgramEditor,","Wfe,").replaceAll("invoiceBalance(","na(").replaceAll("invoiceTotal(","no(").replaceAll("makeZip(","makeRuralZip(")
   .replaceAll("formatXOF(","O(").replaceAll(/\bLink\b/g,"le").replaceAll("jsx_runtime_1","Vc").replaceAll(/\buseState\(/g,"kqe.useState(").replaceAll("useDemo()","B()").replaceAll("useOptions()","ht()")
   .replaceAll(/\buid\(/g,"G(").replaceAll("currentHeadcount(","id(").replaceAll("userName(","ce(").replaceAll("roleLabel(","hi(")
   .replaceAll(/\bAppModal\b/g,"pe").replaceAll(/\bButton\b/g,"A");
};
// Une mise à jour incrémentale est possible à partir de la livraison précédente.
const dossierBase=require("node:crypto").createHash("sha256").update(html).digest("hex")==="2c647e303b76a16a1e91c3b0e935ebdb0c054527255e9f7e547a1b4e5bd68d84";
const recoveryBase=dossierBase||require("node:crypto").createHash("sha256").update(html).digest("hex")==="d813468ecc8a0415d2ec638e71c2328a89e294f1dcea40cd486f9dce89acae17"||require("node:crypto").createHash("sha256").update(html).digest("hex")==="a7f3b9fb0845d5e2b2be5e15b47b41d07536c04e8f7b0fbc3c96df78e6c0b490";
const previousVisitBuild=recoveryBase||require("node:crypto").createHash("sha256").update(html).digest("hex")==="26ffd4a7356f9657b7c176806bee4708fb22e14251a0d05c4430e7839251d7af";
if(previousVisitBuild||require("node:crypto").createHash("sha256").update(html).digest("hex")==="54dafe4361139185ef9a6dfa9e8f2b8ec7ab4710a874492b1b5325981edeca7c"){
  swap(html.slice(html.indexOf("function herdReminders("),html.indexOf("function personalReminders(")),compile(part("lib/agendaReminders.ts","function herdReminders","const fr =")));
  swap(html.slice(html.indexOf("function doseQuantity("),html.indexOf("var See={};ea(See,{saveHerdRound:")),roundLogic.replace("herdGroups(farm)","H7(farm)").replace("currentHeadcount(farm,","id(farm,"));
  swap(html.slice(html.indexOf("function VisitTeam("),html.indexOf("function vme({")),widget("HerdRound"));
}else{
swap('consultations:"rc",prescriptions:"ru"','consultations:"rc",facturation:"rcv",prescriptions:"ru"');
swap('consultations:"r",prescriptions:"ru",stock','consultations:"rc",prescriptions:"ru",stock');
swap('a.active&&z$e.includes(ut(a.roleId))','a.active&&(a.roleId==="accueil"||z$e.includes(ut(a.roleId)))');
swap(String.raw`choisissez un v\xE9t\xE9rinaire ou un assistant actif`,'choisissez un membre actif habilité');
const op=compile(part("lib/services/core.ts","function billingOperator","export function requireOnline")).replaceAll('coreRole(','x1e(').replaceAll('can(','bc(').replaceAll('fail(','q(');
swap("function _e(a,e,t){",op+"function _e(a,e,t){");
for(const end of [',{message:"Facture brouillon',' ,i.length'.trim()]){
 const key='_e(e,["dg","vet","accueil"],"facturation")'+end;
 swap(key,'billingOperator(e)||'+key);
}
const lg='_e(e,["dg","gerant","associe","vet","comptable"],';
swap(lg,'billingOperator(e)||'+lg,4);
swap('n.kind!=="facture"&&q("Seule une facture','billingOperator(e,n)&&!["brouillon","a_valider"].includes(n.status)&&q("Classement limité aux brouillons pour ce profil."),n.kind!=="facture"&&q("Seule une facture');
swap('let s=n.legacy;for(let r of s?.payments','billingOperator(e,n)&&n.legacy?.prevStatus&&q("Annulation réservée à la direction pour cette vente.");let s=n.legacy;for(let r of s?.payments');
const val='_e(e,["dg","accueil"],"validation de facture")';
swap(val,'billingOperator(e,a.invoices.find(i=>i.id===t),true)||'+val);
swap('y&&M&&(0,ha.jsx)(A,{size:"sm",onClick:()=>t(qv','y&&(M||(P&&i("facturation","validate")&&ut(n?.roleId)==="assistant"&&b.authorId===n?.id))&&(0,ha.jsx)(A,{size:"sm",onClick:()=>t(qv');
swap('P=i("facturation","create"),M=n?.roleId','P=i("facturation","create"),draftArchiveOnly=n?.roleId==="accueil"||ut(n?.roleId)==="assistant",M=n?.roleId');
swap('b.kind==="facture"&&(y||Ka(b)','b.kind==="facture"&&(y||!draftArchiveOnly&&Ka(b)');
swap('b.status==="ancien"&&P&&','b.status==="ancien"&&P&&!(draftArchiveOnly&&b.legacy?.prevStatus)&&');
const quick='(0,Ke.jsxs)(A,{size:"xs",variant:"accent",onClick:()=>{let me=t(If';
swap(quick,'te&&n("finances","create")&&'+quick);
const editor=compile(part("components/stock/ProductDoseEditors.tsx","function SpeciesDosesEditor","/** Rayons"),true);
swap(html.slice(html.indexOf("function q8e("),html.indexOf("function gV(")),`function q8e(props){
 const SPECIES=wg,ctl=yS,lbl=kS,num=bge,DecimalInput=it,Button=A,DOSE_UNITS_CALC=YX,jsx_runtime_1=Co;
 ${editor.slice(editor.indexOf("function SpeciesDosesEditor"))}
 return SpeciesDosesEditor(props);
}`);
swap('some(x=>!(x.min>0)','some(x=>x.species.startsWith("x:")&&!x.species.slice(2).trim()||!(x.min>0)');
swap("Posologie : une dose positive","Posologie : précisez l’espèce, une dose positive");
const species=compile(part("lib/pharma/model.ts","const productSpecies","export const speciesOf"));
swap('Bm=a=>wg.find(e=>e.code===a);', 'Bm=a=>{'+species+'return wg.find(e=>e.code===a)??(a.startsWith("x:")?productSpecies(a):undefined)};');
swap('wg.find(t=>t.code===e)?.name','Bm(e)?.name');
const purpose=v=>v+'.purpose==="prevention"?"Prévention":'+v+'.purpose==="traitement"?"Traitement":"Usage non précisé"';
swap('scheme:`Fiche du produit${e.note','scheme:`Fiche du produit · ${'+purpose("e")+'}${e.note');
swap('${RD([v.species])} :','${RD([v.species])} · ${'+purpose("v")+'} :');
swap('wg.map(i=>{let n=t&&!t.includes(i.code)','[...wg,...Array.from(new Set([...(t??[]),a])).filter(c=>c.startsWith("x:")).map(Bm)].map(i=>{let n=t&&!t.includes(i.code)');
swap('!P&&mp&&M(String(mp.defaultKg))','!P&&mp?.defaultKg&&M(String(mp.defaultKg))');
swap('Dk(v?.species)??"ch"','Dk(v?.species)??(v?.species?"x:"+v.species.trim():"ch")');
swap('ya=cn.find(De=>De.id===N)??cn[0]','ya=cn.find(De=>De.id===N)??(cn.length>1&&C.startsWith("prd-")?undefined:cn[0])');
swap('De.speciesDoses.some(ar=>ar.species===y)||','v||De.speciesDoses.some(ar=>ar.species===y)||');
swap('"Recommandation pour ",mp?.name','cn.length>1&&el?"Choisissez la posologie pour ":"Recommandation pour ",mp?.name');
swap('i=sEe[e]??A1e[t];return i?', 'i=sEe[e]??A1e[t];if(t==="paymentsService"&&x1e(a)==="assistant"&&!bc(a,"finances","create"))return "Encaissement non autorisé.";return i?');
swap('R=`${C}\n${Ln(s,3)}', 'R=`${C}${t.id?.startsWith("prd-")?" · "+t.scheme:""}\n${Ln(s,3)}');
// Droits et encaissement sans accès au journal.
swap('finances:"Caisse et finances",salaires:', 'encaissement:"Encaisser une facture",finances:"Caisse et finances",salaires:');
swap('return LP[a]?.[e]??""','if(e==="encaissement")return bc(a,"finances","create")?"rc":"";return LP[a]?.[e]??""');
swap('a==="dg"&&e==="admin"?X9','a==="dg"?X9');
swap('t.role==="dg"&&t.module==="admin"&&q(', 't.role==="dg"&&q(');
swap('w=b==="dg"&&_==="admin"', 'w=b==="dg"');
swap('I==="read"&&w.includes("r")&&(S="")','(I==="read"&&w.includes("r")||_==="encaissement"&&w.includes("c"))&&(S="")');
swap('if(N==="figures"&&!Ck[_])','if(_==="encaissement"&&N!=="create"||N==="figures"&&!Ck[_])');
swap('children:El[_]}),AIe.map','children:_==="encaissement"?[El[_],(0,yn.jsx)("small",{className:"block text-gray-500",children:"Création seule pour encaisser. Laissez Chiffres décoché dans Caisse et finances pour masquer le journal."},"hint")]:El[_]}),AIe.map');
swap('function fre(a){','function fre(a){if(a==="/finances/encaissements")return "encaissement";');
swap('key:"payments",path:"/finances/encaissements"','key:"payments",path:"/finances/encaissements",module:"encaissement"');
swap('r(I.module??_.module)||!I.module','r(I.module??_.module)||I.key==="payments"&&r("finances","figures")||!I.module');
swap('href:"/finances/encaissements?nouveau=1",module:"finances"','href:"/finances/encaissements?nouveau=1",module:"encaissement"',3);
swap('if(t==="paymentsService"&&x1e(a)==="assistant"&&!bc(a,"finances","create"))return "Encaissement non autorisé.";', 'if(e==="paymentsService.recordPayment"||e==="paymentsService.recordSplitPayment")return bc(a,"encaissement","create")?null:"Encaissement non autorisé.";if(t==="paymentsService"&&!bc(a,"finances","create"))return "Action financière non autorisée.";');
const collectGuard=compile(part("lib/services/paymentsService.ts",'if (!can(ctx.user.roleId, "encaissement"', 'if(d.voidReceipts')).replaceAll('can(','bc(').replaceAll('fail(','q(');
swap('uC=(a,e,t)=>X(a,i=>{let n=i.payments','uC=(a,e,t)=>X(a,i=>{((d,ctx,input)=>{'+collectGuard+'})(i,e,t);let n=i.payments');
swap('"vente au comptoir");let n=i.invoices', '"vente au comptoir");if(!bc(e.user.roleId,"encaissement","create")&&[t.payment,...(t.extraPayments??[])].some(p=>p.amount>0))q("Encaissement non autorisé.");let n=i.invoices');
for(const pre of ['te&&n','J&&K>0&&n','na(e,b)>0&&i','E.status!=="a_valider"&&i'])swap(pre+'("finances","create")',pre+'("encaissement","create")');
const collection=compile(part("components/finances/PaymentsPage.tsx","function InvoiceCollection()", "function PaymentJournal()"),true);
swap('function mpe(){let{db:a,run:e,today:t,user:i}=B()',`function clivaCollect(){
const useDemo=B,useState=Fx.useState,jsx_runtime_1=dr,isActiveInvoice=Ka,invoiceBalance=na,PageBreadcrumb=ge,Panel=Yt,Button=A,clientName=ot,formatXOF=O,PaymentModal=Bf;
${collection.slice(collection.indexOf('function InvoiceCollection'))}
return InvoiceCollection();}
function mpe(){return (0,dr.jsx)(B().can("finances","figures")?clivaJournal:clivaCollect,{})}
function clivaJournal(){let{db:a,run:e,today:t,user:i,can:canPay}=B()`);
swap('(0,dr.jsxs)(mi,{module:"finances",action:"create"', '(0,dr.jsxs)(mi,{module:"encaissement",action:"create"');
swap('(0,dr.jsx)(Bf,{isOpen:s.isOpen','(0,dr.jsx)(Bf,{isOpen:canPay("encaissement","create")&&s.isOpen');
swap('db:l,run:c,establishment:d}=B(),u=ht()', 'db:l,run:c,establishment:d,can:canPay}=B(),u=ht()');
swap('if(!m)return[];let te=l.invoices.filter','if(!m)return[];if(i)return l.invoices.filter(inv=>inv.id===i).map(inv=>({value:"inv:"+inv.id,label:inv.code+" — solde "+O(na(l,inv))}));let te=l.invoices.filter');
swap('[l,m]),H=(()=>{if(C.startsWith','[l,m,i]),H=(()=>{if(C.startsWith');
swap('disabled:!m||!(f>0)','disabled:!canPay("encaissement","create")||!canPay("finances","figures")&&!!i&&K>0||!m||!(f>0)');
swap('options:u.clients,disabled:!!t||!!i','options:i?u.clients.filter(x=>x.value===m):u.clients,disabled:!!t||!!i');
// Référentiel : version de travail par clinique, sans modifier la source.
const local=compile(part('lib/pharma/state.ts','export function referenceDraft','export function findMolecule').replaceAll('export function','function')).replaceAll('baseMolecules()', 'wN()').replaceAll('pharmaOf(db)','Ih(db)').replaceAll('map(draftToMolecule)','map(MEe)').replace('function allMolecules','function Ru');
swap(html.slice(html.indexOf('function Ru(a)'),html.indexOf('function Q0(a,e)')),local);
swap('&&!n.referentIds.includes(e.user.id)','&&e.user.roleId!=="dg"&&!n.referentIds.includes(e.user.id)');
swap('x=!!t&&b.referentIds.includes(t.id)','x=!!t&&(t.roleId==="dg"||b.referentIds.includes(t.id))');
swap('w=b.drafts.some(N=>N.id===o.id)','w=t?.roleId==="dg"||o.id.startsWith("loc-")&&b.drafts.some(N=>N.id===o.id)');
swap('Ih(i).drafts.find(f=>f.id===t):void 0','Ih(i).drafts.find(f=>f.id===t)??referenceDraft(t):void 0');
swap('if(t.id){let o=W(n.drafts.find','if(t.id){if(!t.id.startsWith("loc-")){if(e.user.roleId!=="dg")q("Modification du référentiel réservée au DG.");if(!n.drafts.some(x=>x.id===t.id))n.drafts.push({...W(referenceDraft(t.id),"Fiche introuvable."),createdById:e.user.id,createdAt:e.now})}let o=W(n.drafts.find');
swap('l.version+=1,l.status==="valide"&&','l.version+=1,(l.status==="valide"||!t.id.startsWith("loc-"))&&');
// Thèmes.
swap('compact:!v,light:!0','compact:!v');
const css=read("src/app/globals.css");
swap('</head>\n<body class="font-cliva-outfit','<style>'+css.slice(css.indexOf('/* Cliva : lisibilité'))+'</style>\n</head>\n<body class="font-cliva-outfit');
const preset=compile(part('lib/services/adminService.ts','if (input.module === "encaissement" && input.hideFigures)', '// Toute action suppose')).replaceAll('FIGURE_MODULES','Ck').replaceAll('letters(','fv(').replaceAll('audit(','ne(').replaceAll('roleLabel(','hi(');
swap('let n=t.letters&&!t.letters.includes("r")','if(t.module==="encaissement"&&t.hideFigures)return ((d,ctx,input)=>{'+preset+'})(i,e,t);let n=t.letters&&!t.letters.includes("r")');
swap('children:[(0,yn.jsx)("div",{className:"custom-scrollbar overflow-x-auto"', 'children:[i&&b!=="dg"&&(0,yn.jsx)(A,{size:"sm",variant:"outline",onClick:()=>{if(window.confirm("Autoriser le profil "+hi(b)+" à encaisser et masquer les chiffres de tous les modules ainsi que les salaires pour ce profil ?"))e(sY,{role:b,module:"encaissement",letters:"rc",hideFigures:true})},children:"Encaisser sans chiffres"}),(0,yn.jsx)("div",{className:"custom-scrollbar overflow-x-auto"');
swap('ke=k.length>0&&(s==="passage"', 'ke=n("encaissement","create")&&k.length>0&&(s==="passage"');
swap('onClick:Ps,children:"Valider la vente"', 'onClick:Ps,children:n("encaissement","create")?"Valider la vente":"Encaissement non autorisé"');
swap("var See={};ea(See,{",roundLogic+"var See={};ea(See,{saveHerdRound:()=>saveHerdRound,");
swap('function vme({',widget("FarmIcon")+widget("HerdRound")+'function vme({');
swap('children:[c&&(0,Vc.jsx)("div",{className:"grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4"','children:[(0,Vc.jsx)(HerdRound,{farm:a,onOpen:t}),c&&(0,Vc.jsx)("div",{className:"grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4"');
swap('function Um(a,e){let t=a.farms','function Um(a,e){if(e.fieldMark)return e.fieldMark+" · "+e.count+" "+e.species;let t=a.farms');
swap('children:[o.label,o.count!==void 0','children:[(0,vA.jsx)(FarmIcon,{label:o.label,tabKey:o.key}),o.label,o.count!==void 0');
swap('children:[a," ",e&&(0,_c.jsx)','children:[(0,_c.jsx)(FarmIcon,{label:a}),a," ",e&&(0,_c.jsx)');
for(const [tag,pre] of [["span","block "],["h3",""]]){
 const card='(0,dm.jsx)("'+tag+'",{className:"'+pre+'text-base font-medium text-gray-800 dark:text-white/90",children:a})';
 swap(card,card.replace("children:a","children:[(0,dm.jsx)(FarmIcon,{label:o?.startsWith('herd-')?'Cheptel':a},'icon'),a]"));
}
for (const [region, before, after] of [
 ['"herd-figures"', 'children:E}', 'children:[(0,Vt.jsx)(FarmIcon,{label:E},"icon"),E]}'],
 ['foldKey:"farm-feedlogs"', 'children:I},w)', 'children:[(0,Re.jsx)(FarmIcon,{label:I},"icon"),I]},w)'],
 ['foldKey:"farm-repro"', 'children:c},c))})}),(0,Re.jsx)("tbody"', 'children:[(0,Re.jsx)(FarmIcon,{label:c},"icon"),c]},c))})}),(0,Re.jsx)("tbody"'],
 ['foldKey:"farm-repro"', 'children:"Calendrier et conseils du protocole"', 'children:[(0,Re.jsx)(FarmIcon,{label:"Calendrier"},"icon"),"Calendrier et conseils du protocole"]']
]) {
 const i=html.indexOf(region), j=html.indexOf(before,i);
 if(i<0||j<0||j-i>15000)throw Error("Icône manquante "+region);
 html=html.slice(0,j)+after+html.slice(j+before.length);
}
swap('text-[11px] text-gray-500",children:c}),(0,Re.jsx)("p",{className:"text-lg font-semibold tabular-nums"', 'text-[11px] text-gray-500",children:[(0,Re.jsx)(FarmIcon,{label:c},"icon"),c]}),(0,Re.jsx)("p",{className:"text-lg font-semibold tabular-nums"');
const productHeading=String.raw`"Pr\xE9voir un produit pour l'intervention"`;
swap('children:'+productHeading,'children:[(0,Re.jsx)(FarmIcon,{label:"Produits et doses"},"icon"),'+productHeading+']');
const track=html.slice(html.indexOf('foldKey:"farm-feedlogs"'),html.indexOf('foldKey:"farm-repro"'));
swap(track,track.replace(/children:"(Aliment et eau par t[^"]*|Poids moyen et mortalit[^"]*|Pes[^"]*pr[^"]*dentes)"/g,'children:[(0,Re.jsx)(FarmIcon,{label:"$1"},"icon"),"$1"]').replace(/children:([A-Za-z]+)\},\1\)\)\}\)\}\),\(0,Re.jsxs\)\("tbody"/g,'children:[(0,Re.jsx)(FarmIcon,{label:$1},"icon"),$1]},$1))})}),(0,Re.jsxs)("tbody"'));
swap('vetId:R("vetId"),purpose:R("purpose")','vetId:R("vetId"),teamIds:[R("vetId"),...R("team").split(",")].filter(Boolean),purpose:R("purpose")');
swap(String.raw`label:"V\xE9t\xE9rinaire",required:!0,value:R("vetId"),onChange:F("vetId"),options:s.vets})`,'label:"Intervenant principal",required:!0,value:R("vetId"),onChange:F("vetId"),options:s.staff}),(0,He.jsx)(VisitTeam,{lead:R("vetId"),value:R("team").split(",").filter(Boolean),change:ids=>F("team")(ids.join(","))})');
swap(String.raw`header:"V\xE9t\xE9rinaire",render:j=>ce(e,j.vetId)`,'header:"Équipe sur place",render:j=>(j.teamIds?.length?j.teamIds:[j.vetId]).map(uid=>ce(e,uid)).join(" · ")');
swap('className:"line-clamp-2",children:j.report','className:"whitespace-pre-line",children:j.report');
swap('title:o.purpose,detail:`${ce(e,o.vetId)}','title:o.purpose,detail:`${(o.teamIds?.length?o.teamIds:[o.vetId]).map(uid=>ce(e,uid)).join(" · ")}');
swap('return s.visits.unshift({...i,id:G("vis")})','if(!i.vetId)q("Intervenant principal requis.");return s.visits.unshift({...i,teamIds:[...new Set([i.vetId,...(i.teamIds??[])])],id:G("vis")})');
swap('m({...u,leaderId:w}),options:d.vets','m({...u,leaderId:w,teamIds:u.teamIds.filter(x=>x!==w)}),options:d.staff');
swap('vetId:r.leaderId,purpose:', 'vetId:r.leaderId,teamIds:[...new Set([r.leaderId,...r.teamIds])],purpose:');
swap('practitionerId:c.practitionerId,start:c.start','practitionerId:c.practitionerId,teamIds:c.teamIds,start:c.start');
swap(String.raw`label:"V\xE9t\xE9rinaire",required:!0,value:c.practitionerId,onChange:f=>d({...c,practitionerId:f}),options:r.staff})`,'label:"Intervenant principal",required:!0,value:c.practitionerId,onChange:f=>d({...c,practitionerId:f,teamIds:c.teamIds?.filter(x=>x!==f)}),options:r.staff}),(0,Pt.jsx)(VisitTeam,{lead:c.practitionerId,value:c.teamIds,change:teamIds=>d({...c,teamIds})})');
swap('ce(t,a.practitionerId)]}),s&&(0,Pt.jsx)','[a.practitionerId,...(a.teamIds??[])].map(uid=>ce(t,uid)).join(" · ")]}),s&&(0,Pt.jsx)');
swap('practitionerId:t.practitionerId,start:t.start','practitionerId:t.practitionerId,teamIds:t.teamIds,start:t.start');
swap('M("practitionerId",$),options:u.staff,disabled:!P})','M("practitionerId",$),options:u.staff,disabled:!P}),P&&(p.kind==="domicile"||p.kind==="visite"||t?.home||p.teamIds?.length>0)&&(0,Qa.jsx)(VisitTeam,{lead:p.practitionerId,value:p.teamIds,change:ids=>M("teamIds",ids)})');
swap('appointmentId:y?.id,vetId:y&&','appointmentId:y?.id,teamIds:y?.teamIds,vetId:y&&');
swap('...y?.home?{reason:', '...y?.home?{context:"domicile",reason:');
swap('h("seenById",$||void 0),options:g','e({...a,seenById:$||void 0,teamIds:a.teamIds?.filter(id=>id!==$)}),options:g');
swap(String.raw`(0,Ze.jsx)(Q,{label:"V\xE9t\xE9rinaire responsable",required:!0,value:a.vetId`,String.raw`a.context==="domicile"&&(0,Ze.jsx)(VisitTeam,{lead:a.seenById??a.vetId,value:a.teamIds,change:ids=>h("teamIds",ids)}),(0,Ze.jsx)(Q,{label:"V\xE9t\xE9rinaire responsable",required:!0,value:a.vetId`);
swap('ce(e,nc(r)),", saisie par "', 'ce(e,nc(r)),r.teamIds?.length?" avec "+r.teamIds.map(id=>ce(e,id)).join(", "):"",", saisie par "');
swap('n=i+e.durationMin*6e4,s=[];for(let r of a.appointments)', 'n=i+e.durationMin*6e4,s=[],crew=new Set([e.practitionerId,...(e.teamIds??[])]);for(let r of a.appointments)');
swap('r.practitionerId===e.practitionerId?s.push','[r.practitionerId,...(r.teamIds??[])].some(id=>crew.has(id))?s.push');
swap('r.userId===e.practitionerId&&nI','crew.has(r.userId)&&nI');
swap('for(let r of kCe(a,e.practitionerId,i,n))','for(let person of crew)for(let r of kCe(a,person,i,n))');
for(const [input,draft] of [["t","s"],["i","r"]]){
 const key="zCe("+input+");";
 swap(key,key+input+"=((x,db)=>{if(!x.teamIds)return x;const ids=[...new Set(x.teamIds)].filter(id=>id!==x.practitionerId);if(!ids.every(id=>db.users.some(u=>u.id===id&&u.active)))q('Intervenant indisponible.');return {...x,teamIds:ids}})("+input+","+draft+");");
}
swap('ss.practitionerId===i?.id)&&(!b.practitioner||ss.practitionerId===b.practitioner)','ss.practitionerId===i?.id||ss.teamIds?.includes(i?.id??""))&&(!b.practitioner||ss.practitionerId===b.practitioner||ss.teamIds?.includes(b.practitioner))');
swap('..._.map(N=>N.practitionerId),...t.filter','..._.flatMap(N=>[N.practitionerId,...(N.teamIds??[])]),...t.filter');
swap('R=>R.practitionerId===N&&R.status','R=>(R.practitionerId===N||R.teamIds?.includes(N))&&R.status');
swap('===I&&w(R.practitionerId)),S=t.filter','===I&&(w(R.practitionerId)||R.teamIds?.some(w))),S=t.filter');
swap(String.raw`m\xEAme si le v\xE9t\xE9rinaire a d\xE9j\xE0 un rendez-vous sur ce cr\xE9neau.`,'même si un membre de l’équipe a déjà un rendez-vous sur ce créneau.');
swap('t:"Visite",h:"Rapport de visite",go:()=>P("visit")','t:"Suivi du troupeau",h:"Bilan et actes reportés",go:()=>o("care")');
swap('className:"text-xl",children:j.e}', 'className:"text-xl",children:(0,He.jsx)(FarmIcon,{label:j.t})}');
swap('className:"text-2xl",children:m.e}', 'className:"text-xl",children:(0,Vc.jsx)(FarmIcon,{label:m.t})}');
const issueSource=read("src/lib/services/invoicesService.ts");
const issueLogic=compile(issueSource.slice(issueSource.indexOf("function issueHerdStock"),issueSource.indexOf("export const validateInvoice:")))
 .replaceAll("drawClinical(","GL(").replaceAll("pickLotsFEFO(","Mu(").replaceAll("applyMovement(","ds(").replaceAll("today(","Nt(").replaceAll("must(","W(").replaceAll("fail(","q(");
swap("function Bu(a,e,t){",issueLogic+"function Bu(a,e,t){");
swap('n.status="validee",n.validatedById=e.user.id,n.validatedAt=e.now,ne(i,e,{module:"Facturation"','issueHerdStock(i,e,n),n.status="validee",n.validatedById=e.user.id,n.validatedAt=e.now,ne(i,e,{module:"Facturation"');
swap('s.correctionReason=i,n.consultations.forEach','s.correctionReason=i,s.herdRoundId&&(n.careCases??[]).forEach(c=>{if(c.invoiceId===s.id)c.invoiceId=void 0}),n.consultations.forEach');
swap('i.kind!=="facture"&&q("Seul un document de vente','i.herdRoundId&&q("Conservez une facture unique pour ce bilan."),i.kind!=="facture"&&q("Seul un document de vente');
swap('!b.pairId&&b.lines.some','!b.herdRoundId&&!b.pairId&&b.lines.some');
const agendaSource=read("src/lib/agendaReminders.ts");
const herdAgenda=compile(agendaSource.slice(agendaSource.indexOf("function herdReminders"),agendaSource.indexOf("const fr =")));
swap('function P6(a,e,t,i){let n=[]',herdAgenda+'function P6(a,e,t,i){let n=herdReminders(a,e,t,i)');
swap('Zm={anniversaire:', 'Zm={'+agendaSource.match(/troupeau: \{ label: [^\n]+/)[0]+'anniversaire:');
swap('b==="prophylaxie"?"prophylaxie":"vaccin(s)"','b==="prophylaxie"?"prophylaxie":b==="troupeau"?"suivi":"vaccin(s)"');
swap("Rappels : anniversaires, prophylaxie, vaccins","Rappels : anniversaires, prophylaxie, vaccins, troupeaux",2);
swap('s=ht(),[r,o]=(0,Ob.useState)("general")','s=ht(),follow=ja("suivi"),initial=e.careCases?.find(c=>c.farmId===a&&c.id===follow)?.id??null,[r,o]=(0,Ob.useState)(initial?"care":"general")');
swap('[b,h]=(0,Ob.useState)(null),[v,x]', '[b,h]=(0,Ob.useState)(initial),[v,x]');
swap('qv,{id:b.id}),children:"Valider"','qv,{id:b.id}),children:b.herdRoundId&&(b.herdUsage?.length||b.lines.some(l=>l.productId))?"Valider et déduire du stock":"Valider"');
swap('P6(a,Ua[0],Ua[1],n):[],[S,ya,a,Ua,n]', 'P6(a,Ua[0],Ua[1],n).filter(item=>item.kind!=="troupeau"||s("exploitations","read")):[],[S,ya,a,Ua,n,s]');
swap('P6(a,n,se(n,30),n).map','P6(a,n,se(n,30),n).filter(item=>item.kind!=="troupeau"||s("exploitations","read")).map');
swap('for(let x of P6(t,s,o,n))h.push','for(let x of P6(t,s,o,n))if(x.kind!=="troupeau"||bc(i?.roleId,"exploitations","read"))h.push');
swap('Rappels (anniversaires, prophylaxie, vaccins)','Rappels (anniversaires, prophylaxie, vaccins, troupeaux)',html.split('Rappels (anniversaires, prophylaxie, vaccins)').length-1);
swap('let u=UL(a,t,e.establishmentId),m=u.find','let u=UL(a,t,e.establishmentId).filter(c=>a.lots.some(l=>l.id===c.lotId&&l.productId===t&&l.establishmentId===e.establishmentId&&l.status==="disponible"&&l.expiryDate>=Nt(e))),m=u.find');
swap('j3(t.lines),eM(e,t.lines),Kke(i,t.lines,n.id)','n.herdUsage?.length&&q("Annulez le brouillon et reprenez la facturation depuis le bilan pour corriger les doses."),j3(t.lines),eM(e,t.lines),Kke(i,t.lines,n.id)');
swap('!v&&y&&P&&(0,ha.jsx)(A,{size:"sm",variant:"outline",onClick:r.openModal','!v&&y&&P&&!b.herdUsage?.length&&(0,ha.jsx)(A,{size:"sm",variant:"outline",onClick:r.openModal');
const usagePanel=part("components/billing/InvoiceDetail.tsx","{!!inv.herdUsage?.length","{inv.status === \"ancien\" && (");
const dosePanel=compile("function DosePanel({inv,draft}){return <div>"+usagePanel+"</div>}",true).replaceAll("jsx_runtime_1","ha");
swap('b.status==="ancien"&&(0,ha.jsxs)("p",{className:"rounded-2xl border border-blue-light-200','b.herdUsage?.length>0&&(0,ha.jsx)(('+dosePanel.slice(dosePanel.indexOf("function DosePanel"))+'),{inv:b,draft:y}),b.status==="ancien"&&(0,ha.jsxs)("p",{className:"rounded-2xl border border-blue-light-200');
swap('s=UL(a,e.id,t),r=s.reduce','s=UL(a,e.id,t),r=s.filter(c=>(!c.useBy||c.useBy>=i)&&a.lots.some(l=>l.id===c.lotId&&l.status==="disponible"&&l.expiryDate>=i&&l.establishmentId===t&&l.productId===e.id)).reduce');
swap('let p=u/30,f=p>0?l/p:1/0','for(const inv of a.invoices??[])if(inv.herdRoundId&&inv.establishmentId===t&&inv.validatedAt&&inv.validatedAt.slice(0,10)>=d)for(const usage of inv.herdUsage??[])if(usage.productId===e.id&&usage.draws?.length)u+=usage.qty;let p=u/30,f=p>0?l/p:1/0');
const duties=compile(part("lib/permissions.ts","export const dutyLabels","export type ModuleId").replaceAll("export ",""));
swap("function S1e(a,e){",duties+"function S1e(a,e,db,userId){if(db&&userId&&dutyAllows(db,userId,a,e))return null;");
swap('S1e(K.user.roleId,te)','S1e(K.user.roleId,te,J,K.user.id)');
const delegateChange=compile('function applyDuty(d,ctx,input){'+part('lib/services/adminService.ts','if(input.delegation){','if (input.module === "encaissement"')+'}').replaceAll("audit(","ne(").replaceAll("must(","W(").replaceAll("fail(","q(");
swap('sY=(a,e,t)=>X(a,i=>{','sY=(a,e,t)=>X(a,i=>{'+delegateChange);
swap('if(t.module==="encaissement"&&t.hideFigures)','if(t.delegation)return applyDuty(i,e,t);if(t.module==="encaissement"&&t.hideFigures)');
swap('n.roleId=t.roleId,t.title?.trim()', 'n.roleId!==t.roleId&&i.settings.internalDuties&&delete i.settings.internalDuties[n.id],n.roleId=t.roleId,t.title?.trim()');
const delegatePanel=compile(part('components/admin/RolesPage.tsx','function DelegationPanel','export default function RolesPage'),true).replaceAll('jsx_runtime_1','yn').replaceAll('useDemo()','B()').replaceAll('setRolePermission','sY');
swap('function moe(){let{db:a,run:e,user:t}',delegatePanel.slice(delegatePanel.indexOf("function DelegationPanel"))+'function moe(){let{db:a,run:e,user:t}');
swap('children:[i&&b!=="dg"&&(0,yn.jsx)(A,','children:[i&&(0,yn.jsx)(DelegationPanel,{role:b}),i&&b!=="dg"&&(0,yn.jsx)(A,');
swap("WM(e.user.roleId)||q(\"Seul le DG modifie l'organigramme.\"),t.title.trim()", 'WM(e.user.roleId)||hasDuty(i,e.user,"positions")||q("Modification réservée au DG ou à son délégué."),t.title.trim()');
swap('WM(e.user.roleId)||q("Seul le DG valide ou archive une fiche de process.");let n=W((i.processes??[]).find(s=>s.id===t.id))','let n=W((i.processes??[]).find(s=>s.id===t.id));WM(e.user.roleId)||hasDuty(i,e.user,"processes")&&n.scope==="interne"&&["valide","archive"].includes(t.status)||q("Validation réservée au DG ou à son délégué pour les procédures internes.")');
swap(String.raw`f1(e.user.roleId)||q("Seul le DG valide les cong\xE9s et permissions.");let n=W((i.leaves??[]).find(s=>s.id===t.id))`,'let n=W((i.leaves??[]).find(s=>s.id===t.id));mayDecideLeave(i,e.user,n.userId)||q("Décision réservée au DG ou à un délégué non concerné.")');
swap('r.assignedById!==e.user.id&&e.user.roleId!=="dg"&&q(', 'r.assignedById!==e.user.id&&e.user.roleId!=="dg"&&!(r.assigneeId!==e.user.id&&hasDuty(s,e.user,"tasks"))&&q(');
swap('function Wpe(){let{db:a,user:e,today:t}=B(),i=e?.roleId==="dg"', 'function Wpe(){let{db:a,user:e,today:t}=B(),i=e?.roleId==="dg"||hasDuty(a,e,"positions")');
swap('function Gpe({value:a,onClose:e}){let{db:t,run:i}=B()', 'function Gpe({value:a,onClose:e}){let{db:t,run:i,user:viewer}=B()');
swap('n.id&&(0,Tn.jsx)(A,{variant:"outline",className:"me-auto text-error-600"', 'n.id&&viewer?.roleId==="dg"&&(0,Tn.jsx)(A,{variant:"outline",className:"me-auto text-error-600"');
for(const op of ["===","!=="])swap('d&&c.status'+op+'"valide"&&(0,Hl.jsx)(A,','(d||c.scope==="interne"&&hasDuty(e,i,"processes"))&&c.status'+op+'"valide"&&(0,Hl.jsx)(A,');
swap('y=[...a.leaves??[]].filter(N=>h||N.userId===t?.id)','y=[...a.leaves??[]].filter(N=>mayDecideLeave(a,t,N.userId)||N.userId===t?.id)');
swap('h&&N.status==="en_attente"&&(0,at.jsx)(A,','mayDecideLeave(a,t,N.userId)&&N.status==="en_attente"&&(0,at.jsx)(A,',2);
swap('valider par vous":"vos demandes"','valider par vous":"demandes visibles"');
swap('a.assignedById===n?.id||n?.roleId==="dg"','a.assignedById===n?.id||n?.roleId==="dg"||a.assigneeId!==n?.id&&hasDuty(t,n,"tasks")');
swap('b.assignedById===t?.id||t?.roleId==="dg"','b.assignedById===t?.id||t?.roleId==="dg"||b.assigneeId!==t?.id&&hasDuty(a,t,"tasks")');
const toolsSource=read("src/components/common/WorkTools.tsx");
const work=compile(toolsSource.slice(toolsSource.indexOf("export function PersonalActions")).replaceAll("export function","function"),true)
.replaceAll("jsx_runtime_1","Vc").replaceAll("useDemo()","B()").replaceAll(/\buseState\(/g,"kqe.useState(")
.replaceAll("useTranslations(","Ju(").replaceAll("NAV_GROUPS","$1").replaceAll("canOpenPath(","ru(")
.replaceAll(/\bLink\b/g,"le").replaceAll(/\bComponentCard\b/g,"ae").replaceAll(/\bButton\b/g,"A").replaceAll(/\bAppModal\b/g,"pe")
.replaceAll("currentHeadcount(","id(").replaceAll("herdGroups(","H7(").replaceAll("assignTeamTask,","ane,").replaceAll("completeTeamTask,","ine,").replaceAll("updateInvoiceDraft,","UK,")
 .replaceAll("patientProfile(","sC(").replaceAll("tariffPrice(","e1(").replaceAll("updatePatient,","uM,").replaceAll("invoiceBalance(","na(").replaceAll("invoicePaid(","Cg(").replaceAll("defaultWhy(","IAe(")
 .replaceAll("ownInvoice(","pA(").replaceAll("baseRole(","ut(").replaceAll("CreditNoteModal,","tqe,").replaceAll("DocumentEditorModal,","jb,")
 .replaceAll("setActs,","V$e,").replaceAll("uid(","G(").replaceAll("cancelInvoice,","GK,").replaceAll("validateInvoice,","qv,");
const fullLinks=compile(part("lib/services/invoicesService.ts","export function recordChoices","export const updateInvoiceDraft").replaceAll("export function","function")).replaceAll("audit(","ne(").replaceAll("must(","W(").replaceAll("fail(","q(").replaceAll(/\bcan\(/g,"bc(");
const oldQuick=html.slice(html.indexOf("function P6e(){"),html.indexOf("et();oe();ie();Ig();Ot();ye();var lS=",html.indexOf("function P6e(){")));
if(oldQuick.length>1400)throw Error("quick");
swap(oldQuick,work.slice(work.indexOf("function PersonalActions"))+fullLinks+'function P6e(){return(0,fn.jsx)(PersonalActions,{defaults:zet})}');
swap('const h = W(herdGroups(farm).find','const h = W(H7(farm).find');
swap('UK=(a,e,t)=>X(a,i=>{let n=W(i.invoices.find(s=>s.id===t.id));return','UK=(a,e,t)=>X(a,i=>{let n=W(i.invoices.find(s=>s.id===t.id));if("attach" in t)return attachRecords(i,e,n,t.attach);return');
swap('s.herdRoundId&&(n.careCases??[]).forEach','n.prescriptions.forEach(rx=>{if(rx.billedInvoiceId===s.id)rx.billedInvoiceId=void 0}),(n.careCases??[]).forEach');
swap('i.herdRoundId&&q("Conservez','i.linkedRecords?.length&&q("Facture liée à des dossiers."),i.herdRoundId&&q("Conservez');
swap('!b.herdRoundId&&!b.pairId','!b.linkedRecords?.length&&!b.herdRoundId&&!b.pairId');
for(const [rt,obj,kind] of [["xt","g","patient"],["Ht","o","client"],["He","I","farm"],["ha","b","invoice"]]){
 const key='children:[(0,'+rt+'.jsx)(ge,{pageTitle:'+(rt==="ha"?'\u0060${tg(b)}':obj+'.name');
 swap(key,'children:[(0,'+rt+'.jsx)('+(rt==="ha"?'InvoiceRecords,{inv:b}':'RecordActions,{name:'+obj+'.name,recordKey:"'+kind+':"+'+obj+'.id}')+'),'+key.slice(10));
}
swap('s=ht(),follow=ja("suivi")','s=ht(),[focusHerd,focusSpecies]=(0,Ob.useState)(""),follow=ja("suivi")');
swap('N.herd.map(j=>(0,He.jsxs)("li",{className:"rounded-xl border border-orange','N.herd.map(j=>(0,He.jsxs)("li",{role:"button",tabIndex:0,onClick:()=>focusSpecies(j.species),onKeyDown:e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();focusSpecies(j.species)}},className:"cursor-pointer rounded-xl border border-orange');
swap('children:(0,He.jsxs)("ul",{className:"grid grid-cols-2 gap-3 sm:grid-cols-4",children:[N.herd.map','children:[focusHerd&&(0,He.jsx)(HerdEditor,{farm:I,species:focusHerd},focusHerd),(0,He.jsxs)("ul",{className:"grid grid-cols-2 gap-3 sm:grid-cols-4",children:[N.herd.map');
const hEnd=html.indexOf('farmdetail-contacts-localisation-et-acces');
const hs=html.lastIndexOf(']})})',hEnd);
if(hEnd-hs>100)throw Error('herd close');
html=html.slice(0,hs)+']})]})'+html.slice(hs+5);
swap('children:[(0,Vt.jsx)("div",{className:"grid grid-cols-2 gap-2 sm:grid-cols-5","data-testid":"herd-figures"','children:[(0,Vt.jsx)(HerdEditor,{farm:a,species:N.species}),(0,Vt.jsx)("div",{className:"grid grid-cols-2 gap-2 sm:grid-cols-5","data-testid":"herd-figures"');
swap('["Femelles reproductrices",String(M)]','["Reproductrices identifiées",String(M)]');
swap('children:[j.title," ",(0,He.jsxs)("span",{className:"text-theme-xs font-normal text-gray-500"','children:[j.title,j.groupLabel&&" · "+j.groupLabel," ",(0,He.jsxs)("span",{className:"text-theme-xs font-normal text-gray-500"');
swap('r=sl(),[o,l]=(0,qme.useState)("")','r=sl(),[recipient,choose]=(0,qme.useState)(""),[o,l]=(0,qme.useState)("")');
swap('label:"Exploitation (facultatif)",value:o,onChange:l,','label:"Exploitation (facultatif)",value:o,onChange:x=>{l(x);choose("")},');
swap('m=u?.managerPhone?Nr(void 0,u.managerPhone):"",p=','m=u?.managerPhone?Nr(void 0,u.managerPhone):"",p=(recipient?recipient+" · ":"")+');
swap('children:[s("exploitations","update")&&(0,Uc.jsx)(A,{size:"sm",disabled:t,onClick:()=>n(LY,{...a(),title:c,','children:[u&&(0,Uc.jsx)(GroupTarget,{farm:u,value:recipient,change:choose}),s("exploitations","update")&&(0,Uc.jsx)(A,{size:"sm",disabled:t||!!u&&!recipient.trim(),onClick:()=>n(LY,{...a(),title:c,groupLabel:recipient.trim()||void 0,');
swap('...n.map(I=>I.name),...s.map(I=>I.subject)','...n.map(I=>I.name),...groupOptions(a),...(e.farmRations??[]).filter(r=>r.farmId===a.id&&r.groupLabel).map(r=>r.groupLabel),...s.map(I=>I.subject)');
swap('children:[u&&!y7(a)&&(0,nn.jsxs)','children:[(0,nn.jsx)(MealFields,{sp:t?.species,value:n,change:s}),u&&!y7(a)&&(0,nn.jsxs)');
for(const [i,k] of ["_Me","wMe","NMe"].entries())swap('options:'+k+',value:n.', 'options:speciesHabits(t?.species)?.['+i+']??'+k+',value:n.');
swap('function b2(a){if(!IMe(a))return[];let e=[];', 'function b2(a){if(!IMe(a))return[];let e=[];for(const m of a.meals??[])if(m.food||m.amount||m.frequency)e.push([m.food,m.amount,m.frequency].filter(Boolean).join(" · "));if(a.waterIntake)e.push("Eau · "+a.waterIntake);');
swap('h(C)&&(!x||Se(`${C.name} ${C.code} ${C.description}', 'h(C)&&(!x||productMatches(C,c,k(C))||Se(`${C.name} ${C.code} ${C.description}');
swap('function dhe(){let{db:a,run:e,establishment:t,today:i}=B(),','function dhe(){let{db:a,run:e,establishment:t,today:i}=B(),[lookup,search]=kqe.useState(""),');
swap('m.length===0?(0,Et.jsx)(yi,{title:"Aucun produit suivi','(0,Et.jsx)(ProductFilter,{value:lookup,change:search}),m.length>0&&!m.some(r=>productMatches(r.p,lookup))&&(0,Et.jsx)("p",{children:"Aucun résultat"}),m.length===0?(0,Et.jsx)(yi,{title:"Aucun produit suivi');
const clinic='m.map(f=>{let g=f.inOpen+f.fullUnits*f.cu.perStockUnit,b=f.cu.unit;return(0,Et.jsxs)("section",{className:"rounded-3xl border border-gray-200/70 bg-white p-4 shadow-cliva sm:p-5 dark:border-gray-800 dark:bg-white/3",children:[';
swap(clinic,clinic.replace("m.map","m.filter(r=>productMatches(r.p,lookup)).map").replace('"section"','"details"')+'(0,Et.jsxs)("summary",{className:"cursor-pointer font-medium",children:[f.p.name," · ",Lc(f.available)," ",b," · ",f.status]}),');
swap('let{db:s,today:r}=B(),o=[...new Set([...a.lines.map','let{db:s,today:r}=B(),[lookup,search]=kqe.useState(""),o=[...new Set([...a.lines.map');
swap('children:o.map(l=>{let c=s.products.find(f=>f.id===l),d=a.lines.filter','children:[(0,rt.jsx)("li",{children:(0,rt.jsx)(ProductFilter,{value:lookup,change:search})}),o.map(l=>{let c=s.products.find(f=>f.id===l);if(!productMatches(c,lookup))return null;let d=a.lines.filter');
swap('return(0,rt.jsxs)("li",{className:"flex flex-wrap items-center justify-between gap-3 py-3",children:[','return(0,rt.jsx)("li",{className:"py-3",children:(0,rt.jsxs)("details",{children:[(0,rt.jsxs)("summary",{className:"cursor-pointer font-medium",children:[c?.name," · ",u," ",c?.stockUnit,p?" · À compléter":""]}),(0,rt.jsxs)("div",{className:"flex flex-wrap items-center justify-between gap-3 py-3",children:[');
swap('Retour / perte"})]})]},l)})}):(0,rt.jsxs)','Retour / perte"})]})]})]})},l)})]}):(0,rt.jsxs)');
swap("currentHeadcount(farm, lot.id)","id(farm, lot.id)");
swap('(0,Jt.jsx)(V,{label:"Principe actif / DCI",value:c.activeIngredient','(0,Jt.jsx)(he,{label:"Utilités et indications",value:c.indications??"",onChange:x=>b("indications",x),rows:2,className:"sm:col-span-3"}),(0,Jt.jsx)(V,{label:"Principe actif / DCI",value:c.activeIngredient');
swap('groupLabel:recipient.trim()||void 0,farmId:o','recipient:u?groupIdentity(u,recipient):void 0,groupLabel:recipient.trim()||void 0,farmId:o');
swap('c=n.find(I=>I.name===o),[d,u]=(0,Ud.useState)','recipient=groupIdentity(a,o),c=n.find(I=>I.id===recipient?.lotId||I.name===o),[d,u]=(0,Ud.useState)');
swap('farmId:a.id,lotId:c?.id,subject:o,species:c?.species??""','farmId:a.id,lotId:c?.id,subject:o,recipient,species:recipient?.species??c?.species??""');
const feedHeading='children:[(0,Re.jsxs)("div",{className:"flex flex-wrap items-end gap-2",children:[(0,Re.jsxs)("label",{className:"block w-56"';
swap(feedHeading,'children:[(0,Re.jsx)(GroupRations,{farm:a,subject:o}),'+feedHeading.slice(10));
swap('children:"Lot ou animal suivi"','children:"Groupe, lot ou animal suivi"');
swap('${g.title}\n${g.summary}', '${g.title}${g.groupLabel?" · "+g.groupLabel:""}\n${g.summary}');
swap('children:g.title}),(0,cr.jsxs)("p",{className:"text-theme-xs text-gray-500",children:[g.kind===','children:g.title+(g.groupLabel?" · "+g.groupLabel:"")}),(0,cr.jsxs)("p",{className:"text-theme-xs text-gray-500",children:[g.kind===');
swap('a.description&&(0,_i.jsx)("p",{className:"text-theme-sm text-gray-600 dark:text-gray-400",children:a.description','a.recordKey&&(0,_i.jsx)(RecordJump,{value:a.recordKey}),a.description&&(0,_i.jsx)("p",{className:"text-theme-sm text-gray-600 dark:text-gray-400",children:a.description');
swap('e.products.filter(y=>h(y.name,y.code)).slice(0,4)','e.products.filter(y=>!y.deleted&&(h(y.name,y.code)||productMatches(y,s))).slice(0,4)');
swap('Te.length>=2?Fe.filter(ve=>`${ve.name}', 'Te.length>=2?Fe.filter(ve=>productMatches(ve,Te)||`${ve.name}');
const teamCode=read("src/lib/services/teamTasksService.ts");
const taskCode=compile(teamCode.slice(teamCode.indexOf("export const assignTeamTask")).replaceAll("export const ","const "))
 .replaceAll("const assignTeamTask =","ane =").replaceAll("const completeTeamTask =","ine =").replaceAll("const reviewTeamTask =","PF =")
 .replaceAll(/\bproduce\(/g,"X(").replaceAll(/\buid\(/g,"G(").replaceAll(/\bfail\(/g,"q(").replaceAll(/\bmust\(/g,"W(").replaceAll("isHttpUrl(","Eu(").replaceAll(/\bnotify\(/g,"Ra(").replaceAll(/\baudit\(/g,"ne(");
const oldTasks=html.slice(html.indexOf('ane=(a,e,t)=>X(a,i=>{t.title.trim()'),html.indexOf('});var pne={};ea(pne,{REQUEST_KIND_EMOJI:'));
if(!oldTasks||oldTasks.length>5000)throw Error("tasks");
swap(oldTasks,taskCode);
swap('tC=(a,e,{id:t,status:i,result:n})=>X(a,s=>{let r=W(s.tasks.find(o=>o.id===t));return','tC=(a,e,{id:t,status:i,result:n})=>i==="termine"&&a.tasks.some(x=>x.id===t&&x.assignedById)?ine(a,e,{id:t,note:n??""}):X(a,s=>{let r=W(s.tasks.find(o=>o.id===t));if(r.assignedById&&(r.status==="termine"||r.assigneeId!==e.user.id))q("Utilisez le suivi des tâches d’équipe.");return');
const personal=compile(part("lib/agendaReminders.ts","export function personalReminders","export const remindersOn").replace("export function","function")).replaceAll("agendaReminders(","P6(");
swap("function P6(a,e,t,i){",personal+"function P6(a,e,t,i){");
swap('Zm={troupeau:', 'Zm={'+agendaSource.match(/tache: \{ label: [^\n]+/)[0]+'troupeau:');
swap('ya=s("patients","read")||s("exploitations","read"),el=', 'ya=!!i||s("patients","read")||s("exploitations","read"),el=');
for(const dates of ["Ua[0],Ua[1]","n,se(n,30)"])swap('P6(a,'+dates+',n).filter(item=>item.kind!=="troupeau"||s("exploitations","read"))','personalReminders(a,'+dates+',n,i?.id,s("patients","read"),s("exploitations","read"))');
swap('[S,ya,a,Ua,n,s]),yu=', '[S,ya,a,Ua,n,s,i?.id]),yu=');
swap('"Rappels : anniversaires, prophylaxie, vaccins, troupeaux"]','"Rappels et tâches personnelles"]');
swap('b==="troupeau"?"suivi":"vaccin(s)"','b==="tache"?"tâche(s)":b==="troupeau"?"suivi":"vaccin(s)"');
swap('onClick:()=>n.push(a.path),children:"Ouvrir la fiche"', 'onClick:()=>n.push(a.path),children:a.kind==="tache"?"Ouvrir la tâche":"Ouvrir la fiche"');
swap(':(0,sd.jsx)("p",{className:"text-sm text-gray-500",children:"Aucun client rattach',':a.kind==="tache"?null:(0,sd.jsx)("p",{className:"text-sm text-gray-500",children:"Aucun client rattach');
swap('g=a.review?.status==="a_verifier"&&(a.assignedById', 'g=a.assigneeId!==n?.id&&a.review?.status==="a_verifier"&&(a.assignedById');
swap('function rme(){let{db:a,run:e,user:t,today:i}=B(),','function rme(){let{db:a,run:e,user:t,today:i}=B(),focusId=ja("tache"),[dismissed,dismiss]=_2.useState(""),');
swap('d=a.users.filter(b=>b.active&&b.roleId!=="confrere"),u=a.tasks.filter','d=a.users.filter(b=>b.active&&b.roleId!=="confrere"&&b.roleId!=="editeur"),u=a.tasks.filter');
swap('||!!b.assignedById),m=u.filter(b=>b.assigneeId','||!!b.assignedById),focused=focusId&&focusId!==dismissed?u.find(b=>b.id===focusId&&(b.assigneeId===t?.id||b.assignedById===t?.id||t?.roleId==="dg"||hasDuty(a,t,"tasks"))):void 0,m=u.filter(b=>b.assigneeId');
swap('p=u.filter(b=>b.review?.status==="a_verifier"', 'p=u.filter(b=>b.assigneeId!==t?.id&&b.review?.status==="a_verifier"');
swap('(0,_i.jsxs)("div",{className:"space-y-4 md:space-y-6",children:[(0,_i.jsx)(ge,','(0,_i.jsxs)("div",{className:"space-y-4 md:space-y-6",children:[focused&&(0,_i.jsxs)("section",{className:"cr-panel",children:[(0,_i.jsxs)("div",{className:"cr-line",children:[(0,_i.jsx)("strong",{children:"Tâche sélectionnée"}),(0,_i.jsx)("button",{className:"underline",onClick:()=>dismiss(focused.id),children:"Fermer"})]}),(0,_i.jsx)("ul",{children:(0,_i.jsx)(fJe,{t:focused,mine:focused.assigneeId===t?.id},focused.id)})]}),(0,_i.jsx)(ge,');
swap('n==="verifier"?p:f).map(b=>(0,_i.jsx)(fJe','n==="verifier"?p:f).filter(x=>x.id!==focused?.id).map(b=>(0,_i.jsx)(fJe');
swap(',(n==="miennes"?m:n==="verifier"?p:f).length===0',',!focused&&(n==="miennes"?m:n==="verifier"?p:f).length===0');
const folded=html.slice(html.indexOf('let c=o??a,[d,u]=(0,IB.useState)'),html.indexOf('p=!r||d;return(0,dm.jsxs)'));
swap(folded,'let [d,u]=(0,IB.useState)(false),m=()=>u(v=>!v),');
swap('title:"Patient et prise en charge",children:', 'title:"Patient et prise en charge",collapsible:"closed",children:');
swap('title:"Actes facturables",desc:', 'title:"Actes facturables",collapsible:"closed",desc:');
const serviceAliases=code=>compile(code).replaceAll(/\buid\(/g,"G(").replaceAll(/\bfail\(/g,"q(").replaceAll(/\bmust\(/g,"W(").replaceAll(/\baudit\(/g,"ne(").replaceAll("nextCode(","mt(").replaceAll(/\bcan\(/g,"bc(");
const companion=serviceAliases(part("lib/services/consultationsService.ts","function createCompanions","export const createConsultation"));
swap('function Gke(a){',companion+'function Gke(a){');
const insertGroup=html.indexOf('),t.administered?.length',html.indexOf('o=G("con"),l=mt'));
if(insertGroup<0)throw Error('group');
html=html.slice(0,insertGroup+1)+',createCompanions(i,e,i.consultations[0],t.groupIds)'+html.slice(insertGroup+1);
const maternal=part("lib/services/patientsService.ts",'if ("motherId" in rest','Object.assign(p, rest)');
swap('return Object.assign(s,o),oCe(s)','(function(d,p,rest){'+serviceAliases(maternal)+'})(n,s,o);return Object.assign(s,o),oCe(s)');
swap('clientId:$,patientId:""}),options:m.clients,disabled:t','clientId:$,patientId:"",groupIds:[]}),options:m.clients,disabled:t');
swap('onChange:$=>h("patientId",$),options:m.patientsOf(a.clientId)','onChange:$=>e({...a,patientId:$,groupIds:[]}),options:m.patientsOf(a.clientId)');
swap('(0,Ze.jsx)(Q,{label:"Cadre",value:a.context','!o&&k&&(0,Ze.jsx)(GroupVisit,{patient:k,ids:a.groupIds??[],change:x=>h("groupIds",x)},k.id),(0,Ze.jsx)(Q,{label:"Cadre",value:a.context');
const dental=part('lib/consultationExam.ts','{key:"dentaire"','  {\n    key: "dermato"');
swap('var RO=[{key:"dermato"', 'var RO=['+dental+'{key:"dermato"');
swap('children:H.fields.map(U=>(0,Ze.jsxs)','children:oralFields(H.fields,H.key,k?.nacKind||k?.species).map(U=>(0,Ze.jsxs)');
swap('P=($,H,U)=>h("examRequests",[...y,{id:G("exr"),key:U,label:$,type:H,requestedAt:Lt(),status:"demande"}])','P=($,H,U)=>{const id=G("exr"),act=examAct(l,a,id,$);e({...a,examRequests:[...y,{id,key:U,label:$,type:H,requestedAt:Lt(),status:"demande"}],acts:i||!act?a.acts:[...a.acts,act]})}');
swap('h("examRequests",y.filter((U,j)=>j!==H))','e({...a,examRequests:y.filter((U,j)=>j!==H),acts:i?a.acts:a.acts.filter(act=>act.id!==$.id)})');
swap(String.raw`(0,Ze.jsx)(he,{label:"R\xE9sultat (si disponible)"`,'(0,Ze.jsx)(ue,{label:"Montant facturé (FCFA) · 0 si inclus",min:0,disabled:i,value:a.acts.find(act=>act.id===$.id)?.unitPrice??0,onChange:x=>e({...a,acts:[...a.acts.filter(act=>act.id!==$.id),...(x>0?[{...(examAct(l,a,$.id,$.label)??{id:$.id,label:$.label,qty:1}),unitPrice:x}]:[])]})}),(0,Ze.jsx)(he,{label:"Résultat (si disponible)"');
swap('children:[a.lines.map((o,l)=>{let c=n.products.find','children:[(0,Wi.jsx)(Q,{label:"Ajouter un produit de la pharmacie de la clinique",value:"",allowEmpty:true,placeholder:"Sélectionner un ou plusieurs produits successivement",options:s.products,onChange:id=>{const p=n.products.find(x=>x.id===id);if(p)e({...a,lines:[...a.lines,{...G6,productId:id,form:p.form??"",route:p.routes?.join(", ")??""}]})}}),a.lines.map((o,l)=>{let c=n.products.find');
swap(String.raw`a.lines.length?"Ajouter un m\xE9dicament de la clinique"`,'a.lines.length?"+ Autre produit de la pharmacie de la clinique"');
swap(String.raw`...G6,molecule:"",external:!0}]}),children:"Ajouter un m\xE9dicament \xE0 acheter en pharmacie"`,'...G6,molecule:"",external:!0}]}),children:"+ Achat externe (hors stock)"');
swap('name:r.pet,species:r.species,sex:r.sex','name:r.pet,setting:r.setting,species:r.species,sex:r.sex');
swap('species:t.patient.species,breed:t.patient.breed','species:t.patient.species,setting:t.patient.setting,breed:t.patient.breed');
swap(String.raw`(0,eo.jsx)(Q,{label:"Esp\xE8ce",value:r.species,onChange:m=>o({...r,species:m})`,'(0,eo.jsx)(PatientSetting,{species:r.species,value:r.setting,change:setting=>o({...r,setting})}),(0,eo.jsx)(Q,{label:"Espèce",value:r.species,onChange:m=>o({...r,setting:void 0,species:m})');
swap(String.raw`(0,_s.jsx)(Q,{label:"Esp\xE8ce",required:!0,value:o.species,onChange:x=>h("species",x)`,'(0,_s.jsx)(PatientSetting,{species:o.species,value:o.setting,change:setting=>l({...o,setting})}),(0,_s.jsx)(Q,{label:"Espèce",required:true,value:o.species,onChange:x=>l({...o,species:x,setting:void 0})');
html=html.replace(/qu\.includes\((\w+)\.species\)/g,'($1.setting?$1.setting==="rente":qu.includes($1.species))').replace(/!qu\.includes\((\w+)\.patients.find\((\w+)=>\2.id===(\w+)\)\?\.species\?\?""\)/g,'$1.patients.some(p=>p.id===$3&&(p.setting?p.setting==="compagnie":!qu.includes(p.species)))');
swap('context:yW(l.species)','context:l.setting??yW(l.species)');
swap('t.farmId?"rente":yW(n?.species)','t.farmId?"rente":n?.setting??yW(n?.species)');
swap('{key:"carnet",label:"Carnet de sant','...(s("facturation","read")||s("facturation","create")?[{key:"billing",label:"Factures et paiements"}]:[]),{key:"carnet",label:"Carnet de sant');
swap('l==="general"&&(0,xt.jsxs)("div",{className:"grid grid-cols-1 gap-4 lg:grid-cols-2','l==="billing"&&(0,xt.jsx)(PatientBills,{patient:g}),l==="general"&&(0,xt.jsx)(FamilyPanel,{patient:g},g.id),l==="general"&&(0,xt.jsxs)("div",{className:"grid grid-cols-1 gap-4 lg:grid-cols-2');
swap('u=e.invoices.filter(x=>x.clientId===o.id).sort','u=e.invoices.filter(x=>!x.removedAt&&x.clientId===o.id).sort');
swap('b.kind===a&&(n||pA(b,i?.id))','!b.removedAt&&b.kind===a&&(n||pA(b,i?.id))');
swap('kind:"invoice",value:x.status})}],emptyTitle:"Aucune facture"','kind:"invoice",value:x.status})},{key:"correction",header:"Actions",render:x=>(0,Ht.jsx)(BillActions,{inv:x})}],emptyTitle:"Aucune facture"');
swap('kind:"invoice",value:f.status})}],emptyTitle:a==="facture"','kind:"invoice",value:f.status})},...(a==="facture"?[{key:"correction",header:"Actions",render:f=>(0,Gr.jsx)(BillActions,{inv:f})}]:[])],emptyTitle:a==="facture"');
swap('GK=(a,e,{id:t,reason:i})','GK=(a,e,{id:t,reason:i,remove})');
const correction=serviceAliases(part("lib/services/invoicesService.ts",'if(!can(ctx.user.roleId,"facturation","create")','inv.lines = input.lines;'));
const deletion=serviceAliases(part("lib/services/invoicesService.ts",'if(remove){','inv.status = "annulee"'));
swap('Kke(i,t.lines,n.id),n.lines=t.lines','Kke(i,t.lines,n.id),(function(d,ctx,inv,input){'+correction+'})(i,e,n,t),n.lines=t.lines');
swap('Rd(n,e,s.date,"Annulation de facture"),s.status','Rd(n,e,s.date,"Annulation de facture"),(function(ctx,inv){'+deletion+'})(e,s),s.status');
swap('(0,Hn.jsx)(ge,{pageTitle:g.name,subtitle:', '(0,Hn.jsx)(Spotlight,{product:g}),(0,Hn.jsx)(ge,{pageTitle:g.name,subtitle:');
swap('(0,As.jsx)(ge,{pageTitle:"Tarifs des actes et forfaits"', '(0,As.jsx)(Spotlight,{}),(0,As.jsx)(ge,{pageTitle:"Tarifs des actes et forfaits"');
swap('lg:justify-between",children:[(0,yc.jsxs)("div",{className:"min-w-0",children:[','lg:justify-between",children:[(0,yc.jsxs)("div",{className:"min-w-0",children:[(0,yc.jsx)(StaffNotice,{}),');
const mailSource=read("src/lib/followupAction.ts");
const messages=compile(mailSource.slice(mailSource.indexOf("export function newsMessage")).replaceAll("export function","function")).replaceAll('newsMessage(','NAe(').replaceAll('defaultWhy(','IAe(').replaceAll('greetName(','tc(').replaceAll('list(','O_(').replaceAll('formatXOF(','O(').replaceAll('signatureOf(','Z0(');
swap(html.slice(html.indexOf("function NAe("),html.indexOf("wf();ye();var Gp=")),messages);

const cardBlock=html.slice(html.indexOf("fVe=({title:"),html.indexOf(",ae=fVe;"));
const foldConfig=part("components/common/ComponentCard.tsx","const printable=","  return (").replaceAll(/\btitle\b/g,"a").replaceAll(/\bcollapsible\b/g,"r").replaceAll(/\bopen\b/g,"d").replaceAll("const shown","const p");
swap(cardBlock,cardBlock.replace(",p=!r||d;return",";"+foldConfig+"return").replace("children:[r?","children:[fold?").replace("p&&(0,dm.jsx)(\"div\",{className:L(\"border-t","(p||printable)&&(0,dm.jsx)(\"div\",{className:L(!p&&'hidden print:block',\"border-t"));
swap('title:"Actes",children:[r.acts.map','title:"Actes",children:[e.invoices.filter(inv=>inv.id===r.invoiceId).map(inv=>(0,Ke.jsxs)("div",{className:"print:hidden",children:["Corriger les lignes sur la facture "+inv.code,(0,Ke.jsx)(BillActions,{inv})]},inv.id)),r.acts.map');
swap('title:"Actes",children:[e.invoices.filter','title:"Actes",children:[(0,Ke.jsx)(VisitActs,{visit:r}),e.invoices.filter');
const actGuard=serviceAliases(part("lib/services/consultationsService.ts","if(c.legacy||(!can","c.acts = acts;"));
const actStart=html.indexOf("i.some(r=>!r.label.trim()",html.indexOf("V$e=(a,e,{id:t,acts:i})"));
swap(html.slice(actStart,html.indexOf("s.acts=i,",actStart)),'(function(d,ctx,c,acts){'+actGuard+'})(n,e,s,i),');
swap('(0,ft.jsx)(he,{label:"Message (modifiable avant envoi)"','(0,ft.jsx)(AdviceInsert,{clientId:a.plan.clientId,patientId:a.plan.patientId,farmId:a.plan.farmId,append:part=>c(old=>[old,part].filter(Boolean).join("\\n\\n"))},a.plan.id),(0,ft.jsx)(he,{label:"Message (modifiable avant envoi)"');
swap('value:o,onChange:l,options:r.clients}),o&&(0,rr.jsxs)', 'value:o,onChange:id=>{l(id);m([]);y(false);v("");f("")},options:r.clients}),o&&(0,rr.jsxs)');
swap('${P.activeIngredient??""} ${P.category??""}`).includes(Se(p))','${P.activeIngredient??""} ${P.category??""} ${P.indications??""}`).includes(Se(p))');
swap('acts:t.acts.length||t.vaccines?.length?t.acts:[{id:G("act"),label:"Consultation",qty:1,unitPrice:15e3}],syncStatus:', 'acts:t.acts,syncStatus:');
swap('function j3(a){a.length||','function j3(a){if(a.some(l=>![l.qty,l.unitPrice,l.discountPct??0].every(Number.isFinite)))q("Vérifiez la quantité, le prix et la remise.");a.length||');
// Bons de livraison par mouvement, équivalence interne et caisse de destination.
swap('d=t.lines.map(_=>{let I=W(i.products.find(N=>N.id===_.productId)','d=t.lines.map((_,index)=>{const lineId=G("il");let I=W(i.products.find(N=>N.id===_.productId)');
swap('ref:{kind:"facture",id:o},note:`Vente comptoir ${l}`,opKey:`${t.opKey}-${I.id}-${N.lotId}`});return{id:G("il")','ref:{kind:"facture",id:o,lineId},note:`Vente comptoir ${l}`,opKey:`${t.opKey}-${I.id}-${N.lotId}-${index}`});return{id:lineId');
const repLogic=compile(part("lib/repack.ts","export function repackProof","export const allRepackStats").replaceAll("export function","function")).replace("function repackStats(","function e3(");
swap(html.slice(html.indexOf("function e3("),html.indexOf("function WW(",html.indexOf("function e3("))),repLogic);
const repSource=read("src/lib/services/repackService.ts");
const repService=serviceAliases(repSource.slice(repSource.indexOf("export const validateRepackThreshold")).replaceAll("export const ","const "))
 .replace("const validateRepackThreshold =","XW =").replace("const REPACK_FUND =","t3 =").replace("const setAsideRepackSurplus =","YW =")
 .replaceAll("REPACK_FUND","t3").replaceAll("repackStats(","e3(").replaceAll("requireRole(","_e(").replaceAll("accountBalance(","Gi(").replaceAll("produce(","X(").replaceAll("today(","Nt(");
swap(html.slice(html.indexOf("XW=(a,e,{id:t})=>"),html.indexOf("});function i3(a,e){if(a.repackagings")),"void 0;"+repService);
const repPage=read("src/components/stock/RepackPage.tsx");
const repUI=compile(repPage.slice(repPage.indexOf("function printRepack")).replaceAll("export function","function"),true)
 .replaceAll("jsx_runtime_1","Qe").replaceAll("useDemo()","B()").replaceAll("useMoney(","Fs(").replaceAll("useState(","Wb.useState(")
 .replaceAll("formatDate(","z(").replaceAll("repackStats(","e3(").replaceAll("REPACK_FUND","t3")
 .replaceAll("repackLot,","a3,").replaceAll("formatXOF(","O(").replaceAll("uid(","G(").replaceAll("validateRepackThreshold,","XW,").replaceAll("setAsideRepackSurplus,","YW,")
 .replaceAll(/\bButton\b/g,"A").replaceAll(/\bLink\b/g,"le");
swap(html.slice(html.indexOf("function kat({s:a})"),html.indexOf("be();oe();et();Ne();ie();t1();jo();var e7e=",html.indexOf("function kat({s:a})"))),repUI.slice(repUI.indexOf("function printRepack")));
swap('a.reachedAt&&(0,Qe.jsx)(kat,{s:a})','(0,Qe.jsx)(RepackLedger,{s:a}),a.reachedAt&&(0,Qe.jsx)(RepackThreshold,{s:a})');
swap('children:"Envoyer le surplus vers une trousse ou caisse"','children:"Transférer des unités physiques vers une trousse"');
swap('(0,ha.jsx)(InvoiceRecords,{inv:b}),','(0,ha.jsx)(InvoiceRecords,{inv:b}),(0,ha.jsx)(RepackOnInvoice,{invoiceId:b.id}),');

const dispatchJS=serviceAliases(part("lib/services/repackService.ts","function dispatchDetail","export const repackLot")).replaceAll("applyMovement(","ds(").replaceAll("buildInvoice(","Bu(").replaceAll("today(","Nt(").replaceAll("defaultTaxes(","Zke(");
swap('function e3(db, op)',dispatchJS+'function e3(db, op)');
swap('a3=(a,e,t)=>X(a,i=>{_e(e,[...o$e],"reconditionnement");','a3=(a,e,t)=>X(a,i=>{_e(e,[...o$e],"reconditionnement");if("opId" in t)return dispatchDetail(i,e,t);');
swap('(0,Qe.jsx)(RepackLedger,{s:a}),','(0,Qe.jsx)(DispatchPanel,{s:a}),(0,Qe.jsx)(RepackLedger,{s:a}),');
swap('if("attach" in t)return attachRecords', 'if(n.dispatchRefs?.length)q("Facture liée aux BL. Annulez le brouillon pour regrouper à nouveau.");if("attach" in t)return attachRecords');
swap('sM=(a,e,{id:t,number:i})=>X(a,n=>{let s=W(n.invoices.find(l=>l.id===t));','sM=(a,e,{id:t,number:i})=>X(a,n=>{let s=W(n.invoices.find(l=>l.id===t));if(s.dispatchRefs?.length&&!Ka(s))q("Validez la facture groupée avant la saisie FNE.");');
swap('!v&&y&&P&&!b.herdUsage?.length','!v&&y&&P&&!b.dispatchRefs?.length&&!b.herdUsage?.length');
const infoBL=html.lastIndexOf('Les unit'+String.raw`\xE9s au d`);
swap(html.slice(infoBL,html.indexOf('"]})',infoBL)),'Choisissez « Livrer par BL » pour cumuler les livraisons d’un même flacon, tous clients confondus. La vente directe au comptoir reste facturée immédiatement.');
swap('lines:b.lines,taxes:b.taxes,meta:', 'lines:b.dispatchRefs?.length?b.lines.map(l=>({...l,label:l.label+" · lot de "+l.qty+" unité(s) à "+O(l.unitPrice),qty:1,unitPrice:l.qty*l.unitPrice})):b.lines,taxes:b.taxes,meta:');
swap('children:"2. Produits"}),(0,qe.jsxs)', 'children:"2. Produits"}),n("stock","update")&&n("facturation","create")&&k.some(l=>a.products.some(p=>p.id===l.productId&&p.repack))&&(0,qe.jsxs)("p",{className:"cr-panel text-sm",children:["Ce panier sera facturé immédiatement. Pour cumuler les livraisons sans factures individuelles, utilisez ",(0,qe.jsx)(le,{className:"underline",href:"/stock/reconditionnement",children:"Reconditionnement → Livrer par BL"})," avant de vendre."]}),(0,qe.jsxs)');
const paidBL=compile("function attachBL(d,inv){"+issueSource.slice(issueSource.indexOf("    if(inv.dispatchPayers){"),issueSource.indexOf("    issueHerdStock(d,ctx,inv);"))+"}").replaceAll("fail(","q(").replaceAll("invoiceTotal(","no(");
swap('issueHerdStock(i,e,n),n.status="validee"','attachBL(i,n),issueHerdStock(i,e,n),n.status="validee"');
swap("function Bu(a,e,t){",paidBL+"function Bu(a,e,t){");
swap('subtitle:`${ot(e,b.clientId)}','subtitle:`${b.clientId?ot(e,b.clientId):b.payerName}');
swap("clientName:ot(e,b.clientId),taxId:","clientName:b.clientId?ot(e,b.clientId):b.payerName,taxId:");
const fneStart=html.indexOf("function Gme(){"),fneView=html.slice(fneStart,html.indexOf("function ",fneStart+12));
swap(fneView,fneView.replaceAll("ot(a,C.clientId)","(C.clientId?ot(a,C.clientId):C.payerName)").replace("lines:C.lines,taxes:C.taxes",'lines:C.dispatchRefs?.length?C.lines.map(l=>({...l,label:l.label+" · lot de "+l.qty+" unité(s) à "+O(l.unitPrice),qty:1,unitPrice:l.qty*l.unitPrice})):C.lines,taxes:C.taxes'));
}
if(!previousVisitBuild)swap('(0,He.jsx)(A,{size:"sm",variant:"outline",startIcon:(0,He.jsx)(Ge,{}),onClick:()=>P("visit"),children:"Visite"})','(0,He.jsx)(HerdRound,{farm:I,quick:true,onOpen:()=>{}}),(0,He.jsx)(A,{size:"sm",variant:"outline",startIcon:(0,He.jsx)(Ge,{}),onClick:()=>P("visit"),children:"Visite simple"})');
if(!previousVisitBuild)swap('render:j=>(0,He.jsx)("span",{className:"whitespace-pre-line",children:j.report})}],emptyTitle:"Aucune visite"','render:j=>(0,He.jsx)(VisitReport,{visit:j})}],emptyTitle:"Aucune visite"');
if(!dossierBase){
const ruralZip=compile(read("src/utils/zip.ts").replaceAll("export function","function"));
swap("function VisitTeam(", "const makeRuralZip=(()=>{"+ruralZip+";return makeZip})();function VisitTeam(");
const fieldLogic=compile(part("lib/services/missionsService.ts","export function fieldNotice","export const createMission:").replace("export function","function")).replaceAll("notify(","Ra(").replaceAll("fail(","q(");
swap("function doseQuantity(",fieldLogic+"function doseQuantity(");
swap('status:r?"en_cours":"brouillon"}),ne(i,e,{module:"Missions",action:r?', 'status:r?"en_cours":"brouillon"}),r&&fieldNotice(i,e,i.missions[0],"en_cours"),ne(i,e,{module:"Missions",action:r?');
swap('r.status=i,ne(s,e,{module:"Missions"', 'fieldNotice(s,e,r,i),r.status=i,ne(s,e,{module:"Missions"');
swap('Object.assign(s,{consumed:t.consumed,delivered:t.delivered','t.delivered<(s.billed??0)&&q("Conservez les unités déjà facturées dans les délivrances."),Object.assign(s,{consumed:t.consumed,delivered:t.delivered');
for(const pair of ["du","pf"]){
 const [v,l]=pair;
 const key=v+'.lines.some('+l+'=>'+l+'.source?.kind==="mission"&&'+l+'.source.id===n.id)';
 swap(key,'('+v+'.ruralMission===n.id||'+key+')');
}
swap('(0,He.jsx)(Mi,{active:r,onChange:o,tabs:[{key:"general"', '(0,He.jsx)(RuralHub,{farm:I}),(0,He.jsx)(Mi,{active:r,onChange:o,tabs:[{key:"general"');
swap('(0,Le.jsx)(Mi,{active:l,onChange:c,tabs:[{key:"general"', '(0,Le.jsx)(RuralHub,{mission:o},o.id),(0,Le.jsx)(Mi,{active:l,onChange:c,tabs:[{key:"general"');
swap('ite(o.status).map(ee=>','ite(o.status).filter(s=>s!=="terminee"||!o.fieldWorkflow).map(ee=>');
swap('o?.stock.length,o?.status]', 'o?.stock.length,o?.status,o?.reportUpdatedAt]');
swap('(0,is.jsxs)("section",{"aria-labelledby":"to-write"', '(0,is.jsx)(RuralReports,{}),(0,is.jsxs)("section",{"aria-labelledby":"to-write"');
const currentStock=compile(part("lib/services/invoicesService.ts","function issueHerdStock","export const validateInvoice:")).replaceAll("drawClinical(","GL(").replaceAll("pickLotsFEFO(","Mu(").replaceAll("applyMovement(","ds(").replaceAll("today(","Nt(").replaceAll("must(","W(").replaceAll("fail(","q(");
swap(html.slice(html.indexOf("function issueHerdStock("),html.indexOf("function attachBL(")),currentStock);

swap('kind:$d[s.kind].farmKind,species:n.species,lotId:n.lotId,count:n.count??1,product:r','kind:$d[s.kind].farmKind,species:n.species,lotId:n.lotId,count:Math.max(1,(n.count??1)-(s.fieldCount??0)),animalId:n.animalId,missionId:n.missionId,group:n.groupLabel,product:r');
swap('r.logId);for(let u of l?.stockOut??[])','r.logId);if(l?.roundToken)q("Intervention liée à une visite.");for(let u of l?.stockOut??[])');
swap('species:_.species,count:_.count,productId:o.step.productId','species:_.species,count:_.count?Math.max(1,_.count-(o.step.fieldCount??0)):void 0,productId:o.step.productId');
swap('n.reportUpdatedAt=e.now,n.reportById=e.user.id,cC(i,e,"rapport_mission"', 'n.fieldWorkflow&&n.status==="terminee"&&q("Rapport validé et clôturé."),n.validation==="pending"&&(n.validation=void 0),n.reportUpdatedAt=e.now,n.reportById=e.user.id,cC(i,e,"rapport_mission"');
}
const ds=read("src/lib/farmDossier.ts");
const dossierLogic=compile(ds.slice(ds.indexOf("export type DossierInput")).replaceAll("export ",""))
 .replaceAll("notify(","Ra(").replaceAll("assignTeamTask(","ane(").replaceAll("can(","bc(").replaceAll("roleIn(","al(")
 .replaceAll("RESPONSIBLE_VET_ROLES","vf").replaceAll("must(","W(").replaceAll("fail(","q(")
 .replaceAll("nextCode(","mt(").replaceAll("uid(","G(").replaceAll("audit(","ne(")
 .replaceAll("invoiceTotal(","no(").replaceAll("invoiceBalance(","na(");
swap("function doseQuantity(",dossierLogic+"function doseQuantity(");
swap("function VisitTeam(",widget("FarmDossier").replaceAll("RESPONSIBLE_VET_ROLES","vf").replaceAll("roleIn(","al(")+"function VisitTeam(");
swap('(0,He.jsx)(RuralHub,{farm:I})','(0,He.jsx)(RuralHub,{farm:I}),(0,He.jsx)(FarmDossier,{farm:I},I.id)');
swap('if(r.length&&!s.isWalkIn){let _=i.farms.find(I=>I.clientId===s.id);','if(r.length&&!s.isWalkIn){let _=i.farms.find(I=>I.clientId===s.id&&(!t.target?.farmId||I.id===t.target.farmId));');
const saleEnd='s.lastActivityAt=Nt(e),ne(i,e,{module:"Pharmacie",action:"Vente comptoir"';
swap(saleEnd,'t.target&&attachFarmSale(i,e,W(i.invoices.find(inv=>inv.id===o)),{...t.target,farmId:W(i.farms.find(f=>f.clientId===s.id&&(t.target.farmId?f.id===t.target.farmId:r.length>0)),"Choisissez une exploitation.").id}),'+saleEnd);
swap('[S,P]=(0,Xl.useState)(""),[M,R]=(0,Xl.useState)("especes")','[S,P]=(0,Xl.useState)(""),[farmTarget,setFarmTarget]=(0,Xl.useState)(),farmReset=(0,Xl.useEffect)(()=>setFarmTarget(undefined),[s,c?.id]),[M,R]=(0,Xl.useState)("especes")');
swap('je=c?a.farms.find(ve=>ve.clientId===c.id)','je=c?a.farms.find(ve=>ve.clientId===c.id&&(!farmTarget?.farmId||ve.id===farmTarget.farmId))');
swap('I(""),P(""),H(""),j(null)','I(""),P(""),setFarmTarget(undefined),H(""),j(null)');
swap('taxIds:Xt,species:_||void 0,purpose:S,walkIn:','taxIds:Xt,species:_||void 0,purpose:S,target:farmTarget&&s!=="passage"?{...farmTarget,species:_||farmTarget.species,problem:S}:undefined,walkIn:');
const saleEntry='value:S,onChange:ve=>P(ve.target.value),className:lg})]}),';
swap(saleEntry,saleEntry+'s!=="passage"&&(0,qe.jsx)(CounterFarmLink,{clientId:c?.id,newFarm:!!mp.length,value:farmTarget,change:setFarmTarget,species:_,purpose:S}),');

}else{
 const currentDuties=compile(part("lib/permissions.ts","export const dutyLabels","export type ModuleId").replaceAll("export ",""));
 swap(html.slice(html.indexOf("const dutyLabels ="),html.indexOf("function S1e(a,e,db,userId)")),currentDuties);
}
const bandGuard=compile(part("lib/services/adminService.ts","function checkBandPublication","export const saveAnnouncement").replaceAll("fail(","q("));
swap("function S1e(a,e,db,userId)",bandGuard+"function S1e(a,e,db,userId)");
swap('_e(e,["dg"],"annonces"),t.kind','checkBandPublication(i,e.user,t),t.kind');
swap('{key:"pharmacie",label:"Vente pharmacie"}','{key:"pharmacie",label:"Vente pharmacie"},{key:"bandeau",label:"Bandeau en haut de toutes les pages"}');
swap('placements:["dashboard"],from:void 0,to:void 0,active:!0};function DVe','placements:["bandeau"],from:void 0,to:void 0,active:!0};function DVe');
const bandSrc=read("src/components/common/NewsBand.tsx");
const bandUI=compile(bandSrc.slice(bandSrc.indexOf("export function NewsBand")).replaceAll("export function","function"),true)
 .replaceAll("jsx_runtime_1","Vc").replaceAll("useState(","kqe.useState(").replaceAll("useDemo()","B()")
 .replaceAll("useRef(","kqe.useRef(").replaceAll("useEffect(","kqe.useEffect(")
 .replaceAll("visibleTo(","LC(").replaceAll("isRead(","c1(").replaceAll("saveAnnouncement,","iY,")
 .replaceAll(/\bLink\b/g,"le").replaceAll(/\bAppModal\b/g,"pe").replaceAll(/\bButton\b/g,"A");
swap(html.slice(html.indexOf("function StaffNotice()"),html.indexOf("function Spotlight({ product })")),bandUI.slice(bandUI.indexOf("function NewsBand(")));
swap('(0,yc.jsx)(StaffNotice,{}),','');
swap('print:hidden",children:[(0,go.jsxs)("div",{className:"flex grow flex-col items-center','print:hidden",children:[(0,go.jsx)(NewsBand,{},c?.id),(0,go.jsxs)("div",{className:"flex grow flex-col items-center');
swap('c?.roleId!=="editeur"&&(0,go.jsx)(_re,{})','(0,go.jsx)(BandPublisher,{},c?.id),c?.roleId!=="editeur"&&(0,go.jsx)(_re,{})');
const alertSrc=read("src/components/common/AlertCenter.tsx");
const alertJS=compile(alertSrc.slice(alertSrc.indexOf("export default function AlertCenter")).replace("export default function AlertCenter","function Yse"))
 .replaceAll("useDemo()","B()").replaceAll("useRef(","Eg.useRef(").replaceAll("useEffect(","Eg.useEffect(")
 .replaceAll("runAlertScan","MM").replaceAll("SCAN_MS","nze").replaceAll("loadShown(","sze(").replaceAll("saveShown(","VNe(")
 .replaceAll("visibleTo(","LC(").replaceAll("isRead(","c1(").replaceAll("systemNotify(","Xse(");
swap(html.slice(html.indexOf("function Yse(){"),html.indexOf("be();oe();et();g3();",html.indexOf("function Yse(){"))),alertJS);
const styles=read("src/app/globals.css");
if(!html.includes(".cliva-band{"))swap('</style>\n</head>\n<body class="font-cliva-outfit',styles.slice(styles.indexOf(".cliva-band{"))+'</style>\n</head>\n<body class="font-cliva-outfit');

}
function beforeAfter(start,stop,next){
 const i=html.indexOf(start),end=html.indexOf(stop,i+start.length);
 if(i<0||end<0||end-i>30000)throw Error("Bloc introuvable "+start);
 swap(html.slice(i,end),next);
}
const necSource=compile(read("src/lib/condition.ts").replaceAll("export ",""));
const necArt=compile(read("src/lib/conditionVisuals.ts").replace("export ",""));
const necUI=compile(read("src/components/common/ConditionField.tsx").split("export function ConditionField")[1].replace(/^/,"function ConditionField"),true).replaceAll("jsx_runtime_1","Vc").replaceAll("useState(","kqe.useState(");
swap("function NewsBand() {",necSource+necArt+necUI.slice(necUI.indexOf("function ConditionField"))+"function NewsBand() {");
beforeAfter('(0,Ze.jsx)(ue,{label:"\\xC9tat corporel (1-9)"',',(0,Ze.jsx)(ue,{label:"Douleur','(0,Ze.jsx)(ConditionField,{species:k?.species||"",kg:a.weightKg,previous:k?.vitals.at(-1)?.weightKg,value:a.condition,legacy:a.bodyCondition,change:(condition,bodyCondition)=>e({...a,condition,bodyCondition})})');
beforeAfter('(0,$n.jsx)(Q,{label:"Note d\'\\xE9tat corporel"',']})})}function sj(', '(0,$n.jsx)(ConditionField,{species:a.species,kg:n.weightKg,previous:a.vitals.at(-1)?.weightKg,value:n.condition,legacy:n.bcs,change:(condition,bcs)=>s({...n,condition,bcs:bcs??NaN})})');
swap('bcs:r(n.bcs)}}','bcs:r(n.bcs),condition:n.condition}}');
swap('return i.weightKg>0||q("Le poids doit','if(necError(i.condition,s.species))q(necError(i.condition,s.species));return i.weightKg>0||q("Le poids doit');
swap('header:"NEC",render:N=>N.bcs?', 'header:"NEC",render:N=>N.condition?necText(N.condition,N.weightKg):N.bcs?');
swap('a.bodyCondition&&`NEC ${a.bodyCondition}/9`','a.condition?necText(a.condition,a.weightKg):a.bodyCondition&&`NEC ${a.bodyCondition}/9`');
swap('sample:o.sample.filter(l=>Number.isFinite(l)&&l>0)','condition:o.condition,sample:o.sample.filter(l=>Number.isFinite(l)&&l>0)');
swap('for(let o of n)o.sample.length||q(', 'for(let o of n)necError(o.condition,t.species,o.count)&&q(necError(o.condition,t.species,o.count)),o.sample.length||q(');
swap('sample:k(S.sample)}','sample:k(S.sample),condition:S.condition}');
swap('list:"hw-species",className:ig,value:s,onChange:S=>r(S.target.value)','list:"hw-species",className:ig,value:s,onChange:S=>{r(S.target.value);l(o.map(row=>({...row,condition:undefined}))) }');
const addRow='(0,Re.jsx)("button",{type:"button",className:"mt-1 text-theme-xs text-brand-600 hover:underline",onClick:()=>l([...o,{label:"Autre';
swap(addRow,'C.map((row,j)=>row.count>0&&row.sample.length>0?(0,Re.jsxs)("div",{children:[(0,Re.jsx)("strong",{children:row.label+" · "+row.sample.length+" pesé(s) sur "+row.count}),(0,Re.jsx)(ConditionField,{species:s,count:row.count,kg:row.sample.reduce((sum,num)=>sum+num,0)/row.sample.length,value:row.condition,change:condition=>l(o.map((x,k)=>j===k?{...x,condition}:x))})]},j):null),'+addRow);
swap('children:S.species}),(0,Re.jsx)("span",{className:"text-gray-500",children:P.groups.map','children:S.species}),S.groups.map((g,i)=>g.condition&&(0,Re.jsx)("span",{children:g.label+" · "+necText(g.condition,g.sample.reduce((a,b)=>a+b,0)/g.sample.length)},i)),(0,Re.jsx)("span",{className:"text-gray-500",children:P.groups.map');
if(intakeBase||bandBase)swap('g.sample.join(", ") + " kg" : "", w.note','g.sample.join(", ") + " kg" : "", necText(g.condition, g.sample.reduce((a, b) => a + b, 0) / g.sample.length), w.note');
const msgSrc=read("src/lib/preRegistration.ts");
beforeAfter("function h_e(a,e){let t=KFe","var Hte,d1",compile(msgSrc.slice(msgSrc.indexOf("export function preRegMessage")).replace("export function preRegMessage","function h_e")));
const publicSrc=read("src/components/clients/PreRegForm.tsx");
const publicUI=compile(publicSrc.slice(publicSrc.indexOf("const field =")).replace("export default function","function"),true).replaceAll("jsx_runtime_1","Pa");
beforeAfter("function bhe(){","var We=D(T()),Bat=", "function bhe(){const {useState,useEffect}=cg,cleanPreReg=Gte,preRegMessage=h_e,waNumber=g_e,HERD_LIKE=d1,PREREG_SPECIES=Hte;"+publicUI.slice(publicUI.indexOf("const field ="))+";return PreRegForm()}");
const privateSrc=read("src/components/clients/PreRegistrationsPage.tsx");
const privateUI=compile(privateSrc.slice(privateSrc.indexOf("export default function PreRegistrationsPage")).replace("export default function","function"),true).replaceAll("jsx_runtime_1","Ja");
beforeAfter("function ice(){","ye();var sce=D(T());","const {PreRegistrationsPage:ice}=(()=>{const {useState,useMemo,useEffect}=Wf;"+privateUI.slice(privateUI.indexOf("function PreRegistrationsPage")).replaceAll(/\b(useDemo|useQueryParam|loadServerConf|PageBreadcrumb|ComponentCard|Button|TextAreaField|QRCode|PrintFrame|Link|cn|formatDateTime|formatDate|clientName|speciesLine|phoneKey|STATUS|HERD_LIKE|acceptPreRegAsClient|acceptPreRegAsProspect|rejectPreReg|importPreRegistrations)\b/g,k=>({useDemo:"B",useQueryParam:"ja",loadServerConf:"N1",PageBreadcrumb:"ge",ComponentCard:"ae",Button:"A",TextAreaField:"he",QRCode:"aSe.default",PrintFrame:"Di",Link:"le",cn:"L",formatDateTime:"Pe",formatDate:"z",clientName:"ot",speciesLine:"bI",phoneKey:"Fr",STATUS:"tSe",HERD_LIKE:"d1",acceptPreRegAsClient:"Xte",acceptPreRegAsProspect:"Yte",rejectPreReg:"Kte",importPreRegistrations:"dF"}[k]))+";return {PreRegistrationsPage}})();");
const intakeService=compile(part("lib/services/preRegistrationService.ts","export const acceptPreRegAsClient","export const saveRegistrationSettings").replaceAll("export const ","const "))
 .replaceAll(/\b(produce|must|fail|pending|uid|phoneKey|addMinimalClient|nextCode|HERD_LIKE|createFarm|audit|speciesLine)\b/g,k=>({produce:"X",must:"W",fail:"q",pending:"Wte",uid:"G",phoneKey:"Fr",addMinimalClient:"Zy",nextCode:"mt",HERD_LIKE:"d1",createFarm:"LM",audit:"ne",speciesLine:"bI"}[k]));
beforeAfter("Xte=(a,e,t)=>X(a,i=>",",Zte=(a,e,t)=>","Xte=(()=>{"+intakeService+";Yte=acceptPreRegAsProspect;Kte=rejectPreReg;return acceptPreRegAsClient})()");

swap('k.bcs?` \\xB7 \\xE9tat corporel ${k.bcs}/9`','k.condition?" · "+necText(k.condition,k.weightKg):k.bcs?` \\xB7 \\xE9tat corporel ${k.bcs}/9`');
swap('let r=W(i.patients.find(c=>c.id===t.patientId));r.vitalStatus===','let r=W(i.patients.find(c=>c.id===t.patientId));if(necError(t.condition,r.species))q(necError(t.condition,r.species));r.vitalStatus===');
swap('Gke(i.photos),i.seenById&&i.seenById!==nc(s)','Gke(i.photos),i.condition&&necError(i.condition,W(n.patients.find(p=>p.id===(i.patientId||s.patientId))).species)&&q("Vérifiez la grille et les notes."),i.seenById&&i.seenById!==nc(s)');
swap('l=[n.weightKg,n.chestCm,n.lengthCm,n.heightCm];return','l=[n.weightKg,n.chestCm,n.lengthCm,n.heightCm];if(necError(n.condition,o.species))q(necError(n.condition,o.species));return');
swap('(0,pn.jsx)(A,{size:"sm",onClick:()=>{n($J,','(0,pn.jsx)(ConditionField,{species:l.species,kg:oz(v.weight)??k[0]?.kg,value:v.condition,previous:l.measures?.[0]?.weightKg,change:condition=>x({...v,condition})}),(0,pn.jsx)(A,{size:"sm",onClick:()=>{n($J,');
swap('measure:{date:v.date,weightKg:oz(v.weight)','measure:{date:v.date,condition:v.condition,weightKg:oz(v.weight)');
swap('x({...v,weight:"",chest:"",length:"",height:"",note:""})','x({...v,condition:undefined,weight:"",chest:"",length:"",height:"",note:""})');
swap('children:_.weightKg?`${_.weightKg} kg`:"\\u2014"}),(0,pn.jsx)("td",{children:_.estimatedKg?', 'children:(_.weightKg?`${_.weightKg} kg`:"—")+(_.condition?" · "+necText(_.condition,_.weightKg??_.estimatedKg):"")}),(0,pn.jsx)("td",{children:_.estimatedKg?');
if(intakeBase||bandBase)swap('unit(m.heightCm, "cm de hauteur"), m.note','unit(m.heightCm, "cm de hauteur"), necText(m.condition, m.weightKg ?? m.estimatedKg), m.note');

swap('n?n.roleId==="editeur"&&l.replace("/signin"):l.replace("/signin")','n?n.roleId==="editeur"&&l.replace("/signin"):(()=>{const ref=new URLSearchParams(location.search||location.hash.split("?")[1]).get("ref");if(c.endsWith("/clients/inscriptions")&&ref&&/^PRE-[a-f0-9]{24}$/.test(ref))sessionStorage.setItem("cliva.intake.return",ref);l.replace("/signin")})()');
const loginReturn='(()=>{const ref=sessionStorage.getItem("cliva.intake.return");return ref&&/^PRE-[a-f0-9]{24}$/.test(ref)?"/clients/inscriptions?ref="+ref:"/"})()';
swap('t&&d.replace("/")},[t,d])','t&&d.replace('+loginReturn+')},[t,d])');
swap('S.ok?d.replace("/"):v({form:S.error})','S.ok?d.replace('+loginReturn+'):v({form:S.error})');
swap('d=ja("motif"),','intakeRef=ja("inscription"),d=ja("motif")??a.preRegistrations?.find(x=>x.id===intakeRef&&x.status==="client")?.request.reason??null,',2);
swap('o=ja("objet"),l=ja("date")','intakeRef=ja("inscription"),o=ja("objet")??a.preRegistrations?.find(x=>x.id===intakeRef&&x.status==="client")?.request.reason??null,l=ja("date")');
}
function dailyReplace(start,stop,next){
 const i=html.indexOf(start),j=html.indexOf(stop,i+1);
 if(i<0||j<=i||j-i>10000)throw Error(start);
 swap(html.slice(i,j),next);
}
if(dailyBase||intakeBase||bandBase){
const teamCode=read("src/lib/services/teamTasksService.ts");
const taskCode=compile(teamCode.slice(teamCode.indexOf("export const assignTeamTask")).replaceAll("export const ","const "))
 .replaceAll("const assignTeamTask =","ane =").replaceAll("const completeTeamTask =","ine =").replaceAll("const reviewTeamTask =","PF =")
 .replaceAll(/\bproduce\(/g,"X(").replaceAll(/\buid\(/g,"G(").replaceAll(/\bfail\(/g,"q(").replaceAll(/\bmust\(/g,"W(").replaceAll("isHttpUrl(","Eu(").replaceAll(/\bnotify\(/g,"Ra(").replaceAll(/\baudit\(/g,"ne(");
const toolsSource=read("src/components/common/WorkTools.tsx");
const work=compile(toolsSource.slice(toolsSource.indexOf("export function PersonalActions")).replaceAll("export function","function"),true)
.replaceAll("jsx_runtime_1","Vc").replaceAll("useDemo()","B()").replaceAll(/\buseState\(/g,"kqe.useState(")
.replaceAll("useTranslations(","Ju(").replaceAll("NAV_GROUPS","$1").replaceAll("canOpenPath(","ru(")
.replaceAll(/\bLink\b/g,"le").replaceAll(/\bComponentCard\b/g,"ae").replaceAll(/\bButton\b/g,"A").replaceAll(/\bAppModal\b/g,"pe")
.replaceAll("currentHeadcount(","id(").replaceAll("herdGroups(","H7(").replaceAll("assignTeamTask,","ane,").replaceAll("completeTeamTask,","ine,").replaceAll("updateInvoiceDraft,","UK,")
 .replaceAll("patientProfile(","sC(").replaceAll("tariffPrice(","e1(").replaceAll("updatePatient,","uM,").replaceAll("invoiceBalance(","na(").replaceAll("invoicePaid(","Cg(").replaceAll("defaultWhy(","IAe(")
 .replaceAll("ownInvoice(","pA(").replaceAll("baseRole(","ut(").replaceAll("CreditNoteModal,","tqe,").replaceAll("DocumentEditorModal,","jb,")
 .replaceAll("setActs,","V$e,").replaceAll("uid(","G(").replaceAll("cancelInvoice,","GK,").replaceAll("validateInvoice,","qv,");

 dailyReplace("ane = (db, ctx, input) => X(db, (d) => {","});var pne={};ea(pne,{REQUEST_KIND_EMOJI:",taskCode);
 dailyReplace("function RecordActions(","function InvoiceRecords(",work.slice(work.indexOf("function RecordActions("),work.indexOf("function InvoiceRecords(")));
}
const dailyLogic=compile(read("src/lib/dailyOps.ts").replaceAll("export function","function")).split("function clFamily(")[1];
const dailyUI=compile(read("src/components/common/DailyTools.tsx").replace(/^import .*$/gm,"").replaceAll("export function","function"),true).replaceAll("jsx_runtime_1","Vc").replaceAll("useDemo()","B()").replaceAll("useState(","kqe.useState(");
swap("function RecordActions(","function clFamily("+dailyLogic+dailyUI.slice(dailyUI.indexOf("function ClOwner("))+"function RecordActions(");
function dailyInsert(key,insert){swap(key,insert+","+key)}
dailyInsert('(0,ng.jsx)(V,{label:a.type==="entreprise"','a.type==="particulier"&&(0,ng.jsx)(ClOwner,{value:a.civility,set:x=>n("civility",x)})');
swap('...jA,...a,name:a.name.trim()', '...jA,...a,civility:a.type==="particulier"?a.civility:void 0,name:a.name.trim()');
dailyInsert('(0,eo.jsx)(V,{label:"Nom",value:r.name,onChange:m','(0,eo.jsx)(ClOwner,{value:r.civility,set:civility=>o({...r,civility})})');
dailyInsert('(0,eo.jsx)(PatientSetting,{species:r.species','(0,eo.jsx)(ClHeight,{value:r.withersCm,set:withersCm=>o({...r,withersCm})})');
swap('name:r.name,phone:r.phone,city:r.city||void 0','civility:r.civility,name:r.name,phone:r.phone,city:r.city||void 0');
swap('patient:{name:r.pet,setting:r.setting','patient:{withersCm:r.withersCm,name:r.pet,setting:r.setting');
swap('name:t.name.trim(),phoneCode:"+225",phone:t.phone.trim()','civility:t.civility,name:t.name.trim(),phoneCode:"+225",phone:t.phone.trim()');
swap('setting:t.patient.setting,breed:', 'setting:t.patient.setting,withersCm:t.patient.withersCm,breed:');
for(const [obj,token] of [['a','a.birthDate||q("La naissance est obligatoire'],['t.patient','t.patient.name.trim()||q("Nom de l']])swap(token,obj+'.withersCm!=null&&(!Number.isFinite('+obj+'.withersCm)||'+obj+'.withersCm<=0)&&q("Taille au garrot invalide."),'+token);
dailyInsert('(0,_s.jsx)(V,{label:"Localisation (lien Google Maps)"','(0,_s.jsx)(ClHeight,{value:o.withersCm,set:x=>h("withersCm",x)}),(0,_s.jsx)(ClMap,{value:o.mapsUrl,query:"",set:x=>h("mapsUrl",x)})');
dailyInsert('(0,An.jsx)(V,{label:"Localisation (lien Google Maps)"','(0,An.jsx)(ClMap,{value:o.mapsUrl,query:o.address+" "+o.city,set:x=>u("mapsUrl",x)})');
dailyInsert('(0,Ti.jsx)(V,{label:"Lien Google Maps"','(0,Ti.jsx)(ClMap,{value:r.mapsUrl,query:r.location,set:(mapsUrl,gps)=>o(x=>({...x,mapsUrl,gps:gps||x.gps}))})');
swap('render:h=>`${h.location} (${h.region})`','render:h=>(0,Ti.jsx)("a",{className:"underline",href:dL(h),onClick:x=>x.stopPropagation(),target:"_blank",rel:"noopener noreferrer",children:h.location+" ("+h.region+") ↗"})');
swap('{label:"Adresse",value:o.address},...o.mapsUrl','{label:"Adresse",value:o.address?(0,Ht.jsx)("a",{className:"underline",target:"_blank",rel:"noopener noreferrer",href:o.mapsUrl||clMaps(o.address+" "+o.city),children:o.address+" ↗"}):"—"},...o.mapsUrl');
swap('S=g.mapsUrl||N?.mapsUrl;','S=g.mapsUrl||N?.mapsUrl||clMaps([N?.address,N?.city].filter(Boolean).join(" "));');
dailyInsert('l==="general"&&(0,xt.jsx)(FamilyPanel,{patient:g}', 'l==="general"&&(0,xt.jsx)(ClPatient,{p:g},g.id)');
dailyInsert('_("stk-low")&&(0,Ct.jsx)', '(0,Ct.jsx)(ClProducts,{period:w})');
dailyInsert('(0,_n.jsx)(ae,{title:f,desc:', 'c==="jour"&&(0,_n.jsx)(ClStaff,{day:s})');
swap('day:e,receipts:n,invoiced:s,out:r','day:e,families:clFamilies(a,e,e,t),receipts:n,invoiced:s,out:r');
dailyReplace('a.out.top.length&&t.push(`Produits sortis',',a.missions.length&&t.push','a.families.length&&t.push("Produits sortis par famille · valeur indicative au tarif de vente",clFamilyText(a.families))');
dailyReplace('a.out.top.length?(0,_n.jsx)',':(0,_n.jsx)("p",{className:i,children:"Aucune sortie."})','a.families.length?(0,_n.jsx)("p",{style:{whiteSpace:"pre-line"},children:clFamilyText(a.families)})');

swap('let h=u.conf?.token?u.conf.userId:void 0,v=', '(0,xl.useEffect)(()=>{if(m||!t)return;const tick=()=>{const current=l.current;if(!current)return;const next={...current,notifications:[...current.notifications]};if(clCloseDay(next,new Date().toISOString()))g(next)};tick();const timer=setInterval(tick,60000);return ()=>clearInterval(timer)},[m,!!t,g]);let h=u.conf?.token?u.conf.userId:void 0,v=');
dailyInsert('(s.settings.categoryDetails?.[c.category]?.length??0)>0', '(0,Jt.jsx)(V,{label:"Famille des rapports",placeholder:"Automatique · ex. Antibiotiques",value:c.reportFamily||"",onChange:x=>d(y=>({...y,reportFamily:x}))})');
swap('.slice(0,10).map(([d,u])=>({name:a.products.find(m=>m.id===d)?.name??d,...u}))','.map(([d,u])=>{const p=a.products.find(m=>m.id===d);return {name:p?.name??d,family:clFamily(p),...u}}).sort((a,b)=>a.family.localeCompare(b.family,"fr"))');
swap('lowStock:c.low.map(d=>({name:d.name,stock:','lowStock:[...c.low].sort((a,b)=>clFamily(a).localeCompare(clFamily(b),"fr")).map(d=>({name:clFamily(d)+" · "+d.name,stock:');
swap('children:"Produits les plus vendus"','children:"Ventes par famille de produits"');
swap('head:["Produit","Quantit\\xE9","Montant"],rows:l.top.map(c=>[c.name','head:["Famille","Produit","Quantité","Montant"],rows:l.top.map(c=>[c.family,c.name');
swap('render:h=>h.city,hideOnMobile:!0},{key:"patients"', 'render:h=>h.city?(0,Vc.jsx)("a",{className:"underline",href:h.mapsUrl||clMaps([h.address,h.city].filter(Boolean).join(" ")),onClick:e=>e.stopPropagation(),target:"_blank",rel:"noopener noreferrer",children:h.city+" ↗"}):"—",hideOnMobile:!0},{key:"patients"');
dailyInsert('(0,Rn.jsx)(V,{label:"Lieu (si diff', '(0,Rn.jsx)(ClMap,{query:u.location,set:(_,gps)=>gps&&m(s=>({...s,location:gps}))})');
swap('header:"Lieu",render:_=>_.location,hideOnMobile:', 'header:"Lieu",render:_=>_.location?(0,Vc.jsx)("a",{className:"underline",href:clMaps(_.location),onClick:e=>e.stopPropagation(),target:"_blank",rel:"noopener noreferrer",children:_.location+" ↗"}):"—",hideOnMobile:');
swap('rows:M.low,rowKey:', 'rows:[...M.low].sort((a,b)=>clFamily(a).localeCompare(clFamily(b),"fr")),rowKey:');
swap('render:U=>U.name},{key:"t",header:"Seuil"', 'render:U=>clFamily(U)+" · "+U.name},{key:"t",header:"Seuil"');
swap('render:U=>`${ui(a,U.productId)}', 'render:U=>clFamily(a.products.find(p=>p.id===U.productId))+" · "+`${ui(a,U.productId)}');
}
swap('anticoccidien:{label:"Anticoccidien"', 'complement_alimentaire:{label:"Complément alimentaire",tone:"bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300",farmKind:"autre"},anticoccidien:{label:"Anticoccidien"');
swap('anticoccidien:{color:"#7c3aed"', 'complement_alimentaire:{color:"#047857",light:"#d1fae5",shape:"carre",letter:"CA"},anticoccidien:{color:"#7c3aed"');
swap('"vitamines","anticoccidien"', '"vitamines","complement_alimentaire","anticoccidien"');
swap('className:"w-40 py-1 pe-2",children:(0,Hi.jsx)("select",{"aria-label":"Type"', 'className:"w-40 py-1 pe-2",style:{minWidth:220},children:(0,Hi.jsx)("select",{"aria-label":"Type"');
swap('placeholder:"Newcastle (rappel)"','placeholder:h.kind==="complement_alimentaire"?"Nom de la supplémentation":"Newcastle (rappel)"');
swap('note:`${n.code} \\xB7 ${s.label}${s.dose?', 'note:`${n.code} \\xB7 ${s.kind==="complement_alimentaire"?"Complément alimentaire · ":""}${s.label}${s.dose?');
}
}
if(!fullBase&&!avalBase){
if(!billBase&&!cashBase){
const doseLogic=doseCompile("lib/bandDose.ts")+doseCompile("lib/bandStandards.ts");
const doseUI=doseCompile("components/prophylaxis/BandTools.tsx",true);
const doseLines=doseCompile("",true,part("components/prophylaxis/ProductLines.tsx","export default function ProductLines","/** Petit résumé"))
 .replaceAll("function ProductLines(","function J7(").replaceAll("useMemo(","Sqe.useMemo(").replaceAll("lineUnits(","Sw(").replaceAll("linePrice(","Pw(").replaceAll("stockOf(","Z7(").replaceAll("formatXOF(","O(").replaceAll("cn(","L(").replaceAll("PlusIcon","Ge").replaceAll("DecimalInput","it").replaceAll("BASIS_LABEL","Cme").replaceAll(/\bcell\b/g,"S2").replaceAll("OTHER","_me");
const oldLines=html.slice(html.indexOf(autoBase?"const bdBases =":"function J7("),html.indexOf("Ag();ie();var MJe="));
if(oldLines.length>120000||!oldLines.length)throw Error("ProductLines");
swap(oldLines,doseLogic+doseUI+doseLines);
const putBd=(key,insert)=>swap(key,insert+","+key);
if(!autoBase){
swap("function Sw(a,e){","function Sw(a,e){if(a.measure)return bdValid(a.measure)?bdAmount(a.measure,Math.max(1,e||1))/a.measure.capacity:0;");
swap("let u=Sw(d,n),m=Pw(a,d,i);m===void 0&&r++","let act=c.bandUses?.find(x=>x.id===d.id),u=act&&d.measure?act.amount/d.measure.capacity:Sw(d,n),m=Pw(a,d,i);(m===void 0||d.measure&&!bdValid(d.measure))&&r++");
swap("productId:r?.id,name:o,role:s.role", "productId:r?.id,measure:bdClean(s.measure),name:o,role:s.role");
swap("name:t.name,role:t.role,basis:t.basis","name:t.name,measure:t.measure?{...t.measure,buy:void 0}:void 0,role:t.role,basis:t.basis");
swap('name:Ui(o.name,150),role:o.role','name:Ui(o.name,150),measure:o.measure?bdClean(o.measure,true):void 0,role:o.role');
swap('s.status="fait",s.doneDate=t.date','bdTake(i,e,n,s,t),s.status="fait",s.doneDate=t.date');
swap('return Object.assign(r,{status:"a_faire",doneDate:void 0','return bdUndo(n,r),Object.assign(r,{status:"a_faire",doneDate:void 0');
swap('s=WE(n,t.stepId);t.label!==void 0', 's=WE(n,t.stepId);if(s.bandUses?.length)q("Annulez la réalisation avant de la modifier.");t.label!==void 0');

putBd('(0,Hi.jsxs)("section",{className:"flex flex-wrap items-center gap-x-6','(0,Hi.jsx)(BdSummary,{steps:s.steps,count:c})');
putBd('P.lines.length>0&&(0,Ee.jsxs)', '(0,Ee.jsx)(BdSummary,{steps:_.steps,count:M,live:true})');
putBd('(0,Re.jsx)(GroupRations,{farm:a,subject:o})','(0,Re.jsx)(BdLibrary,{logs:m,count:m.at(-1)?.headcount||1})');
putBd('(0,Ee.jsx)(V,{label:"Fait le",type:"date",value:E("date")','(0,Ee.jsx)(BdDone,{step:o.step,form:c,set:F,count:M})');
swap('lotRef:E("lotRef"),product:E("product")','lotRef:E("lotRef"),product:E("product"),...bdSubmit(o.step,M,c)');
swap('lines:h,onChange:v,count:M,frozen:!0','lines:h,onChange:v,count:M,plan:_,frozen:!0');
swap('J.map(me=>{let xe=Sw(me,M),we=', 'J.map(me=>{let xe=me.measure?(j.bandUses?.find(b=>b.id===me.id)?.amount??Sw(me,M)*me.measure.capacity)/me.measure.capacity:Sw(me,M),we=');
swap('xe," ",me.unit??"u."', 'me.measure?Number((xe*me.measure.capacity).toFixed(6)):xe," ",me.measure?.unit??me.unit??"u."');
for(const [label,k] of Object.entries({Action:"label",Produit:"product",Dose:"dose",Voie:"route",Remarque:"note"})){
 const start=html.indexOf('(0,Hi.jsx)("input",{"aria-label":"'+label+'",className:e5,value:h.'+k);
 if(start<0)throw Error(label);
 const stop=html.indexOf("})}),(0,Hi.",start);
 if(stop<start||stop-start>420)throw Error("stop "+label);
 swap(html.slice(start,stop+2),'(0,Hi.jsx)(BdText,{label:"'+label+'",value:h.'+k+'??"",set:value=>f(v,{'+k+':value})})');
 if(["label","dose","note"].includes(k))swap('(0,Ee.jsx)(V,{label:"'+label+'",value:E("'+k+'"),onChange:F("'+k+'")})','(0,Ee.jsxs)("label",{children:["'+label+'",(0,Ee.jsx)(BdText,{label:"'+label+'",value:E("'+k+'"),set:F("'+k+'")})]})');
}

putBd('w.lines.length>0&&(0,Bn.jsxs)', '(0,Bn.jsx)(BdSummary,{live:true,steps:h.map(x=>({...x,dueDate:m[x.id]||x.dueDate})),count:I})');
swap('&&a.step.dueDate<=n&&(0,Dt.jsx)', '&&!a.step.products?.some(l=>l.measure&&l.role==="principal")&&a.step.dueDate<=n&&(0,Dt.jsx)');
swap('join(" + ")||void 0),l.dose,l.route]', 'join(" + ")||void 0),bdInstructions(l),l.route]');
swap('join(" + ")||void 0),dose:o.dose,route:o.route,note:o.note,dueDate:', 'join(" + ")||void 0),dose:bdInstructions(o),route:o.route,note:o.note,dueDate:');
swap('join(" + ")||void 0),dose:e.dose,route:e.route,note:e.note})),startLabel:', 'join(" + ")||void 0),dose:bdInstructions(e),route:e.route,note:e.note})),startLabel:');
swap('children:[e.product,e.dose,e.route].filter(Boolean)', 'children:[e.product,bdInstructions(e),e.route].filter(Boolean)');
swap('children:[j.product,j.dose,j.route,j.note,j.lotRef', 'children:[j.product,bdInstructions(j),j.route,j.note,j.lotRef');
swap('children:[l.units," ",l.unit]', 'children:[l.line.measure?Number((l.units*l.line.measure.capacity).toFixed(6)):l.units," ",l.line.measure?.unit||l.unit]');
swap('children:l.unitPrice!==void 0?O(l.unitPrice):"\\u2014"}),(0,Ee.jsx)', 'children:(l.unitPrice!==void 0?O(l.unitPrice):"—")+(l.line.measure?" / "+l.line.measure.capacity+" "+l.line.measure.unit:"")}),(0,Ee.jsx)');
swap('...p,id:G("pps"),dueDate:f,products:HE','...p,bandUses:void 0,logId:void 0,id:G("pps"),dueDate:f,products:HE');
swap('...t.step,label:t.step.label.trim(),id:G("pps")','...t.step,bandUses:void 0,logId:void 0,label:t.step.label.trim(),id:G("pps")');
swap('let l=ett(o,s.data);typeof l==','let l;try{l=ett(o,s.data)}catch{n.push("Élément "+(r+1)+" · données ou paramètres de dosage invalides.");return}typeof l==');
}
swap('...t.measure,buy:void 0','...t.measure,buy:void 0,shot:void 0');
swap('u=act&&d.measure?act.amount/d.measure.capacity:Sw(d,n),m=Pw(a,d,i)','u=d.measure?.shot!=null?bdShots(d.measure,n,act):act&&d.measure?act.amount/d.measure.capacity:Sw(d,n),m=d.measure?.shot??Pw(a,d,i)');
swap('units:u,unit:d.unit||f?.saleUnit','units:u,unit:d.measure?.shot!=null?"injection(s)":d.unit||f?.saleUnit');
swap('let n=Y$e(i,t.steps);','let bird=birdSafe(t.bird),n=Y$e(i,birdAdjust(t.steps,bird));');
swap('let s={name:t.name.trim(),species:t.species,category:t.category?.trim()', 'let s={bird,name:t.name.trim(),species:t.species,category:t.category?.trim()');
swap('let r=Uy(n.steps)?1:0','let bird=birdSafe(t.bird??n.bird);if(["lot","cheptel"].includes(t.target)&&bird&&bird.kind!=="manual"&&(!Number.isSafeInteger(t.count)||t.count<1))q("Précisez l’effectif de la bande.");let r=Uy(n.steps)?1:0');
swap('l=WN(n.steps,t.startDate,r).map(p=>','l=birdAdjust(WN(n.steps,t.startDate,r).map(p=>({...p,dueDate:t.dates?.[p.id]||p.dueDate})),bird,t.startDate).map(p=>');
swap('u={id:c,code:d,programId:n.id','u={bird,id:c,code:d,programId:n.id');
swap('HE(i,t.products,!0,s.label)),n.steps.sort','HE(i,birdAdjust([{...s,products:t.products}],n.bird,n.startDate)[0].products,!0,s.label)),birdRefresh(n),n.steps.sort');
swap('HE(i,t.step.products,!0,t.step.label.trim())}),n.steps.sort','HE(i,birdAdjust([{...t.step,day:s,id:""}],n.bird,n.startDate)[0].products,!0,t.step.label.trim())}),birdRefresh(n),n.steps.sort');
swap('GE(a,e,{name:i,species:n.species','GE(a,e,{bird:n.bird,name:i,species:n.species');
swap('[s,r]=(0,j2.useState)(Gfe)','[raw,r]=(0,j2.useState)(Gfe)');
swap('let u=Dw(n,s.steps,c)','let bird=raw.species==="Volaille"?(raw.bird??birdPreset((raw.category||"")+" "+raw.name)):undefined,s={...raw,bird,steps:birdAdjust(raw.steps,bird)},u=Dw(n,s.steps,c)');
putBd('(0,Hi.jsx)(BdSummary','(0,Hi.jsx)(BdBird,{profile:bird,steps:s.steps,count:c,change:bird=>p({bird})})');
swap('[m,p]=(0,Mw.useState)({});(0,Mw.useEffect)(()=>{if(!a)return;','[m,p]=(0,Mw.useState)({}),[picked,pickBird]=(0,Mw.useState)();(0,Mw.useEffect)(()=>{pickBird(undefined);if(!a)return;');
swap('let v=P=>u(M=>({...M,...P})),x=i.patients','let lot=b?.lots.find(z=>z.id===d.lotId),bird=r==="farm"&&g?.species==="Volaille"?(picked??g.bird??birdPreset([lot?.category,lot?.name,g.category,g.name].join(" "))):undefined;h=birdAdjust(h.map(z=>({...z,dueDate:m[z.id]||z.dueDate})),bird,d.startDate);let v=P=>{if("lotId" in P||"programId" in P||"farmId" in P)pickBird(undefined);u(M=>({...M,...P}))},x=i.patients');
swap('n(sZ,{programId:d.programId','n(sZ,{bird,programId:d.programId');
putBd('(0,Bn.jsx)(BdSummary','(0,Bn.jsx)(BdBird,{profile:bird,steps:h,count:I,start:d.startDate,change:pickBird})');
putBd('(0,Ee.jsx)(BdSummary','(0,Ee.jsx)(BdBird,{profile:_.bird,steps:_.steps,count:M,start:_.startDate})');
swap('l.line.measure?Number','l.line.measure&&l.line.measure.shot==null?Number');
swap('l.line.measure?" / "','l.line.measure&&l.line.measure.shot==null?" / "');
swap('l.line.measure?.unit||l.unit','l.line.measure?.shot!=null?l.unit:l.line.measure?.unit||l.unit');
swap('we=Pw(t,me,!0)','we=me.measure?.shot??Pw(t,me,!0)');
swap('Math.round(we*xe)','Math.round(bdCharge(me,M,xe,we,j.bandUses?.find(b=>b.id===me.id)))');

swap('species:F.species,category:F.category,startLabel:F.startLabel,description:F.description,steps:F.steps','bird:F.bird,species:F.species,category:F.category,startLabel:F.startLabel,description:F.description,steps:F.steps',2);
swap('pickBird(undefined);u(M=>({...M,...P}))','pickBird(undefined);u(M=>({...M,...("lotId" in P?{count:NaN}:{}),...P}))');
swap('(0,Re.jsx)(BdLibrary,{logs:m,count:m.at(-1)?.headcount||1})','c&&wp(a,c.id)>0&&(0,Re.jsx)(BdBird,{profile:birdPreset([c.category,c.name].join(" ")),steps:[],count:wp(a,c.id),start:c.startDate}),(0,Re.jsx)(BdLibrary,{logs:m,count:m.at(-1)?.headcount||(c&&wp(a,c.id))||1})');
}
const toolsCSS=read("src/app/globals.css").split("/* Cliva compact 01 */")[1];
if(!html.includes("/* Cliva compact 01 */"))swap('</style>\n</head>\n<body class="font-cliva-outfit','/* Cliva compact 01 */'+toolsCSS+'</style>\n</head>\n<body class="font-cliva-outfit');
const fieldTools=doseCompile("lib/fieldTools.ts")+doseCompile("components/common/FieldTools.tsx",true)
 .replaceAll("useEffect(","kqe.useEffect(").replaceAll("useRef(","kqe.useRef(")
 .replaceAll("openBills(","kf(").replaceAll("accountBalance(","Gi(")
 .replaceAll("formatXOF(","O(").replaceAll("formatDate(","z(").replaceAll("(Link,","(le,");
if(billBase){
 const key="function SupplierView()";
 swap(html.slice(html.indexOf(key),html.indexOf("function VaccineVials(")),fieldTools.slice(fieldTools.indexOf(key),fieldTools.indexOf("function VaccineVials(")));
}else{
swap('function Ktt(){',fieldTools+'function Ktt(){');
swap('(0,Ve.jsx)(Ktt,{})','(0,Ve.jsx)(VaccineVials,{children:(0,Ve.jsx)(Ktt,{})})');
swap('(0,rn.jsx)(ppe,{})','(0,rn.jsx)(SupplierView,{}),(0,rn.jsx)(ppe,{})');
swap('className:"grid grid-cols-12 gap-4 md:gap-6",children:x.map(k=>','className:"cv-grid grid grid-cols-12 gap-4 md:gap-6",children:x.map(k=>');
swap('(0,Gc.jsx)("div",{className:L(t&&"pointer-events-none select-none"),children:k.def.render()})','(0,Gc.jsx)(CompactBlock,{title:k.def.title,editing:t,children:k.def.render()})');
swap('let [d,u]=(0,IB.useState)(false),m=()=>u(v=>!v);const printable=', 'let [compact,foldCard]=(0,IB.useState)(false),[d,u]=(0,IB.useState)(false),m=()=>u(v=>!v);const printable=');
swap('return(0,dm.jsxs)("div",{className:L("min-w-0 rounded-3xl border','return(0,dm.jsxs)("div",{className:L("cv-card min-w-0 rounded-3xl border');
swap('n&&p&&(0,dm.jsx)("div",{className:"flex flex-wrap items-center gap-2 print:hidden"', '!fold&&a&&(0,dm.jsx)("button",{type:"button",className:"cv-toggle print:hidden","aria-expanded":!compact,"aria-label":(compact?"Déplier ":"Replier ")+a,onClick:()=>foldCard(!compact),children:compact?"+":"−"}),n&&p&&(0,dm.jsx)("div",{className:"flex flex-wrap items-center gap-2 print:hidden"');
swap("(p||printable)&&(0,dm.jsx)(\"div\",{className:L(!p&&", "(p||printable)&&(0,dm.jsx)(\"div\",{className:L(!fold&&compact&&'cv-card-folded',!p&&");

}
const debtOps=doseCompile("",false,part("lib/services/payablesService.ts","export const cancelBill:","export const setPayAsSold:"))
 .replaceAll("produce(","X(").replaceAll("audit(","ne(").replaceAll("must(","W(");
const debtUi=doseCompile("components/payables/BillControl.tsx",true).replaceAll("formatDate(","z(").replaceAll("formatXOF(","O(");
swap("var vX={};ea(vX,",debtOps+"var vX={};ea(vX,");
swap("cancelBill:()=>d$e,createBill:","cancelBill:()=>cancelBill,correctSupplierBill:()=>correctSupplierBill,createBill:");
swap("function SupplierView()",debtUi+"function SupplierView()");
swap('s=e.kind==="depot_vente"?n:e.amount,r=Math.max(0,s-i)','s=e.status==="annulee"?0:e.kind==="depot_vente"?n:e.amount,r=Math.max(0,s-i)');
swap('function kVe(a){return a.bill.status','function kVe(a){if(a.bill.status==="annulee")return {text:"Annulée",cls:"bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300"};return a.bill.status');
swap('z(c.payments[c.payments.length-1].date)]})]})]})}var Hs','z(c.payments[c.payments.length-1].date)]})]}),(0,ba.jsx)(BillControl,{bill:c})]})}var Hs');

}
const actionTable='const removalActions={'+[...read("src/lib/removalActions.ts").matchAll(/"([a-zA-Z]+Service\.[a-zA-Z]+)":/g)].map(m=>JSON.stringify(m[1])+':(...args)=>M_e('+JSON.stringify(m[1])+')(...args)').join(',')+'};';
const reviewCode=(actionTable+doseCompile("lib/removalCatalog.ts")+doseCompile("lib/removal.ts")+doseCompile("lib/removalOps.ts")+doseCompile("lib/services/approvalsService.ts"))
 .replaceAll("produce(","X(").replaceAll("audit(","ne(").replaceAll("must(","W(").replaceAll("notify(","Ra(")
 .replaceAll("nextCode(","mt(").replaceAll("can(","bc(").replaceAll("deleteProduct(","CZ(")
 .replaceAll("deleteConsultation(","_Z(").replaceAll("setClientArchived(","VQ(").replaceAll("cancelInvoice(","GK(").replaceAll("applyMovement(","ds(").replaceAll("accountBalance(","Gi(");
const reviewUi=doseCompile("components/approvals/RemovalTools.tsx",true).replaceAll("(AppModal,","(pe,").replaceAll("useEffect(","kqe.useEffect(");
if(fullBase){
 const old=html.slice(html.indexOf("const removalLabels ="),html.indexOf("var AJ={};ea(AJ,"));
 if(old.length>25000||!old.length)throw Error("version des avals");
 swap(old,reviewCode+reviewUi);
}else{
swap("var AJ={};ea(AJ,{APPROVAL_STATUS:",reviewCode+reviewUi+"var AJ={};ea(AJ,{setRemovalMode:()=>setRemovalMode,requestRemoval:()=>requestRemoval,APPROVAL_STATUS:");
const astart=html.indexOf('wJ=(a,e,t)=>X(a,i=>{t.title.trim()');
const aend=html.indexOf('});var RJ={};',astart);
if(astart<0||aend-astart>5000||aend<astart)throw Error("aval");
swap(html.slice(astart,aend),"wJ=requestApproval,NJ=decideApproval,IJ=answerApproval");
swap('CZ=(a,e,t)=>X(a,i=>{aCe(e,','CZ=(a,e,t)=>X(a,i=>{guardRemoval(i,e,"produit");aCe(e,');
swap('_Z=(a,e,t)=>X(a,i=>{aCe(e,','_Z=(a,e,t)=>X(a,i=>{guardRemoval(i,e,"consultation");aCe(e,');
swap('VQ=(a,e,{id:t,archived:i,reason:n})=>X(a,s=>{','VQ=(a,e,{id:t,archived:i,reason:n})=>X(a,s=>{if(i)guardRemoval(s,e,"client");');
swap('GK=(a,e,{id:t,reason:i,remove})=>X(a,n=>{let s=W(n.invoices.find(r=>r.id===t));','GK=(a,e,{id:t,reason:i,remove})=>X(a,n=>{let s=W(n.invoices.find(r=>r.id===t));if(s.kind==="facture")guardRemoval(n,e,"facture");');
swap('label:"Nouvelle demande"})}),(0,Js.jsx)(Mi,','label:"Nouvelle demande"})}),(0,Js.jsx)(RemovalSettings,{}),(0,Js.jsx)(Mi,');
swap('c&&(0,Js.jsx)(A,{size:"xs",onClick:()=>r({d:"approuvee",note:""}),children:"Donner l\'aval"})','c&&(!a.removal||a.status==="en_attente")&&(0,Js.jsx)(A,{size:"xs",onClick:()=>r({d:"approuvee",note:""}),children:a.removal?"Valider et appliquer":"Donner l’aval"})');
swap('description:a.title,footer:(0,Js.jsxs)','description:a.title+(a.removal&&s?.d==="approuvee"?" · Exécution immédiate après confirmation. "+a.detail:""),footer:(0,Js.jsxs)');
swap('!e&&(0,Js.jsx)("p",{className:"mt-0.5 text-sm whitespace-pre-wrap','(!e||a.removal)&&(0,Js.jsx)("p",{className:"mt-0.5 text-sm whitespace-pre-wrap');
function gateIt(key,kind,id,condition=""){
 const gated='(0,Vc.jsx)(RemovalGate,{kind:"'+kind+'",id:'+id+',children:'+key+'})';
 if(!html.includes(gated))swap(key,condition?condition+"?"+key+":"+gated:gated);
}
gateIt('n("consultations","delete")&&(0,Ke.jsx)(A,{size:"sm",variant:"danger",onClick:()=>k(!0),children:"Supprimer"})',"consultation","r.id");
gateIt('(0,Hn.jsx)(mi,{module:"stock",action:"delete",children:(0,Hn.jsx)(A,{size:"sm",variant:"danger",onClick:()=>f(!0),children:"Supprimer"})})',"produit","g.id");
gateIt('(0,Ht.jsx)(A,{size:"sm",variant:"outline",startIcon:(0,Ht.jsx)(_q,{}),onClick:r.openModal,children:o.status==="archive"?"Restaurer":"Archiver"})',"client","o.id",'o.status==="archive"');
gateIt('(0,ha.jsx)(A,{size:"sm",variant:"ghost",className:"text-error-600",onClick:l.openModal,children:"Annuler le brouillon"})',"facture","b.id",'b.kind!=="facture"');
if(!html.includes('(RemovalGate, { kind: "facture", id: inv.id,')){
 const btn='(0, Vc.jsx)(A, { variant: "outline", size: "xs", onClick: () => set("remove"), children: "Supprimer" })';
 swap(btn,'(0, Vc.jsx)(RemovalGate, { kind: "facture", id: inv.id, children: '+btn+' })');
}
if(!html.includes('(RemovalGate, { kind: "dette"')){
 const from=html.indexOf('function BillControl('),to=html.indexOf('function SupplierView()',from);
 const old=html.slice(from,to);
 swap(old,old.replace('if (user?.roleId !== "dg")\n        return null;', 'if (user?.roleId !== "dg")\n        return b.status === "ouverte" && !b.payments.length ? (0, Vc.jsx)(RemovalGate, { kind: "dette", id: b.id }) : null;'));
}

swap('module:"clients",action:"update",children:[o.status==="archive"?','module:"clients",action:"update",fallback:o.status!=="archive"?(0,Vc.jsx)(RemovalGate,{kind:"client",id:o.id}):null,children:[o.status==="archive"?');
swap('y&&P&&b.kind!=="facture"?(0,ha.jsx)(A,{size:"sm",variant:"ghost",className:"text-error-600",onClick:l.openModal,children:"Annuler le brouillon"}):(0,Vc.jsx)(RemovalGate,{kind:"facture",id:b.id,children:', 'y&&(b.kind!=="facture"?P&&(0,ha.jsx)(A,{size:"sm",variant:"ghost",className:"text-error-600",onClick:l.openModal,children:"Annuler le brouillon"}):(0,Vc.jsx)(RemovalGate,{kind:"facture",id:b.id,children:P&&');
swap('children:"Annuler le brouillon"})}),!h&&!v&&Ka(b)', 'children:"Annuler le brouillon"})})),!h&&!v&&Ka(b)');
}
swap('var AJ={};ea(AJ,{setRemovalMode:', 'var AJ={};ea(AJ,{directorRemoval:()=>directorRemoval,setRemovalMode:');
swap('try{E=m?u.submit(I,S,R,w):I(S,R,w)}','try{const refusal=reviewBeforeRun(S,R,MF(I),w);if(refusal){if(refusal!=="Demande de validation requise.")e.show("error",refusal);return {ok:false,error:refusal}}E=m?u.submit(I,S,R,w):I(S,R,w)}');
swap('(0,go.jsx)(NewsBand,{},c?.id)','(0,go.jsx)(RemovalPrompt,{},"suppression-"+c?.id),(0,go.jsx)(NewsBand,{},c?.id)');
swap('let n=i.payments.find(d=>d.opKey===t.opKey);','if(i.voidReceipts?.some(x=>x.payment.opKey===t.opKey))q("Cet encaissement a été annulé.");let n=i.payments.find(d=>d.opKey===t.opKey);');
for(const [tag,v,kind] of [['dr','k','encaissement'],['ai','Z','depense']]){
 const key='columns:[{key:"c",header:"R\\xE9f.",primary:!0,render:'+v+'=>(0,'+tag+'.jsx)("span",{className:"font-medium",children:'+v+'.code})}';
 swap(key,'columns:[{key:"review",header:"Action",render:'+v+'=>'+(kind==="depense"?'Z.status==="rejetee"?(Z.voidReason?"Annulée":"—"):':'')+'(0,Vc.jsx)(RemovalGate,{kind:"'+kind+'",id:'+v+'.id})},'+key.slice(9));
}
swap('emptyTitle:"Aucun mouvement",columns:[','emptyTitle:"Aucun mouvement",columns:[{key:"review",header:"Action",render:n=>n.opKey?.startsWith("undo-move:")?"Contrepassation":i.movements.some(x=>x.opKey==="undo-move:"+n.id)?"Inversé":(0,Vc.jsx)(RemovalGate,{kind:"mouvement",id:n.id})},');
const exam='(m.status==="brouillon"?d:n?.roleId==="dg")&&(0,_l.jsx)(A,{size:"xs",variant:"ghost",className:"text-error-600",onClick:()=>t(oie,{id:m.id}),children:"Supprimer"})';
swap(exam,'(0,Vc.jsx)(RemovalGate,{kind:"examen",id:m.id,children:'+exam+'})');
const reportRemoval=doseCompile("",true,part("components/reports/WrittenReportsPage.tsx","function ReportRemoval(","export default function WrittenReportsPage")).replaceAll("(Button,","(A,");
swap('function RemovalSettings()',reportRemoval+'function RemovalSettings()');
swap('_.report&&(_.report.authorId===t?.id||t?.roleId==="dg")','(0,Vc.jsx)(ReportRemoval,{row:_,remove:()=>g(_.report)}),_.report&&(_.report.authorId===t?.id||t?.roleId==="dg")');
swap(',(0,ji.jsx)(A,{size:"xs",variant:"ghost",onClick:()=>g(_.report),children:"Retirer"})','');

}
function medicalUpgrade(){
 if(!ownerBase)swap('function Due({patient:a}){let{run:e}=B(),[t,i]=(0,EMe.useState)([]);','function Due({patient:a,done:t,change:changeChecks}){let{run:e}=B(),i=fn=>changeChecks(fn(t));');
 const start=ownerBase?html.indexOf("let medComponents;function clinicalBundle()"):html.indexOf("function P7({value:a,onChange:e,lockParties:");
 const end=html.indexOf("be();oe();rb();ie();Ot();Rh();var zue=",start);
 if(start<0||end<start||end-start>180000)throw Error("Éditeur de consultation incompatible");

 const files="components/consultations/";
 const editor=read("src/"+files+"ConsultationEditor.tsx");
 const source=read("src/"+files+"OwnerReport.tsx")+"\n"+read("src/"+files+"ClinicalReview.tsx")+"\n"+editor.slice(editor.indexOf("export default function ConsultationEditor"));
 const bundle=doseCompile("",true,source);
 const map=`const waNumber=Nr,LAB_PARAMS=wI,userName=ce,patientName=Ca,clientName=ot,rxClinicTotal=dj,CONTEXT_LABELS=LO,examModule=v2,examSystems=mre,vitalsText=nj,lifestyleText=b2,formatXOF=O,formatDateTime=Pe,ExamFileList=A7,EXAM_MODULES=RO,PrintHeader=ki,rxDrugName=Ml,ConsultationSheet=Aue,
 nacKind=EO,NacChecklist=Due,WeightByMeasures=que,normText=E4,weightVsBreed=FO,AddToAgendaButton=Vg,ArchiveBanner=H_,ConsultPhotoField=jO,systemExamSummary=Qh,CLINICAL_VALIDATORS=bf,roleIn=al,LifestyleEditor=Tue,lifestyleFilled=y7,CareStepsPlanner=Bue,ExamFilesEditor=S7,AdviceEditor=Vp,QuickChips=Gg,VitalField=zf,useVitalNorm=MA,vitalAlerts=joe,AdministeredEditor=jue,VaccinesEditor=V6,ComponentCard=ae,DemoNotice=zt,FormGrid=fe,NumberField=ue,SelectField=Q,TextAreaField=he,TextField=V,Button=A,canReceive=sb,roleLabel=hi,useOptions=ht,PlusIcon=Ge,TrashBinIcon=Ko,formatDate=z,isoLocal=Lt,patientProfile=sC,tariffPrice=e1,EXAM_CATALOG=TO,suggestExams=SMe,suggestModules=AMe,ContinuityCard=Sue,RxDraftEditor=X6,rxFilled=yd,cn=L,emptyConsultation=GMe,SNIPPETS=ZQe;`;
 swap(html.slice(start,end),'let medComponents;function clinicalBundle(){if(medComponents)return medComponents;'+map+'\n'+bundle+'\nreturn medComponents={ConsultationEditor,ClinicalPaper,ClinicalReview,clinicalEmpty,ClinicalGrid,clinicalLines,OwnerReport,ownerItems,ownerPDF}}function P7(props){return Vc.jsx(clinicalBundle().ConsultationEditor,props)}');
 if(!ownerBase){
 swap('isEmpty:y=>!y.v.reason.trim()&&!y.v.anamnesis.trim()&&!y.v.exam.trim()&&!y.v.diagnosis.trim()&&!yd(y.rx).length','isEmpty:y=>clinicalBundle().clinicalEmpty(y)');
 swap('(0,Ke.jsx)(Aue,{c:r})','(0,Ke.jsx)(clinicalBundle().ClinicalPaper,{v:r})');
 swap('!H&&(0,Ke.jsx)(PMe,{c:r})','!H&&(0,Ke.jsx)(ae,{title:"Aperçu médical complet",className:"print:hidden",collapsible:"closed",summary:"Toutes les rubriques et pièces jointes",children:(0,Ke.jsx)(clinicalBundle().ClinicalReview,{v:r})}),!H&&(0,Ke.jsx)(PMe,{c:r})');
 }
 swap('function Hue({id:a}){let{db:e','function Hue({id:a}){const [ownerMode,setOwnerMode]=(0,tp.useState)(false);let{db:e');
 swap('clinicalBundle().ClinicalPaper,{v:r}','clinicalBundle().ClinicalPaper,{v:r,client:ownerMode}');
 swap('onClick:()=>_(!0),children:"Fiche (1 page)"})','onClick:()=>{setOwnerMode(false);_(!0)},children:"Fiche médicale"}),(0,Ke.jsx)(A,{size:"sm",variant:"outline",onClick:()=>{setOwnerMode(true);_(!0)},children:"Compte rendu propriétaire · PDF"})');
}
medicalUpgrade();
const paperCore=doseCompile("lib/paperVisit.ts").replaceAll("must(","W(").replaceAll("audit(","ne(").replaceAll("can(","bc(");
const paperComponents=doseCompile("components/consultations/PaperDesk.tsx",true);
swap('let medComponents;function clinicalBundle()',paperCore+'\nlet paperViews;function paperBundle(){if(paperViews)return paperViews;const useRouter=bt,Link=le,formatXOF=O,formatDate=z,patientName=Ca,clientName=ot,createConsultation=Mv,patientProfile=sC,tariffPrice=e1,useOptions=ht,NumberField=ue,TextField=V,SelectField=Q,Button=A;\n'+paperComponents+'\nreturn paperViews={PaperDesk,PaperBasket,paperForBasket,QuickActs}}\nlet medComponents;function clinicalBundle()');
swap('createCompanions(i,e,i.consultations[0],t.groupIds),','createCompanions(i,e,i.consultations[0],t.groupIds),paperImport(i,e,i.consultations[0],t.paperOrigin),');
swap('AZ=(a,e,t)=>{try{t.reason.trim()', 'AZ=(a,e,t)=>{try{if(t.paperActs?.length&&(!["dg","vet"].includes(e.user.roleId)||t.channel!=="sur place"||paperActsError(t.paperActs)))q("Vérifiez le libellé, le prix et la quantité des actes.");t.reason.trim()');
swap('t.lines.some(f=>f.productId||f.molecule?.trim())||q("Ajoutez','t.paperActs?.length||t.lines.some(f=>f.productId||f.molecule?.trim())||q("Ajoutez');
swap('acts:[{id:`act-${Date.now().toString(36)}`,label:t.channel','acts:t.paperActs?.length?t.paperActs:[{id:`act-${Date.now().toString(36)}`,label:t.channel');
swap('let l=o.data,c=Th(i,e,{patientId:n','let l=o.data,c=!t.lines.length&&t.paperActs?.length?{ok:true,db:i,data:""}:Th(i,e,{patientId:n');
swap('t.lines.length||q("Ajoutez au moins un produit.");let s;if(t.clientId)','t.lines.length||t.paperVisit||q("Ajoutez au moins un produit.");let s;if(t.clientId)');
swap('m=no({lines:d,taxes:u});i.invoices.unshift','m=(d.push(...paperSaleLines(i,e,s.id,o,t.paperVisit,t.lines)),no({lines:d,taxes:u}));i.invoices.unshift');
swap('function $fe(){let','function $fe(){const [paperActs,setPaperActs]=Xx.useState([]);let');
swap('&&!!p&&yd(g).length>0,_=','&&!!p&&(yd(g).length>0||o==="sur place"&&paperActs.length>0),_=');
swap('channel:o,vetId:p,lines:yd(g)','channel:o,paperActs:o==="sur place"?paperActs:void 0,vetId:p,lines:yd(g)');
swap('v(E.data),y(E.db.prescriptions.filter','v(E.data),E.data.orderId&&y(E.db.prescriptions.filter');
swap('S=h&&w?`Bonjour ${tc(I)}','S=h&&w&&N.length?`Bonjour ${tc(I)}');
swap('P=I?.phone?`https://wa.me/${Nr(I.phoneCode,I.phone)}?text=${qs(Db(a,S))}','P=I?.phone&&N.length?`https://wa.me/${Nr(I.phoneCode,I.phone)}?text=${qs(Db(a,S))}');
swap('M=()=>{v(null),r(r8e)','M=()=>{setPaperActs([]),v(null),r(r8e)');
swap('pageTitle:"Ordonnance rapide",subtitle:"Appel, appel vid\\xE9o : prescrire tout de suite, compl\\xE9ter les fiches ensuite"','pageTitle:"Ordonnance rapide",subtitle:"Sur place ou à distance · préparer le passage au comptoir et compléter la visite ensuite"');
swap('onClick:_,disabled:!C,children:"Cr\\xE9er et imprimer"','onClick:_,disabled:!C,children:"Créer et transmettre au comptoir"');
swap('title:`Ordonnance ${N[0]?.orderCode??""} pr\\xEAte`','title:N.length?`Ordonnance ${N[0]?.orderCode??""} prête`:"Actes transmis au comptoir"');
swap('(0,Cn.jsx)(A,{size:"sm",onClick:()=>y(N)','(0,Cn.jsx)(le,{className:"text-brand-600",href:"/stock/vente?client="+h.clientId,children:"Ouvrir le comptoir"}),N.length>0&&(0,Cn.jsx)(A,{size:"sm",onClick:()=>y(N)');
swap('children:"La consultation \\xE0 distance"','children:"La consultation à compléter"');
swap('["sur place","Sur place"]].map(([R,E])','["sur place","Sur place · papier"]].map(([R,E])');
swap('(0,Cn.jsxs)("div",{children:[(0,Cn.jsx)(V,{label:"Motif"','o==="sur place"&&Vc.jsx(paperBundle().QuickActs,{acts:paperActs,change:setPaperActs,patientId:s.patientId}),(0,Cn.jsxs)("div",{children:[(0,Cn.jsx)(V,{label:"Motif"');
swap('(0,ap.jsx)(P7,{value:p,onChange:f,rx:u,onRx:m})','Vc.jsx(paperBundle().PaperDesk,{patientId:p.patientId},p.patientId),(0,ap.jsx)(P7,{value:p,onChange:f,rx:u,onRx:m})');
swap('xs=k.reduce((ve,Ba)=>ve+Math.round(Ba.qty*Ba.unitPrice','[paperId,choosePaper]=Xl.useState(""),paper=s==="existant"&&n("facturation","create")?a.consultations.find(x=>x.id===paperId&&x.clientId===c?.id&&x.establishmentId===i?.id&&x.context==="clinique"&&x.fromQuickRx&&!x.invoiceId&&x.acts.some(y=>y.unitPrice>0)):undefined,combined=[...k,...(paper?.acts||[]).map(x=>({...x,discountPct:0}))],xs=combined.reduce((ve,Ba)=>ve+Math.round(Ba.qty*Ba.unitPrice');
swap('Ua=no({lines:k.map','Ua=no({lines:combined.map');
swap('d(Ba),C(ve.lines),me({orderCode:','d(Ba),C(ve.lines),choosePaper(paperBundle().paperForBasket(a,ve.lines)||""),me({orderCode:');
swap('j(null),me(null)},ke=n("encaissement","create")&&k.length>0','j(null),me(null),choosePaper("")},ke=n("encaissement","create")&&combined.length>0');
swap('lines:k,rxSkipped:te?.','lines:k,paperVisit:paper?{id:paper.id,version:JSON.stringify(paper.acts)}:undefined,rxSkipped:te?.');
swap('me(null),C([])},className:"text-theme-xs font-medium text-brand-700 underline','me(null),choosePaper(""),C([])},className:"text-theme-xs font-medium text-brand-700 underline');
swap('k.length===0?(0,qe.jsx)("p",{className:"rounded-xl border border-dashed','Vc.jsx(paperBundle().PaperBasket,{client:s==="existant"?c?.id:undefined,id:paper?.id,choose:choosePaper}),combined.length===0?(0,qe.jsx)("p",{className:"rounded-xl border border-dashed');
swap('(0,La.jsx)("div",{className:"pointer-events-none absolute inset-0 flex items-center justify-center","aria-hidden":!0','(0,La.jsx)("div",{className:"pointer-events-none absolute inset-0 flex items-center justify-center",style:a==="Bon de livraison"?{display:"none"}:void 0,"aria-hidden":!0');

swap('n("facturation","create")&&(0,Tr.jsx)("button",{type:"button",onClick:()=>{let C=i(If,','g.fromQuickRx&&g.context==="clinique"&&n("facturation","create")?Vc.jsx("strong",{children:"Inclus au panier"}):n("facturation","create")&&(0,Tr.jsx)("button",{type:"button",onClick:()=>{let C=i(If,');
swap('children:O(y+h)})]})]}),(0,Tr.jsxs)','children:O(y+h+(g?.fromQuickRx&&g.context==="clinique"&&n("facturation","create")?v:0))})]})]}),(0,Tr.jsxs)');
swap('n("prescriptions","create")&&Y.clientId&&Y.invoiceId','Y.lines.some(x=>!x.rxId)&&!Y.lines.some(x=>x.rxId)&&n("prescriptions","create")&&Y.clientId&&Y.invoiceId');
}
{
 const start=html.indexOf('SNIPPETS=ZQe;',html.indexOf('let medComponents;'))+'SNIPPETS=ZQe;'.length;
 const end=html.indexOf('return medComponents={',start);
 if(start<100||end<start)throw Error('Module médical introuvable');
 const dir="src/components/consultations/";
 const editor=read(dir+"ConsultationEditor.tsx");
 const bundle=doseCompile("",true,read(dir+"OwnerReport.tsx")+"\n"+read(dir+"ClinicalReview.tsx")+"\n"+editor.slice(editor.indexOf("export default function ConsultationEditor")));
 html=html.slice(0,start)+'\n'+bundle+'\n'+html.slice(end);
 swap("clinicalLines,OwnerReport,ownerItems,ownerPDF}}function P7","clinicalLines,OwnerReport,ownerItems,ownerPDF,OwnerSelection}}function P7");
 const prepare=doseCompile("lib/fastVisit.ts");
 const menu=doseCompile("components/prescriptions/FastMenu.tsx",true).replaceAll("(Link,","(le,");
 const fast=doseCompile("components/farms/RuralPDF.tsx",true)+doseCompile("components/prescriptions/FastVisit.tsx",true)+doseCompile("components/prescriptions/QuickRxPage.tsx",true);
 const bindings='const Link=le,Button=A,OwnerSelection=clinicalBundle().OwnerSelection,QuickActs=paperBundle().QuickActs,formatDate=z,SelectField=Q,VaccinesEditor=V6,NumberField=ue,TextField=V,injectionPrice=_v,useOptions=ht,useToast=sl,baseRole=ut,EMPTY_RX_LINE=G6,rxFilled=yd,rxProblem=TA,quickPrescription=AZ,greetName=tc,rxDrugName=Ml,waNumber=Nr,waText=qs,signed=Db,PageBreadcrumb=ge,ComponentCard=ae,FormGrid=fe,TextAreaField=he,SPECIES=au,optionsOf=Rt,sourceOptions=$A,cn=L,QuickChips=Gg,RxDraftEditor=X6,OrderPrint=gx;';
 const a=html.indexOf('function $fe(){'),b=html.indexOf('be();oe();et();Ne();ie();XM();var jfe=',a);
 if(a<0||b<a)throw Error("Ordonnance rapide introuvable");
 html=html.slice(0,a)+prepare+menu+'\nlet fastComponents;function fastBundle(){if(fastComponents)return fastComponents;'+bindings+'\n'+fast+'\nreturn fastComponents={FastCare,FastFarm,QuickRxPage,RuralPDF}}function $fe(){return Vc.jsx(fastBundle().QuickRxPage,{})}'+html.slice(b);
 swap('(0,On.jsxs)("nav",{className:"mb-6",children:[v&&','v&&Vc.jsx(FastMenu,{groups:x,label:k=>s("items."+k)}),(0,On.jsxs)("nav",{className:"mb-6",children:[v&&');
 const qa=html.indexOf("AZ=(a,e,t)=>{try{if(t.paperActs"),qb=html.indexOf("});function DZ(a,e)",qa);
 if(qa<0||qb<qa||qb-qa>4000)throw Error("Service rapide incompatible");
 const quick=doseCompile("lib/services/quickRxService.ts").replaceAll("quickRegister(","nC(").replaceAll("createConsultation(","Mv(").replaceAll("createPrescriptionOrder(","Th(").replaceAll("createTask(","eC(").replaceAll("addDays(","se(");
 html=html.slice(0,qa)+"AZ=(()=>{"+quick+";return quickPrescription})()"+html.slice(qb);
 swap('s.invoiceId&&i.administered&&q("Consultation','s.invoiceId&&i.administered&&JSON.stringify(i.administered)!==JSON.stringify(s.administered??[])&&q("Consultation');
 const saved='(0, Vc.jsx)(VisitReport, { visit: saved }), ';
 if(!html.includes(saved+'(0, Vc.jsxs)("details"'))swap(saved,saved+'(0, Vc.jsxs)("details", { children: [(0, Vc.jsx)("summary", { className: "cursor-pointer", children: "PDF et WhatsApp" }), (0, Vc.jsx)(RuralPDF, { farm: farm, visit: saved })] }), ');
 swap("let fastComponents;function fastBundle()", "function RuralPDF(props){return Vc.jsx(fastBundle().RuralPDF,props)}let fastComponents;function fastBundle()");
}
}
{
 const core=doseCompile("lib/ruralOrder.ts").replaceAll("can(","bc(").replaceAll("herdGroups(","H7(").replaceAll("speciesOf(","Ns(").replaceAll("produce(","X(").replaceAll("audit(","ne(");
 const desk=doseCompile("components/prescriptions/RuralDesk.tsx",true);
 const start=html.indexOf("function FastFarm() {"),stop=html.indexOf('"use strict";',start);
 if(start<0||stop<start||stop-start>12000)throw Error("Module de rente incompatible");
 const fastFarm=read("src/components/prescriptions/FastVisit.tsx");
 const farmCode=doseCompile("",true,fastFarm.slice(fastFarm.indexOf("export function FastFarm")));
 html=html.slice(0,start)+'const createPrescriptionOrder=Th,validatePrescriptionOrder=E3;\n'+desk+'\n'+farmCode.slice(farmCode.indexOf('function FastFarm('))+html.slice(stop);
 swap("let fastComponents;function fastBundle()",core+'\nfunction RuralDesk(props){return Vc.jsx(fastBundle().RuralDesk,props)}let fastComponents;function fastBundle()');
 swap('return fastComponents={FastCare,FastFarm,QuickRxPage,RuralPDF}', 'return fastComponents={FastCare,FastFarm,QuickRxPage,RuralPDF,RuralDesk}');
 const h='quick ? write && (0, Vc.jsxs)(Vc.Fragment, { children: [(0, Vc.jsxs)(A, { size: "sm", onClick: () => setDraft(fresh())';
 if(!html.includes('!quick && (0, Vc.jsx)(RuralDesk, { farm: farm })'))swap(h,'!quick && (0, Vc.jsx)(RuralDesk, { farm: farm }), '+h);
 swap('let r=W(i.patients.find(v=>v.id===t.patientId),"Choisissez l\'animal.");r.vitalStatus','let subject=t.rural?ruralSubject(i,e,t):void 0,r=subject??W(i.patients.find(v=>v.id===t.patientId),"Choisissez l\'animal.");r.vitalStatus');
 swap('return{...v,patientId:r.id,consultationId:t.consultationId','return{...v,rural:subject?.rural,patientId:r.id,consultationId:t.consultationId');
 swap('orderNote:s.orderNote,orderAdvice:d,patientId:s.patientId','orderNote:s.orderNote,rural:s.rural,orderAdvice:d,patientId:s.patientId');
 swap('function X6({value:a,onChange:e,patientId:t,contextText:i})','function X6({value:a,onChange:e,patientId:t,contextText:i,rural})');
 const follow='(0,Wi.jsxs)("div",{className:"mt-3 grid grid-cols-1 gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-2 dark:bg-white/5"';
 swap(follow,'!rural&&'+follow);
 const hint='a.lines.length>0&&(0,Wi.jsx)("span",{className:"text-theme-xs text-gray-500",children:"Enregistr';
 swap(hint,'!rural&&'+hint);
 swap('r=!!i&&pUe.includes(i.species)','r=!!t.rural||!!i&&pUe.includes(i.species)');
 swap('(0,oo.jsx)("strong",{children:"Animal :"})," ",i?', '(0,oo.jsx)("strong",{children:t.rural?"Groupe :":"Animal :"})," ",t.rural?[t.rural.species+" × "+t.rural.count,t.rural.mark].filter(Boolean).join(" · "):i?');
 swap('children:"Identification :"})," ",i?.code??','children:"Identification :"})," ",t.rural?.target??(t.rural?"À rattacher":i?.code)??');
 swap('Ca(t,g.lines[0].patientId)','ruralLabel(g.lines[0].rural)??Ca(t,g.lines[0].patientId)');
 swap('u?.name??"Animal"," \\xB7 ",m?.name','ruralLabel(d.rural)??u?.name??"Animal"," \\xB7 ",m?.name');
 swap('Ca(t,f.patientId)','ruralLabel(f.rural)??Ca(t,f.patientId)');
 swap('pour ${m?.name??"votre animal"} :','pour ${ruralLabel(s.rural)??m?.name??"votre animal"} :');
 swap('ordonnance de ${g?.name??"votre animal"} du','ordonnance de ${ruralLabel(p.rural)??g?.name??"votre animal"} du');
}
new Function(html.slice(html.indexOf("<script>")+8,html.lastIndexOf("</script>")));
fs.writeFileSync(process.argv[3],html);
