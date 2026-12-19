import { domaines, element, lienFiche } from "./donnees.js";
import { bouton, champ } from "./formulaires.js";

const titre = "Votre situation et vos pistes d’amélioration";
const mention = "Cette synthèse est indicative. Elle constitue une première réflexion à approfondir avec vos équipes ou avec notre cabinet.";
const rubriques = {
  contexte: ["Votre contexte", "Vous n’avez pas ajouté de contexte libre."],
  preoccupations: ["Vos préoccupations", "Vous n’avez pas indiqué d’objectif ou de difficulté spécifique."],
  pistes: ["Les pistes à explorer", "Aucune piste de mission à proposer pour le moment."],
  actions: ["Les premières actions envisageables", "Aucune action prioritaire ne ressort de vos réponses."],
  aApprofondir: ["Les points à approfondir", "Aucune précision à ajouter pour le moment."],
  exemples: ["Les exemples de missions associés", "Aucun exemple associé à votre synthèse pour le moment."]
};

function liste(contenu) {
  const noeud = element("ul");
  for (const valeur of contenu) {
    const item = element("li");
    item.append(valeur);
    noeud.append(item);
  }
  return noeud;
}

function sectionResultat(id, items) {
  const [titreRubrique, vide] = rubriques[id];
  const section = element("section", undefined, "result-block");
  section.append(element("h3", titreRubrique), items.length ? liste(items) : element("p", vide));
  return section;
}

function vuePiste({ domaine, motifs }) {
  const article = element("div");
  const enTete = element("p");
  enTete.append(element("span", domaine, "mission-code " + domaine.toLowerCase()), " ",
    element("strong", domaines[domaine]));
  article.append(enTete, liste(motifs));
  return article;
}

function exemplesLies(exemples, fiches) {
  return exemples.map(({ id, domaine }) => {
    const fiche = fiches.find(item => item.id === id);
    const lien = element("a", fiche.titre + " (nouvel onglet)");
    lien.href = lienFiche(id, fiche.domaines.includes(domaine) ? domaine : "tout");
    lien.target = "_blank";
    lien.rel = "noopener";
    return { lien, titre: fiche.titre };
  });
}

function construireTexte(resultat, exemples) {
  const valeurs = {
    ...resultat,
    pistes: resultat.pistes.map(({ domaine, motifs }) =>
      [domaines[domaine], ...motifs.map(motif => "  • " + motif)].join("\n")),
    exemples: exemples.map(exemple => exemple.titre)
  };
  const sections = Object.entries(rubriques).map(([id, [titreRubrique, vide]]) =>
    titreRubrique + "\n" + (valeurs[id].length ? valeurs[id].map(valeur => "• " + valeur).join("\n") : vide)
  );
  return [...sections, resultat.bilan, mention].filter(Boolean).join("\n\n");
}

export function mettreAJourImpression() {
  const zone = document.querySelector(".question-panel:not([hidden]) textarea[data-synthese]");
  const impression = document.querySelector("#synthese-impression");
  impression.hidden = !zone;
  document.querySelector("#texte-impression").textContent = zone?.value ?? "";
}

async function copier(zone, editeur, info) {
  try {
    await navigator.clipboard.writeText(zone.value);
    info.textContent = "Votre synthèse a été copiée.";
  } catch {
    editeur.open = true;
    zone.focus();
    zone.select();
    info.textContent = "Le texte est sélectionné. Utilisez la commande Copier du navigateur.";
  }
}

export function dessinerSynthese({ resultat, fiches, brouillon, modifier, recommencer, actualiser }) {
  const exemples = exemplesLies(resultat.exemples, fiches);
  const proposition = construireTexte(resultat, exemples);
  const modifie = brouillon.texte !== undefined && brouillon.texte !== brouillon.proposition;
  const aRevoir = modifie && proposition !== brouillon.proposition;
  if (!modifie) {
    brouillon.proposition = proposition;
    brouillon.texte = proposition;
  }

  const vue = element("div");
  vue.append(element("h2", titre));
  if (resultat.bilan) vue.append(element("p", resultat.bilan, "intro-question"));
  vue.append(
    sectionResultat("contexte", resultat.contexte),
    sectionResultat("preoccupations", resultat.preoccupations),
    sectionResultat("pistes", resultat.pistes.map(vuePiste)),
    sectionResultat("actions", resultat.actions),
    sectionResultat("aApprofondir", resultat.aApprofondir),
    sectionResultat("exemples", exemples.map(exemple => exemple.lien)),
    element("p", mention, "synthese-mention")
  );

  const editeur = element("details", undefined, "result-editor");
  editeur.append(element("summary", "Modifier ma synthèse"));
  const saisie = champ("resume-" + brouillon.id, "Texte à copier ou à enregistrer", brouillon.texte, valeur => {
    brouillon.texte = valeur;
    mettreAJourImpression();
  });
  const zone = saisie.querySelector("textarea");
  zone.dataset.synthese = "";
  if (aRevoir) {
    editeur.open = true;
    editeur.append(element("p", "Vos réponses ont changé et votre texte relu est toujours disponible."));
  }
  editeur.append(saisie);
  if (aRevoir) editeur.append(bouton("Remplacer par la synthèse actuelle", () => {
    if (!window.confirm("Remplacer le texte relu par une synthèse de vos réponses actuelles ?")) return;
    delete brouillon.texte;
    actualiser();
  }));

  const info = element("p", undefined, "summary-message");
  info.setAttribute("role", "status");
  const contact = element("a", "Échanger avec le cabinet", "button secondary");
  contact.append(element("span", " (nouvel onglet)", "sr-only"));
  contact.href = "../#contact";
  contact.target = "_blank";
  contact.rel = "noopener";
  const actions = element("div", undefined, "actions");
  actions.append(
    bouton("Modifier mes réponses", modifier),
    bouton("Copier ma synthèse", () => copier(zone, editeur, info), "button"),
    bouton("Enregistrer ma synthèse en PDF", () => {
      mettreAJourImpression();
      window.print();
    }),
    contact,
    bouton("Recommencer", recommencer)
  );
  vue.append(editeur, actions,
    element("p", "Dans la fenêtre d’impression, choisissez « Enregistrer en PDF ».", "export-note"),
    info);
  return vue;
}
