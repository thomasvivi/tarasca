import { chargerMissions, chargerQuestions, domaines, element, fichesDuFiltre, lienFiche, lienRessource, typesMissions } from "./donnees.js";

const filtres = document.querySelector("#filtres");
const titre = document.querySelector("#domaine-titre");
const compteur = document.querySelector("#compte-exemples");
const zone = document.querySelector("#exemples");
const message = document.querySelector("#chargement");
const reessayer = document.querySelector("#reessayer");
const seuil = 4;
let catalogue;
let selection;
let voirTout = false;

function connecteur(trace, vue, classe) {
  const espace = "http://www.w3.org/2000/svg";
  const dessin = document.createElementNS(espace, "svg");
  dessin.setAttribute("viewBox", vue);
  dessin.setAttribute("class", classe);
  dessin.setAttribute("aria-hidden", "true");
  const trait = document.createElementNS(espace, "path");
  trait.setAttribute("d", trace);
  dessin.append(trait);
  return dessin;
}

function schema(fiche) {
  const [depart, ...suite] = fiche.schema;
  if (fiche.comparaison) {
    const dessin = element("div", undefined, "mini-comparison");
    dessin.setAttribute("role", "group");
    dessin.setAttribute("aria-label", "Comparaison des deux calculs");
    const options = element("ul");
    for (const texte of suite) options.append(element("li", texte, "mini-node"));
    dessin.append(element("p", depart, "mini-node"),
      connecteur("M50 0v9m-25 13V9h50v13", "0 0 100 22", "comparison-wire"), options);
    return dessin;
  }
  const flux = element("ol", undefined, "mini-diagram");
  flux.setAttribute("aria-label", "Étapes de l’exemple");
  for (const [index, texte] of fiche.schema.entries()) {
    const noeud = element("li");
    if (index > 0) noeud.append(connecteur("M1 7h15m-4-4 4 4-4 4", "0 0 18 14", "mini-arrow"));
    noeud.append(element("span", texte, "mini-node"));
    flux.append(noeud);
  }
  return flux;
}

function themesProches(fiche) {
  const questions = catalogue.questions;
  if (!questions) return [];
  const directs = questions.situations.filter(situation =>
    situation.exemple === fiche.id || questions.relance.exemples[situation.id] === fiche.id);
  if (directs.length) return directs;
  return questions.situations.filter(situation => fiche.domaines.includes(situation.domaine)).slice(0, 1);
}

function dessinerFiche(fiche, filtre, ouverte) {
  const panneau = element("details");
  panneau.id = "exemple-" + fiche.id;
  panneau.open = ouverte;
  const resume = element("summary");
  const codes = element("span", undefined, "example-codes");
  fiche.domaines.forEach(domaine => codes.append(element("span", domaine, "mission-code " + domaine.toLowerCase())));
  const type = fiche.type ?? "exemple";
  const titreFiche = element("strong", fiche.titre);
  if (fiche.id === "11") titreFiche.append(element("small", "Cas pédagogique", "fiche-signal"));
  else if (type !== "exemple") titreFiche.append(element("small", typesMissions[type], "fiche-signal"));
  resume.append(codes, titreFiche);
  const contenu = element("div", undefined, "example-detail");
  const qualification = fiche.id === "11" ? typesMissions[type] + " · Cas pédagogique" : typesMissions[type];
  contenu.append(element("p", qualification, "fiche-type eyebrow"));
  const etiquettes = [...(fiche.secteurs ?? []), ...(fiche.thematiques ?? [])];
  if (etiquettes.length) contenu.append(element("p", etiquettes.join(" · "), "fiche-thematiques"));
  const texte = element("dl");
  for (const [cle, libelle] of Object.entries({
    situation: "Situation", intervention: "Notre intervention", livrable: "Ce que l’équipe garde",
    benefice: "Bénéfice attendu", verification: "Comment le vérifier"
  })) {
    if (!fiche[cle]?.trim()) continue;
    const bloc = element("div");
    bloc.append(element("dt", libelle), element("dd", fiche[cle]));
    texte.append(bloc);
  }
  contenu.append(texte);
  if (fiche.schema) contenu.append(schema(fiche));
  const liens = element("div", undefined, "example-links");
  if (fiche.lienDemonstration) {
    const demo = element("a", "Ouvrir le démonstrateur (nouvel onglet)");
    demo.href = lienRessource(fiche.lienDemonstration);
    demo.target = "_blank";
    demo.rel = "noopener";
    liens.append(demo);
  }
  for (const source of fiche.sources ?? []) {
    const lien = element("a", source.titre);
    lien.href = lienRessource(source.url);
    liens.append(lien);
  }
  const direct = element("a", "Lien direct vers la fiche");
  direct.href = lienFiche(fiche.id, filtre);
  liens.append(direct);
  if (fiche.id === "21") {
    const methode = element("a", "Lire le récit complet");
    methode.href = "../methode/#chiffrage";
    liens.append(methode);
  }
  const consulter = element("a", "Évaluer une situation proche");
  const themes = themesProches(fiche).map(situation => situation.id);
  consulter.href = "../evaluer-vos-besoins/?mode=exploration" + (themes.length ? "&themes=" + themes.join(",") : "");
  liens.append(consulter);
  contenu.append(liens);
  panneau.append(resume, contenu);
  return panneau;
}

