import { chargerDomaines, chargerMissions, domaines, element, fichesDuFiltre, lienFiche, lienRessource, schemaMission, typesMissions } from "./donnees.js";
import { icone } from "./icones.js";

const filtres = document.querySelector("#filtres");
const titre = document.querySelector("#domaine-titre");
const compteur = document.querySelector("#compte-exemples");
const introduction = document.querySelector("#domaine-introduction");
const livrables = document.querySelector("#catalogue-livrables");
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

function dessinerSchema({ type, etapes }) {
  const [depart, ...suite] = etapes;
  if (type === "comparaison") {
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
  for (const [index, texte] of etapes.entries()) {
    const noeud = element("li");
    if (index > 0) noeud.append(connecteur("M1 7h15m-4-4 4 4-4 4", "0 0 18 14", "mini-arrow"));
    noeud.append(element("span", texte, "mini-node"));
    flux.append(noeud);
  }
  return flux;
}

function lienEvaluation(fiche) {
  const themes = [...(fiche.preoccupations ?? []), ...(fiche.questions ?? [])];
  const parametres = new URLSearchParams({ mode: themes.length ? "exploration" : "projet" });
  if (themes.length) parametres.set("themes", themes.join(","));
  return "../evaluer-vos-besoins/?" + parametres;
}

function dessinerBenefices(benefices) {
  const section = element("div", undefined, "fiche-benefices");
  section.append(element("h3", "Bénéfices recherchés"));
  const liste = element("dl");
  for (const benefice of benefices) {
    const item = element("div");
    item.append(element("dt", benefice.titre), element("dd", benefice.texte));
    liste.append(item);
  }
  section.append(liste);
  return section;
}

const rubriquesLivrables = [
  ["livrable", "Ce que vous recevez"],
  ["reprise", "Ce que vous pouvez reprendre sans nous"]
];

function ajouterRubriques(liste, contenu, rubriques) {
  for (const [cle, libelle] of rubriques) {
    if (!contenu?.[cle]?.trim()) continue;
    const bloc = element("div");
    bloc.append(element("dt", libelle), element("dd", contenu[cle]));
    liste.append(bloc);
  }
}

function dessinerFiche(fiche, filtre, ouverte) {
  const panneau = element("details");
  panneau.id = "exemple-" + fiche.id;
  panneau.open = ouverte;
  const resume = element("summary");
  const codes = element("span", undefined, "example-codes");
  fiche.domaines.forEach(domaine => codes.append(element("span", domaine, "mission-code " + domaine.toLowerCase())));
  const type = fiche.type ?? "exemple";
  const presentation = element("span", undefined, "fiche-presentation");
  presentation.append(element("strong", fiche.titre, "fiche-titre"));
  if (fiche.sousTitre) presentation.append(element("span", fiche.sousTitre, "fiche-sous-titre"));
  presentation.append(element("span", fiche.resume ?? fiche.situation, "fiche-resume"));
  const mention = fiche.mention ?? (type === "exemple" ? "" : typesMissions[type]);
  if (mention) presentation.append(element("small", mention, "fiche-signal"));
  resume.append(icone(fiche.picto ?? "documents", "icone fiche-icone"), presentation, codes);
  const contenu = element("div", undefined, "example-detail");
  const qualification = fiche.mention ? typesMissions[type] + " · " + fiche.mention : typesMissions[type];
  contenu.append(element("p", qualification, "fiche-type eyebrow"));
  const etiquettes = [...(fiche.secteurs ?? []), ...(fiche.thematiques ?? [])];
  if (etiquettes.length) contenu.append(element("p", etiquettes.join(" · "), "fiche-thematiques"));
  if (fiche.schema) contenu.append(dessinerSchema(schemaMission(fiche)));
  const texte = element("dl", undefined, "fiche-contenu");
  ajouterRubriques(texte, fiche, [
    ["situation", "Situation"], ["intervention", "Notre intervention"],
    ...rubriquesLivrables, ["benefice", "Bénéfice attendu"], ["verification", "Comment le vérifier"]
  ]);
  contenu.append(texte);
  if (fiche.benefices?.length) contenu.append(dessinerBenefices(fiche.benefices));
  const liens = element("div", undefined, "example-links");
  if (fiche.lienDemonstration) {
    const demo = element("a", "Ouvrir le démonstrateur (nouvel onglet)");
    demo.href = lienRessource(fiche.lienDemonstration);
    demo.target = "_blank";
    demo.rel = "noopener";
    liens.append(demo);
  }
  if (fiche.sources?.length) {
    const section = element("section", undefined, "example-sources");
    const liste = element("ul");
    for (const source of fiche.sources) {
      const item = element("li");
      const lien = element("a", source.titre);
      lien.href = lienRessource(source.url);
      lien.target = "_blank";
      lien.rel = "noopener noreferrer";
      item.append(lien);
      liste.append(item);
    }
    section.append(element("h3", "Sources externes"),
      element("p", "Publications de tiers à titre d’illustration. Les liens s’ouvrent dans un nouvel onglet."),
      liste);
    contenu.append(section);
  }
  const direct = element("a", "Lien direct vers la fiche");
  direct.href = lienFiche(fiche.id, filtre);
  liens.append(direct);
  if (fiche.lienMethode) {
    const methode = element("a", "Lire le récit complet");
    methode.href = "../methode/#" + fiche.lienMethode;
    liens.append(methode);
  }
  const consulter = element("a", "Évaluer une situation proche");
  consulter.href = lienEvaluation(fiche);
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
  const presentation = catalogue.presentations[courant];
  titre.textContent = presentation?.titre ?? (illustratifs ? "Exemples de missions" : "Catalogue des missions");
  introduction.textContent = presentation?.introduction ?? "";
  introduction.hidden = !presentation;
  livrables.replaceChildren();
  ajouterRubriques(livrables, presentation, rubriquesLivrables);
  livrables.hidden = !livrables.childElementCount;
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
    const [fiches, presentations] = await Promise.all([chargerMissions(), chargerDomaines()]);
    catalogue = { fiches, presentations };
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
