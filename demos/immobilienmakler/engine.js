/* Local demo conversation engine. No network, persistence, or valuation. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LindenDemo=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const fields=['goal','type','location','size','condition','occupancy','timeline'];
const labels={goal:'Ziel',type:'Objektart',location:'Ort / Stadtteil',size:'Fläche',condition:'Zustand',occupancy:'Nutzung',timeline:'Zeitraum'};
const skipped='Noch offen';
const clean=x=>String(x??'').trim().replace(/\s+/g,' ').slice(0,200);
const lower=x=>clean(x).toLocaleLowerCase('de-DE');
const matches=(x,re)=>re.test(x);
function category(s){
 const x=lower(s);
 if(/mehrfamilien|mehrfamilienhaus|mfh/.test(x))return 'Mehrfamilienhaus';
 if(/einfamilien|reihenhaus|doppelhaushälfte|haus\b/.test(x))return 'Haus';
 if(/wohnung|eigentumswohnung|etw/.test(x))return 'Eigentumswohnung';
 if(/grundstück|bauland/.test(x))return 'Grundstück';
 if(/gewerbe|laden|bürofläche/.test(x))return 'Gewerbeobjekt';
 if(/anderes objekt|sonstiges/.test(x))return 'Anderes Objekt';
}
function goal(s){const x=lower(s);if(/verkaufen|verkauf|veräußern/.test(x))return 'Verkauf';if(/wert|bewertung|preis|einschätzung/.test(x))return 'Wert einschätzen';if(/orientier|beratung|beraten|informier/.test(x))return 'Orientierung';}
function size(s,strict=false){const x=clean(s);let m=x.match(/(?:^|\s)(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:m²|m2|qm|quadratmeter)/i);if(!m&&!strict)m=x.match(/^(\d{1,5}(?:[.,]\d{1,2})?)$/);if(!m)return;const n=Number(m[1].replace(',','.'));if(n>=1&&n<=100000)return n.toLocaleString('de-DE',{maximumFractionDigits:2})+' m²';}
function condition(s){const x=lower(s);if(/sanierung|renovierungsbedürftig|modernisierungsbedürftig|modernisierungsbedarf|sanierungsbedürftig/.test(x))return 'Modernisierungsbedarf';if(/neubau|neuwertig|saniert|modernisiert/.test(x))return 'Modernisiert / neuwertig';if(/gepflegt|gut erhalten|guter zustand/.test(x))return 'Gepflegt';if(/unbekannt|weiß nicht/.test(x))return skipped;}
function occupancy(s){const x=lower(s);if(/vermietet|mieter/.test(x))return 'Vermietet';if(/leer|unbewohnt/.test(x))return 'Leerstehend';if(/eigennutz|selbst bewohn|selbst genutzt|wohne selbst|eigene nutzung/.test(x))return 'Selbst genutzt';}
function timeline(s){const x=lower(s);if(/sofort|schnellstmöglich|zeitnah|kurzfristig/.test(x))return 'Zeitnah (0–3 Monate)';if(/3[–-]6|drei bis sechs|halbes jahr|nächsten monaten|3 monate|6 monate/.test(x))return 'In 3–6 Monaten';if(/6[–-]12|nächstes jahr|später|jahr/.test(x))return 'In 6–12 Monaten oder später';if(/noch offen|kein zeitdruck|flexibel|unentschieden/.test(x))return 'Flexibel / offen';}
function extract(s){const out={};const value=clean(s);for(const [k,v] of Object.entries({goal:goal(value),type:category(value),size:size(value,true),condition:condition(value),occupancy:occupancy(value),timeline:timeline(value)}))if(v)out[k]=v;
 const m=value.match(/(?:\bin\s+|\bbei\s+)([A-ZÄÖÜ][\p{L}.-]+(?:[- ][A-ZÄÖÜ][\p{L}.-]+){0,2})(?=\s|[,.;!?]|$)/u);if(m&&!/^(Monaten|Jahren|Woche|Sommer|Frühjahr|Herbst|Winter|Kürze)$/i.test(m[1]))out.location=m[1].replace(/[.]+$/,'');return out;}
function parseField(k,s){const x=clean(s);if(!x)return;if(/^(überspringen|noch offen|weiß ich nicht|unbekannt|keine angabe|noch nicht bekannt)$/i.test(x))return skipped;switch(k){case 'goal':return goal(x);case 'type':return category(x);case 'location':return x.length<=80&&!/[@\d]{4,}|https?:|@/.test(x)?x:undefined;case 'size':return size(x);case 'condition':return condition(x);case 'occupancy':return occupancy(x);case 'timeline':return timeline(x);}return undefined;}
function activeFields(data){return fields.filter(k=>!(data.type==='Grundstück'&&['condition','occupancy'].includes(k)));}
function next(data){return activeFields(data).find(k=>!data[k])||null;}
function question(k,data){const plot=data.type==='Grundstück';switch(k){case 'goal':return {text:'Was möchten Sie mit Ihrer Immobilie erreichen?',options:['Ich möchte verkaufen','Den Wert einschätzen','Erst einmal orientieren']};case 'type':return {text:'Um welche Art von Immobilie geht es?',options:['Eigentumswohnung','Einfamilienhaus','Mehrfamilienhaus','Grundstück','Anderes Objekt']};case 'location':return {text:'Wo befindet sich '+(plot?'das Grundstück':'die Immobilie')+'? Ort oder Stadtteil genügt, bitte keine genaue Adresse.',options:['Stuttgart-Degerloch','Stuttgart-West','Esslingen','Noch offen']};case 'size':return {text:plot?'Wie groß ist die Grundstücksfläche ungefähr?':'Wie viel Wohnfläche hat die Immobilie ungefähr?',options:plot?['450 m²','600 m²','850 m²','Noch offen']:['75 m²','120 m²','160 m²','Noch offen']};case 'condition':return {text:'Wie würden Sie den Zustand der Immobilie beschreiben?',options:['Gepflegt','Modernisiert / neuwertig','Modernisierungsbedarf','Noch offen']};case 'occupancy':return {text:'Wie wird die Immobilie aktuell genutzt?',options:['Selbst genutzt','Vermietet','Leerstehend','Noch offen']};case 'timeline':return {text:data.goal==='Verkauf'?'Wann möchten Sie den Verkauf angehen?':'Wann möchten Sie eine persönliche Einschätzung erhalten?',options:['Zeitnah (0–3 Monate)','In 3–6 Monaten','In 6–12 Monaten oder später','Flexibel / offen']};default:return {text:'Ihre Angaben sind vorbereitet. Prüfen Sie die Zusammenfassung und übergeben Sie die Beispielanfrage.',options:[]};}}
function answer(data,input,editing=null){const text=clean(input);if(!text)return {data:{...data},accepted:false,changed:[],next:editing||next(data)};const current=editing||next(data),result={...data},derived=/^(überspringen|noch offen|weiß ich nicht|unbekannt|keine angabe|noch nicht bekannt)$/i.test(text)?{}:extract(text);const direct=current?parseField(current,text):null;
 if(editing){if(direct)result[editing]=direct;}
 else{for(const [key,value] of Object.entries(derived))if(!result[key]&&key!==current)result[key]=value;if(current&&direct)result[current]=direct;}
 if(result.type==='Grundstück'){delete result.condition;delete result.occupancy;}
 const changed=Object.keys(result).filter(k=>result[k]!==data[k]);const accepted=changed.length>0||(current&&direct!==undefined&&direct===data[current]);return {data:result,accepted:Boolean(accepted),changed,next:editing&&!accepted?editing:next(result)};}
function checklist(data){const docs=data.type==='Grundstück'?['Flurkarte / Grundstücksdaten','Grundbuchauszug','Informationen zur Bebaubarkeit']:data.type==='Eigentumswohnung'?['Grundriss und Wohnflächenangabe','Teilungserklärung (falls vorhanden)','Energieausweis (falls erforderlich)']:['Grundriss und Wohnflächenangabe','Grundbuchauszug (falls vorhanden)','Energieausweis (falls erforderlich)'];if(data.occupancy==='Vermietet')docs.push('Mietvertrag und Angaben zum Mietverhältnis');return docs;}
function brief(data){return activeFields(data).map(k=>labels[k]+': '+(data[k]||skipped)).join('\n')+'\n\nFür das Erstgespräch (Beispiele):\n- '+checklist(data).join('\n- ')+'\n\nKeine automatisierte Wertermittlung; fachliche Prüfung durch den Makler.';}
function priority(data){return data.goal==='Verkauf'&&data.timeline==='Zeitnah (0–3 Monate)'?'Zeitnaher Rückruf sinnvoll':data.goal==='Verkauf'?'Verkaufsgespräch vorbereiten':'Beratung vorbereiten';}
function title(data){return (data.type&&data.type!==skipped?data.type:'Immobilie')+(data.location&&data.location!==skipped?' · '+data.location:'');}
return {fields,labels,skipped,clean,activeFields,next,question,answer,checklist,brief,priority,title};
});
