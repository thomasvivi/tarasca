import { domaines, element, lienFiche } from "./donnees.js";
import { bouton, champ } from "./formulaires.js";
import { contactDisponible } from "./contact.js";

const titre = "Votre situation et vos pistes d’amélioration";
const mention = "Cette synthèse constitue une aide à la réflexion. Elle ne constitue ni un diagnostic professionnel ni un devis.";
const rubriques = {
  contexte: "Votre situation",
  preoccupations: "Vos objectifs",
  pistes: "Les pistes à explorer",
  actions: "Les premières actions possibles",
  verifications: "Pour vérifier",
  aApprofondir: "Les points à approfondir",
  exemples: "Les missions susceptibles de vous intéresser"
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
  const section = element("section", undefined, "result-block");
  section.append(element("h3", rubriques[id]), liste(items));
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
  const sections = Object.entries(rubriques).flatMap(([id, titreRubrique]) =>
    valeurs[id]?.length ? [titreRubrique + "\n" + valeurs[id].map(valeur => "• " + valeur).join("\n")] : []
  );
  return [mention, resultat.bilan, ...sections].filter(Boolean).join("\n\n");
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

function telecharger(texte) {
  const fichier = new Blob(["\uFEFF", texte], { type: "text/plain;charset=utf-8" });
  const adresse = URL.createObjectURL(fichier);
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.download = "synthese-tarasca.txt";
  document.body.append(lien);
  lien.click();
  lien.remove();
  // Laisser au navigateur le temps de récupérer le fichier.
  setTimeout(() => URL.revokeObjectURL(adresse), 1000);
}

export function dessinerSynthese({ resultat, fiches, brouillon, modifier, preciser, recommencer, actualiser, enregistrer }) {
  const exemples = exemplesLies(resultat.exemples, fiches);
  const proposition = construireTexte(resultat, exemples);
  const modifie = brouillon.texte !== undefined && brouillon.texte !== brouillon.proposition;
  const aRevoir = modifie && proposition !== brouillon.proposition;
  if (!modifie) {
    brouillon.proposition = proposition;
    brouillon.texte = proposition;
  }

  const vue = element("div");
  vue.append(element("h2", titre), element("p", mention, "synthese-mention"));
  if (resultat.bilan) {
    const bilan = element("div", undefined, "bilan-synthese");
    bilan.append(element("p", resultat.bilan));
    if (preciser && ["besoin-libre", "a-preciser"].includes(resultat.etat)) {
      bilan.append(bouton("Choisir les sujets à approfondir", preciser, "button secondary"));
    }
    vue.append(bilan);
  }
  const contenu = { ...resultat, pistes: resultat.pistes.map(vuePiste), exemples: exemples.map(exemple => exemple.lien) };
  for (const id of Object.keys(rubriques)) {
    if (contenu[id]?.length) vue.append(sectionResultat(id, contenu[id]));
  }

  const editeur = element("details", undefined, "result-editor");
  editeur.append(element("summary", "Modifier ma synthèse"));
  const saisie = champ("resume-" + brouillon.id, "Texte à copier ou à enregistrer", brouillon.texte, valeur => {
    brouillon.texte = valeur;
    enregistrer();
    mettreAJourImpression();
  });
  editeur.open = Boolean(brouillon.editeurOuvert);
  editeur.addEventListener("toggle", () => {
    if (!editeur.isConnected) return;
    brouillon.editeurOuvert = editeur.open;
    enregistrer();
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
  const actions = element("div", undefined, "actions");
  actions.append(
    bouton("Modifier mes réponses", modifier),
    bouton("Copier ma synthèse", () => copier(zone, editeur, info), "button"),
    bouton("Télécharger ma synthèse (.txt)", () => telecharger(zone.value)),
    bouton("Enregistrer ma synthèse en PDF", () => {
      mettreAJourImpression();
      window.print();
    })
  );
  if (contactDisponible) {
    const contact = element("a", "Échanger avec le cabinet", "button secondary");
    contact.append(element("span", " (nouvel onglet)", "sr-only"));
    contact.href = "../#contact";
    contact.target = "_blank";
    contact.rel = "noopener";
    actions.append(contact);
  }
  actions.append(bouton("Recommencer", recommencer));
  vue.append(editeur, actions,
    element("p", "Dans la fenêtre d’impression, choisissez « Enregistrer en PDF ».", "export-note"),
    info);
  return vue;
}