function afficher({ defiler = false, cibler = false } = {}) {
  const url = new URL(location.href);
  const demande = url.searchParams.get("domaine");
  const id = url.hash.startsWith("#exemple-") ? url.hash.slice("#exemple-".length) : "";
  const fiche = catalogue.fiches.find(exemple => exemple.id === id);
  const filtre = demande === "combines" || Object.hasOwn(domaines, demande) ? demande : "tout";
  const compatibles = fichesDuFiltre(catalogue.fiches, filtre);
  const exemples = fiche && !compatibles.includes(fiche) ? catalogue.fiches : compatibles;
  const courant = exemples === compatibles ? filtre : "tout";
  if (selection !== courant) voirTout = false;
  selection = courant;
  const illustratifs = exemples.every(fiche => (fiche.type ?? "exemple") === "exemple");
  titre.textContent = domaines[courant] ?? (courant === "combines" ? "Projets combinés"
    : illustratifs ? "Exemples de missions" : "Catalogue des missions");
  const libelle = illustratifs ? " exemple" : " fiche";
  compteur.textContent = exemples.length + libelle + (exemples.length === 1 ? "" : "s");
  for (const lien of filtres.querySelectorAll("a")) {
    if (lien.dataset.filtre === courant) lien.setAttribute("aria-current", "true");
    else lien.removeAttribute("aria-current");
  }
  const liste = element("div", undefined, "example-list");
  const visibles = voirTout || exemples.indexOf(fiche) >= seuil ? exemples : exemples.slice(0, seuil);
  for (const exemple of visibles) liste.append(dessinerFiche(exemple, courant, exemple === fiche));
  if (id && !fiche) zone.replaceChildren(element("p", "Cet exemple est introuvable. Vous pouvez parcourir les exemples disponibles."), liste);
  else zone.replaceChildren(liste);
  if (exemples.length === 0) zone.append(element("p", "Ce domaine ne contient pas encore d’exemple."));
  if (visibles.length < exemples.length) {
    const reste = exemples.length - visibles.length;
    const bouton = element("button", reste === 1 ? "Afficher l’autre exemple" : "Afficher les " + reste + " autres exemples", "button secondary show-more");
    bouton.type = "button";
    bouton.addEventListener("click", () => {
      voirTout = true;
      afficher({ cibler: true });
    });
    zone.append(bouton);
  }
  if (defiler && fiche) document.getElementById("exemple-" + fiche.id).scrollIntoView();
  if (cibler) liste.querySelectorAll("summary")[seuil]?.focus();
}

filtres.addEventListener("click", evenement => {
  const lien = evenement.target.closest("a");
  if (!lien || evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
  evenement.preventDefault();
  if (lien.href !== location.href) history.pushState(null, "", lien.href);
  afficher();
});

window.addEventListener("popstate", () => {
  if (catalogue) afficher({ defiler: Boolean(location.hash) });
});

async function charger() {
  const depuisBouton = document.activeElement === reessayer;
  reessayer.hidden = true;
  message.hidden = false;
  message.removeAttribute("data-erreur");
  message.textContent = "Chargement des exemples…";
  try {
    const fiches = await chargerMissions();
    const questions = await chargerQuestions(fiches).catch(() => null);
    catalogue = { fiches, questions };
  } catch {
    message.textContent = "Impossible de charger le catalogue. Vérifiez les fichiers de données et réessayez.";
    message.dataset.erreur = "";
    reessayer.hidden = false;
    return;
  }
  message.hidden = true;
  filtres.hidden = false;
  document.querySelector("#catalogue-entete").hidden = false;
  afficher({ defiler: Boolean(location.hash) });
  if (depuisBouton) filtres.querySelector("[aria-current]")?.focus();
}

reessayer.addEventListener("click", charger);
charger();
