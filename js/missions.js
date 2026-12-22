import { chargerDomaines, domaines, element, fichesDuFiltre, lienFiche, metiersCatalogue } from "./donnees.js";
import { ouvrirDemonstration } from "./demonstrations.js";
import { chargerTarifs, departFiche, repereExemple, repereReference } from "./tarifs.js";
import { canauxContact, lienCourriel } from "./contact.js";

const filtres = document.querySelector("#filtres");
const filtresMetier = document.querySelector("#filtres-metier");
const titre = document.querySelector("#domaine-titre");
const compteur = document.querySelector("#compte-exemples");
const introduction = document.querySelector("#domaine-introduction");
const livrables = document.querySelector("#catalogue-livrables");
const tarifsDomaine = document.querySelector("#tarifs-domaine");
const tarifsCollectifs = document.querySelector("#tarifs-collectifs");
const notice = document.querySelector("#notice-catalogue");
const plus = document.querySelector("#voir-exemples");
const message = document.querySelector("#chargement");
const reessayer = document.querySelector("#reessayer");
const fiches = [...document.querySelectorAll("#exemples > details")].map(panneau => ({
  id: panneau.id.slice("exemple-".length),
  categoriePrincipale: panneau.dataset.categorie,
  themesMetier: panneau.dataset.metiers.split(" "),
  miseEnAvant: panneau.hasAttribute("data-phares"),
  type: panneau.dataset.type,
  panneau
}));

if (canauxContact.courriel) {
  for (const { id, categoriePrincipale, panneau } of fiches) {
    const titre = panneau.querySelector(".fiche-titre").textContent.trim();
    const lien = element("a", "Échanger sur cette mission");
    lien.href = lienCourriel("TARASCA | " + titre, [
      "Bonjour,",
      "Je souhaite échanger avec vous au sujet de la mission suivante :",
      titre,
      lienFiche(id, categoriePrincipale),
      "Voici quelques éléments concernant ma situation :",
      "Cordialement,"
    ].join("\n\n"));
    panneau.querySelector(".example-links").append(lien);
  }
}

for (const { panneau } of fiches) {
  const demonstration = panneau.querySelector("[data-demonstration]");
  if (!demonstration) continue;
  const ouvrir = () => { if (panneau.open) ouvrirDemonstration(demonstration); };
  panneau.addEventListener("toggle", ouvrir);
  ouvrir();
}

let presentations;
let tarifs;
let filtreAffiche;
let voirTout = false;

function afficherTarifsDomaine(filtre) {
  const references = (tarifs?.domaines?.[filtre] ?? []).flatMap(id => tarifs.references?.[id] ?? []);
  const liste = tarifsDomaine.querySelector("ul");
  liste.replaceChildren(...references.map(tarif => {
    const item = element("li");
    item.append(repereReference(tarif));
    return item;
  }));
  tarifsDomaine.hidden = !references.length;
  tarifsCollectifs.hidden = filtre !== "M02" || !tarifs?.mentionCollective;
}

async function afficherTarifs() {
  tarifs = await chargerTarifs();
  if (!tarifs) return;
  for (const { id, panneau } of fiches) {
    panneau.querySelector(".fiche-presentation").append(element("span", departFiche(tarifs, id), "tarif-depart"));
    panneau.querySelector(".fiche-contenu").after(repereExemple(tarifs, id));
  }
  const mention = document.querySelector("[data-mention-tarifs]");
  mention.textContent = tarifs.mention;
  mention.hidden = !tarifs.mention;
  tarifsCollectifs.textContent = tarifs.mentionCollective;
  afficherTarifsDomaine(filtreAffiche);
}

function afficherLivrables(presentation) {
  livrables.replaceChildren();
  for (const [cle, libelle] of [
    ["livrable", "Ce que vous recevez"],
    ["reprise", "Ce que vos équipes pourront faire en autonomie"]
  ]) {
    if (!presentation?.[cle]) continue;
    const groupe = element("div");
    groupe.append(element("dt", libelle), element("dd", presentation[cle]));
    livrables.append(groupe);
  }
  livrables.hidden = !livrables.childElementCount;
}

function afficherComptes() {
  for (const lien of filtres.querySelectorAll("a")) {
    const total = fichesDuFiltre(fiches, lien.dataset.filtre).length;
    lien.append(element("span", String(total), "filtre-compte"));
  }
  for (const [metier, libelle] of [["tout", "Tous les métiers"], ...Object.entries(metiersCatalogue)]) {
    const nombre = fichesDuFiltre(fiches, "combines", metier).length;
    if (!nombre) continue;
    const lien = element("a", libelle);
    lien.href = "?domaine=combines" + (metier === "tout" ? "" : "&metier=" + metier);
    lien.dataset.filtre = metier;
    lien.append(element("span", String(nombre), "filtre-compte"));
    filtresMetier.append(lien);
  }
}

