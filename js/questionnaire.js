import { chargerQuestionnaire, element } from "./donnees.js";
import { bouton, champ } from "./formulaires.js";
import { ACCORD, CONTEXTE, INCERTAIN, RELANCE, evaluer, parcours } from "./regles.js";
import { dessinerSynthese, mettreAJourImpression } from "./synthese.js";

const panneau = document.querySelector("#questionnaire");
const chargement = document.querySelector("#chargement");
const reessayer = document.querySelector("#reessayer");
const themes = (new URLSearchParams(location.search).get("themes") ?? "").split(",");
let questions;
let fiches;
let selection = [];
let reponses = {};
let notes = {};
let brouillon = { id: "exploration" };
let etape = "situation";

function mettreAjour(jeton) {
  etape = jeton;
  afficher(true);
}

function enregistrer(id, reponse) {
  reponses[id] = reponse;
  if (!parcours(questions, selection, reponses).includes(RELANCE)) delete reponses[RELANCE];
}

function navigation(form, precedent, passer, libelle = "Continuer") {
  const actions = element("div", undefined, "actions");
  if (precedent) actions.append(bouton("Retour", precedent));
  const suite = element("button", libelle, "button");
  suite.type = "submit";
  actions.append(suite);
  if (passer) actions.append(bouton("Passer", passer));
  form.append(actions);
  return suite;
}

function option(type, nom, valeur, libelle, coche = false) {
  const ligne = element("label", undefined, "option");
  const entree = element("input");
  entree.type = type;
  entree.name = nom;
  entree.value = valeur;
  entree.checked = coche;
  ligne.append(entree, element("span", libelle));
  return ligne;
}

function afficherSituations() {
  const form = element("form");
  const titre = element("h2", "Quelles sont vos préoccupations aujourd’hui ?");
  const aide = element("p", "Vous pouvez choisir plusieurs sujets. Les questions qui suivent s’adaptent à vos choix.", "intro-question");
  const propositions = themes.map(id => questions.preoccupations.find(theme => theme.id === id) ??
    questions.situations.find(situation => situation.id === id)).filter(Boolean);
  form.append(titre, aide);
  function groupe(sujets, legende, classe = "choices") {
    const choix = element("fieldset", undefined, classe);
    choix.append(element("legend", legende, classe === "choices" ? "sr-only" : undefined));
    for (const sujet of sujets) {
      choix.append(option("checkbox", "situation", sujet.id, sujet.titre ?? sujet.situation, selection.includes(sujet.id)));
    }
    return choix;
  }
  const autres = questions.preoccupations.filter(theme => !theme.contextuelle && !themes.includes(theme.id));
  const sujets = [...autres, { id: INCERTAIN, titre: questions.choixIncertain }];
  const choix = groupe(sujets, "Préoccupations à examiner");
  if (propositions.length) {
    form.append(groupe(propositions, "Sujets suggérés pour cette mission", "choices catalogue-choices"));
    const complement = element("details", undefined, "project-details");
    complement.open = sujets.some(sujet => selection.includes(sujet.id));
    complement.append(element("summary", "Choisir d’autres préoccupations"), choix);
    form.append(complement);
  } else form.append(choix);
  const erreur = element("p", undefined, "intro-question");
  erreur.setAttribute("role", "alert");
  form.append(erreur);
  form.addEventListener("change", evenement => {
    const choisi = evenement.target;
    if (choisi.checked) {
      for (const entree of form.querySelectorAll('input[name="situation"]:checked')) {
        if (entree !== choisi && (choisi.value === INCERTAIN || entree.value === INCERTAIN)) entree.checked = false;
      }
    }
    selection = Array.from(form.querySelectorAll('input[name="situation"]:checked'), entree => entree.value);
    if (!parcours(questions, selection, reponses).includes(RELANCE)) delete reponses[RELANCE];
    erreur.textContent = "";
  });
  form.addEventListener("submit", evenement => {
    evenement.preventDefault();
    if (!selection.length) {
      erreur.textContent = "Choisissez une préoccupation ou « " + questions.choixIncertain + " ».";
      form.querySelector("input").focus();
      return;
    }
    mettreAjour(parcours(questions, selection, reponses)[0]);
  });
  navigation(form);
  return form;
}

