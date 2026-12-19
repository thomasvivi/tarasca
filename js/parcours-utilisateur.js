import { initialiserQuestionnaire } from "./questionnaire.js";
import { initialiserProjet } from "./projet.js";
import { mettreAJourImpression } from "./synthese.js";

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

let dernierMode;

function afficherMode(cibler = false) {
  const courant = modeCourant();
  const changement = dernierMode !== courant;
  dernierMode = courant;
  const themes = new URLSearchParams(location.search).get("themes");
  for (const lien of liens) {
    const url = new URL(lien.href);
    if (themes) url.searchParams.set("themes", themes);
    else url.searchParams.delete("themes");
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
  if (modeCourant() !== lien.dataset.mode) history.pushState(null, "", lien.href);
  afficherMode(true);
});
window.addEventListener("popstate", () => afficherMode(true));
afficherMode();