function activerFiltre(navigation, id) {
  for (const lien of navigation.querySelectorAll("a")) {
    if (lien.dataset.filtre === id) lien.setAttribute("aria-current", "true");
    else lien.removeAttribute("aria-current");
  }
}

function lireAdresse() {
  const adresse = new URL(location.href);
  const demande = adresse.searchParams.get("domaine");
  const metier = adresse.searchParams.get("metier");
  const id = adresse.hash.startsWith("#exemple-") ? adresse.hash.slice("#exemple-".length) : "";
  const fiche = fiches.find(exemple => exemple.id === id);
  let filtre = demande === "combines" || Object.hasOwn(domaines, demande) ? demande : "tout";
  if (fiche && filtre !== "tout" && filtre !== fiche.categoriePrincipale) filtre = fiche.categoriePrincipale;

  const specialise = filtre === "combines" && Object.hasOwn(metiersCatalogue, metier) &&
    (!fiche || fiche.themesMetier.includes(metier)) && fichesDuFiltre(fiches, filtre, metier).length > 0;
  if (demande && filtre !== demande) {
    if (filtre === "tout") adresse.searchParams.delete("domaine");
    else adresse.searchParams.set("domaine", filtre);
  }
  if (!specialise) adresse.searchParams.delete("metier");
  if (adresse.href !== location.href) history.replaceState(history.state, "", adresse);
  return { filtre, metier: specialise ? metier : "tout", fiche, id };
}

function afficher({ defiler = false, cibler = false } = {}) {
  const { filtre, metier, fiche, id } = lireAdresse();
  const exemples = fichesDuFiltre(fiches, filtre, metier);
  if (filtreAffiche !== filtre) voirTout = false;
  filtreAffiche = filtre;
  if (filtre === "tout" && fiche && !fiche.miseEnAvant) voirTout = true;

  const illustratifs = exemples.every(exemple => exemple.type === "exemple");
  const presentation = presentations[filtre];
  titre.textContent = presentation?.titre ?? (illustratifs ? "Exemples de missions" : "Catalogue des missions");
  introduction.textContent = presentation?.introduction ?? "";
  introduction.hidden = !presentation;
  afficherLivrables(presentation);
  afficherTarifsDomaine(filtre);
  const libelle = illustratifs ? " exemple" : " fiche";
  compteur.textContent = exemples.length + libelle + (exemples.length === 1 ? "" : "s");
  activerFiltre(filtres, filtre);
  filtresMetier.hidden = filtre !== "combines";
  activerFiltre(filtresMetier, metier);

  const visibles = filtre === "tout" && !voirTout ? exemples.filter(exemple => exemple.miseEnAvant) : exemples;
  for (const exemple of fiches) {
    exemple.panneau.hidden = !visibles.includes(exemple);
    if (exemple.panneau.hidden || fiche && exemple !== fiche) exemple.panneau.open = false;
    exemple.panneau.querySelector("[data-lien-fiche]").href = lienFiche(exemple.id, filtre, metier);
  }
  if (fiche) fiche.panneau.open = true;
  notice.textContent = id && !fiche ? "Cet exemple est introuvable. Vous pouvez parcourir les exemples disponibles."
    : exemples.length ? "" : "Aucun exemple ne correspond à ce filtre.";
  notice.hidden = !notice.textContent;

  const reste = exemples.length - visibles.length;
  plus.hidden = reste === 0;
  plus.textContent = reste === 1 ? "Afficher l’autre exemple" : "Afficher les " + reste + " autres exemples";

  if (defiler && fiche) fiche.panneau.scrollIntoView();
  if (cibler) visibles.find(exemple => !exemple.miseEnAvant)?.panneau.querySelector("summary").focus();
}

function choisirFiltre(evenement) {
  const lien = evenement.target.closest("a");
  if (!lien || evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
  evenement.preventDefault();
  if (lien.href !== location.href) history.pushState(null, "", lien.href);
  afficher();
}

filtres.addEventListener("click", choisirFiltre);
filtresMetier.addEventListener("click", choisirFiltre);
plus.addEventListener("click", () => {
  voirTout = true;
  afficher({ cibler: true });
});

function afficherAdresse() {
  if (presentations) afficher({ defiler: Boolean(location.hash) });
}

window.addEventListener("popstate", afficherAdresse);
window.addEventListener("hashchange", afficherAdresse);

async function charger() {
  const depuisBouton = document.activeElement === reessayer;
  reessayer.hidden = true;
  try {
    presentations = await chargerDomaines();
  } catch {
    message.textContent = "Les filtres sont temporairement indisponibles. Vous pouvez consulter toutes les fiches ci-dessous.";
    message.hidden = false;
    reessayer.hidden = false;
    if (depuisBouton) reessayer.focus();
    return;
  }
  afficherComptes();
  message.hidden = true;
  filtres.hidden = false;
  afficherAdresse();
  if (depuisBouton) filtres.querySelector("[aria-current]")?.focus();
}

reessayer.addEventListener("click", charger);
charger();
afficherTarifs();