function etapeSuivante(id) {
  const chemin = parcours(questions, selection, reponses);
  return chemin[chemin.indexOf(id) + 1] ?? "synthese";
}

function afficherPrecision() {
  const id = etape;
  const chemin = parcours(questions, selection, reponses);
  const index = chemin.indexOf(id);
  const form = element("form");
  const progression = element("p", undefined, "eyebrow");
  function actualiserProgression() {
    const total = parcours(questions, selection, reponses).length;
    progression.textContent = "Précision " + (index + 1) + " sur " + total + " à ce stade";
  }
  actualiserProgression();
  form.append(progression);
  const revenir = () => mettreAjour(chemin[index - 1] ?? "situation");

  if (id === CONTEXTE) {
    const vague = selection.includes(INCERTAIN);
    form.append(element("h2", vague ? "Que s’est-il passé la dernière fois ?" : "Souhaitez-vous ajouter du contexte ?"));
    form.append(element("p", vague
      ? "Pensez au dernier incident. Que faisiez-vous et qu’auriez-vous voulu obtenir ?"
      : "Vous pouvez préciser le dossier, la tâche ou le résultat que vous attendez.", "intro-question"));
    form.append(champ("contexte-libre", "Votre contexte (facultatif)", notes.contexte, valeur => { notes.contexte = valeur; }));
    const suite = etapeSuivante(id);
    form.addEventListener("submit", evenement => {
      evenement.preventDefault();
      notes.contextePasse = false;
      mettreAjour(suite);
    });
    navigation(form, revenir, () => {
      notes.contextePasse = true;
      mettreAjour(suite);
    }, suite === "synthese" ? "Voir ma synthèse" : "Continuer");
    return form;
  }

  const question = id === ACCORD ? questions.accord : id === RELANCE ? questions.relance
    : questions.situations.find(situation => situation.id === id);
  const titre = element("h2", question.question);
  titre.id = "question-active";
  form.append(titre);
  if (question.situation) form.append(element("p", question.situation, "intro-question"));
  if (id === RELANCE) form.append(element("p", "Relance facultative sur les outils déjà disponibles.", "intro-question"));
  if (id === ACCORD) form.append(element("p", "Précision facultative sur le résultat attendu.", "intro-question"));

  const choix = element("fieldset", undefined, "answer-options");
  choix.setAttribute("aria-labelledby", titre.id);
  for (const [cle, libelle] of Object.entries(questions.reponses)) {
    const ligne = option("radio", "reponse", cle, libelle, reponses[id] === cle);
    ligne.querySelector("input").required = true;
    choix.append(ligne);
  }
  form.append(choix);
  if (id === ACCORD) {
    const versions = element("fieldset");
    versions.append(element("legend", questions.accord.precision, "intro-question"));
    versions.append(
      champ("version-a", "Première version (facultative)", notes.versionA, valeur => { notes.versionA = valeur; }),
      champ("version-b", "Deuxième version (facultative)", notes.versionB, valeur => { notes.versionB = valeur; })
    );
    const montrerVersions = () => {
      versions.hidden = reponses[ACCORD] !== "non" && reponses[ACCORD] !== "partiel";
    };
    form.addEventListener("change", evenement => {
      enregistrer(id, evenement.target.value);
      montrerVersions();
    });
    montrerVersions();
    form.append(versions);
  } else {
    form.addEventListener("change", evenement => {
      enregistrer(id, evenement.target.value);
      actualiserProgression();
    });
  }

  form.addEventListener("submit", evenement => {
    evenement.preventDefault();
    mettreAjour(etapeSuivante(id));
  });
  navigation(form, revenir, () => {
    enregistrer(id, null);
    mettreAjour(etapeSuivante(id));
  });
  return form;
}

