import { domaines, element, lienFiche } from "./donnees.js";
import { bouton, champ } from "./formulaires.js";
import { canauxContact, contactDisponible, lienCourriel } from "./contact.js";
import { budgetFormationCollective, departFiche } from "./tarifs.js";

const titre = "Votre situation et vos pistes d’amélioration";
const mention = "Cette synthèse constitue une aide à la réflexion. Elle ne constitue ni un diagnostic professionnel ni un devis.";
const rubriques = {
  contexte: "Votre situation",
  preoccupations: "Vos objectifs",
  difficultes: "Vos principales difficultés",
  aApprofondir: "Informations restant à préciser",
  actions: "Premières actions à engager",
  pistes: "Accompagnements possibles",
  exemples: "Exemples de missions et tarifs indicatifs",
  maitrises: "Points maîtrisés"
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
    const collectif = tarifs ? budgetFormationCollective(tarifs, id) : "";
    const contenu = document.createDocumentFragment();
    contenu.append(lien);
    if (description) contenu.append(element("p", description));
    if (depart) contenu.append(element("span", depart, "tarif-depart synthese-tarif"));
    if (collectif) contenu.append(element("span", collectif, "tarif-depart synthese-tarif"));
    return { lien: contenu, texte: [titre, lien.href, description, depart, collectif].filter(Boolean).join("\n  ") };
  });
}

function sectionsHtml(resultat, idExemples) {
  const contenu = { ...resultat, pistes: (resultat.pistes ?? []).map(vuePiste), exemples: resultat.exemples.map(exemple => exemple.lien) };
  return Object.keys(rubriques).filter(id => contenu[id]?.length).map(id => {
    const section = sectionResultat(id, contenu[id]);
    if (id === "exemples" && idExemples) {
      section.id = idExemples;
      section.tabIndex = -1;
    }
    return section;
  });
}

function sectionsTexte(resultat) {
  const valeurs = {
    ...resultat,
    pistes: (resultat.pistes ?? []).map(({ domaine, motifs, rythmes }) =>
      [domaine + " · " + domaines[domaine], ...(rythmes ?? []), ...motifs.map(motif => "  • " + motif)].join("\n")),
    exemples: resultat.exemples.map(exemple => exemple.texte)
  };
  return Object.entries(rubriques).flatMap(([id, libelle]) => valeurs[id]?.length
    ? [libelle + "\n" + valeurs[id].map(item => "• " + item).join("\n")] : []);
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

export function dessinerSynthese({ resultat, fiches, tarifs, brouillon, ficheConsultee, modifier, preciser, affiner, qualification, recommencer, actualiser, enregistrer }) {
  const tarifsAppliques = resultat.intermediaire ? null : tarifs;
  const contenu = { ...resultat, exemples: exemplesLies(resultat.exemples, fiches, tarifsAppliques) };
  const complement = {
    ...resultat.complement,
    exemples: exemplesLies(resultat.complement?.exemples ?? [], fiches, tarifsAppliques)
  };
  const detail = Object.values(complement).some(items => items.length)
    ? element("details", undefined, "project-details synthese-complement") : null;
  if (detail) {
    detail.open = Boolean(brouillon.detailOuvert);
    detail.append(element("summary", "Consulter le détail du parcours"), ...sectionsHtml(complement));
  }
  const nombreExemples = contenu.exemples.length + complement.exemples.length;
  const mentionsTarifs = tarifsAppliques && nombreExemples ? [
    ...(nombreExemples > 1 ? ["Si plusieurs prestations sont regroupées, le budget est adapté au périmètre réel du projet."] : []),
    tarifs.mention
  ].filter(Boolean) : [];
  const proposer = () => [
    resultat.intermediaire ? "Synthèse intermédiaire" : "", mention, resultat.bilan,
    ...sectionsTexte(contenu),
    ...(detail?.open ? ["Détail du parcours", ...sectionsTexte(complement)] : []),
    ...mentionsTarifs
  ].filter(Boolean).join("\n\n");
  const proposition = proposer();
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
  if (ficheConsultee) {
    const retour = element("a", "Revenir à la fiche consultée", "text-link");
    retour.href = lienFiche(ficheConsultee.id, ficheConsultee.categoriePrincipale);
    vue.append(retour);
  }
  if (resultat.bilan) {
    const bilan = element("div", undefined, "bilan-synthese");
    bilan.append(element("p", resultat.bilan));
    if (preciser && ["besoin-libre", "a-preciser"].includes(resultat.etat)) {
      bilan.append(bouton("Choisir les sujets à approfondir", preciser, "button secondary"));
    }
    vue.append(bilan);
  }
  const exemplesId = qualification && !resultat.intermediaire && contenu.exemples.length ? "exemples-" + brouillon.id : "";
  if (affiner || exemplesId) {
    const suite = element("div", undefined, "actions");
    if (affiner) suite.append(bouton("Affiner mon évaluation", affiner));
    if (exemplesId) {
      const missions = element("a", "Découvrir les missions correspondantes", "text-link");
      missions.href = "#" + exemplesId;
      suite.append(missions);
    }
    vue.append(suite);
  }
  vue.append(...sectionsHtml(contenu, exemplesId));
  if (detail) vue.append(detail);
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
  if (aRevoir) editeur.open = true;
  const avis = element("p", "Votre texte personnalisé est toujours disponible. Relisez-le pour tenir compte des réponses ou du niveau de détail actuels.");
  const remplacer = bouton("Remplacer par la synthèse actuelle", () => {
    if (!window.confirm("Remplacer le texte relu par une synthèse de vos réponses actuelles ?")) return;
    delete brouillon.texte;
    actualiser();
  });
  avis.hidden = remplacer.hidden = !aRevoir;
  editeur.append(avis, saisie, remplacer);
  detail?.addEventListener("toggle", () => {
    if (!detail.isConnected) return;
    brouillon.detailOuvert = detail.open;
    const suivante = proposer();
    if (brouillon.texte === brouillon.proposition) {
      brouillon.proposition = suivante;
      zone.value = suivante;
      zone.dispatchEvent(new Event("input"));
    } else {
      enregistrer();
    }
    avis.hidden = remplacer.hidden = suivante === brouillon.proposition;
  });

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
