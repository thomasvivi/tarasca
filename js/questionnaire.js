import { conserverBrouillon, lireBrouillon } from "./brouillon.js";
import { chargerQuestionnaire, domaines, element } from "./donnees.js";
import { icone } from "./icones.js";
import { bouton, champ } from "./formulaires.js";
import { ACCORD, CONTEXTE, INCERTAIN, RELANCE, evaluer, organiserParThemes, parcours, situationsRetenues, themesPourSelection } from "./regles.js";
import { dessinerSynthese, mettreAJourImpression } from "./synthese.js";
import { chargerTarifs } from "./tarifs.js";

const panneau = document.querySelector("#questionnaire");
const chargement = document.querySelector("#chargement");
const reessayer = document.querySelector("#reessayer");
let questions;
let fiches;
let tarifs;
const sauvegarde = lireBrouillon("exploration") ?? {};
let selection = sauvegarde.selection ?? [];
let reponses = sauvegarde.reponses ?? {};
let notes = sauvegarde.notes ?? {};
let brouillon = sauvegarde.brouillon ?? { id: "exploration" };
let etape = sauvegarde.etape ?? "situation";
let reprise = sauvegarde.reprise ?? null;
let origine = sauvegarde.origine ?? "";
let idMissionCatalogue = sauvegarde.idMissionCatalogue ?? "";
let themeAccueil = "";
let depuisCatalogue = false;

function ficheCatalogue() {
  return fiches?.find(fiche => fiche.id === idMissionCatalogue);
}

function cheminActif() {
  return parcours(questions, selection, reponses, ficheCatalogue());
}

function sauvegarder() {
  if (themeAccueil || depuisCatalogue) {
    // Une nouvelle sélection ne remplace le brouillon précédent qu’au démarrage du parcours.
    const cle = themeAccueil ? "selectionAccueil" : "selectionCatalogue";
    history.replaceState({ ...history.state, [cle]: selection }, "");
    return;
  }
  conserverBrouillon("exploration", { selection, reponses, notes, brouillon, etape, reprise, origine, idMissionCatalogue });
}

function mettreAjour(jeton) {
  origine = origineCatalogue() || origine;
  etape = jeton;
  afficher(true);
  sauvegarder();
}

function enregistrer(id, reponse) {
  reponses[id] = reponse;
  if (!cheminActif().includes(RELANCE)) delete reponses[RELANCE];
  sauvegarder();
}

function texteVerification(id) {
  if (id === ACCORD) return questions.accord.verification;
  const questionId = id === RELANCE ? questions.relance.reutiliser : id;
  return questions.situations.find(situation => situation.id === questionId)?.verification;
}

function verificationPour(id) {
  return ["oui", "non", "partiel", "incertain"].includes(reponses[id]) ? texteVerification(id) : undefined;
}

function voirSynthese() {
  reprise = etape;
  mettreAjour("synthese");
}

