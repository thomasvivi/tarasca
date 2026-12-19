export const INCERTAIN = "situation-incertaine";
export const RELANCE = "outils";
export const ACCORD = "accord";
export const CONTEXTE = "contexte";

function difficulte(reponse) {
  return reponse === "non" || reponse === "partiel";
}

export function situationsRetenues(questions, selection) {
  return questions.situations.filter(situation => selection.includes(situation.id));
}

function situationsARelancer(questions, selection, reponses) {
  return situationsRetenues(questions, selection).filter(situation =>
    questions.relance.apres.includes(situation.id) && difficulte(reponses[situation.id]));
}

export function parcours(questions, selection, reponses) {
  const etapes = situationsRetenues(questions, selection).map(situation => situation.id);
  if (situationsARelancer(questions, selection, reponses).length &&
      !selection.includes(questions.relance.reutiliser)) etapes.push(RELANCE);
  if (selection.includes(INCERTAIN)) etapes.push(CONTEXTE, ACCORD);
  else etapes.push(ACCORD, CONTEXTE);
  return etapes;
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
  if (concernes.length && !selection.includes(reutilisee.id)) {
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
    incertitudes,
    desaccord
  };
}
