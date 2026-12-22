import { readFile, writeFile } from "node:fs/promises";
import { canauxContact } from "../js/contact.js";
import { domaines, schemaMission, typesMissions, validerMissions, validerProjet, validerQuestions } from "../js/donnees.js";

const racine = new URL("../", import.meta.url);
const echapper = valeur => String(valeur).replace(/[&<>"']/g, signe =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[signe]));

function lienRessource(valeur) {
  // Une référence relative est stockée depuis la racine du site, qui peut être /tarasca/.
  const base = new URL("https://tarasca.invalid/");
  const url = new URL(valeur, base);
  return url.origin === base.origin ? ".." + url.pathname + url.search + url.hash : url.href;
}

function lienEvaluation(fiche) {
  const themes = [...(fiche.preoccupations ?? []), ...(fiche.questions ?? [])];
  const parametres = new URLSearchParams({ mode: themes.length ? "exploration" : "projet" });
  if (fiche.questionPrioritaire) parametres.set("mission", fiche.id);
  if (themes.length) parametres.set("themes", themes.join(","));
  return "../evaluer-vos-besoins/?" + parametres;
}

function dessin(trace, vue, classe) {
  return '<svg class="' + classe + '" viewBox="' + vue +
    '" aria-hidden="true"><path d="' + trace + '"/></svg>';
}

function schema({ type, etapes, legende, blocs, colonnes, lignes, introduction, phraseCle, note }) {
  if (type === "tableau") {
    return '<figure class="mission-visuel visuel-tableau"><figcaption>' + echapper(legende) + '</figcaption>' +
      (introduction ? '<p class="visuel-introduction">' + echapper(introduction) + '</p>' : '') +
      '<div class="demo-table" role="region" tabindex="0" aria-label="' + echapper(legende) + '"><table aria-label="' + echapper(legende) + '">' +
      '<thead><tr>' + colonnes.map(titre => '<th scope="col">' + echapper(titre) + '</th>').join("") + '</tr></thead><tbody>' +
      lignes.map(([entete, ...cellules]) => '<tr><th scope="row">' + echapper(entete) + '</th>' +
        cellules.map(cellule => '<td>' + echapper(cellule) + '</td>').join("") + '</tr>').join("") + '</tbody></table></div>' +
      (phraseCle ? '<p class="visuel-note"><strong>' + echapper(phraseCle) + '</strong></p>' : '') +
      (note ? '<p class="visuel-note">' + echapper(note) + '</p>' : '') + '</figure>';
  }
  if (blocs) {
    return '<figure class="mission-visuel visuel-' + type + '">' +
      '<figcaption>' + echapper(legende) + '</figcaption><dl>' +
      blocs.map(({ titre, texte, valeur }) => '<div><dt>' + echapper(titre) +
        '</dt><dd>' + (valeur ? '<strong class="visuel-chiffre">' + echapper(valeur) + '</strong> ' : '') +
        echapper(texte) + '</dd></div>').join("") + '</dl></figure>';
  }
  const noeud = texte => '<span class="mini-node">' + echapper(texte) + '</span>';
  if (type === "comparaison") {
    return '<div class="mini-comparison" role="group" aria-label="Comparaison des deux calculs">' +
      '<p class="mini-node">' + echapper(etapes[0]) + '</p>' +
      dessin("M50 0v9m-25 13V9h50v13", "0 0 100 22", "comparison-wire") +
      '<ul>' + etapes.slice(1).map(texte => '<li>' + noeud(texte) + '</li>').join("") + '</ul></div>';
  }
  const diagramme = '<ol class="mini-diagram" aria-label="Étapes de l’exemple">' + etapes.map((texte, index) =>
    '<li>' + (index ? dessin("M1 7h15m-4-4 4 4-4 4", "0 0 18 14", "mini-arrow") : "") +
    noeud(texte) + '</li>').join("") + '</ol>';
  return legende ? '<figure class="mission-visuel"><figcaption>' + echapper(legende) + '</figcaption>' + diagramme + '</figure>' : diagramme;
}

const rubriques = {
  situation: "Situation", intervention: "Notre intervention", livrable: "Ce que vous recevez",
  benefice: "Bénéfice attendu", reprise: "Ce que vos équipes pourront faire en autonomie", verification: "Comment le vérifier"
};

function contenuTerme(texte) {
  const blocs = texte.split(/\r?\n\r?\n/);
  if (blocs.length === 1 && !texte.startsWith("- ")) return echapper(texte);
  return blocs.map(bloc => {
    const lignes = bloc.split(/\r?\n/);
    if (lignes.every(ligne => ligne.startsWith("- "))) {
      return "<ul>" + lignes.map(ligne => "<li>" + echapper(ligne.slice(2)) + "</li>").join("") + "</ul>";
    }
    return "<p>" + echapper(bloc) + "</p>";
  }).join("");
}

function termes(paires) {
  return paires.map(([titre, texte]) =>
    "              <div><dt>" + echapper(titre) + "</dt><dd>" + contenuTerme(texte) + "</dd></div>"
  ).join("\n");
}

function sourcesHtml(sources) {
  if (!sources?.length) return [];
  return [
    '            <section class="example-sources">',
    "              <h3>Sources externes</h3>",
    "              <p>Publications de tiers à titre d’illustration. Les liens s’ouvrent dans un nouvel onglet.</p>",
    "              <ul>",
    ...sources.map(source => '                <li><a href="' + echapper(lienRessource(source.url)) +
      '" target="_blank" rel="noopener noreferrer">' + echapper(source.titre) + '</a>' +
      (source.organisme ? ' · ' + echapper(source.organisme) : '') +
      (source.annee ? ' · ' + source.annee : '') + '</li>'),
    "              </ul>",
    "            </section>"
  ];
}

function missionsLieesHtml(liens, fichesParId) {
  if (!liens?.length) return [];
  return [
    '            <section class="missions-liees">',
    '              <h3>Pour aller plus loin</h3>',
    '              <ul>',
    ...liens.map(({ id, texte }) => {
      const cible = fichesParId.get(id);
      const href = "./?domaine=" + cible.categoriePrincipale + "#exemple-" + id;
      return '                <li><a href="' + echapper(href) + '">' + echapper(texte ?? cible.titre) + '</a></li>';
    }),
    '              </ul>',
    '            </section>'
  ];
}

function ficheHtml(fiche, fichesParId) {
  const type = fiche.type ?? "exemple";
  const mention = fiche.mention ?? (type === "exemple" ? "" : typesMissions[type]);
  const qualification = fiche.mention ? typesMissions[type] + " · " + fiche.mention : typesMissions[type];
  const etiquettes = [...(fiche.secteurs ?? []), ...(fiche.thematiques ?? [])];
  const codes = fiche.domaines.map(domaine => '<span class="mission-code ' + domaine.toLowerCase() +
    '" title="' + echapper(domaines[domaine]) + '">' + domaine + '<span class="sr-only"> · ' +
    echapper(domaines[domaine]) + '</span></span>').join("");
  const filtres = ' data-categorie="' + fiche.categoriePrincipale + '" data-metiers="' + fiche.themesMetier.join(" ") + '"' +
    (fiche.miseEnAvant ? ' data-phares=""' : '');
  const methode = fiche.lienMethode === "chiffrage" ? "../methode/cas-chiffrage/" : "../methode/#" + fiche.lienMethode;
  const illustrations = (fiche.illustrations ?? []).map(illustration => '            ' + schema(illustration));
  return [
    '        <details id="exemple-' + fiche.id + '" data-domaines="' + fiche.domaines.join(" ") + '" data-type="' + type + '"' + filtres + '>',
    '          <summary>',
    '            <svg class="icone fiche-icone" viewBox="0 0 24 24" aria-hidden="true"><use href="../images/icones.svg#' + (fiche.picto ?? "documents") + '"/></svg>',
    '            <span class="fiche-presentation">',
    '              <strong class="fiche-titre">' + echapper(fiche.titre) + '</strong>',
    fiche.sousTitre && '              <span class="fiche-sous-titre">' + echapper(fiche.sousTitre) + '</span>',
    '              <span class="fiche-resume">' + echapper(fiche.resume ?? fiche.situation) + '</span>',
    mention && '              <small class="fiche-signal">' + echapper(mention) + '</small>',
    '            </span>',
    '            <span class="example-codes">' + codes + '</span>',
    '          </summary>',
    '          <div class="example-detail">',
    '            <p class="fiche-type eyebrow">' + echapper(qualification) + '</p>',
    etiquettes.length && '            <p class="fiche-thematiques">' + echapper(etiquettes.join(" · ")) + '</p>',
    fiche.formats?.length && '            <p class="fiche-formats"><strong>Formats possibles</strong> · ' + echapper(fiche.formats.join(" · ")) + '</p>',
    fiche.schema && '            ' + schema(schemaMission(fiche)),
    fiche.demonstration && '            <div class="mission-demo" data-demonstration="' + fiche.demonstration + '" hidden></div>',
    ...(fiche.libelleIllustrations ? [
      '            <details class="illustrations-fiche">',
      '              <summary>' + echapper(fiche.libelleIllustrations) + '</summary>',
      ...illustrations.map(illustration => '  ' + illustration),
      '            </details>'
    ] : illustrations),
    '            <dl class="fiche-contenu">',
    termes(Object.entries(rubriques).filter(([cle]) => fiche[cle]?.trim()).map(([cle, titre]) => [titre, fiche[cle]])),
    '            </dl>',
    ...(fiche.benefices?.length ? [
      '            <div class="fiche-benefices">',
      '              <h3>Bénéfices recherchés</h3>',
      '              <dl>',
      termes(fiche.benefices.map(({ titre, texte }) => [titre, texte])),
      '              </dl>',
      '            </div>'
    ] : []),
    ...missionsLieesHtml(fiche.missionsLiees, fichesParId),
    ...sourcesHtml(fiche.sources),
    '            <div class="example-links">',
    fiche.lienDemonstration && '              <a href="' + echapper(lienRessource(fiche.lienDemonstration)) + '" target="_blank" rel="noopener">Ouvrir le démonstrateur (nouvel onglet)</a>',
    '              <a href="#exemple-' + fiche.id + '" data-lien-fiche>Lien direct vers la fiche</a>',
    fiche.lienMethode && '              <a href="' + echapper(methode) + '">Lire le récit complet</a>',
    '              <a href="' + echapper(lienEvaluation(fiche)) + '">Évaluer vos besoins</a>',
    '            </div>',
    '          </div>',
    '        </details>'
  ].filter(Boolean).join("\n");
}

function themeAccueil(theme) {
  return [
    "              <li>",
    '                <a href="./evaluer-vos-besoins/?mode=exploration&amp;theme=' + echapper(theme.id) + '">',
    '                  <span class="preparation-repere">',
    '                    <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><use href="./images/icones.svg#' + echapper(theme.picto) + '"/></svg>',
    '                  </span>',
    '                  <strong>' + echapper(theme.titreCourt ?? theme.titre) + '</strong>',
    '                  <svg class="icone preparation-fleche" viewBox="0 0 24 24" aria-hidden="true"><use href="./images/icones.svg#fleche-droite"/></svg>',
    "                </a>",
    "              </li>"
  ].join("\n");
}

async function remplacerBloc(chemin, marqueur, bloc) {
  const fichier = new URL(chemin, racine);
  const original = await readFile(fichier, "utf8");
  const nl = original.includes("\r\n") ? "\r\n" : "\n";
  const debut = "<!-- Début : " + marqueur + " -->";
  const fin = "<!-- Fin : " + marqueur + " -->";
  const premier = original.indexOf(debut);
  const dernier = original.indexOf(fin);
  if (premier < 0 || dernier <= premier || original.lastIndexOf(debut) !== premier ||
      original.lastIndexOf(fin) !== dernier) throw new Error("Marqueurs invalides dans " + chemin);
  const marge = original.slice(original.lastIndexOf("\n", premier) + 1, premier);
  const resultat = original.slice(0, premier + debut.length) + nl +
    (bloc ? bloc.replaceAll("\n", nl) + nl : "") + marge + original.slice(dernier);
  if (resultat !== original) await writeFile(fichier, resultat);
}

const lireDonnees = async nom => JSON.parse(await readFile(new URL("donnees/" + nom + ".json", racine), "utf8"));

function profilHtml({ id, prenom, nom, fonction, presentation, competences, technologies, photographie, linkedin }) {
  const nomComplet = echapper(prenom + " " + nom);
  const photo = photographie?.trim();
  const profil = linkedin?.trim();
  const portrait = photo
    ? '<img class="about-portrait" src="' + echapper(lienRessource(photo)) + '" alt="Portrait de ' + nomComplet + '" width="88" height="96">'
    : '<span class="about-portrait" aria-hidden="true">' + echapper(prenom[0] + nom[0]) + '</span>';
  return [
    '          <article class="about-profile" id="' + echapper(id) + '">',
    '            <header>',
    '              ' + portrait,
    '              <div>',
    '                <h3>' + nomComplet + '</h3>',
    '                <p class="about-role">' + echapper(fonction) + '</p>',
    '              </div>',
    '            </header>',
    ...presentation.map(texte => '            <p>' + echapper(texte) + '</p>'),
    '            <ul class="about-skills" role="list" aria-label="Domaines de compétences">',
    ...competences.map(texte => '              <li>' + echapper(texte) + '</li>'),
    '            </ul>',
    '            <p class="about-tools">' + echapper(technologies.join(" · ")) + '</p>',
    profil?.startsWith("https://") && '            <p><a class="text-link" href="' + echapper(profil) + '">Profil LinkedIn de ' + nomComplet + '</a></p>',
    '          </article>'
  ].filter(Boolean).join("\n");
}

if (process.argv.includes("--equipe")) {
  const equipe = await lireDonnees("equipe");
  await remplacerBloc("a-propos/index.html", "profils générés", equipe.map(profilHtml).join("\n"));
  process.exit(0);
}

const fiches = validerMissions(await lireDonnees("missions"));
const libellesContact = {
  courriel: "Écrire au cabinet", telephone: "Appeler le cabinet",
  linkedin: "Contacter le cabinet sur LinkedIn", rendezVous: "Prendre rendez-vous"
};
const liens = Object.entries(canauxContact).filter(([, href]) => href).map(([canal, href]) =>
  '          <a class="button secondary" href="' + echapper(href) + '">' + libellesContact[canal] + '</a>');

const questionnaire = validerQuestions(await lireDonnees("questions"), fiches);
validerProjet(await lireDonnees("projet"), fiches);
const demonstrations = await lireDonnees("demonstrations");
for (const fiche of fiches) {
  if (fiche.demonstration && !Object.hasOwn(demonstrations, fiche.demonstration)) {
    throw new Error("Données de démonstration manquantes : " + fiche.demonstration);
  }
}
const fichesParId = new Map(fiches.map(fiche => [fiche.id, fiche]));
await remplacerBloc("missions/index.html", "catalogue généré", fiches.map(fiche => ficheHtml(fiche, fichesParId)).join("\n"));
if (!process.argv.includes("--missions")) {
  await remplacerBloc("index.html", "thèmes de l’accueil générés", questionnaire.themes.map(themeAccueil).join("\n"));
  await remplacerBloc("evaluer-vos-besoins/index.html", "contact généré", liens.length ?
    ['        <div class="actions">', ...liens, "        </div>"].join("\n") : "");
}
