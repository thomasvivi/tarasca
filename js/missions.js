import { chargerDomaines, domaines, element, fichesDuFiltre, lienFiche } from "./donnees.js";

import { ouvrirDemonstration } from "./demonstrations.js";

const filtres = document.querySelector("#filtres");
const titre = document.querySelector("#domaine-titre");
const compteur = document.querySelector("#compte-exemples");
const introduction = document.querySelector("#domaine-introduction");
const livrables = document.querySelector("#catalogue-livrables");
const notice = document.querySelector("#notice-catalogue");
const plus = document.querySelector("#voir-exemples");
const message = document.querySelector("#chargement");
const reessayer = document.querySelector("#reessayer");
const seuil = 4;
const fiches = [...document.querySelectorAll("#exemples > details")].map(panneau => ({
  id: panneau.id.slice("exemple-".length),
  domaines: panneau.dataset.domaines.split(" "),
  type: panneau.dataset.type,
  panneau
}));

for (const { panneau } of fiches) {
  const demonstration = panneau.querySelector("[data-demonstration]");
  if (!demonstration) continue;
  const ouvrir = () => { if (panneau.open) ouvrirDemonstration(demonstration); };
  panneau.addEventListener("toggle", ouvrir);
  ouvrir();
}

let presentations;
let filtreAffiche;
let voirTout = false;

function afficherLivrables(presentation) {
  livrables.replaceChildren();
  for (const [cle, libelle] of [
    ["livrable", "Ce que vous recevez"],
    ["reprise", "Ce que vous pouvez reprendre sans nous"]
  ]) {
    if (!presentation?.[cle]) continue;
    const groupe = element("div");
    groupe.append(element("dt", libelle), element("dd", presentation[cle]));
    livrables.append(groupe);
  }
  livrables.hidden = !livrables.childElementCount;
}

function afficher({ defiler = false, cibler = false } = {}) {
  const demande = new URLSearchParams(location.search).get("domaine");
  const id = location.hash.startsWith("#exemple-") ? location.hash.slice("#exemple-".length) : "";
  const fiche = fiches.find(exemple => exemple.id === id);
  const filtre = demande === "combines" || Object.hasOwn(domaines, demande) ? demande : "tout";
  const compatibles = fichesDuFiltre(fiches, filtre);
  const exemples = fiche && !compatibles.includes(fiche) ? fiches : compatibles;
  const courant = exemples === compatibles ? filtre : "tout";
  if (filtreAffiche !== courant) voirTout = false;
  filtreAffiche = courant;

  const illustratifs = exemples.every(exemple => exemple.type === "exemple");
  const presentation = presentations[courant];
  titre.textContent = presentation?.titre ?? (illustratifs ? "Exemples de missions" : "Catalogue des missions");
  introduction.textContent = presentation?.introduction ?? "";
  introduction.hidden = !presentation;
  afficherLivrables(presentation);
  const libelle = illustratifs ? " exemple" : " fiche";
  compteur.textContent = exemples.length + libelle + (exemples.length === 1 ? "" : "s");
  for (const lien of filtres.querySelectorAll("a")) {
    if (lien.dataset.filtre === courant) lien.setAttribute("aria-current", "true");
    else lien.removeAttribute("aria-current");
  }

  const visibles = voirTout || exemples.indexOf(fiche) >= seuil ? exemples : exemples.slice(0, seuil);
  for (const exemple of fiches) {
    exemple.panneau.hidden = !visibles.includes(exemple);
    exemple.panneau.querySelector("[data-lien-fiche]").href = lienFiche(exemple.id, courant);
  }
  if (fiche) fiche.panneau.open = true;
  notice.textContent = id && !fiche ? "Cet exemple est introuvable. Vous pouvez parcourir les exemples disponibles."
    : exemples.length ? "" : "Ce domaine ne contient pas encore d’exemple.";
  notice.hidden = !notice.textContent;

  const reste = exemples.length - visibles.length;
  plus.hidden = reste === 0;
  plus.textContent = reste === 1 ? "Afficher l’autre exemple" : "Afficher les " + reste + " autres exemples";

  if (defiler && fiche) fiche.panneau.scrollIntoView();
  if (cibler) visibles[seuil]?.panneau.querySelector("summary").focus();
}

filtres.addEventListener("click", evenement => {
  const lien = evenement.target.closest("a");
  if (!lien || evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
  evenement.preventDefault();
  if (lien.href !== location.href) history.pushState(null, "", lien.href);
  afficher();
});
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
  message.hidden = true;
  filtres.hidden = false;
  afficherAdresse();
  if (depuisBouton) filtres.querySelector("[aria-current]")?.focus();
}

reessayer.addEventListener("click", charger);
charger();
