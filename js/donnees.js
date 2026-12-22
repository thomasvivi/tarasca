export const domaines = {
  M01: "Préparer votre organisation à l’IA",
  M02: "Faire évoluer les pratiques et les compétences de vos équipes",
  M03: "Optimiser et automatiser vos processus",
  M04: "Concevoir des applications et des systèmes intelligents"
};

export const metiersCatalogue = {
  commerce: "Commerce et relation client",
  gestion: "Administration et gestion",
  finance: "Finance et comptabilité",
  formation: "Ressources humaines et formation",
  operations: "Production et opérations",
  pilotage: "Direction et pilotage",
  donnees: "Informatique et données"
};

export const typesMissions = {
  exemple: "Exemple de mission",
  demonstrateur: "Démonstrateur fonctionnel",
  realisation: "Réalisation client"
};

export function lienRessource(chemin) {
  if (!texte(chemin)) return null;
  try {
    const base = new URL("../", import.meta.url);
    const url = new URL(chemin, base.protocol === "file:" ? "https://tarasca.invalid/" : base);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function element(balise, texte, classe) {
  const noeud = document.createElement(balise);
  if (texte !== undefined) noeud.textContent = texte;
  if (classe) noeud.className = classe;
  return noeud;
}

export async function lireJSON(nom) {
  const reponse = await fetch(new URL("../donnees/" + nom + ".json", import.meta.url), { cache: "no-cache" });
  if (!reponse.ok) throw new Error(nom + " : HTTP " + reponse.status);
  return reponse.json();
}

function texte(valeur) {
  return typeof valeur === "string" && valeur.trim() !== "";
}

function uniques(liste) {
  return new Set(liste).size === liste.length;
}

export function schemaMission(fiche) {
  return Array.isArray(fiche.schema)
    ? { type: fiche.comparaison ? "comparaison" : "processus", etapes: fiche.schema }
    : fiche.schema;
}

function dateConsultation(valeur) {
  if (!texte(valeur) || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return false;
  const date = new Date(valeur + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === valeur;
}

function validerSchema(schema) {
  if (schema?.type === "tableau") {
    return texte(schema.legende) && Array.isArray(schema.colonnes) && schema.colonnes.length >= 2 &&
      schema.colonnes.every(texte) && Array.isArray(schema.lignes) && schema.lignes.length > 0 &&
      schema.lignes.every(ligne => Array.isArray(ligne) && ligne.length === schema.colonnes.length && ligne.every(texte)) &&
      ["introduction", "phraseCle", "note"].every(cle => !Object.hasOwn(schema, cle) || texte(schema[cle]));
  }
  if (schema && ["decision", "indicateurs", "comparatif", "dossier", "matrice", "parcours", "branches", "architecture"].includes(schema.type)) {
    if (!texte(schema.legende) || !Array.isArray(schema.blocs) || schema.blocs.length < 2) return false;
    if (schema.type === "branches" && schema.blocs.length !== 4) return false;
    if (schema.type === "architecture" && schema.blocs.length !== 6) return false;
    return schema.blocs.every(bloc => bloc && texte(bloc.titre) && texte(bloc.texte) &&
      (!Object.hasOwn(bloc, "valeur") || texte(bloc.valeur)));
  }
  return schema && ["processus", "comparaison"].includes(schema.type) &&
    (!Object.hasOwn(schema, "legende") || texte(schema.legende)) &&
    Array.isArray(schema.etapes) && schema.etapes.length >= 3 && schema.etapes.length <= 4 &&
    schema.etapes.every(texte) && (schema.type !== "comparaison" || schema.etapes.length === 3);
}

export function validerMissions(fiches) {
  const champs = ["titre", "situation", "intervention", "livrable", "verification"];
  if (!Array.isArray(fiches) || !fiches.length || !fiches.every(fiche =>
    fiche && typeof fiche.id === "string" && /^[a-z\d][a-z\d-]*$/.test(fiche.id) &&
    Array.isArray(fiche.domaines) && fiche.domaines.length && uniques(fiche.domaines) &&
    fiche.domaines.every(domaine => Object.hasOwn(domaines, domaine)) &&
    (fiche.categoriePrincipale === "combines" ? fiche.domaines.length > 1 : fiche.domaines.includes(fiche.categoriePrincipale)) &&
    Array.isArray(fiche.themesMetier) && fiche.themesMetier.length > 0 && uniques(fiche.themesMetier) &&
    fiche.themesMetier.every(metier => Object.hasOwn(metiersCatalogue, metier)) &&
    (!Object.hasOwn(fiche, "miseEnAvant") || typeof fiche.miseEnAvant === "boolean") &&
    texte(fiche.resume) && fiche.resume.trim() !== fiche.situation?.trim() && texte(fiche.questionPrioritaire) &&
    champs.every(champ => texte(fiche[champ])) &&
    (!Object.hasOwn(fiche, "type") || Object.hasOwn(typesMissions, fiche.type)) &&
    ["secteurs", "thematiques"].every(cle => !Object.hasOwn(fiche, cle) ||
      Array.isArray(fiche[cle]) && fiche[cle].every(texte)) &&
    (!Object.hasOwn(fiche, "benefice") || typeof fiche.benefice === "string") &&
    (fiche.lienDemonstration == null || lienRessource(fiche.lienDemonstration)) &&
    (!Object.hasOwn(fiche, "demonstration") || /^[a-z]+$/.test(fiche.demonstration) && fiche.schema) &&
    (!Object.hasOwn(fiche, "sources") || Array.isArray(fiche.sources) &&
      fiche.sources.every(source => source && texte(source.titre) && lienRessource(source.url) &&
        (!Object.hasOwn(source, "organisme") || texte(source.organisme)) &&
        (!Object.hasOwn(source, "annee") || Number.isInteger(source.annee) && source.annee >= 1900) &&
        (!Object.hasOwn(source, "consulte") || dateConsultation(source.consulte)))) &&
    (!Object.hasOwn(fiche, "synthese") || texte(fiche.synthese?.titre) && texte(fiche.synthese?.description)) &&
    ["resume", "mention", "sousTitre", "reprise"].every(cle => !Object.hasOwn(fiche, cle) || texte(fiche[cle])) &&
    ["picto", "lienMethode"].every(cle => !Object.hasOwn(fiche, cle) || /^[a-z][a-z-]*$/.test(fiche[cle])) &&
    ["preoccupations", "questions", "formats"].every(cle => !Object.hasOwn(fiche, cle) ||
      Array.isArray(fiche[cle]) && uniques(fiche[cle]) && fiche[cle].every(texte)) &&
    (!Object.hasOwn(fiche, "benefices") || Array.isArray(fiche.benefices) &&
      fiche.benefices.every(benefice => benefice && texte(benefice.titre) && texte(benefice.texte))) &&
    (Object.hasOwn(fiche, "schema") ? validerSchema(schemaMission(fiche)) : !Object.hasOwn(fiche, "comparaison")) &&
    (!Object.hasOwn(fiche, "illustrations") || Array.isArray(fiche.illustrations) && fiche.illustrations.every(validerSchema)) &&
    (!Object.hasOwn(fiche, "libelleIllustrations") || texte(fiche.libelleIllustrations) && fiche.illustrations?.length)
  ) || !uniques(fiches.map(fiche => fiche.id))) {
    throw new Error("Catalogue des missions invalide");
  }
  const identifiants = new Set(fiches.map(fiche => fiche.id));
  for (const fiche of fiches) {
    if (!Object.hasOwn(fiche, "missionsLiees")) continue;
    const liens = fiche.missionsLiees;
    if (!Array.isArray(liens) || !liens.length || liens.length > 3 ||
        !liens.every(lien => lien && identifiants.has(lien.id) && lien.id !== fiche.id &&
          (!Object.hasOwn(lien, "texte") || texte(lien.texte))) ||
        !uniques(liens.map(lien => lien.id))) {
      throw new Error("Liens entre missions invalides");
    }
  }
  return fiches;
}

export function validerQuestions(questions, fiches) {
  const identifiants = new Set(fiches.map(fiche => fiche.id));
  const cles = ["oui", "partiel", "non", "incertain", "horsSujet"];
  if (!texte(questions?.choixIncertain) || !questions.reponses || !Array.isArray(questions.situations) ||
    Object.keys(questions.reponses).length !== cles.length || !cles.every(cle => texte(questions.reponses[cle])) ||
    questions.situations.length === 0 || !questions.situations.every(situation =>
      situation && typeof situation.id === "string" && /^[A-Z][A-Z0-9-]*$/.test(situation.id) &&
      ["situation", "question", "verification"].every(champ => texte(situation[champ])) &&
      Object.hasOwn(domaines, situation.domaine) &&
      (!Object.hasOwn(situation, "exemple") || identifiants.has(situation.exemple)) &&
      ["orientation", "conseilSeul"].every(cle => !Object.hasOwn(situation, cle) || situation[cle] === true) &&
      (!(situation.orientation || situation.conseilSeul) || !situation.exemple && !situation.missionsComplementaires) &&
      (!Object.hasOwn(situation, "missionsComplementaires") ||
        Array.isArray(situation.missionsComplementaires) && uniques(situation.missionsComplementaires) &&
        situation.missionsComplementaires.every(domaine => domaine !== situation.domaine && Object.hasOwn(domaines, domaine))) &&
      (!Object.hasOwn(situation, "rythme") || situation.rythme === "suivi")
    ) || !uniques(questions.situations.map(situation => situation.id))) {
    throw new Error("Situations du questionnaire invalides");
  }
  const ids = new Set(questions.situations.map(situation => situation.id));
  const orientations = new Set(questions.situations.filter(situation => situation.orientation).map(situation => situation.id));
  if (!questions.situations.every(situation =>
    (!Object.hasOwn(situation, "exempleSi") || situation.exemple && orientations.has(situation.exempleSi)) &&
    (!Object.hasOwn(situation, "contexte") || orientations.has(situation.contexte)) &&
    (!Object.hasOwn(situation, "exempleSaufSiOui") ||
      situation.exemple && (ids.has(situation.exempleSaufSiOui) || situation.exempleSaufSiOui === "outils")))) {
    throw new Error("Conditions de recommandation invalides");
  }
  const { relance, accord, preoccupations } = questions;
  if (!Array.isArray(preoccupations) || !preoccupations.length || !preoccupations.every(theme =>
    theme && typeof theme.id === "string" && /^[a-z][a-z-]*$/.test(theme.id) && texte(theme.titre) &&
    Array.isArray(theme.questions) && theme.questions.length && uniques(theme.questions) &&
    theme.questions.every(id => ids.has(id))
  ) || !uniques(preoccupations.map(theme => theme.id))) {
    throw new Error("Préoccupations du questionnaire invalides");
  }
  const idsPreoccupations = new Set(preoccupations.map(theme => theme.id));
  const { themes, complements } = questions;
  const references = (liste, verifier) => Array.isArray(liste) && liste.length > 0 &&
    uniques(liste) && liste.every(verifier);
  if (!Array.isArray(themes) || !themes.length || !themes.every(theme =>
    theme && /^T[0-9]{2}$/.test(theme.id) && !ids.has(theme.id) &&
    ["titre", "description", "questionPrincipale", "picto"].every(champ => texte(theme[champ])) &&
    (!Object.hasOwn(theme, "titreCourt") || texte(theme.titreCourt)) &&
    references(theme.questions, id => ids.has(id)) &&
    references(theme.questionsInitiales, id => theme.questions.includes(id)) &&
    references(theme.preoccupations, id => idsPreoccupations.has(id)) &&
    references(theme.pistes, domaine => Object.hasOwn(domaines, domaine))
  ) || !uniques(themes.map(theme => theme.id))) {
    throw new Error("Thèmes du questionnaire invalides");
  }
  const questionsThematiques = new Set(themes.flatMap(theme => theme.questions));
  const qualification = questions.qualification;
  if (!qualification?.sujets || !qualification.precisions ||
    !themes.every(theme => {
      const sujet = qualification.sujets[theme.id];
      return texte(sujet?.question) && Array.isArray(sujet.choix) && sujet.choix.length > 0 &&
        sujet.choix.every(choix => Array.isArray(choix) && ids.has(choix[0]) && texte(choix[1])) &&
        uniques(sujet.choix.map(([id]) => id));
    }) || !Object.entries(qualification.precisions).every(([id, suite]) =>
      ids.has(id) && references(suite, autre => autre !== id && (ids.has(autre) || autre === "outils")))) {
    throw new Error("Questions de qualification invalides");
  }
  if (!questions.situations.every(situation => questionsThematiques.has(situation.id)) ||
    !complements || Array.isArray(complements) || typeof complements !== "object" ||
    !Object.entries(complements).every(([id, liste]) =>
      ids.has(id) && references(liste, complement => ids.has(complement) && complement !== id))) {
    throw new Error("Compléments du questionnaire invalides");
  }
  if (!fiches.every(fiche => (fiche.preoccupations ?? []).every(id => idsPreoccupations.has(id)) &&
      (fiche.questions ?? []).every(id => ids.has(id)) && fiche.questions?.includes(fiche.questionPrioritaire) &&
      questions.situations.some(situation => situation.id === fiche.questionPrioritaire && situation.exemple === fiche.id))) {
    throw new Error("Associations entre les missions et le questionnaire invalides");
  }
  if (!texte(relance?.question) || !texte(relance.verification) || !ids.has(relance.reutiliser) || !Array.isArray(relance.apres) ||
    !uniques(relance.apres) || !relance.apres.every(id => ids.has(id) && id !== relance.reutiliser) ||
    !texte(accord?.question) || !texte(accord.precision)) {
    throw new Error("Relances du questionnaire invalides");
  }
  return questions;
}

export function validerProjet(projet, fiches) {
  const ids = new Set(fiches.map(fiche => fiche.id));
  const rubriques = ["contexte", "preoccupations", "aApprofondir"];
  if (!texte(projet?.exemple) || !texte(projet.actionGenerale) ||
    !Array.isArray(projet.champs) || !projet.champs.length || !projet.champs.every(champ =>
      champ && typeof champ.id === "string" && /^[a-z][a-z-]*$/.test(champ.id) &&
      texte(champ.titre) && rubriques.includes(champ.rubrique)
    ) || !uniques(projet.champs.map(champ => champ.id)) ||
    !Array.isArray(projet.sujets) || !projet.sujets.length || !projet.sujets.every(sujet =>
      sujet && Object.hasOwn(domaines, sujet.domaine) && texte(sujet.titre) &&
      texte(sujet.action) &&
      (!Object.hasOwn(sujet, "id") || typeof sujet.id === "string" && /^[a-z][a-z-]*$/.test(sujet.id)) &&
      (!Object.hasOwn(sujet, "exemple") || ids.has(sujet.exemple))
    ) || !uniques(projet.sujets.map(sujet => sujet.id ?? sujet.domaine))) {
    throw new Error("Champs du parcours projet invalides");
  }
  return projet;
}

export async function chargerProjet() {
  const [projet, fiches] = await Promise.all([lireJSON("projet"), chargerMissions()]);
  return { projet: validerProjet(projet, fiches), fiches };
}

export async function chargerMissions() {
  return validerMissions(await lireJSON("missions"));
}

export async function chargerDomaines() {
  const contenu = await lireJSON("domaines");
  if (![...Object.keys(domaines), "combines"].every(id =>
    texte(contenu?.[id]?.titre) && texte(contenu[id].introduction)
  )) throw new Error("Présentations des domaines invalides");
  return contenu;
}

export async function chargerQuestionnaire() {
  const [questions, fiches] = await Promise.all([lireJSON("questions"), chargerMissions()]);
  return { questions: validerQuestions(questions, fiches), fiches };
}

export function fichesDuFiltre(fiches, filtre, metier = "tout") {
  if (filtre === "tout") return fiches;
  return fiches.filter(fiche => fiche.categoriePrincipale === filtre &&
    (filtre !== "combines" || metier === "tout" || fiche.themesMetier.includes(metier)));
}

export function lienFiche(id, filtre = "tout", metier = "tout") {
  const url = new URL("../missions/", import.meta.url);
  if (filtre !== "tout") url.searchParams.set("domaine", filtre);
  if (filtre === "combines" && metier !== "tout") url.searchParams.set("metier", metier);
  url.hash = "exemple-" + id;
  return url.href;
}
