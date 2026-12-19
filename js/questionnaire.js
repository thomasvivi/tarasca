import { chargerQuestionnaire, domaines, element, lienFiche } from "./donnees.js";
import { ACCORD, CONTEXTE, INCERTAIN, RELANCE, evaluer, parcours, situationsRetenues } from "./regles.js";

const panneau = document.querySelector("#questionnaire");
const chargement = document.querySelector("#chargement");
const reessayer = document.querySelector("#reessayer");
const impression = document.querySelector("#texte-impression");
const themes = (new URLSearchParams(location.search).get("themes") ?? "").split(",");
let questions;
let fiches;
let selection = [];
let reponses = {};
let notes = {};
let resume = "";
let derniereProposition = "";
let resumeModifie = false;
let etape = "situation";

function bouton(libelle, action, classe = "button secondary") {
  const controle = element("button", libelle, classe);
  controle.type = "button";
  controle.addEventListener("click", action);
  return controle;
}

function mettreAjour(jeton) {
  etape = jeton;
  afficher(true);
}

function enregistrer(id, reponse) {
  reponses[id] = reponse;
  if (!parcours(questions, selection, reponses).includes(RELANCE)) delete reponses[RELANCE];
}

function navigation(form, precedent, passer, libelle = "Continuer") {
  const actions = element("div", undefined, "actions");
  if (precedent) actions.append(bouton("Retour", precedent));
  const suite = element("button", libelle, "button");
  suite.type = "submit";
  actions.append(suite);
  if (passer) actions.append(bouton("Passer", passer));
  form.append(actions);
  return suite;
}

function option(type, nom, valeur, libelle, coche = false) {
  const ligne = element("label", undefined, "option");
  const entree = element("input");
  entree.type = type;
  entree.name = nom;
  entree.value = valeur;
  entree.checked = coche;
  ligne.append(entree, element("span", libelle));
  return ligne;
}

function champ(id, libelle, valeur, action) {
  const groupe = element("div", undefined, "field");
  const etiquette = element("label", libelle);
  etiquette.htmlFor = id;
  const zone = element("textarea");
  zone.id = id;
  zone.value = valeur ?? "";
  zone.addEventListener("input", () => action(zone.value));
  groupe.append(etiquette, zone);
  return groupe;
}

function afficherSituations() {
  const form = element("form");
  const titre = element("h2", "Que se passe‑t‑il au travail ?");
  const aide = element("p", "Vous pouvez choisir plusieurs situations.", "intro-question");
  const propositions = questions.situations.filter(situation => themes.includes(situation.id));
  form.append(titre, aide);
  if (propositions.length) {
    const liste = propositions.map(situation => situation.situation.toLocaleLowerCase("fr"));
    form.append(element("p", "Thèmes proposés depuis le catalogue : " + liste.join(", ") + ".", "intro-question"));
  }
  const choix = element("fieldset", undefined, "choices");
  choix.append(element("legend", "Situations à examiner", "sr-only"));
  const situations = [...questions.situations, { id: INCERTAIN, situation: questions.choixIncertain }];
  for (const situation of situations) {
    choix.append(option("checkbox", "situation", situation.id, situation.situation, selection.includes(situation.id)));
  }
  form.append(choix);
  const erreur = element("p", undefined, "intro-question");
  erreur.setAttribute("role", "alert");
  form.append(erreur);
  choix.addEventListener("change", evenement => {
    const choisi = evenement.target;
    if (choisi.checked) {
      for (const entree of choix.querySelectorAll("input:checked")) {
        if (entree !== choisi && (choisi.value === INCERTAIN || entree.value === INCERTAIN)) entree.checked = false;
      }
    }
    selection = Array.from(choix.querySelectorAll("input:checked"), entree => entree.value);
    if (!parcours(questions, selection, reponses).includes(RELANCE)) delete reponses[RELANCE];
    erreur.textContent = "";
  });
  form.addEventListener("submit", evenement => {
    evenement.preventDefault();
    if (!selection.length) {
      erreur.textContent = "Choisissez une situation ou « " + questions.choixIncertain + " ».";
      choix.querySelector("input").focus();
      return;
    }
    mettreAjour(parcours(questions, selection, reponses)[0]);
  });
  navigation(form);
  return form;
}

function etapeSuivante(id) {
  const chemin = parcours(questions, selection, reponses);
  return chemin[chemin.indexOf(id) + 1] ?? "synthese";
}

