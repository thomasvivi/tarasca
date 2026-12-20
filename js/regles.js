export const INCERTAIN = "situation-incertaine";
export const RELANCE = "outils";
export const ACCORD = "accord";
export const CONTEXTE = "contexte";

function difficulte(reponse) {
  return reponse === "non" || reponse === "partiel";
}

function situationsDirectes(questions, selection) {
  const ids = new Set(selection);
  for (const preoccupation of questions.preoccupations) {
    if (ids.has(preoccupation.id)) preoccupation.questions.forEach(id => ids.add(id));
  }
  return ids;
}

export function themesPourSelection(questions, selection) {
  const ids = situationsDirectes(questions, selection);
  return questions.themes.filter(theme =>
    ids.has(theme.id) || theme.questions.some(id => ids.has(id)) ||
    theme.preoccupations.some(id => ids.has(id)));
}

function themesApprofondis(questions, selection, reponses) {
  return questions.themes.filter(theme => selection.includes(theme.id) ||
    (selection.includes(INCERTAIN) && reponses[theme.id] === "explorer"));
}

export function situationsRetenues(questions, selection, reponses = {}, fiche) {
  const themes = themesApprofondis(questions, selection, reponses);
  const directes = situationsDirectes(questions, selection);
  const situations = new Map(questions.situations.map(situation => [situation.id, situation]));
  const priorite = directes.has(fiche?.questionPrioritaire) ? fiche.questionPrioritaire : null;
  const ids = [...new Set([
    ...(priorite ? [priorite] : []),
    ...questions.situations.filter(situation => directes.has(situation.id)).map(situation => situation.id),
    ...themes.flatMap(theme => theme.questionsInitiales)
  ])];
  const retenues = new Set(ids);
  const autorisees = new Set(themes.flatMap(theme => theme.questions));
  if (priorite) fiche.questions.forEach(id => autorisees.add(id));
  // Les compléments viennent après les questions de départ, une seule fois même si leurs déclencheurs se recoupent.
  for (const id of ids) {
    if (!difficulte(reponses[id]) && reponses[id] !== "incertain") continue;
    const complements = questions.complements[id] ?? [];
    for (const complement of id === priorite ? [...complements, ...fiche.questions] : complements) {
      if (!autorisees.has(complement) || retenues.has(complement)) continue;
      retenues.add(complement);
      ids.push(complement);
    }
  }
  return ids.map(id => situations.get(id));
}

function situationsARelancer(questions, situations, reponses) {
  return situations.filter(situation =>
    questions.relance.apres.includes(situation.id) && difficulte(reponses[situation.id]));
}

export function parcours(questions, selection, reponses, fiche) {
  const situations = situationsRetenues(questions, selection, reponses, fiche);
  const etapes = situations.map(situation => situation.id);
  if (situationsARelancer(questions, situations, reponses).length &&
      !etapes.includes(questions.relance.reutiliser)) etapes.push(RELANCE);
  if (selection.includes(INCERTAIN)) {
    return [...questions.themes.map(theme => theme.id), ...etapes, CONTEXTE, ACCORD];
  }
  return [...etapes, ACCORD, CONTEXTE];
}

export function contientUnProjet(description, reponses) {
  return Boolean(description.trim() || Object.values(reponses).some(valeur => valeur.trim()));
}

// La description est reprise telle quelle. Seuls les sujets cochés orientent les pistes et les exemples.
export function evaluerProjet(configuration, description, reponses, sujetsChoisis) {
  const besoinLibre = description.trim();
  const sujets = configuration.sujets.filter(sujet => sujetsChoisis.includes(sujet.id ?? sujet.domaine));
  const pistes = new Map();
  const exemples = new Map();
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
    if (!pistes.has(sujet.domaine)) pistes.set(sujet.domaine, []);
    pistes.get(sujet.domaine).push(sujet.titre);
    resultat.preoccupations.push(sujet.titre);
    resultat.actions.push(sujet.action);
    if (sujet.exemple && !exemples.has(sujet.exemple)) {
      exemples.set(sujet.exemple, { id: sujet.exemple, domaine: sujet.domaine });
    }
  }
  resultat.pistes = [...pistes].map(([domaine, motifs]) => ({ domaine, motifs }));
  resultat.actions = [...new Set(resultat.actions)];
  resultat.exemples = [...exemples.values()];
  if (!sujets.length) {
    resultat.bilan = besoinLibre
      ? "Votre demande figure dans cette synthèse. Vous pouvez choisir les sujets à approfondir pour préciser les pistes d’accompagnement."
      : "Quelques précisions aideront à cerner le projet. Choisissez les sujets concernés ou décrivez un cas de travail récent.";
    resultat.actions.push(configuration.actionGenerale);
  }
  return resultat;
}

