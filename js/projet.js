import { conserverBrouillon, lireBrouillon } from "./brouillon.js";
import { chargerProjet, domaines, element } from "./donnees.js";
import { champ } from "./formulaires.js";
import { contientUnProjet, evaluerProjet } from "./regles.js";
import { dessinerSynthese, mettreAJourImpression } from "./synthese.js";
import { chargerTarifs } from "./tarifs.js";

const panneau = document.querySelector("#projet");
const chargement = document.querySelector("#chargement-projet");
const reessayer = document.querySelector("#reessayer-projet");
let configuration;
let fiches;
let tarifs;
const sauvegarde = lireBrouillon("projet") ?? {};
let description = sauvegarde.description ?? "";
let reponses = sauvegarde.reponses ?? {};
let sujets = sauvegarde.sujets ?? [];
let brouillon = sauvegarde.brouillon ?? { id: "projet" };
let precisionsOuvertes = sauvegarde.precisionsOuvertes ?? false;
let sujetsOuverts = sauvegarde.sujetsOuverts ?? false;
let etape = sauvegarde.etape ?? "description";

function sauvegarder() {
  conserverBrouillon("projet", { description, reponses, sujets, brouillon, precisionsOuvertes, sujetsOuverts, etape });
}

function afficher(vue, cibler) {
  const titre = vue.querySelector("h2");
  titre.tabIndex = -1;
  panneau.replaceChildren(vue);
  panneau.dataset.pret = "";
  if (!panneau.hidden) document.querySelector("#preparer-besoin").hidden = true;
  mettreAJourImpression();
  if (cibler && !panneau.hidden) titre.focus();
}

function afficherResultat(cibler) {
  etape = "synthese";
  const resultat = evaluerProjet(configuration, description, reponses, sujets);
  afficher(dessinerSynthese({
    resultat, fiches, tarifs, brouillon,
    modifier: () => { afficherFormulaire(true); sauvegarder(); },
    preciser: () => {
      sujetsOuverts = true;
      afficherFormulaire(false);
      sauvegarder();
      panneau.querySelector("#sujets-projet summary").focus();
    },
    recommencer: () => {
      if (!window.confirm("Effacer votre description et recommencer ?")) return;
      reinitialiserProjet(true);
      sauvegarder();
    },
    enregistrer: sauvegarder,
    actualiser: () => { afficherResultat(true); sauvegarder(); }
  }), cibler);
}

function afficherFormulaire(cibler) {
  etape = "description";
  const form = element("form", undefined, "project-form");
  form.append(
    element("h2", "Parlez-nous de votre projet"),
    element("p", "Vous connaissez votre métier, vos contraintes et vos ambitions. Décrivez-nous simplement votre situation, même si vous n’avez pas encore identifié la solution.", "intro-question"),
    champ("description-projet", "Votre description", description, valeur => { description = valeur; sauvegarder(); },
      { exemple: configuration.exemple })
  );

  const precisions = element("details", undefined, "project-details");
  precisions.open = precisionsOuvertes;
  precisions.addEventListener("toggle", () => {
    if (!precisions.isConnected) return;
    precisionsOuvertes = precisions.open;
    sauvegarder();
  });
  precisions.append(element("summary", "Ajouter des précisions facultatives"));
  const champs = element("div", undefined, "project-fields");
  for (const { id, titre } of configuration.champs) {
    champs.append(champ("projet-" + id, titre, reponses[id], valeur => { reponses[id] = valeur; sauvegarder(); },
      { multilignes: false }));
  }
  precisions.append(champs);

  const sujetsPanel = element("details", undefined, "project-details");
  sujetsPanel.id = "sujets-projet";
  sujetsPanel.open = sujetsOuverts;
  sujetsPanel.addEventListener("toggle", () => {
    if (!sujetsPanel.isConnected) return;
    sujetsOuverts = sujetsPanel.open;
    sauvegarder();
  });
  sujetsPanel.append(element("summary", "Choisir les sujets à examiner (facultatif)"));
  sujetsPanel.append(element("p", "Vos choix permettent d’associer des pistes et des exemples à votre description."));
  const choix = element("fieldset", undefined, "choices");
  choix.append(element("legend", "Sujets à examiner", "sr-only"));
  function option({ id, domaine, titre }) {
    const ligne = element("label", undefined, "option");
    const entree = element("input");
    entree.type = "checkbox";
    entree.value = id ?? domaine;
    entree.checked = sujets.includes(entree.value);
    ligne.append(entree, element("span", titre));
    return ligne;
  }
  choix.append(...configuration.sujets.filter(sujet => !sujet.id).map(option));
  sujetsPanel.append(choix);
  for (const [domaine, titre] of Object.entries(domaines)) {
    const sujetsDomaine = configuration.sujets.filter(sujet => sujet.id && sujet.domaine === domaine);
    if (!sujetsDomaine.length) continue;
    const groupe = element("details", undefined, "project-details");
    groupe.open = sujetsDomaine.some(sujet => sujets.includes(sujet.id));
    const options = element("div", undefined, "choices");
    options.append(...sujetsDomaine.map(option));
    groupe.append(element("summary", titre), options);
    sujetsPanel.append(groupe);
  }
  sujetsPanel.addEventListener("change", () => {
    sujets = Array.from(sujetsPanel.querySelectorAll("input:checked"), entree => entree.value);
    sauvegarder();
  });

  const erreur = element("p", undefined, "form-error");
  erreur.setAttribute("role", "alert");
  form.addEventListener("input", () => { erreur.textContent = ""; });
  const soumettre = element("button", "Voir ma synthèse", "button");
  soumettre.type = "submit";
  const actions = element("div", undefined, "actions");
  actions.append(soumettre);
  form.append(precisions, sujetsPanel, erreur, actions);
  form.addEventListener("submit", evenement => {
    evenement.preventDefault();
    if (!contientUnProjet(description, reponses)) {
      erreur.textContent = "Ajoutez une description ou renseignez une précision sur votre projet.";
      form.querySelector("#description-projet").focus();
      return;
    }
    afficherResultat(true);
    sauvegarder();
  });
  afficher(form, cibler);
}

async function charger() {
  const depuisBouton = document.activeElement === reessayer;
  reessayer.hidden = true;
  chargement.removeAttribute("data-erreur");
  chargement.textContent = "Chargement de la description de projet…";
  try {
    [{ projet: configuration, fiches }, tarifs] = await Promise.all([chargerProjet(), chargerTarifs()]);
  } catch {
    chargement.textContent = "La description de projet est indisponible pour le moment.";
    chargement.dataset.erreur = "";
    reessayer.hidden = false;
    return;
  }
  if (etape === "synthese" && contientUnProjet(description, reponses)) afficherResultat(depuisBouton);
  else afficherFormulaire(depuisBouton);
}

export function reinitialiserProjet(cibler = false) {
  description = "";
  reponses = {};
  sujets = [];
  brouillon = { id: "projet" };
  precisionsOuvertes = false;
  sujetsOuverts = false;
  etape = "description";
  if (configuration) afficherFormulaire(cibler);
}

export function initialiserProjet() {
  reessayer.addEventListener("click", charger);
  charger();
}
