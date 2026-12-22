import { domaines, element, lienFiche } from "./donnees.js";
import { bouton, champ } from "./formulaires.js";
import { canauxContact, contactDisponible, lienCourriel } from "./contact.js";
import { departFiche } from "./tarifs.js";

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

const rubriquesTheme = {
  maitrises: "Points maîtrisés",
  vigilances: "Difficultés identifiées",
  aPreciser: "Informations à préciser",
  actions: "Premières actions pour vérifier",
  accompagnements: "Accompagnement possible"
};

function titreTheme(theme) {
  return "Thème " + theme.id.slice(1) + " · " + theme.titre;
}

function contenuTheme(theme) {
  return {
    ...theme,
    accompagnements: theme.accompagnements.map(domaine => domaine + " · " + domaines[domaine])
  };
}

function vueTheme(theme) {
  const section = element("section", undefined, "result-block theme-resultat");
  section.append(element("h3", titreTheme(theme)));
  const contenu = contenuTheme(theme);
  for (const [id, libelle] of Object.entries(rubriquesTheme)) {
    if (contenu[id].length) section.append(element("h4", libelle), liste(contenu[id]));
  }
  return section;
}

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

function vuePiste({ domaine, motifs, rythmes }) {
  const article = element("div");
  const enTete = element("p");
  enTete.append(element("span", domaine, "mission-code " + domaine.toLowerCase()), " ",
    element("strong", domaines[domaine]));
  article.append(enTete);
  if (rythmes?.length) article.append(element("p", rythmes.join(" · "), "rythmes-mission"));
  article.append(liste(motifs));
  return article;
}

function exemplesLies(exemples, fiches, tarifs) {
  return exemples.map(({ id }) => {
    const fiche = fiches.find(item => item.id === id);
    const titre = fiche.synthese?.titre ?? fiche.titre;
    const description = fiche.synthese?.description;
    const lien = element("a", titre + " (nouvel onglet)");
    lien.href = lienFiche(id, fiche.categoriePrincipale);
    lien.target = "_blank";
    lien.rel = "noopener";
    const depart = tarifs ? departFiche(tarifs, id) : "";
    if (!depart && !description) return { lien, texte: titre };
    const contenu = document.createDocumentFragment();
    contenu.append(lien);
    if (description) contenu.append(element("p", description));
    if (depart) contenu.append(element("span", depart, "tarif-depart synthese-tarif"));
    return { lien: contenu, texte: [titre, description, depart].filter(Boolean).join("\n  ") };
  });
}