function navigation(form, precedent, passer, libelle = "Continuer") {
  const actions = element("div", undefined, "actions");
  if (precedent) actions.append(bouton("Retour", precedent));
  const suite = element("button", libelle, "button");
  suite.type = "submit";
  actions.append(suite);
  if (passer) actions.append(bouton("Passer", passer));
  if (libelle !== "Voir ma synthèse") actions.append(bouton("Voir ma synthèse intermédiaire", voirSynthese));
  form.append(actions);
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

function ficheDansAdresse() {
  const mission = new URLSearchParams(location.search).get("mission");
  return fiches?.find(fiche => fiche.id === mission);
}

function suggestionsCatalogue() {
  const fiche = ficheDansAdresse();
  if (fiche) return [...(fiche.preoccupations ?? []), ...fiche.questions];
  const valeurs = new URLSearchParams(location.search).get("themes")?.split(",") ?? [];
  const valides = new Set([...questions.preoccupations, ...questions.situations].map(item => item.id));
  return [...new Set(valeurs)].filter(id => valides.has(id));
}

function origineCatalogue() {
  const fiche = ficheDansAdresse();
  return fiche ? "mission:" + fiche.id : suggestionsCatalogue().join(",");
}

function commencer(sujets) {
  depuisCatalogue = false;
  if (themeAccueil) {
    themeAccueil = "";
    const adresse = new URL(location.href);
    adresse.searchParams.delete("theme");
    history.replaceState(null, "", adresse);
  }
  if (sujets.includes(INCERTAIN) && !selection.includes(INCERTAIN)) {
    for (const { id } of questions.themes) delete reponses[id];
  }
  selection = sujets;
  reprise = null;
  const chemin = cheminActif();
  if (!chemin.includes(RELANCE)) delete reponses[RELANCE];
  mettreAjour(chemin[0]);
}

function carteTheme(theme, suggeres) {
  const etiquette = element("label", undefined, "theme-card");
  const controle = element("input");
  controle.type = "checkbox";
  controle.name = "situation";
  controle.value = theme.id;
  controle.checked = selection.includes(theme.id);
  controle.setAttribute("aria-labelledby", "titre-" + theme.id);
  controle.setAttribute("aria-describedby", "question-" + theme.id + " description-" + theme.id);
  const enTete = element("span", undefined, "theme-card-head");
  const numero = element("span", theme.id.slice(1), "theme-numero");
  numero.setAttribute("aria-hidden", "true");
  enTete.append(icone(theme.picto), numero, controle);

  const titre = element("strong", theme.titre, "theme-titre");
  titre.id = "titre-" + theme.id;
  const question = element("span", theme.questionPrincipale, "theme-question");
  question.id = "question-" + theme.id;
  const description = element("span", theme.description, "theme-description");
  description.id = "description-" + theme.id;
  etiquette.append(enTete, titre, question, description);
  if (suggeres.has(theme.id)) etiquette.append(element("span", "En lien avec la fiche consultée", "theme-suggere"));
  return etiquette;
}

function afficherSituations() {
  const liens = suggestionsCatalogue();
  const suggestions = [...new Set([...liens, ...selection])];
  const priorite = ficheCatalogue()?.questionPrioritaire;
  const preoccupations = questions.preoccupations.filter(item => suggestions.includes(item.id));
  const questionsCouvertes = new Set(preoccupations.flatMap(item => item.questions));
  const propositions = [...preoccupations, ...questions.situations.filter(item =>
    suggestions.includes(item.id) && !questionsCouvertes.has(item.id))];
  const suggeres = new Set(themesPourSelection(questions, liens).map(theme => theme.id));
  const form = element("form", undefined, "entree-questionnaire");
  form.append(
    element("h2", "Quels sont les enjeux de votre organisation\u00a0?"),
    element("p", "Explorez les sujets qui vous préoccupent, identifiez des pistes d’amélioration et repartez avec une première synthèse de vos besoins.", "intro-question")
  );

  if (propositions.length) {
    const contexte = element("fieldset", undefined, "catalogue-choices suggestions-mission");
    contexte.append(element("legend", liens.length ? "Questions liées à la mission consultée" : "Sujets de votre parcours précédent"));
    const choix = element("div", undefined, "choices");
    for (const sujet of [...propositions.filter(item => item.id === priorite), ...propositions.filter(item => item.id !== priorite)]) {
      choix.append(option("checkbox", "situation", sujet.id, sujet.titre ?? sujet.situation, selection.includes(sujet.id)));
    }
    contexte.append(choix);
    if (liens.length) contexte.append(bouton("Explorer les questions de cette fiche", () => commencer(priorite ? [priorite] : liens)));
    form.append(contexte);
  }

  const choixThemes = element("fieldset", undefined, "choix-themes");
  choixThemes.append(element("legend", "Sélectionnez un ou plusieurs thèmes"));
  const cartes = element("div", undefined, "theme-cartes");
  for (const theme of questions.themes) cartes.append(carteTheme(theme, suggeres));
  choixThemes.append(cartes);
  form.append(choixThemes);

  const estimation = element("p", undefined, "intro-question");
  estimation.setAttribute("role", "status");
  function annoncerQuestions() {
    const nombre = situationsRetenues(questions, selection, {}, ficheCatalogue()).length;
    estimation.textContent = nombre ? nombre + (nombre === 1 ? " question de départ" : " questions de départ") +
      ". Des précisions peuvent s’ajouter selon vos réponses." : "";
  }
  annoncerQuestions();
  const erreur = element("p", undefined, "intro-question");
  erreur.setAttribute("role", "alert");
  form.append(estimation, erreur);
  form.addEventListener("change", evenement => {
    if (evenement.target.name !== "situation") return;
    selection = [...form.querySelectorAll('input[name="situation"]:checked')].map(entree => entree.value);
    annoncerQuestions();
    if (!cheminActif().includes(RELANCE)) delete reponses[RELANCE];
    sauvegarder();
    erreur.textContent = "";
  });
  form.addEventListener("submit", evenement => {
    evenement.preventDefault();
    if (!selection.some(id => id !== INCERTAIN)) {
      erreur.textContent = "Sélectionnez au moins un thème ou choisissez le parcours d’orientation.";
      choixThemes.querySelector("input").focus();
      return;
    }
    commencer(selection);
  });
  const actions = element("div", undefined, "actions");
  const continuer = element("button", "Explorer ma sélection", "button");
  continuer.type = "submit";
  actions.append(continuer,
    bouton("Explorer les cinq thèmes", () => commencer(questions.themes.map(theme => theme.id))),
    bouton(questions.choixIncertain, () => commencer([INCERTAIN])));
  if (Object.keys(reponses).length) actions.append(bouton("Voir ma synthèse intermédiaire", voirSynthese));
  form.append(actions);
  if ((themeAccueil || depuisCatalogue) && lireBrouillon("exploration")?.selection?.length) {
    const reprise = element("a", "Reprendre mon questionnaire précédent", "text-link reprise-questionnaire");
    reprise.href = "./?mode=exploration";
    form.append(reprise);
  }

  const reperes = element("details", undefined, "project-details");
  reperes.append(element("summary", "Comment les thèmes, les missions et les expertises s’articulent"),
    element("p", "Les cinq thèmes orientent votre parcours. Vos réponses aux questions de maîtrise aident à repérer des améliorations possibles, parfois avec les outils dont vous disposez déjà."),
    element("p", "Une mission peut répondre à plusieurs thèmes. Selon le projet, le cabinet mobilise le conseil, la formation et la pédagogie ou l’ingénierie."));
  const missions = element("ul");
  for (const [id, titre] of Object.entries(domaines)) {
    const ligne = element("li");
    ligne.append(element("span", id, "mission-code " + id.toLowerCase()), " ", titre);
    missions.append(ligne);
  }
  reperes.append(missions);
  form.append(reperes);
  return form;
}

function avancer(id) {
  const chemin = cheminActif();
  const suite = chemin[chemin.indexOf(id) + 1];
  if (!suite) reprise = null;
  mettreAjour(suite ?? "synthese");
}

function afficherOrientation(theme, chemin) {
  const vue = element("div");
  const position = questions.themes.indexOf(theme);
  vue.append(element("p", "Orientation " + (position + 1) + " sur " + questions.themes.length, "eyebrow"),
    element("h2", theme.questionPrincipale),
    element("p", "Thème " + theme.id.slice(1) + " · " + theme.titre, "theme-repere"),
    element("p", theme.description, "intro-question"),
    element("p", "Souhaitez-vous approfondir ce thème\u00a0?", "intro-question"));
  if (reponses[theme.id]) {
    vue.append(element("p", reponses[theme.id] === "explorer" ?
      "Votre choix précédent était d’approfondir ce thème." : "Vous aviez passé ce thème.", "intro-question"));
  }
  const decider = (valeur) => {
    enregistrer(theme.id, valeur);
    avancer(theme.id);
  };
  const actions = element("div", undefined, "actions");
  actions.append(
    bouton("Retour", () => mettreAjour(chemin[position - 1] ?? "situation")),
    bouton("Approfondir ce thème", () => decider("explorer"), "button"),
    bouton("Passer ce thème", () => decider("passer")),
    bouton("Voir ma synthèse intermédiaire", voirSynthese)
  );
  vue.append(actions);
  return vue;
}

function afficherPrecision() {
  const id = etape;
  const chemin = cheminActif();
  const orientation = selection.includes(INCERTAIN) && questions.themes.find(theme => theme.id === id);
  if (orientation) return afficherOrientation(orientation, chemin);
  const index = chemin.indexOf(id);
  const form = element("form");
  const progression = element("p", undefined, "eyebrow");
  function actualiserProgression() {
    const total = cheminActif().length;
    progression.textContent = "Étape " + (index + 1) + " sur " + total + " à ce stade";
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
    form.append(champ("contexte-libre", "Votre contexte (facultatif)", notes.contexte, valeur => { notes.contexte = valeur; sauvegarder(); }));
    const fin = index === chemin.length - 1;
    form.addEventListener("submit", evenement => {
      evenement.preventDefault();
      notes.contextePasse = false;
      avancer(id);
    });
    navigation(form, revenir, () => {
      notes.contextePasse = true;
      avancer(id);
    }, fin ? "Voir ma synthèse" : "Continuer");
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
  const conseil = element("div", undefined, "conseil-verification");
  conseil.setAttribute("role", "status");
  const contenuConseil = element("p");
  const texteConseil = element("span");
  contenuConseil.append(element("strong", "Pour vérifier"), texteConseil);
  conseil.append(contenuConseil);
  function actualiserConseil() {
    const verification = verificationPour(id);
    contenuConseil.hidden = !verification;
    texteConseil.textContent = verification ?? "";
  }
  actualiserConseil();
  form.append(choix, conseil);
  choix.addEventListener("change", evenement => {
    enregistrer(id, evenement.target.value);
    actualiserProgression();
    actualiserConseil();
  });
  if (id === ACCORD) {
    const versions = element("fieldset");
    versions.append(element("legend", questions.accord.precision, "intro-question"));
    versions.append(
      champ("version-a", "Première version (facultative)", notes.versionA, valeur => { notes.versionA = valeur; sauvegarder(); }),
      champ("version-b", "Deuxième version (facultative)", notes.versionB, valeur => { notes.versionB = valeur; sauvegarder(); })
    );
    const montrerVersions = () => {
      versions.hidden = reponses[ACCORD] !== "non" && reponses[ACCORD] !== "partiel";
    };
    choix.addEventListener("change", montrerVersions);
    montrerVersions();
    form.append(versions);
  }

  form.addEventListener("submit", evenement => {
    evenement.preventDefault();
    avancer(id);
  });
  navigation(form, revenir, () => {
    enregistrer(id, null);
    avancer(id);
  }, index === chemin.length - 1 ? "Voir ma synthèse" : "Continuer");
  return form;
}

function afficherSynthese() {
  const bilan = evaluer(questions, selection, reponses, ficheCatalogue());
  const contexte = [];
  if (!notes.contextePasse && notes.contexte?.trim()) contexte.push(notes.contexte.trim());
  const aApprofondir = bilan.incertitudes.filter(point => [ACCORD, INCERTAIN].includes(point.id)).map(point =>
    point.etat ? point.texte + " (" + point.etat.toLocaleLowerCase("fr") + ")" : point.texte);
  if (bilan.desaccord) {
    aApprofondir.push("Les personnes concernées ne s’accordent pas entièrement sur le résultat. Clarifiez les définitions ensemble avant de choisir une solution.");
    if (notes.versionA?.trim()) aApprofondir.push("Première version\n" + notes.versionA.trim());
    if (notes.versionB?.trim()) aApprofondir.push("Deuxième version\n" + notes.versionB.trim());
  } else if (verificationPour(ACCORD) && reponses[ACCORD] === "incertain") {
    aApprofondir.push(verificationPour(ACCORD));
  }
  const themes = organiserParThemes(questions, selection, reponses, bilan, ficheCatalogue());
  const exemples = new Map();
  const pistes = bilan.pistes.map(({ domaine, motifs }) => ({
    domaine,
    rythmes: [...new Set(motifs.map(motif => motif.rythme === "suivi" ?
      "Accompagnement dans la durée" : "Intervention ponctuelle possible"))],
    motifs: motifs.map(motif => {
      for (const id of motif.exemples) if (!exemples.has(id)) exemples.set(id, { id, domaine });
      return motif.situation + " (" + questions.reponses[motif.reponse] + ").";
    })
  }));
  const message = {
    pistes: "Les difficultés signalées font ressortir des premières actions et des pistes d’accompagnement possibles.",
    "a-preciser": "Certains points restent à préciser pour déterminer si un accompagnement serait utile.",
    "sans-besoin": "Vos réponses ne font ressortir aucun besoin d’intervention à ce stade."
  }[bilan.etat];
  const resultat = {
    contexte, themes, pistes, aApprofondir, exemples: [...exemples.values()], bilan: message,
    intermediaire: Boolean(reprise || bilan.incomplet)
  };
  return dessinerSynthese({
    resultat, fiches, tarifs, brouillon,
    modifier: () => {
      const chemin = cheminActif();
      mettreAjour(chemin.includes(reprise) || reprise === "situation" ? reprise : chemin.at(-1) ?? "situation");
    },
    recommencer: () => {
      if (!window.confirm("Effacer les réponses et le résumé pour recommencer\u00a0?")) return;
      reinitialiserQuestionnaire(true);
      sauvegarder();
    },
    enregistrer: sauvegarder,
    actualiser: () => { afficher(true); sauvegarder(); }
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
  panneau.dataset.pret = "";
  if (!panneau.hidden) document.querySelector("#preparer-besoin").hidden = true;
  mettreAJourImpression();
  if (deplacerFocus && !panneau.hidden) titre.focus();
}

async function charger() {
  const depuisBouton = document.activeElement === reessayer;
  reessayer.hidden = true;
  chargement.removeAttribute("data-erreur");
  chargement.textContent = "Chargement du questionnaire…";
  try {
    [{ questions, fiches }, tarifs] = await Promise.all([chargerQuestionnaire(), chargerTarifs()]);
  } catch {
    chargement.textContent = "Impossible de charger le questionnaire. Vérifiez les fichiers de données et réessayez.";
    chargement.dataset.erreur = "";
    reessayer.hidden = false;
    return;
  }
  const demande = new URLSearchParams(location.search).get("theme");
  if (questions.themes.some(theme => theme.id === demande)) {
    const memoire = history.state?.selectionAccueil;
    reinitialiserEtat();
    themeAccueil = demande;
    selection = Array.isArray(memoire) ? memoire.filter(id => questions.themes.some(theme => theme.id === id)) : [demande];
    afficher(true);
    return;
  }
  const contexte = suggestionsCatalogue();
  const fiche = ficheDansAdresse();
  if (contexte.length && origineCatalogue() !== origine) {
    const memoire = history.state?.selectionCatalogue;
    reinitialiserEtat();
    depuisCatalogue = true;
    idMissionCatalogue = fiche?.id ?? "";
    selection = Array.isArray(memoire) ? memoire.filter(id => contexte.includes(id) ||
      questions.themes.some(theme => theme.id === id)) : fiche ? [fiche.questionPrioritaire] : contexte;
  }
  const chemin = cheminActif();
  if (!["situation", "synthese", ...chemin].includes(etape)) etape = "situation";
  afficher(depuisBouton);
}

function reinitialiserEtat() {
  selection = [];
  reponses = {};
  notes = {};
  brouillon = { id: "exploration" };
  etape = "situation";
  reprise = null;
  origine = "";
  idMissionCatalogue = "";
  themeAccueil = "";
  depuisCatalogue = false;
}

export function reinitialiserQuestionnaire(cibler = false) {
  reinitialiserEtat();
  const fiche = ficheDansAdresse();
  if (fiche) {
    idMissionCatalogue = fiche.id;
    selection = [fiche.questionPrioritaire];
    depuisCatalogue = true;
  }
  if (questions) afficher(cibler);
}

export function initialiserQuestionnaire() {
  reessayer.addEventListener("click", charger);
  charger();
}