function afficherSynthese() {
  const bilan = evaluer(questions, selection, reponses);
  const contexte = [];
  if (!notes.contextePasse && notes.contexte?.trim()) contexte.push(notes.contexte.trim());
  const preoccupations = questions.preoccupations.filter(theme => selection.includes(theme.id)).map(theme => theme.titre);
  preoccupations.push(...questions.situations.filter(situation => selection.includes(situation.id)).map(situation => situation.situation));
  if (selection.includes(INCERTAIN)) preoccupations.push(questions.choixIncertain);

  const aApprofondir = bilan.incertitudes.map(point => point.etat
    ? point.texte + " (" + point.etat.toLocaleLowerCase("fr") + ")" : point.texte);
  if (bilan.desaccord) {
    aApprofondir.push("Les personnes concernées ne s’accordent pas entièrement sur le résultat. Clarifiez les définitions ensemble avant de choisir une solution.");
    if (notes.versionA?.trim()) aApprofondir.push("Première version\n" + notes.versionA.trim());
    if (notes.versionB?.trim()) aApprofondir.push("Deuxième version\n" + notes.versionB.trim());
  }

  const pistes = [];
  const actions = new Set();
  const exemples = new Map();
  for (const { domaine, motifs } of bilan.pistes) {
    pistes.push({ domaine, motifs: motifs.map(motif => {
      actions.add(motif.verification);
      for (const id of motif.exemples) if (!exemples.has(id)) exemples.set(id, { id, domaine });
      return motif.situation + ". Vous avez répondu « " + questions.reponses[motif.reponse] + " » à la question « " + motif.question + " ».";
    }) });
  }
  const message = {
    pistes: "Ces pistes traduisent les difficultés que vous avez signalées.",
    "a-preciser": "Vos réponses indiquent les points à préciser avant de pouvoir proposer une piste.",
    "sans-besoin": "Vos réponses ne font ressortir aucun besoin d’intervention à ce stade."
  }[bilan.etat];
  const resultat = {
    contexte, preoccupations, pistes, actions: [...actions], aApprofondir, exemples: [...exemples.values()], bilan: message
  };
  return dessinerSynthese({
    resultat, fiches, brouillon,
    modifier: () => mettreAjour(parcours(questions, selection, reponses).at(-1)),
    recommencer: () => {
      if (!window.confirm("Effacer les réponses et le résumé pour recommencer ?")) return;
      selection = [];
      reponses = {};
      notes = {};
      brouillon = { id: "exploration" };
      mettreAjour("situation");
    },
    actualiser: () => afficher(true)
  });
}

function afficher(deplacerFocus = false) {
  const index = etape === "situation" ? 0 : etape === "synthese" ? 2 : 1;
  for (const [position, li] of Array.from(document.querySelectorAll("#etapes li")).entries()) {
    if (position === index) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  }
  const vue = index === 0 ? afficherSituations() : index === 1 ? afficherPrecision() : afficherSynthese();
  const titre = vue.querySelector("h2");
  titre.tabIndex = -1;
  panneau.replaceChildren(vue);
  mettreAJourImpression();
  if (deplacerFocus && !panneau.hidden) titre.focus();
}

async function charger() {
  const depuisBouton = document.activeElement === reessayer;
  reessayer.hidden = true;
  chargement.removeAttribute("data-erreur");
  chargement.textContent = "Chargement du questionnaire…";
  try {
    ({ questions, fiches } = await chargerQuestionnaire());
  } catch {
    chargement.textContent = "Impossible de charger le questionnaire. Vérifiez les fichiers de données et réessayez.";
    chargement.dataset.erreur = "";
    reessayer.hidden = false;
    return;
  }
  afficher(depuisBouton);
}

export function initialiserQuestionnaire() {
  reessayer.addEventListener("click", charger);
  charger();
}
