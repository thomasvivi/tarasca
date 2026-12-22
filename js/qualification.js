import { CONTEXTE, INCERTAIN, RELANCE, situationsRetenues } from "./regles.js";

export const DIFFICULTES = "qualification-difficultes";
export const ESSAIS = "qualification-essais";
export const RESOLU = "resolu";
const CONSEQUENCES = "qualification-consequences";
const FREQUENCE = "qualification-frequence";
const PERIMETRE = "qualification-perimetre";
const OBJECTIF = "qualification-objectif";
const PRECISIONS_MAX = 3;

const contexte = {
  [FREQUENCE]: {
    question: "À quelle fréquence ces difficultés se présentent-elles ?", rubrique: "Fréquence",
    choix: [["quotidien", "Tous les jours ou presque"], ["hebdomadaire", "Environ chaque semaine"],
      ["ponctuel", "Ponctuellement"], ["aucune", "Aucune difficulté observée"], ["incertain", "Je ne sais pas"]]
  },
  [CONSEQUENCES]: {
    question: "Quelles conséquences observez-vous ?", rubrique: "Conséquences", multiple: true,
    choix: [["temps", "Perte de temps ou retards"], ["erreurs", "Erreurs ou qualité de service dégradée"],
      ["charge", "Charge de travail ou compétences sous tension"], ["cout", "Coûts ou manque à gagner"],
      ["aucune", "Aucune conséquence notable"], ["incertain", "Je ne sais pas"]]
  },
  [ESSAIS]: {
    question: "Qu’avez-vous déjà essayé pour résoudre ces difficultés ?", rubrique: "Solutions essayées",
    choix: [["aucun", "Rien pour le moment"], ["outils", "Des réglages ou des fonctions des outils actuels"],
      ["pratiques", "Un changement de pratique ou d’organisation"], ["autre", "Un nouvel outil ou une aide extérieure"],
      [RESOLU, "Les outils actuels ou un changement de pratique ont résolu les difficultés"], ["incertain", "Je ne sais pas"]]
  },
  [PERIMETRE]: {
    question: "Qui est principalement concerné ?", rubrique: "Périmètre",
    choix: [["personne", "Une personne ou un poste"], ["equipe", "Une équipe ou un service"],
      ["plusieurs", "Plusieurs services ou partenaires"], ["incertain", "Je ne sais pas"]]
  },
  [OBJECTIF]: {
    question: "Quel résultat souhaitez-vous obtenir en premier ?", rubrique: "Résultat attendu",
    choix: [["temps", "Libérer du temps"], ["qualite", "Fiabiliser le travail ou améliorer le service"],
      ["competences", "Développer les compétences ou l’autonomie"], ["decider", "Mieux comprendre le problème pour décider"],
      ["incertain", "Je ne sais pas encore"]]
  }
};

function themesChoisis(questions, selection) {
  return questions.themes.filter(theme => selection.includes(theme.id));
}

export function limitesQualification(questions, selection) {
  const nombre = themesChoisis(questions, selection).length;
  if (nombre > 1) return [6, 10];
  if (nombre === 1) return [4, 6];
  return selection.includes(INCERTAIN) ? [4, 10] : [2, 4];
}

export function questionQualification(questions, selection, id) {
  if (id !== DIFFICULTES) return contexte[id];
  const choisis = themesChoisis(questions, selection);
  const themes = (choisis.length ? choisis : questions.themes)
    .map(theme => questions.qualification.sujets[theme.id]);
  const choix = new Map(themes.flatMap(theme => themes.length === 1 ? theme.choix : theme.choix.slice(0, 2)));
  return {
    question: themes.length === 1 ? themes[0].question : "Quelles difficultés souhaitez-vous examiner en priorité ?",
    multiple: true,
    choix: [...choix, ["autre", "Autre difficulté"], ["aucune", "Aucune difficulté particulière"],
      ["incertain", "Je ne sais pas encore"]]
  };
}

