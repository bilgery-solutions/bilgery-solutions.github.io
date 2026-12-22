/* Reusable, deterministic recommendation and pricing engine.
   This module has no browser, network or storage dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BilgeryAdvisorEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const plans = Object.freeze({
    professional: Object.freeze({ id:'professional', title:'Professionelle Website', setup:1290, monthly:19, scope:'Individuell gestalteter Onepager, Kontaktformular, SEO-Grundlagen, Hosting und technische Wartung. Weitere Seiten und individuelle Erweiterungen nach Absprache.' }),
    intelligent: Object.freeze({ id:'intelligent', title:'Intelligente Website', setup:2490, monthly:34, scope:'Leistungen der professionellen Website plus ein gemeinsam vereinbarter digitaler Prozess und dessen technischer Betrieb. Weitere Prozesse, Schnittstellen und externe Dienste nach Absprache.' })
  });
  const projects = Object.freeze({new:'Neue Unternehmenswebsite',relaunch:'Relaunch einer bestehenden Website',undecided:'Noch offen'});
  const industries = Object.freeze({craft:'Handwerk / Bau',property:'Immobilienvermittlung',services:'Dienstleistung',other:'Andere Branche',undecided:'Noch offen'});
  const needs = Object.freeze({
    present:{label:'Professioneller Auftritt und neue Kundenanfragen',plan:'professional',reason:'Für einen überzeugenden Auftritt, klare Leistungen und einen einfachen Weg zur Kontaktaufnahme ist die professionelle Website der passende Einstieg.'},
    qualify:{label:'Anfragen gezielt vorbereiten',plan:'intelligent',reason:'Eine geführte Anfrage kann schon vor dem ersten Gespräch die wichtigen Informationen erfassen. So erhalten Sie besser vorbereitete Kundenanfragen.'},
    quote:{label:'Kostenschätzungen und Angebote vorbereiten',plan:'intelligent',reason:'Mit vereinbarten Preisregeln kann die Website eine erste Preisorientierung und einen vorbereiteten Angebotsentwurf erzeugen. Das verbindliche Angebot geben Sie selbst frei.'},
    service:{label:'Kundenanliegen strukturiert bearbeiten',plan:'intelligent',reason:'Ein geführter Kundenservice kann Anliegen sortiert erfassen und Ihrem Betrieb die nötigen Informationen für die Bearbeitung bereitstellen.'},
    undecided:{label:'Noch offen – Beratung gewünscht',plan:'professional',reason:'Wir empfehlen zunächst den überschaubaren Einstieg. Gemeinsam klären wir, ob sich ein zusätzlicher digitaler Prozess für Ihr Unternehmen lohnt.'}
  });
  const workflow = {
    craft: {qualify:'Projektanfrage mit Gewerk, Fläche, Ort und Zeitraum',quote:'Projektkalkulation mit Ihren Preisregeln und Angebotsentwurf',service:'Geführte Service- und Reparaturanfragen'},
    property: {qualify:'Eigentümeranfrage mit Objektangaben und Verkaufsabsicht',quote:'Strukturierte Anfrage zur persönlichen Immobilienbewertung; keine automatische Marktwertberechnung',service:'Objektbezogene Interessentenanfragen mit vorbereiteten Rückmeldungen'},
    services: {qualify:'Anfrage mit Leistungsbedarf und gewünschten Rahmenbedingungen',quote:'Kostenschätzung anhand vereinbarter Leistungen und Preisregeln',service:'Anliegen erfassen und zur Bearbeitung vorbereiten'},
    other: {qualify:'Geführte Kunden- oder Projektanfrage',quote:'Unverbindliche Kostenschätzung und vorbereiteter Angebotsentwurf',service:'Strukturierte Erfassung von Kundenanliegen'}
  };
  const EUR = new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0});
  const money = n => EUR.format(n);
  const own = (map, key) => Object.prototype.hasOwnProperty.call(map, key);
  const choose = (map,key,defaultKey) => own(map,key) ? key : defaultKey;
  function evaluate(input) {
    const project = choose(projects,input.project,'undecided');
    const industry = choose(industries,input.industry,'undecided');
    const need = choose(needs,input.need,'undecided');
    const cfg = needs[need];
    const suggested = workflow[industry]?.[need] || workflow.other[need] || '';
    const recommended = cfg.plan;
    const plan = plans[choose(plans,input.plan,recommended)];
    const includedWorkflow = plan.id === 'intelligent' ? (suggested || 'Ein sinnvoller digitaler Ablauf wird gemeinsam festgelegt.') : '';
    return {
      project:projects[project], industry:industries[industry], need:cfg.label, recommended:plans[recommended],
      plan, reason:industry === 'property' && need === 'quote' ? 'Wir empfehlen eine geführte Bewertungsanfrage, damit Sie die Objektinformationen für Ihre persönliche Einschätzung vorbereitet erhalten. Eine automatisierte Marktwertberechnung gehört nicht zum Standardumfang.' : cfg.reason,
      suggested, includedWorkflow,
      totalFirstYear: plan.setup + 12 * plan.monthly,
      mismatch: plan.id === 'professional' && recommended === 'intelligent'
    };
  }
  function prepareBriefing(input, person = {}) {
    const result = evaluate(input);
    const {plan, recommended, project, industry, need, includedWorkflow, suggested, mismatch} = result;
    const price = money(plan.setup) + ' einmalig + ' + money(plan.monthly) + ' pro Monat (netto)';
    const scope = [
      'UNVERBINDLICHER ENTWURF – INTERN PRÜFEN',
      'Projekt: ' + project,
      'Branche: ' + industry,
      'Ziel: ' + need,
      'Empfehlung: ' + recommended.title,
      'Vom Interessenten gewählt: ' + plan.title,
      'Standardpreis: ' + price + ' zzgl. gesetzlicher Umsatzsteuer',
      'Leistungen: ' + plan.scope,
      ...(includedWorkflow ? ['Vorgeschlagener digitaler Prozess: ' + includedWorkflow] : []),
      ...(mismatch ? ['Klärungsbedarf: Gewünschter digitaler Ablauf (' + suggested + ') nicht im gewählten Standardpaket enthalten.'] : []),
      'Vor Versand Umfang, Sonderanforderungen, Starttermin und Inhalte persönlich klären. Keine automatische Auftragsannahme.'
    ].join('\n');
    const name = String(person.name || '').trim().replace(/[\r\n]+/g,' ').slice(0,100);
    const reply = [
      'Guten Tag' + (name ? ' ' + name : '') + ',',
      '',
      'vielen Dank für Ihre Anfrage bei Bilgery Solutions. Gerne besprechen wir Ihr Website-Projekt und Ihre Ziele persönlich.',
      '',
      'Als Ausgangspunkt haben Sie die ' + plan.title + ' gewählt. Der Standardpreis beträgt ' + price + ' zzgl. gesetzlicher Umsatzsteuer. Den genauen Leistungsumfang stimmen wir vorab gemeinsam ab.',
      ...(includedWorkflow ? ['', 'Für den digitalen Ablauf bietet sich folgender Ansatz an: ' + includedWorkflow + '.'] : []),
      ...(mismatch ? ['', 'Den gewünschten digitalen Ablauf besprechen wir zusätzlich, da er im gewählten Standardpaket nicht enthalten ist.'] : []),
      '',
      'Wann passt Ihnen ein kurzes unverbindliches Erstgespräch?',
      '',
      'Freundliche Grüße',
      'Dominik Bilgery'
    ].join('\n');
    return {result, price, scope, reply};
  }
  return Object.freeze({plans, projects, industries, needs, money, evaluate, prepareBriefing});
});
