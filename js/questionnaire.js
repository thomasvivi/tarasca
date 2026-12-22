import { conserverBrouillon, effacerBrouillon, lireBrouillon } from "./brouillon.js";
import { chargerQuestionnaire, domaines, element, lienFiche } from "./donnees.js";
import { icone } from "./icones.js";
import { bouton, champ } from "./formulaires.js";
import { ACCORD, CONTEXTE, INCERTAIN, RELANCE, evaluer, organiserParThemes, parcours, themesPourSelection } from "./regles.js";
import { DIFFICULTES, ESSAIS, RESOLU, affinageQualification, contexteQualification, limitesQualification, parcoursQualification, questionQualification } from "./qualification.js";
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
let format = sauvegarde.format ?? (Object.keys(reponses).length ? "repris" : "court");
let affinage = sauvegarde.affinage ?? null;
let themeAccueil = "";
let depuisCatalogue = false;

function ficheCatalogue() {
  return fiches?.find(fiche => fiche.id === idMissionCatalogue);
}

function cheminActif() {
  const fiche = ficheCatalogue();
  if (format !== "court") return parcours(questions, selection, reponses, fiche);
  const initial = parcoursQualification(questions, selection, reponses, fiche);
  if (!affinage) return initial;
  const possibles = new Set(affinageQualification(questions, selection, reponses, fiche));
  return [...initial, ...affinage.filter(id => possibles.has(id) && !initial.includes(id))];
}

function sauvegarder() {
  if (themeAccueil || depuisCatalogue) {
    // Une nouvelle sélection ne remplace le brouillon précédent qu’au démarrage du parcours.
    const cle = themeAccueil ? "selectionAccueil" : "selectionCatalogue";
    history.replaceState({ ...history.state, [cle]: selection }, "");
    return;
  }
  conserverBrouillon("exploration", { selection, reponses, notes, brouillon, etape, reprise, origine, idMissionCatalogue, format, affinage });
}

function mettreAjour(jeton) {
  origine = origineCatalogue() || origine;
  etape = jeton;
  afficher(true);
  sauvegarder();
}

function enregistrer(id, reponse) {
  reponses[id] = reponse;
  retirerReponsesInactives();
  if (id === ACCORD && !["non", "partiel"].includes(reponse)) {
    delete notes.versionA;
    delete notes.versionB;
  }
  sauvegarder();
}

function retirerReponsesInactives() {
  const actifs = new Set(cheminActif());
  for (const id of Object.keys(reponses)) {
    if (!actifs.has(id)) delete reponses[id];
  }
}

function texteVerification(id) {
  if (id === ACCORD) return questions.accord.verification;
  if (id === RELANCE) return questions.relance.verification;
  return questions.situations.find(situation => situation.id === id)?.verification;
}