function afficherPrecision() {
  const id = etape;
  const chemin = parcours(questions, selection, reponses);
  const index = chemin.indexOf(id);
  const form = element("form");
  const progression = element("p", undefined, "eyebrow");
  function actualiserProgression() {
    const total = parcours(questions, selection, reponses).length;
    progression.textContent = "Précision " + (index + 1) + " sur " + total + " à ce stade";
  }
  actualiserProgression();
  form.append(progression);
  const revenir = () => mettreAjour(chemin[index - 1] ?? "situation");

  if (id === CONTEXTE) {
    const vague = selection.includes(INCERTAIN);
    form.append(element("h2", vague ? "Que s’est-il passé la dernière fois ?" : "Souhaitez-vous ajouter du contexte ?"));
    form.append(element("p", vague
      ? "Pensez au dernier incident. Que faisiez-vous et qu’auriez-vous voulu obtenir ?"
      : "Vous pouvez préciser le dossier, la tâche ou le résultat que vous attendez.", "intro-question"));
    form.append(champ("contexte-libre", "Votre contexte (facultatif)", notes.contexte, valeur => { notes.contexte = valeur; }));
    const suite = etapeSuivante(id);
    form.addEventListener("submit", evenement => {
      evenement.preventDefault();
      notes.contextePasse = false;
      mettreAjour(suite);
    });
    navigation(form, revenir, () => {
      notes.contextePasse = true;
      mettreAjour(suite);
    }, suite === "synthese" ? "Voir ma synthèse" : "Continuer");
    return form;
  }

  const question = id === ACCORD ? questions.accord : id === RELANCE ? questions.relance
    : questions.situations.find(situation => situation.id === id);
  const titre = element("h2", question.question);
  titre.id = "question-active";
  form.append(titre);
  if (question.situation) form.append(element("p", question.situation, "intro-question"));
  if (id === RELANCE) form.append(element("p", "Relance facultative sur les outils déjà disponibles.", "intro-question"));
  if (id === ACCORD) form.append(element("p", "Précision facultative sur le résultat attendu.", "intro-question"));

  const choix = element("fieldset", undefined, "answer-options");
  choix.setAttribute("aria-labelledby", titre.id);
  for (const [cle, libelle] of Object.entries(questions.reponses)) {
    const ligne = option("radio", "reponse", cle, libelle, reponses[id] === cle);
    ligne.querySelector("input").required = true;
    choix.append(ligne);
  }
  form.append(choix);
  if (id === ACCORD) {
    const versions = element("fieldset");
    versions.append(element("legend", questions.accord.precision, "intro-question"));
    versions.append(
      champ("version-a", "Première version (facultative)", notes.versionA, valeur => { notes.versionA = valeur; }),
      champ("version-b", "Deuxième version (facultative)", notes.versionB, valeur => { notes.versionB = valeur; })
    );
    const montrerVersions = () => {
      versions.hidden = reponses[ACCORD] !== "non" && reponses[ACCORD] !== "partiel";
    };
    choix.addEventListener("change", evenement => {
      enregistrer(id, evenement.target.value);
      montrerVersions();
    });
    montrerVersions();
    form.append(versions);
  } else {
    choix.addEventListener("change", evenement => {
      enregistrer(id, evenement.target.value);
      actualiserProgression();
    });
  }

  form.addEventListener("submit", evenement => {
    evenement.preventDefault();
    mettreAjour(etapeSuivante(id));
  });
  navigation(form, revenir, () => {
    enregistrer(id, null);
    mettreAjour(etapeSuivante(id));
  });
  return form;
}

function raison(motif) {
  return motif.situation + " — « " + questions.reponses[motif.reponse] + " » à la question « " + motif.question + " »";
}

function statut(resultat) {
  if (resultat.pistes.length) return "Premières vérifications à faire. Le choix de la suite appartient au client et au consultant.";
  if (resultat.incertitudes.length || resultat.desaccord) {
    return "Les informations disponibles appellent des précisions avant de conclure.";
  }
  return "Rien ne justifie une intervention à ce stade.";
}

function decrireIncertitude(point) {
  return point.etat ? point.texte + " (" + point.etat.toLocaleLowerCase("fr") + ")" : point.texte;
}

function decrireVersions() {
  return [notes.versionA, notes.versionB]
    .flatMap((version, index) => version?.trim() ? [(index === 0 ? "Première version" : "Deuxième version") + " : " + version.trim()] : []);
}

function genererResume(resultat, situations) {
  const contenu = ["Situation : " + situations.join(", ") + "."];
  if (!notes.contextePasse && notes.contexte?.trim()) contenu.push("Contexte : " + notes.contexte.trim());
  contenu.push(statut(resultat));
  if (resultat.desaccord) contenu.push(
    ["Résultat attendu : clarifier les définitions avec les personnes concernées avant de choisir une solution.", ...decrireVersions()].join("\n"));
  if (resultat.incertitudes.length) contenu.push(
    "Points à éclaircir\n" + resultat.incertitudes.map(point => "• " + decrireIncertitude(point)).join("\n"));
  for (const piste of resultat.pistes) contenu.push(domaines[piste.domaine] + "\n" +
    piste.motifs.map(motif => "• " + raison(motif) + "\n  Première vérification : " + motif.verification).join("\n"));
  return contenu.join("\n\n");
}

function blocResultats(titre) {
  const bloc = element("div", undefined, "result-block");
  bloc.append(element("h3", titre));
  return bloc;
}

