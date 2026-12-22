export const INCERTAIN = "situation-incertaine";
export const RELANCE = "outils";
export const ACCORD = "accord";
export const CONTEXTE = "contexte";

function difficulte(reponse) {
  return reponse === "non" || reponse === "partiel";
}

function approfondir(question, reponse) {
  return question.orientation ? reponse === "oui" : difficulte(reponse) || reponse === "incertain";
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
  const themesAssocies = themesPourSelection(questions, [...directes]);
  const autorisees = new Set([...themes, ...themesAssocies].flatMap(theme => theme.questions));
  if (priorite) fiche.questions.forEach(id => autorisees.add(id));
  // Les compléments viennent après les questions de départ, une seule fois même si leurs déclencheurs se recoupent.
  for (const id of ids) {
    if (!approfondir(situations.get(id), reponses[id])) continue;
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

function questionRelance(questions, source) {
  return {
    id: RELANCE, source, situation: "Vérifier les outils en place", conseilSeul: true,
    question: questions.relance.question, verification: questions.relance.verification
  };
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

function situerDansLeParcours(questions, selection, reponses, fiche, etapes) {
  if (!etapes) return situationsRetenues(questions, selection, reponses, fiche);
  const actives = new Set(etapes);
  return questions.situations.filter(question => actives.has(question.id));
}

export function evaluer(questions, selection, reponses, fiche, etapes) {
  const retenues = situerDansLeParcours(questions, selection, reponses, fiche, etapes);
  const concernes = situationsARelancer(questions, retenues, reponses);
  const actifs = new Set(retenues.map(situation => situation.id));
  const relancer = concernes.length > 0 && !actifs.has(questions.relance.reutiliser) && (!etapes || etapes.includes(RELANCE));
  if (relancer) actifs.add(RELANCE);
  const directes = situationsDirectes(questions, selection);
  const pistes = new Map();
  const difficultes = [];
  const incertitudes = [];

  function examiner(question, reponse) {
    if (question.contexte && actifs.has(question.contexte) && reponses[question.contexte] !== "oui") return;
    if (!question.orientation && difficulte(reponse)) {
      const exempleConfirme = (!question.exempleSi ||
        (actifs.has(question.exempleSi) && reponses[question.exempleSi] === "oui")) &&
        !(actifs.has(question.exempleSaufSiOui) && reponses[question.exempleSaufSiOui] === "oui");
      difficultes.push({
        id: question.id, situation: question.situation, reponse, verification: question.verification,
        exemples: question.exemple && exempleConfirme ? [question.exemple] : [],
        domaines: question.conseilSeul || !exempleConfirme ? [] : [question.domaine, ...(question.missionsComplementaires ?? [])],
        rythme: question.rythme
      });
    } else if (reponse === "incertain" || reponse === null) {
      incertitudes.push({
        id: question.id, texte: question.question,
        etat: reponse === "incertain" ? "Réponse incertaine" : "Question passée",
        verification: reponse === "incertain" ? question.verification : ""
      });
    }
  }

  for (const situation of retenues) {
    examiner(situation, reponses[situation.id]);
  }

  if (relancer) {
    examiner(questionRelance(questions, concernes[0].id), reponses[RELANCE]);
  }

  // Une difficulté précise prime sur une vérification générale. Les preuves convergentes
  // sont des réponses distinctes qui pointent vers le même exemple ou la même action.
  const convergence = new Map();
  for (const { exemples, verification } of difficultes) {
    const cle = exemples[0] ?? verification;
    convergence.set(cle, (convergence.get(cle) ?? 0) + 1);
  }
  const direct = motif => motif.id === fiche?.questionPrioritaire ? 2 : Number(directes.has(motif.id));
  difficultes.sort((a, b) => direct(b) - direct(a) ||
    Number(b.reponse === "non") - Number(a.reponse === "non") ||
    convergence.get(b.exemples[0] ?? b.verification) - convergence.get(a.exemples[0] ?? a.verification) ||
    Number(Boolean(b.exemples.length)) - Number(Boolean(a.exemples.length)));
  for (const motif of difficultes) {
    for (const domaine of motif.domaines) {
      if (!pistes.has(domaine)) pistes.set(domaine, []);
      pistes.get(domaine).push(motif);
    }
  }

  if (!retenues.length) {
    incertitudes.push({ id: INCERTAIN, texte: "Décrire le dernier incident et préciser le résultat attendu." });
  }
  const accord = !etapes || etapes.includes(ACCORD) ? reponses[ACCORD] : undefined;
  const desaccord = difficulte(accord);
  if (accord === "incertain" || accord === null) {
    incertitudes.push({ id: ACCORD, texte: questions.accord.question,
      etat: reponses[ACCORD] === null ? "Question passée" : "Réponse incertaine",
      verification: reponses[ACCORD] === "incertain" ? questions.accord.verification : "" });
  }
  const incomplet = (etapes ?? parcours(questions, selection, reponses, fiche)).some(id =>
    id !== ACCORD && id !== CONTEXTE && !Object.hasOwn(reponses, id));
  return {
    pistes: Array.from(pistes, ([domaine, motifs]) => ({ domaine, motifs })),
    difficultes,
    etat: pistes.size ? "pistes" : difficultes.length ? "premieres-actions"
      : incertitudes.length || desaccord || incomplet ? "a-preciser" : "sans-besoin",
    incomplet,
    incertitudes,
    desaccord
  };
}

export function organiserParThemes(questions, selection, reponses, bilan, fiche, etapes) {
  const retenues = situerDansLeParcours(questions, selection, reponses, fiche, etapes);
  const parcoursActif = etapes ?? parcours(questions, selection, reponses, fiche);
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
    if (source) retenues.push(questionRelance(questions, source.id));
  }

  const difficultes = new Set(bilan.difficultes.map(question => question.id));
  for (const question of retenues) {
    const reponse = reponses[question.id];
    if (question.orientation || reponse === undefined || reponse === "horsSujet") continue;
    // Une question transversale est présentée une fois, dans le premier thème pertinent du parcours.
    const theme = themes.find(item => item.questions.includes(question.source ?? question.id));
    if (!groupes.has(theme.id)) groupes.set(theme.id, {
      id: theme.id, titre: theme.titre, maitrises: [], vigilances: [], aPreciser: [],
      actions: new Set(), accompagnements: new Set()
    });
    const groupe = groupes.get(theme.id);
    if (reponse === "oui") groupe.maitrises.push(question.situation);
    if (difficultes.has(question.id)) groupe.vigilances.push(question.situation + " (" + questions.reponses[reponse] + ")");
    if (reponse === "incertain" || reponse === null) groupe.aPreciser.push(
      question.question + (reponse === null ? " (question passée)" : ""));
    if (difficultes.has(question.id)) groupe.actions.add(question.verification);
    for (const domaine of missions.get(question.id) ?? []) groupe.accompagnements.add(domaine);
  }
  return questions.themes.flatMap(theme => {
    const groupe = groupes.get(theme.id);
    return groupe ? [{ ...groupe, actions: [...groupe.actions], accompagnements: [...groupe.accompagnements] }] : [];
  });
}
