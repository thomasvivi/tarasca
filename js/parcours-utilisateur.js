import { initialiserQuestionnaire, reinitialiserQuestionnaire } from "./questionnaire.js";
import { initialiserProjet, reinitialiserProjet } from "./projet.js";
import { mettreAJourImpression } from "./synthese.js";

import { conserverBrouillon, effacerBrouillon, lireBrouillon } from "./brouillon.js";

const navigation = document.querySelector("#modes-evaluation");
const liens = navigation.querySelectorAll("[data-mode]");
const etapes = document.querySelector("#etapes");
const modes = {
  exploration: { panneau: document.querySelector("#questionnaire"), initialiser: initialiserQuestionnaire },
  projet: { panneau: document.querySelector("#projet"), initialiser: initialiserProjet }
};
const initialises = new Set();

function modeCourant() {
  return new URLSearchParams(location.search).get("mode") === "projet" ? "projet" : "exploration";
}

const adresse = new URL(location.href);
if (!adresse.searchParams.has("mode") && lireBrouillon("mode") === "projet") {
  adresse.searchParams.set("mode", "projet");
  history.replaceState(null, "", adresse);
}

let dernierMode;

function afficherMode(cibler = false, memoriser = true) {
  const courant = modeCourant();
  if (memoriser && lireBrouillon("mode") !== courant) conserverBrouillon("mode", courant);
  const changement = dernierMode !== courant;
  dernierMode = courant;
  const parametres = new URLSearchParams(location.search);
  for (const lien of liens) {
    const url = new URL(lien.href);
    for (const cle of ["themes", "mission"]) {
      if (parametres.has(cle)) url.searchParams.set(cle, parametres.get(cle));
      else url.searchParams.delete(cle);
    }
    lien.href = url.href;
    if (lien.dataset.mode === courant) lien.setAttribute("aria-current", "page");
    else lien.removeAttribute("aria-current");
  }
  for (const [mode, contenu] of Object.entries(modes)) contenu.panneau.hidden = mode !== courant;
  etapes.hidden = courant !== "exploration";
  if (!initialises.has(courant)) {
    initialises.add(courant);
    modes[courant].initialiser();
  }
  mettreAJourImpression();
  document.querySelector("#preparer-besoin").hidden = modes[courant].panneau.hasAttribute("data-pret");
  if (cibler && changement) {
    const panneau = modes[courant].panneau;
    panneau.scrollIntoView({ block: "start" });
    (panneau.querySelector("h2") ?? panneau).focus({ preventScroll: true });
  }
}

navigation.addEventListener("click", evenement => {
  const lien = evenement.target.closest("[data-mode]");
  if (!lien || evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
  evenement.preventDefault();
  if (modeCourant() !== lien.dataset.mode) {
    const depart = new URL(location.href);
    if (!depart.searchParams.has("mode")) {
      depart.searchParams.set("mode", modeCourant());
      history.replaceState(null, "", depart);
    }
    history.pushState(null, "", lien.href);
  }
  afficherMode(true);
});
window.addEventListener("popstate", () => afficherMode(true));
document.querySelector("#effacer-brouillon").addEventListener("click", () => {
  if (!confirm("Effacer les réponses, la description du projet et le texte de la synthèse dans cet onglet ?")) return;
  effacerBrouillon();
  const url = new URL(location.href);
  url.searchParams.delete("mode");
  url.searchParams.delete("theme");
  history.replaceState(null, "", url);
  reinitialiserQuestionnaire();
  reinitialiserProjet();
  afficherMode(true, false);
  document.querySelector("#etat-brouillon").textContent = "Vos réponses et vos brouillons ont été effacés.";
});

navigation.hidden = false;
document.querySelector("#parcours-evaluation").hidden = false;
afficherMode();