function afficherConstats(section, resultat) {
  if (resultat.incertitudes.length || resultat.desaccord) {
    const bloc = blocResultats("Points à éclaircir");
    const liste = element("ul");
    for (const point of resultat.incertitudes) liste.append(element("li", decrireIncertitude(point)));
    if (resultat.desaccord) {
      const item = element("li");
      item.append(element("p", "Les personnes concernées ne s’accordent pas entièrement sur le résultat. Clarifiez les définitions ensemble avant de choisir une solution."));
      for (const version of decrireVersions()) item.append(element("p", version, "visitor-text"));
      liste.append(item);
    }
    bloc.append(liste);
    section.append(bloc);
  }
  if (!resultat.pistes.length) return;
  const bloc = blocResultats("Pistes à examiner");
  for (const { domaine, motifs } of resultat.pistes) {
    const article = element("article");
    const code = element("span", domaine, "mission-code " + domaine.toLowerCase());
    const titre = element("h4");
    titre.append(code, " " + domaines[domaine]);
    const liste = element("ul");
    for (const motif of motifs) {
      const entree = element("li");
      entree.append(element("p", raison(motif)), element("p", motif.verification));
      for (const id of motif.exemples) {
        const fiche = fiches.find(exemple => exemple.id === id);
        const lien = element("a", fiche.titre + " (nouvel onglet)");
        lien.href = lienFiche(id, fiche.domaines.includes(domaine) ? domaine : "tout");
        lien.target = "_blank";
        lien.rel = "noopener";
        const ligne = element("p");
        ligne.append(lien);
        entree.append(ligne);
      }
      liste.append(entree);
    }
    article.append(titre, liste);
    bloc.append(article);
  }
  section.append(bloc);
}

async function copier(zone, info) {
  try {
    await navigator.clipboard.writeText(zone.value);
    info.textContent = "Votre résumé a été copié.";
  } catch {
    zone.focus();
    zone.select();
    info.textContent = "Le texte est sélectionné. Utilisez la commande Copier de votre navigateur.";
  }
}

function effacer() {
  if (!window.confirm("Effacer les réponses et le résumé pour recommencer ?")) return;
  selection = [];
  reponses = {};
  notes = {};
  resume = "";
  derniereProposition = "";
  resumeModifie = false;
  mettreAjour("situation");
}

function afficherSynthese() {
  const resultat = evaluer(questions, selection, reponses);
  const situations = situationsRetenues(questions, selection).map(situation => situation.situation);
  if (!situations.length) situations.push(questions.choixIncertain);
  const proposition = genererResume(resultat, situations);
  const propositionChangee = resumeModifie && proposition !== derniereProposition;
  if (!resumeModifie) {
    derniereProposition = proposition;
    resume = proposition;
  }

  const section = element("div");
  section.append(element("h2", "Votre synthèse"),
    element("p", situations.join(" · "), "intro-question"),
    element("p", statut(resultat), "intro-question"));
  afficherConstats(section, resultat);
  const editeur = champ("resume", "Votre résumé modifiable", resume, valeur => {
    resume = valeur;
    resumeModifie = valeur !== derniereProposition;
    impression.textContent = resume;
  });
  editeur.classList.add("result-editor");
  const zone = editeur.querySelector("textarea");
  const actions = element("div", undefined, "actions");
  const info = element("p", undefined, "summary-message");
  info.setAttribute("role", "status");
  if (propositionChangee) {
    editeur.prepend(element("p", "Vos réponses ont changé. Votre texte relu est conservé. Vous pouvez le remplacer par une synthèse de vos réponses actuelles."));
    editeur.append(bouton("Remplacer par la synthèse actuelle", () => {
      if (!window.confirm("Remplacer le résumé relu par une nouvelle synthèse ?")) return;
      resumeModifie = false;
      afficher(true);
    }));
  }
  actions.append(
    bouton("Retour", () => mettreAjour(parcours(questions, selection, reponses).at(-1))),
    bouton("Copier", () => copier(zone, info), "button"),
    bouton("Imprimer / enregistrer en PDF", () => window.print()),
    bouton("Effacer", effacer)
  );
  section.append(editeur, actions, info);
  impression.textContent = resume;
  return section;
}

function afficher(deplacerFocus = false) {
  const index = etape === "situation" ? 0 : etape === "synthese" ? 2 : 1;
  for (const [position, li] of Array.from(document.querySelectorAll("#etapes li")).entries()) {
    if (position === index) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  }
  document.querySelector("#synthese-impression").hidden = index !== 2;
  if (index !== 2) impression.textContent = "";
  const vue = index === 0 ? afficherSituations() : index === 1 ? afficherPrecision() : afficherSynthese();
  const titre = vue.querySelector("h2");
  titre.tabIndex = -1;
  panneau.replaceChildren(vue);
  if (deplacerFocus) titre.focus();
}

async function charger() {
  const depuisBouton = document.activeElement === reessayer;
  reessayer.hidden = true;
  chargement.removeAttribute("data-erreur");
  chargement.textContent = "Chargement du questionnaire…";
  try {
    ({ questions, fiches } = await chargerQuestionnaire());
  } catch {
    chargement.textContent = "Impossible de charger le questionnaire. Vérifiez les fichiers de données et réessayez.";
    chargement.dataset.erreur = "";
    reessayer.hidden = false;
    return;
  }
  afficher(depuisBouton);
}

reessayer.addEventListener("click", charger);
charger();
