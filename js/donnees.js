export const domaines = {
  M01: "Choix des usages de l’IA",
  M02: "Formation et accompagnement des équipes",
  M03: "Fiabilisation et automatisation des processus",
  M04: "Conception et intégration de solutions"
};

export function element(balise, texte, classe) {
  const noeud = document.createElement(balise);
  if (texte !== undefined) noeud.textContent = texte;
  if (classe) noeud.className = classe;
  return noeud;
}

async function lireJSON(nom) {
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

export function validerMissions(fiches) {
  const champs = ["titre", "situation", "intervention", "livrable", "verification"];
  if (!Array.isArray(fiches) || !fiches.length || !fiches.every(fiche =>
    fiche && typeof fiche.id === "string" && /^[a-z\d][a-z\d-]*$/.test(fiche.id) &&
    Array.isArray(fiche.domaines) && fiche.domaines.length && uniques(fiche.domaines) &&
    fiche.domaines.every(domaine => Object.hasOwn(domaines, domaine)) &&
    champs.every(champ => texte(fiche[champ])) &&
    (!Object.hasOwn(fiche, "schema") || Array.isArray(fiche.schema) &&
      fiche.schema.length >= 3 && fiche.schema.length <= 4 && fiche.schema.every(texte)) &&
    (!Object.hasOwn(fiche, "comparaison") || fiche.comparaison === true && fiche.schema?.length === 3)
  ) || !uniques(fiches.map(fiche => fiche.id))) {
    throw new Error("Catalogue des missions invalide");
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
      Object.hasOwn(domaines, situation.domaine) && identifiants.has(situation.exemple)
    ) || !uniques(questions.situations.map(situation => situation.id))) {
    throw new Error("Situations du questionnaire invalides");
  }
  const ids = new Set(questions.situations.map(situation => situation.id));
  const { relance, accord } = questions;
  if (!texte(relance?.question) || !ids.has(relance.reutiliser) || !Array.isArray(relance.apres) ||
    !uniques(relance.apres) || !relance.apres.every(id => ids.has(id) && id !== relance.reutiliser) ||
    !relance.exemples || !Object.entries(relance.exemples).every(([id, exemple]) =>
      relance.apres.includes(id) && identifiants.has(exemple)
    ) || !texte(accord?.question) || !texte(accord.precision)) {
    throw new Error("Relances du questionnaire invalides");
  }
  return questions;
}

export async function chargerMissions() {
  return validerMissions(await lireJSON("missions"));
}

export async function chargerQuestions(fiches) {
  return validerQuestions(await lireJSON("questions"), fiches);
}

export async function chargerQuestionnaire() {
  const [questions, fiches] = await Promise.all([lireJSON("questions"), chargerMissions()]);
  return { questions: validerQuestions(questions, fiches), fiches };
}

export function fichesDuFiltre(fiches, filtre) {
  if (filtre === "tout") return fiches;
  if (filtre === "combines") return fiches.filter(fiche => fiche.domaines.length > 1);
  return fiches.filter(fiche => fiche.domaines.includes(filtre));
}

export function lienFiche(id, filtre = "tout") {
  const url = new URL("../missions/", import.meta.url);
  if (filtre !== "tout") url.searchParams.set("domaine", filtre);
  url.hash = "exemple-" + id;
  return url.href;
}
