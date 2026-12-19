export const INCERTAIN = "situation-incertaine";
export const RELANCE = "outils";
export const ACCORD = "accord";
export const CONTEXTE = "contexte";

function difficulte(reponse) {
  return reponse === "non" || reponse === "partiel";
}

export function situationsRetenues(questions, selection) {
  const ids = new Set(selection);
  for (const theme of questions.preoccupations) {
    if (ids.has(theme.id)) theme.questions.forEach(id => ids.add(id));
  }
  return questions.situations.filter(situation => ids.has(situation.id));
}

function situationsARelancer(questions, selection, reponses) {
  return situationsRetenues(questions, selection).filter(situation =>
    questions.relance.apres.includes(situation.id) && difficulte(reponses[situation.id]));
}

export function parcours(questions, selection, reponses) {
  const etapes = situationsRetenues(questions, selection).map(situation => situation.id);
  if (situationsARelancer(questions, selection, reponses).length &&
      !etapes.includes(questions.relance.reutiliser)) etapes.push(RELANCE);
  if (selection.includes(INCERTAIN)) etapes.push(CONTEXTE, ACCORD);
  else etapes.push(ACCORD, CONTEXTE);
  return etapes;
}

export function contientUnProjet(description, reponses) {
  return Boolean(description.trim() || Object.values(reponses).some(valeur => valeur.trim()));
}

// La description est reprise telle quelle. Seuls les sujets cochés orientent les pistes et les exemples.
export function evaluerProjet(configuration, description, reponses, sujetsChoisis) {
  const besoinLibre = description.trim();
  const sujets = configuration.sujets.filter(sujet => sujetsChoisis.includes(sujet.domaine));
  const resultat = {
    contexte: [], preoccupations: [], pistes: [], actions: [], aApprofondir: [], exemples: [],
    etat: sujets.length ? "pistes" : besoinLibre ? "besoin-libre" : "a-preciser",
    bilan: ""
  };
  if (besoinLibre) resultat.contexte.push(besoinLibre);

  for (const { id, titre, rubrique } of configuration.champs) {
    const valeur = reponses[id]?.trim();
    if (valeur) resultat[rubrique].push(titre + "\n" + valeur);
  }

  if (!besoinLibre && !reponses.resultat?.trim()) {
    resultat.aApprofondir.push("Quel résultat concret souhaitez-vous obtenir ?");
  }

  for (const sujet of sujets) {
    resultat.pistes.push({ domaine: sujet.domaine, motifs: ["Vous avez choisi d’examiner ce sujet dans votre projet."] });
    resultat.preoccupations.push(sujet.titre);
    resultat.actions.push(sujet.action);
    resultat.exemples.push({ id: sujet.exemple, domaine: sujet.domaine });
  }
  if (!sujets.length) {
    resultat.bilan = besoinLibre
      ? "Votre demande figure dans cette synthèse. Vous pouvez choisir les sujets à approfondir pour préciser les pistes d’accompagnement."
      : "Quelques précisions aideront à cerner le projet. Choisissez les sujets concernés ou décrivez un cas de travail récent.";
    resultat.actions.push(configuration.actionGenerale);
  }
  return resultat;
}

export function evaluer(questions, selection, reponses) {
  const retenues = situationsRetenues(questions, selection);
  const concernes = situationsARelancer(questions, selection, reponses);
  const reutilisee = questions.situations.find(situation => situation.id === questions.relance.reutiliser);
  const pistes = new Map();
  const incertitudes = [];

  function examiner(question, reponse, exemples = [question.exemple]) {
    if (difficulte(reponse)) {
      if (!pistes.has(question.domaine)) pistes.set(question.domaine, []);
      pistes.get(question.domaine).push({
        id: question.id, situation: question.situation, question: question.question, reponse,
        verification: question.verification, exemples: [...new Set(exemples)]
      });
    } else if (reponse !== "oui" && reponse !== "horsSujet") {
      incertitudes.push({
        id: question.id, texte: question.question,
        etat: reponse === "incertain" ? "Réponse incertaine" : "Question passée"
      });
    }
  }

  for (const situation of retenues) {
    const exemples = [situation.exemple];
    if (situation.id === reutilisee.id) {
      exemples.push(...concernes.map(item => questions.relance.exemples[item.id]).filter(Boolean));
    }
    examiner(situation, reponses[situation.id], exemples);
  }

  // La relance ne compte que si une difficulté D, E ou F reste présente.
  // Lorsque G est retenue, sa propre réponse et sa vérification couvrent déjà la relance.
  if (concernes.length && !retenues.includes(reutilisee)) {
    examiner({
      ...reutilisee, id: RELANCE, situation: "Vérifier les outils en place",
      question: questions.relance.question
    }, reponses[RELANCE], concernes.map(item => questions.relance.exemples[item.id] ?? reutilisee.exemple));
  }

  if (selection.includes(INCERTAIN) || !retenues.length) {
    incertitudes.push({ id: INCERTAIN, texte: "Décrire le dernier incident et préciser le résultat attendu." });
  }
  const desaccord = difficulte(reponses[ACCORD]);
  if (reponses[ACCORD] === "incertain" || reponses[ACCORD] === null) {
    incertitudes.push({ id: ACCORD, texte: questions.accord.question,
      etat: reponses[ACCORD] === null ? "Question passée" : "Réponse incertaine" });
  }
  return {
    pistes: Array.from(pistes, ([domaine, motifs]) => ({ domaine, motifs })),
    etat: pistes.size ? "pistes" : incertitudes.length || desaccord ? "a-preciser" : "sans-besoin",
    incertitudes,
    desaccord
  };
}