export function evaluer(questions, selection, reponses, fiche) {
  const retenues = situationsRetenues(questions, selection, reponses, fiche);
  const concernes = situationsARelancer(questions, retenues, reponses);
  const reutilisee = questions.situations.find(situation => situation.id === questions.relance.reutiliser);
  const pistes = new Map();
  const incertitudes = [];

  function examiner(question, reponse, exemples = question.exemple ? [question.exemple] : []) {
    if (difficulte(reponse)) {
      const motif = {
        id: question.id, situation: question.situation, question: question.question, reponse,
        verification: reponse === "partiel" ? "Partir de ce qui fonctionne déjà. " + question.verification : question.verification,
        exemples: [...new Set(exemples)], rythme: question.rythme
      };
      for (const domaine of [question.domaine, ...(question.missionsComplementaires ?? [])]) {
        if (!pistes.has(domaine)) pistes.set(domaine, []);
        pistes.get(domaine).push(motif);
      }
    } else if (reponse === "incertain" || reponse === null) {
      incertitudes.push({
        id: question.id, texte: question.question,
        etat: reponse === "incertain" ? "Réponse incertaine" : "Question passée"
      });
    }
  }

  for (const situation of retenues) {
    examiner(situation, reponses[situation.id]);
  }

  // La relance reprend uniquement les exemples des besoins qui l’ont déclenchée.
  if (concernes.length && !retenues.includes(reutilisee)) {
    examiner({
      ...reutilisee, id: RELANCE, situation: "Vérifier les outils en place",
      question: questions.relance.question
    }, reponses[RELANCE], concernes.map(item => questions.relance.exemples[item.id]).filter(Boolean));
  }

  if (!retenues.length) {
    incertitudes.push({ id: INCERTAIN, texte: "Décrire le dernier incident et préciser le résultat attendu." });
  }
  const desaccord = difficulte(reponses[ACCORD]);
  if (reponses[ACCORD] === "incertain" || reponses[ACCORD] === null) {
    incertitudes.push({ id: ACCORD, texte: questions.accord.question,
      etat: reponses[ACCORD] === null ? "Question passée" : "Réponse incertaine" });
  }
  const incomplet = parcours(questions, selection, reponses, fiche).some(id =>
    id !== ACCORD && id !== CONTEXTE && !Object.hasOwn(reponses, id));
  return {
    pistes: Array.from(pistes, ([domaine, motifs]) => ({ domaine, motifs })),
    etat: pistes.size ? "pistes" : incertitudes.length || desaccord || incomplet ? "a-preciser" : "sans-besoin",
    incomplet,
    incertitudes,
    desaccord
  };
}

export function organiserParThemes(questions, selection, reponses, bilan, fiche) {
  const retenues = situationsRetenues(questions, selection, reponses, fiche);
  const parcoursActif = parcours(questions, selection, reponses, fiche);
  const prioritaires = themesApprofondis(questions, selection, reponses);
  const themes = [...new Set([...prioritaires, ...themesPourSelection(questions, selection), ...questions.themes])];
  const groupes = new Map();
  const missions = new Map();
  for (const { domaine, motifs } of bilan.pistes) {
    for (const { id } of motifs) {
      if (!missions.has(id)) missions.set(id, []);
      missions.get(id).push(domaine);
    }
  }
  if (parcoursActif.includes(RELANCE)) {
    const source = situationsARelancer(questions, retenues, reponses)[0];
    const question = questions.situations.find(situation => situation.id === questions.relance.reutiliser);
    retenues.push({
      ...question, id: RELANCE, source: source.id,
      situation: "Vérifier les outils en place", question: questions.relance.question
    });
  }

  for (const question of retenues) {
    const reponse = reponses[question.id];
    if (reponse === undefined || reponse === "horsSujet") continue;
    // Une question transversale est présentée une fois, dans le premier thème pertinent du parcours.
    const theme = themes.find(item => item.questions.includes(question.source ?? question.id));
    if (!groupes.has(theme.id)) groupes.set(theme.id, {
      id: theme.id, titre: theme.titre, maitrises: [], vigilances: [], aPreciser: [],
      actions: new Set(), accompagnements: new Set()
    });
    const groupe = groupes.get(theme.id);
    if (reponse === "oui") groupe.maitrises.push(question.situation);
    if (difficulte(reponse)) groupe.vigilances.push(question.situation + " (" + questions.reponses[reponse] + ")");
    if (reponse === "incertain" || reponse === null) groupe.aPreciser.push(
      question.question + (reponse === null ? " (question passée)" : ""));
    if (reponse !== null) groupe.actions.add(reponse === "partiel"
      ? "Partir de ce qui fonctionne déjà. " + question.verification : question.verification);
    for (const domaine of missions.get(question.id) ?? []) groupe.accompagnements.add(domaine);
  }
  return questions.themes.flatMap(theme => {
    const groupe = groupes.get(theme.id);
    return groupe ? [{ ...groupe, actions: [...groupe.actions], accompagnements: [...groupe.accompagnements] }] : [];
  });
}
