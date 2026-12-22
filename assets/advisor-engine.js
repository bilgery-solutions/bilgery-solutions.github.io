/* Bilgery Solutions: reusable, deterministic project analysis & quote engine.
   This is local text/rule processing, not a generative AI API. All prices are net. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.BilgeryAdvisorEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const config=Object.freeze({
    professional:Object.freeze({id:'professional',title:'Professionelle Website',setup:1290,monthly:19}),
    intelligent:Object.freeze({id:'intelligent',title:'Intelligente Website',setup:2490,monthly:34}),
    // Explicitly agreed policy: transparent, non-binding guide prices for standard add-ons.
    estimateExtras:true,extraPage:190,extraProcess:690,extraProcessMonthly:10,
    maxPricedPages:5
  });
  const projects=Object.freeze({new:'Neue Website',relaunch:'Relaunch einer bestehenden Website',undecided:'Projektart noch offen'});
  const industries=Object.freeze({craft:'Handwerk / Bau',property:'Immobilienvermittlung',services:'Dienstleistung',other:'Andere Branche',undecided:'Branche noch offen'});
  const features=Object.freeze({
    qualify:{title:'Qualifizierte Projektanfragen',desc:'Geführtes Anfrageformular mit den wichtigsten Projektdaten.',group:'acquisition'},
    quote:{title:'Kostenschätzung & Angebotsentwurf',desc:'Unverbindliche Kalkulation anhand vereinbarter Preisregeln.',group:'acquisition'},
    service:{title:'Digitaler Kundenservice',desc:'Kundenanliegen strukturiert erfassen und zur Bearbeitung vorbereiten.',group:'service'},
    appointment:{title:'Terminwünsche erfassen',desc:'Terminanfragen mit Wunschtermin und relevanten Angaben; keine Kalenderintegration.',group:'appointment'}
  });
  const workflowLabels={
    acquisition:'Geführte Kunden- bzw. Projektanfrage',service:'Digitaler Kundenservice',appointment:'Strukturierte Terminanfrage'
  };
  const EUR=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0});
  const money=n=>EUR.format(n);
  const own=(m,k)=>Object.prototype.hasOwnProperty.call(m,k);
  const checkedKey=(map,key,fallback)=>own(map,key)?key:fallback;
  function normalize(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ß/g,'ss').replace(/ae/g,'a').replace(/oe/g,'o').replace(/ue/g,'u');}
  function clauses(text){return normalize(text).split(/[.!?;\n]+|\b(?:aber|sondern|jedoch|stattdessen)\b/g);}
  function affirmative(text,re){
    for(const sentence of clauses(text)){
      const match=re.exec(sentence);
      if(!match)continue;
      const before=sentence.slice(Math.max(0,match.index-45),match.index);
      // A conservative negation check; detected settings always remain editable.
      if(/\b(?:kein\w*|ohne|nicht|weder)\b[^,;]{0,36}$/.test(before))continue;
      return true;
    }
    return false;
  }
  function analyze(input){
    const text=String(input||'').trim().slice(0,1500),n=normalize(text);
    let industry='undecided',project='undecided',pages=null;
    if(/\b(?:immobilienmakler\w*|maklerburo\w*|immobilienvermittl\w*|immobilienagentur\w*|verkaufsmandat\w*|immobilienverkauf\w*)\b/.test(n))industry='property';
    else if(/\b(?:maler\w*|handwerk\w*|bauunternehmen\w*|baubetrieb\w*|schreiner\w*|tischler\w*|metallbau\w*|elektriker\w*|elektrobetrieb\w*|sanitar\w*|heizungsbau\w*|renovierung\w*|dachdecker\w*|fliesenleger\w*|gartenbau\w*)\b/.test(n))industry='craft';
    else if(/\b(?:dienstleist\w*|beratung\w*|kanzlei\w*|praxis\w*|friseur\w*|fotograf\w*|agentur\w*|coaching\w*|studio\w*|coach\w*)\b/.test(n))industry='services';
    if(/\b(?:keine|noch keine|ohne)\s+(?:eigene\s+|bestehende\s+)?(?:website|webseite|homepage)\b|\berste\s+(?:website|webseite|homepage)\b|\bneu\s+gegrundet\b/.test(n))project='new';
    else if(/\b(?:bestehend\w*|aktuell\w*|alt\w*|veraltet\w*)\s+(?:unternehmens)?(?:website|webseite|homepage)\b|\b(?:relaunch|redesign|modernisier\w*|uberarbeit\w*|moderner\w*\s+design)\b/.test(n))project='relaunch';
    else if(/\b(?:neu\w*\s+(?:website|webseite|homepage)|website\s+erstellen|grundung|neugrundung)\b/.test(n))project='new';
    const pageMatch=n.match(/\b(\d{1,2}|ein\w*|zwei|drei|vier|funf|sechs|sieben|acht|neun|zehn)\s+(inhaltsseiten|unterseiten|seiten)\b/);
    if(pageMatch){
      const numbers={ein:1,eine:1,einen:1,einer:1,zwei:2,drei:3,vier:4,funf:5,sechs:6,sieben:7,acht:8,neun:9,zehn:10};
      let value=Number(pageMatch[1])||numbers[pageMatch[1]];
      if(pageMatch[2]==='unterseiten'&&value>0)value++;
      if(value>0)pages=value>5?'custom':String(value);
    }else if(/\bone[ -]?pager\b|\beine\s+seite\b/.test(n))pages='1';
    const active=[];
    if(affirmative(text,/\b(?:kostenschatz\w*|preisrechner\w*|angebotsrechner\w*|kalkulat\w*|angebotsentwurf\w*|angebotsvorbereitung\w*|angebotserstell\w*|vorbereit\w*\s+angebot\w*|automatisch\w*\s+angebot\w*)\b/))active.push('quote');
    if(affirmative(text,/\b(?:projektanfrag\w*|vorqualifiz\w*|qualifizier\w*\s+anfrag\w*|strukturiert\w*\s+(?:kunden)?anfrag\w*|anfrag\w*\s+(?:automatisch|strukturier\w*|mit\s+(?:foto\w*|eckdaten|angaben))|eigentu\w*\s*anfrag\w*|bewertungsanfrag\w*|verkaufsmandat\w*|kundenanfrag\w*\s+(?:vorbereit\w*|qualifizier\w*))\b/))active.push('qualify');
    if(affirmative(text,/\b(?:kundenservice\w*|kundenanlieg\w*|schadensmeld\w*|serviceanfrag\w*|reparaturanfrag\w*|supportanfrag\w*)\b/))active.push('service');
    if(affirmative(text,/\b(?:terminwunsch\w*|terminwunsche|besichtigungstermin\w*|beratungstermin\w*|terminanfrag\w*|terminbuch\w*|terminvereinbar\w*|online[- ]?termin\w*)\b/))active.push('appointment');
    const custom=[];
    if(affirmative(text,/\b(?:crm|onoffice|flowfact|schnittstell\w*|api\b|erp|datenimport\w*|softwareanbind\w*|kalendersynchron\w*|kalenderanbind\w*|kalenderintegration\w*|google[- ]?calendar|outlook[- ]?kalender|terminbuch\w*|automatisch\w*\s+terminbuch\w*|online[- ]?terminbuch\w*)\b/))custom.push('Systemanbindung / externe Schnittstelle');
    if(affirmative(text,/\b(?:onlineshop\w*|online[- ]?zahlung\w*|zahlungssystem\w*|buchungssystem\w*|kundenlogin\w*|mitgliederbereich\w*|chatbot\w*|ki[- ]?agent\w*|mehrsprach\w*|objektimport\w*|markwert\w*|marktwertrechner\w*|wertrechner\w*|automatisch\w*\s+immobilienbewertung\w*)\b/))custom.push('Individuelle Zusatzfunktion');
    const goals=[];
    if(/\b(?:google|suchmaschine\w*|seo|gefunden\s+werden|sichtbar\w*)\b/.test(n))goals.push('Bei Google sichtbarer werden');
    if(/\b(?:kunden\s+gewinnen|neue\s+kunden|mehr\s+anfrag\w*|mehr\s+auftrage|leads|kundenanfrag\w*)\b/.test(n))goals.push('Kundenanfragen gewinnen');
    if(/\b(?:weniger\s+buroarbeit|zeit\s+sparen|ruckfrag\w*|automatisier\w*|manual\w*|manuell\w*|entlast\w*)\b/.test(n))goals.push('Wiederkehrende Arbeit reduzieren');
    if(/\b(?:professionell\w*|modern\w*|hochwertig\w*|prasentier\w*|vertrauen)\b/.test(n))goals.push('Professioneller auftreten');
    return {text,industry,project,pages,features:[...new Set(active)],custom,goals};
  }
  function featureDescription(id,industry){
    const map={
      craft:{qualify:'Projekt mit Gewerk, Ort, Menge und Zeitraum erfassen.',quote:'Flächen und Leistungen kalkulieren, Preisrahmen und Angebotsentwurf vorbereiten.',service:'Service- oder Reparaturanliegen mit den nötigen Eckdaten erfassen.',appointment:'Terminwünsche für Besichtigung oder Rückruf sammeln.'},
      property:{qualify:'Eigentümer- und Interessentenanfragen mit Objektangaben und Verkaufsabsicht erfassen.',quote:'Objektangaben für eine persönliche Immobilienbewertung vorbereiten – kein automatischer Marktwert.',service:'Objektbezogene Anliegen strukturiert erfassen.',appointment:'Besichtigungs- oder Beratungstermin anfragen.'},
      services:{qualify:'Leistungsbedarf und Rahmenbedingungen vor dem Erstgespräch erfassen.',quote:'Leistungsumfang anhand vereinbarter Preisregeln kalkulieren.',service:'Serviceanliegen geordnet zur Bearbeitung übergeben.',appointment:'Beratungs- oder Rückrufwünsche erfassen.'}
    };
    return map[industry]?.[id]||features[id]?.desc||'';
  }
  function evaluate(input,prices=config){
    const industry=checkedKey(industries,input.industry,'undecided'),project=checkedKey(projects,input.project,'undecided');
    const pageNumber=Number(input.pages);
    const pages=input.pages==='custom'?'custom':Number.isInteger(pageNumber)&&pageNumber>=1&&pageNumber<=prices.maxPricedPages?pageNumber:1;
    const selected=[...new Set(Array.isArray(input.features)?input.features.filter(key=>own(features,key)):[])];
    const groups=[...new Set(selected.map(key=>features[key].group))];
    const plan=groups.length?prices.intelligent:prices.professional;
    const lines=[{id:'base',title:'Individuelle Website – Basis',detail:'Individuell gestalteter Onepager, Kontaktformular, SEO-Grundlagen, Hosting und technische Wartung',setup:prices.professional.setup,monthly:prices.professional.monthly,status:'standard'}];
    // The first workflow upgrades the existing basis, preserving the fixed package price.
    groups.forEach((g,i)=>{
      const ids=selected.filter(key=>features[key].group===g);
      const title=g==='acquisition'&&ids.includes('quote')?(industry==='property'?'Strukturierte Bewertungsanfrage':'Projektanfrage mit Kostenschätzung und Angebotsvorbereitung'):g==='acquisition'&&industry==='property'?'Geführte Eigentümer- und Interessentenanfrage':workflowLabels[g];
      const detail=ids.map(key=>featureDescription(key,industry)).join(' ');
      if(i===0)lines.push({id:g,title,detail,setup:prices.intelligent.setup-prices.professional.setup,monthly:prices.intelligent.monthly-prices.professional.monthly,status:'standard'});
      else lines.push({id:g,title,detail,setup:prices.estimateExtras?prices.extraProcess:null,monthly:prices.estimateExtras?prices.extraProcessMonthly:null,status:prices.estimateExtras?'estimate':'review'});
    });
    if(pages==='custom')lines.push({id:'pages',title:'Weitere individuelle Inhaltsseiten',detail:'Mehr als fünf Seiten – Struktur und Umfang persönlich abstimmen.',setup:null,monthly:null,status:'review'});
    else if(pages>1)lines.push({id:'pages',title:(pages-1)+' zusätzliche Standard-Inhaltsseite'+(pages>2?'n':''),detail:pages+' Inhaltsseiten insgesamt, Aufbau und Inhalte abstimmen.',setup:prices.estimateExtras?(pages-1)*prices.extraPage:null,monthly:prices.estimateExtras?0:null,status:prices.estimateExtras?'estimate':'review'});
    if(input.custom)lines.push({id:'custom',title:'Individuelle Anforderungen / Integrationen',detail:'Machbarkeit, externe Kosten und Umfang persönlich prüfen.',setup:null,monthly:null,status:'review'});
    const total=lines.reduce((r,l)=>({setup:r.setup+(l.setup??0),monthly:r.monthly+(l.monthly??0)}),{setup:0,monthly:0});
    const pending=lines.some(l=>l.status==='review'),indicative=lines.some(l=>l.status==='estimate');
    const why=groups.length?'Ihre Website soll nicht nur informieren, sondern '+(groups.length>1?'mehrere wiederkehrende Abläufe vorbereiten.':'einen konkreten Ablauf übernehmen.'):'Im Mittelpunkt steht ein überzeugender Unternehmensauftritt mit direktem Kontaktweg.';
    return {industry,industryLabel:industries[industry],project,projectLabel:projects[project],pages,features:selected,groups,plan,lines,total,pending,indicative,why};
  }
  function prepareBriefing(input,person={},prices=config){
    const r=evaluate(input,prices),price=money(r.total.setup)+(r.pending?' + noch offene Positionen':'')+' einmalig; '+money(r.total.monthly)+(r.pending?' + ggf. offene Positionen':'')+' / Monat, netto';
    const raw=String(input.description||'').trim().slice(0,1500);
    const rows=r.lines.map(l=>'- '+l.title+': '+(l.setup===null?'nach Prüfung':money(l.setup))+' einmalig; '+(l.monthly===null?'nach Prüfung':money(l.monthly))+' monatlich'+(l.status==='estimate'?' (Richtwert)':'')+' – '+l.detail);
    const scope=['INDIVIDUELLER, UNVERBINDLICHER ENTWURF – INTERN PRÜFEN',r.projectLabel+' · '+r.industryLabel,'',...rows,'','Kalkulierte Positionen: '+price+' zzgl. gesetzlicher Umsatzsteuer.',r.pending?'Nicht enthalten: noch offene Positionen und externe Kosten.':'Leistungsumfang und mögliche externe Kosten vor Freigabe prüfen.','Projektbeschreibung: '+raw,'Keine automatische Auftragsannahme.'].join('\n');
    const name=String(person.name||'').trim().replace(/[\r\n]+/g,' ').slice(0,100);
    const reply=['Guten Tag'+(name?' '+name:'')+',','','vielen Dank für Ihre Projektanfrage. Aus Ihren Angaben haben wir einen ersten Vorschlag für Ihre Website zusammengestellt.','',''+r.why,'Die kalkulierten Positionen liegen bei '+price+' zzgl. gesetzlicher Umsatzsteuer.',...(r.pending?['Die noch offenen Zusatzleistungen stimmen wir persönlich ab.']:[]),'Gerne besprechen wir die Details und erstellen anschließend Ihr individuelles verbindliches Angebot.','','Freundliche Grüße','Dominik Bilgery'].join('\n');
    return {result:r,price,scope,reply};
  }
  return Object.freeze({config,projects,industries,features,money,normalize,analyze,featureDescription,evaluate,prepareBriefing});
});