function questionsChoisies(questions, selection, reponses, fiche) {
  const themes = new Set(questions.themes.map(theme => theme.id));
  const directes = situationsRetenues(questions, selection.filter(id => id !== INCERTAIN && !themes.has(id)), {}, fiche)
    .map(question => question.id);
  const choix = new Set(questionQualification(questions, selection, DIFFICULTES).choix.map(([id]) => id));
  const signalees = Array.isArray(reponses[DIFFICULTES]) ? reponses[DIFFICULTES] : [];
  const valides = new Set(questions.situations.map(question => question.id));
  return [...new Set([...directes, ...signalees.filter(id => choix.has(id) && valides.has(id))])];
}

function candidats(questions, racines, reponses) {
  const situations = new Map(questions.situations.map(question => [question.id, question]));
  return racines.flatMap(id => {
    const question = situations.get(id);
    const reponse = reponses[id];
    if (!question || !(question.orientation ? reponse === "oui" : ["non", "partiel", "incertain"].includes(reponse))) return [];
    return [question.exempleSi, ...(questions.qualification.precisions[id] ?? [])].filter(Boolean);
  });
}

function sansDifficulte(reponses) {
  return reponses[FREQUENCE] === "aucune" || reponses[DIFFICULTES]?.includes("aucune");
}

export function parcoursQualification(questions, selection, reponses = {}, fiche) {
  if (!selection.length) return [];
  const [, maximum] = limitesQualification(questions, selection);
  const racines = questionsChoisies(questions, selection, reponses, fiche);
  if (maximum === 4) {
    const principale = racines[0];
    if (!principale) return [CONSEQUENCES, ESSAIS];
    const suite = candidats(questions, [principale], reponses);
    const chemin = [principale, CONSEQUENCES];
    if (reponses[principale] && !["oui", "horsSujet"].includes(reponses[principale])) {
      if (suite.includes(RELANCE)) chemin.push(RELANCE);
      else {
        chemin.push(ESSAIS);
        if (reponses[ESSAIS] !== RESOLU && suite.length) chemin.push(suite[0]);
      }
    }
    return chemin;
  }
  const base = [DIFFICULTES, FREQUENCE, CONSEQUENCES, ESSAIS];
  if (themesChoisis(questions, selection).length > 1) base.push(PERIMETRE, OBJECTIF);
  if (reponses[ESSAIS] === RESOLU || !racines.length || sansDifficulte(reponses)) return base;
  const precisions = candidats(questions, racines, reponses).filter(id => id !== RELANCE);
  // Les sujets explicitement choisis passent avant leurs éventuels compléments.
  return [...new Set([...base, ...racines, ...precisions])].slice(0, maximum);
}

export function affinageQualification(questions, selection, reponses, fiche) {
  if (reponses[ESSAIS] === RESOLU || sansDifficulte(reponses)) return [];
  const initial = parcoursQualification(questions, selection, reponses, fiche);
  const retenues = new Set(initial);
  const racines = questionsChoisies(questions, selection, reponses, fiche);
  const precisions = [...new Set([
    ...candidats(questions, initial, reponses),
    ...racines.filter(id => !retenues.has(id))
  ])].filter(id => !retenues.has(id));
  if (precisions.length < PRECISIONS_MAX && initial.some(id => reponses[id] === "incertain" || Array.isArray(reponses[id]) &&
    reponses[id].includes("incertain"))) precisions.push(CONTEXTE);
  return precisions.slice(0, PRECISIONS_MAX);
}

export function contexteQualification(questions, selection, reponses, etapes) {
  const signalees = questionQualification(questions, selection, DIFFICULTES).choix;
  const sujets = signalees.filter(([id]) => Array.isArray(reponses[DIFFICULTES]) && reponses[DIFFICULTES].includes(id))
    .map(([, libelle]) => libelle);
  return [
    ...(etapes.includes(DIFFICULTES) && sujets.length ? ["Difficultés signalées · " + sujets.join(" · ")] : []),
    ...etapes.flatMap(id => {
      const question = contexte[id];
      if (!question) return [];
      const valeurs = Array.isArray(reponses[id]) ? reponses[id] : [reponses[id]];
      const libelles = question.choix.filter(([valeur]) => valeurs.includes(valeur)).map(([, libelle]) => libelle);
      return libelles.length ? [question.rubrique + " · " + libelles.join(" · ")] : [];
    })
  ];
}