function construireTexte(resultat, exemples, mentionsTarifs) {
  const valeurs = {
    ...resultat,
    pistes: resultat.pistes.map(({ domaine, motifs, rythmes }) =>
      [domaine + " · " + domaines[domaine], ...(rythmes ?? []), ...motifs.map(motif => "  • " + motif)].join("\n")),
    exemples: exemples.map(exemple => exemple.texte)
  };
  const formaterRubrique = (libelle, items) => libelle + "\n" + items.map(item => "• " + item).join("\n");
  const themes = (resultat.themes ?? []).map(theme => {
    const contenu = contenuTheme(theme);
    const sections = Object.entries(rubriquesTheme).flatMap(([id, libelle]) =>
      contenu[id].length ? [formaterRubrique(libelle, contenu[id])] : []);
    return [titreTheme(theme), ...sections].join("\n\n");
  });
  const sections = Object.entries(rubriques).flatMap(([id, libelle]) => [
    ...(id === "pistes" ? themes : []),
    ...(valeurs[id]?.length ? [formaterRubrique(libelle, valeurs[id])] : [])
  ]);
  return [resultat.intermediaire ? "Synthèse intermédiaire" : "", mention, resultat.bilan, ...sections, ...mentionsTarifs].filter(Boolean).join("\n\n");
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

function preparerPartage(zone, editeur) {
  const sujet = "TARASCA | Échanger à partir de ma synthèse";
  const envoi = element("div", undefined, "synthese-contact");
  envoi.id = zone.id + "-contact";
  envoi.hidden = true;
  const aide = element("p", "Pour transmettre une synthèse longue, copiez le texte ou enregistrez-le en PDF avant d’ouvrir votre messagerie.", "export-note");
  const messagerie = element("a", "Ouvrir ma messagerie", "text-link");
  envoi.append(aide, messagerie);

  function actualiserLien() {
    const texte = zone.value.trim();
    const message = texte ? ["Bonjour,", "Je souhaite échanger au sujet de ma situation.", texte, "Cordialement,"].join("\n\n") : "";
    const adresse = lienCourriel(sujet, message);
    // Garder le lien utilisable dans les messageries qui limitent la longueur des URL.
    const longue = adresse.length > 1800;
    aide.hidden = !longue;
    messagerie.href = longue ? lienCourriel(sujet) : adresse;
  }

  const declencheur = bouton("Échanger avec nous à partir de cette synthèse", () => {
    envoi.hidden = false;
    declencheur.setAttribute("aria-expanded", "true");
    actualiserLien();
    editeur.open = true;
    zone.focus();
  }, "button");
  declencheur.setAttribute("aria-expanded", "false");
  declencheur.setAttribute("aria-controls", envoi.id);
  zone.addEventListener("input", () => {
    if (!envoi.hidden) actualiserLien();
  });

  const invitation = element("div", undefined, "synthese-contact");
  invitation.append(declencheur, element("p",
    "Vous gardez la maîtrise des informations que vous souhaitez partager. Aucun envoi automatique n’est effectué.", "export-note"));
  return { invitation, envoi };
}

export function dessinerSynthese({ resultat, fiches, tarifs, brouillon, modifier, preciser, recommencer, actualiser, enregistrer }) {
  const exemples = exemplesLies(resultat.exemples, fiches, resultat.intermediaire ? null : tarifs);
  const mentionsTarifs = tarifs && !resultat.intermediaire && exemples.length ? [
    ...(exemples.length > 1 ? ["Si plusieurs prestations sont regroupées, le budget est adapté au périmètre réel du projet."] : []),
    tarifs.mention
  ].filter(Boolean) : [];
  const proposition = construireTexte(resultat, exemples, mentionsTarifs);
  const modifie = brouillon.texte !== undefined && brouillon.texte !== brouillon.proposition;
  const aRevoir = modifie && proposition !== brouillon.proposition;
  if (!modifie) {
    brouillon.proposition = proposition;
    brouillon.texte = proposition;
  }

  const vue = element("div");
  vue.append(element("h2", resultat.intermediaire ? "Votre synthèse intermédiaire" : titre),
    element("p", mention, "synthese-mention"));
  if (resultat.intermediaire) {
    vue.append(element("p", "Cette synthèse reprend les réponses déjà données. Vous pouvez reprendre le questionnaire à tout moment.", "intro-question"));
  }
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
    if (id === "pistes") vue.append(...(resultat.themes ?? []).map(vueTheme));
    if (contenu[id]?.length) vue.append(sectionResultat(id, contenu[id]));
  }
  vue.append(...mentionsTarifs.map(texte => element("p", texte, "mention-tarifs synthese-mention")));

  const partageDisponible = !resultat.intermediaire && canauxContact.courriel;
  const editeur = element("details", undefined, "result-editor");
  editeur.append(element("summary", "Modifier ma synthèse"));
  const libelleTexte = partageDisponible ? "Texte à relire et à modifier avant de le partager" : "Texte à copier ou à enregistrer";
  const saisie = champ("resume-" + brouillon.id, libelleTexte, brouillon.texte, valeur => {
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
  const partage = partageDisponible ? preparerPartage(zone, editeur) : null;
  const copierTexte = bouton("Copier ma synthèse", () => copier(zone, editeur, info), partage ? "button secondary" : "button");
  const enregistrerPdf = bouton("Enregistrer ma synthèse en PDF", () => {
    mettreAJourImpression();
    window.print();
  });
  const telechargerTexte = bouton("Télécharger ma synthèse (.txt)", () => telecharger(zone.value));
  const actions = element("div", undefined, "actions");
  actions.append(bouton(resultat.intermediaire ? "Reprendre le questionnaire" : "Modifier mes réponses", modifier));
  if (partage) {
    const exportsPartage = element("div", undefined, "actions");
    exportsPartage.append(copierTexte, enregistrerPdf);
    vue.append(partage.invitation, editeur, exportsPartage, partage.envoi);
    actions.append(telechargerTexte);
  } else {
    vue.append(editeur);
    actions.append(copierTexte, telechargerTexte, enregistrerPdf);
  }
  if (contactDisponible && !partage) {
    const contact = element("a", "Échanger avec le cabinet", "button secondary");
    contact.href = "#coordonnees";
    actions.append(contact);
  }
  actions.append(bouton("Recommencer", recommencer));
  vue.append(actions, element("p", "Dans la fenêtre d’impression, choisissez « Enregistrer en PDF ».", "export-note"), info);
  return vue;
}