function verificationPour(id) {
  return ["non", "partiel", "incertain"].includes(reponses[id]) ? texteVerification(id) : undefined;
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
  const apercu = bouton("Voir ma synthèse intermédiaire", voirSynthese);
  apercu.hidden = libelle === "Voir ma synthèse";
  actions.append(apercu);
  form.append(actions);
  return { suite, apercu };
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
  format = "court";
  affinage = null;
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
  retirerReponsesInactives();
  const chemin = cheminActif();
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
  const preoccupations = questions.preoccupations.filter(item => suggestions.includes(item.id) &&
    (selection.includes(item.id) || item.questions.some(id => id !== priorite)));
  const questionsCouvertes = new Set(preoccupations.flatMap(item => item.questions));
  const propositions = [...preoccupations, ...questions.situations.filter(item =>
    suggestions.includes(item.id) && (item.id === priorite || selection.includes(item.id) || !questionsCouvertes.has(item.id)))];
  const suggeres = new Set(themesPourSelection(questions, liens).map(theme => theme.id));
  const form = element("form", undefined, "entree-questionnaire");
  form.append(
    element("h2", "Quels sont les enjeux de votre organisation\u00a0?"),
    element("p", "Choisissez les sujets qui vous préoccupent pour obtenir une première synthèse en 2 à 3 minutes.", "intro-question")
  );
  const fiche = ficheCatalogue();
  if (fiche) {
    const retour = element("a", "Revenir à la fiche consultée", "text-link");
    retour.href = lienFiche(fiche.id, fiche.categoriePrincipale);
    form.append(retour);
  }

  if (propositions.length) {
    const contexte = element("fieldset", undefined, "catalogue-choices suggestions-mission");
    contexte.append(element("legend", liens.length ? "Questions liées à la mission consultée" : "Sujets de votre parcours précédent"));
    const choix = element("div", undefined, "choices");
    for (const sujet of [...propositions.filter(item => item.id === priorite), ...propositions.filter(item => item.id !== priorite)]) {
      choix.append(option("checkbox", "situation", sujet.id, sujet.titre ?? sujet.situation, selection.includes(sujet.id)));
    }
    contexte.append(choix);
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
    const [minimum, maximum] = limitesQualification(questions, selection);
    estimation.textContent = selection.length ? minimum + " à " + maximum + " questions pour votre première synthèse." : "";
  }
  annoncerQuestions();
  const erreur = element("p", undefined, "intro-question");
  erreur.setAttribute("role", "alert");
  form.append(estimation, erreur);
  const choixCoches = () => [...form.querySelectorAll('input[name="situation"]:checked')].map(entree => entree.value);
  form.addEventListener("change", evenement => {
    if (evenement.target.name !== "situation") return;
    selection = choixCoches();
    annoncerQuestions();
    retirerReponsesInactives();
    sauvegarder();
    erreur.textContent = "";
  });
  form.addEventListener("submit", evenement => {
    evenement.preventDefault();
    const sujets = choixCoches();
    if (sujets.length === 0) {
      erreur.textContent = "Sélectionnez au moins un thème ou choisissez le parcours d’orientation.";
      choixThemes.querySelector("input").focus();
      return;
    }
    commencer(sujets);
  });
  const actions = element("div", undefined, "actions");
  const continuer = element("button", "Explorer ma sélection", "button");
  continuer.type = "submit";
  actions.append(continuer, bouton(questions.choixIncertain, () => commencer([INCERTAIN])));
  actions.append(bouton("Voir ma synthèse intermédiaire", voirSynthese));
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
  const orientation = format !== "court" && selection.includes(INCERTAIN) && questions.themes.find(theme => theme.id === id);
  if (orientation) return afficherOrientation(orientation, chemin);
  const index = chemin.indexOf(id);
  const form = element("form");
  const progression = element("p", undefined, "eyebrow");
  let commandes;
  function actualiserProgression() {
    const total = cheminActif().length;
    if (format === "court") {
      const initial = parcoursQualification(questions, selection, reponses, ficheCatalogue()).length;
      const [, maximum] = limitesQualification(questions, selection);
      progression.textContent = index < initial
        ? "Première évaluation · Question " + (index + 1) + " sur " + maximum + " au maximum"
        : "Approfondissement · Question " + (index + 1 - initial) + " sur " + (total - initial);
    } else {
      progression.textContent = "Parcours repris · Question " + (index + 1) + " sur " + total;
    }
    if (commandes) {
      commandes.apercu.hidden = index === total - 1;
      commandes.suite.textContent = commandes.apercu.hidden ? "Voir ma synthèse" : "Continuer";
    }
  }
  actualiserProgression();
  form.append(progression);
  const revenir = () => mettreAjour(chemin[index - 1] ?? "situation");
  const qualification = format === "court" && questionQualification(questions, selection, id);

  if (qualification) {
    const titre = element("h2", qualification.question);
    titre.id = "question-active";
    form.append(titre);
    const choix = element("fieldset", undefined, "answer-options");
    choix.setAttribute("aria-labelledby", titre.id);
    if (qualification.multiple) {
      form.append(element("p", "Vous pouvez choisir plusieurs réponses.", "intro-question"));
    }
    const coches = qualification.multiple ? reponses[id] ?? [] : [reponses[id]];
    for (const [valeur, libelle] of qualification.choix) {
      const ligne = option(qualification.multiple ? "checkbox" : "radio", "qualification", valeur, libelle, coches.includes(valeur));
      if (!qualification.multiple) ligne.querySelector("input").required = true;
      choix.append(ligne);
    }
    form.append(choix);
    const autre = id === DIFFICULTES ? champ("autre-difficulte", "Décrivez brièvement cette difficulté (facultatif)", notes.autreDifficulte,
      valeur => { notes.autreDifficulte = valeur; sauvegarder(); }) : null;
    if (autre) {
      autre.hidden = !coches.includes("autre");
      form.append(autre);
    }
    choix.addEventListener("change", ({ target }) => {
      const exclusifs = ["aucune", "incertain"];
      if (qualification.multiple && target.checked) {
        for (const entree of choix.querySelectorAll("input:checked")) {
          if (entree !== target && (exclusifs.includes(target.value) || exclusifs.includes(entree.value))) entree.checked = false;
        }
      }
      const valeurs = [...choix.querySelectorAll("input:checked")].map(entree => entree.value);
      if (autre) autre.hidden = !valeurs.includes("autre");
      enregistrer(id, qualification.multiple ? valeurs : valeurs[0]);
      actualiserProgression();
    });
    form.addEventListener("submit", evenement => {
      evenement.preventDefault();
      if (!Object.hasOwn(reponses, id)) enregistrer(id, null);
      avancer(id);
    });
    commandes = navigation(form, revenir, () => {
      enregistrer(id, null);
      avancer(id);
    });
    actualiserProgression();
    return form;
  }

  if (id === CONTEXTE) {
    const vague = selection.includes(INCERTAIN);
    form.append(element("h2", vague ? "Que s’est-il passé la dernière fois ?" : "Souhaitez-vous ajouter du contexte ?"));
    form.append(element("p", vague
      ? "Pensez au dernier incident. Que faisiez-vous et qu’auriez-vous voulu obtenir ?"
      : "Vous pouvez préciser le dossier, la tâche ou le résultat que vous attendez.", "intro-question"));
    form.append(champ("contexte-libre", "Votre contexte (facultatif)", notes.contexte, valeur => { notes.contexte = valeur; sauvegarder(); }));
    form.append(element("p", "Votre description sera reprise dans votre synthèse. Elle n’est pas analysée automatiquement. Les questions et les sujets sélectionnés permettent de préciser les pistes proposées.", "privacy-note"));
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
  if (question.orientation) form.append(element("p", "Votre réponse sert à déterminer quelles questions vous proposer ensuite.", "intro-question"));

  const choix = element("fieldset", undefined, "answer-options");
  choix.setAttribute("aria-labelledby", titre.id);
  for (const [cle, libelle] of Object.entries(questions.reponses)) {
    if (question.orientation && cle === "partiel") continue;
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
    const verification = question.orientation && reponses[id] !== "incertain" ? undefined : verificationPour(id);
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
  commandes = navigation(form, revenir, () => {
    enregistrer(id, null);
    avancer(id);
  });
  actualiserProgression();
  return form;
}

function afficherSynthese() {
  const fiche = ficheCatalogue();
  const chemin = format === "court" ? cheminActif() : undefined;
  const resolu = chemin?.includes(ESSAIS) && reponses[ESSAIS] === RESOLU;
  const aEvaluer = resolu ? chemin.filter(id => questionQualification(questions, selection, id)) : chemin;
  const bilan = evaluer(questions, selection, reponses, fiche, aEvaluer);
  const contexte = chemin ? contexteQualification(questions, selection, reponses, chemin) : [];
  if (chemin?.includes(DIFFICULTES) && reponses[DIFFICULTES]?.includes("autre") && notes.autreDifficulte?.trim()) {
    contexte.push(notes.autreDifficulte.trim());
  }
  if (!notes.contextePasse && notes.contexte?.trim()) contexte.push(notes.contexte.trim());
  const aApprofondir = (resolu ? [] : bilan.incertitudes).map(point =>
    [point.texte + (point.etat ? " (" + point.etat.toLocaleLowerCase("fr") + ")" : ""), point.verification]
      .filter(Boolean).join(" "));
  if (bilan.desaccord) {
    aApprofondir.unshift("Les personnes concernées ne s’accordent pas entièrement sur le résultat. Clarifiez les définitions ensemble avant de choisir une solution.");
    if (notes.versionA?.trim()) aApprofondir.push("Première version\n" + notes.versionA.trim());
    if (notes.versionB?.trim()) aApprofondir.push("Deuxième version\n" + notes.versionB.trim());
  }
  const maitrises = organiserParThemes(questions, selection, reponses, bilan, fiche, aEvaluer).flatMap(theme =>
    theme.maitrises.length ? [theme.titre + " · " + theme.maitrises.join(" · ")] : []);
  const difficiles = bilan.difficultes.map(motif => motif.situation + " (" + questions.reponses[motif.reponse] + ").");
  const actions = [...new Set(bilan.difficultes.map(motif => motif.verification))];
  const exemples = [...new Set(bilan.difficultes.flatMap(motif => motif.exemples))].map(id => ({ id }));
  const pistes = bilan.pistes.map(({ domaine, motifs }) => ({
    domaine,
    rythmes: [...new Set(motifs.map(motif => motif.rythme === "suivi" ?
      "Accompagnement dans la durée" : "Intervention ponctuelle possible"))],
    motifs: [...new Set(motifs.map(motif => motif.situation))]
  }));
  const message = {
    pistes: "Les difficultés signalées font ressortir des premières actions et des pistes d’accompagnement possibles.",
    "premieres-actions": "Les difficultés signalées permettent d’engager de premières vérifications avant de choisir un accompagnement.",
    "a-preciser": "Certains points restent à préciser pour déterminer si un accompagnement serait utile.",
    "sans-besoin": "Vos réponses ne font ressortir aucune difficulté particulière sur les points examinés."
  }[bilan.etat];
  const principaux = 3;
  const resultat = {
    contexte,
    difficultes: difficiles.slice(0, principaux),
    aApprofondir: aApprofondir.slice(0, principaux),
    actions: actions.slice(0, principaux),
    pistes: pistes.map(piste => ({ ...piste, motifs: piste.motifs.slice(0, 1) })),
    exemples: exemples.slice(0, principaux),
    complement: {
      difficultes: difficiles.slice(principaux),
      aApprofondir: aApprofondir.slice(principaux),
      actions: actions.slice(principaux),
      exemples: exemples.slice(principaux),
      maitrises
    },
    bilan: resolu ? "Vous indiquez que les difficultés ont été résolues avec vos outils ou vos pratiques actuels."
      : message + ((notes.contexte?.trim() || reponses[DIFFICULTES]?.includes("autre")) && !difficiles.length
        ? " Les éléments complémentaires que vous avez indiqués restent à approfondir." : ""),
    intermediaire: Boolean(reprise || bilan.incomplet)
  };
  const precisions = chemin && !resultat.intermediaire && !affinage
    ? affinageQualification(questions, selection, reponses, fiche) : [];
  return dessinerSynthese({
    resultat, fiches, tarifs, brouillon, ficheConsultee: fiche, qualification: Boolean(chemin),
    affiner: precisions.length ? () => {
      affinage = precisions;
      mettreAjour(precisions[0]);
    } : undefined,
    modifier: () => {
      const chemin = cheminActif();
      mettreAjour(chemin.includes(reprise) || reprise === "situation" ? reprise : chemin.at(-1) ?? "situation");
    },
    recommencer: () => {
      if (!window.confirm("Effacer les réponses et le résumé pour recommencer\u00a0?")) return;
      reinitialiserQuestionnaire(true);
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
  format = "court";
  affinage = null;
}

export function reinitialiserQuestionnaire(cibler = false) {
  effacerBrouillon("exploration");
  const { selectionCatalogue, selectionAccueil, ...etatNavigation } = history.state ?? {};
  history.replaceState(etatNavigation, "");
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
