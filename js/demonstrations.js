import { element } from "./donnees.js";
import { classerClient, projeterPaiements } from "./calculs-demonstrations.js";

const nombres = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const dates = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "UTC" });
const moisEnClair = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const formatDate = iso => dates.format(new Date(iso + "T00:00:00Z"));
let donnees;

function listeResultats(paires) {
  const liste = element("dl", undefined, "demo-resultats");
  for (const [titre, texte] of paires) {
    const bloc = element("div");
    bloc.append(element("dt", titre), element("dd", texte));
    liste.append(bloc);
  }
  return liste;
}

function table(titre, colonnes, lignes) {
  const tableau = element("table");
  const thead = tableau.createTHead();
  const enTete = thead.insertRow();
  for (const nom of colonnes) {
    const cellule = element("th", nom);
    cellule.scope = "col";
    enTete.append(cellule);
  }
  const tbody = tableau.createTBody();
  for (const ligne of lignes) {
    const tr = tbody.insertRow();
    const premiere = element("th", ligne[0]);
    premiere.scope = "row";
    tr.append(premiere);
    for (const valeur of ligne.slice(1)) tr.insertCell().textContent = valeur;
  }
  tableau.createCaption().textContent = titre;
  const zone = element("div", undefined, "demo-table");
  zone.tabIndex = 0;
  zone.setAttribute("role", "region");
  zone.setAttribute("aria-label", titre);
  zone.append(tableau);
  return zone;
}

function champ(libelle, entree) {
  const label = element("label", undefined, "demo-champ");
  label.append(element("span", libelle), entree);
  return label;
}

function choix(libelle, options, controles) {
  const select = element("select");
  for (const [id, texte] of options) {
    const option = element("option", texte);
    option.value = id;
    select.append(option);
  }
  controles.append(champ(libelle, select));
  return select;
}

function nombre(libelle, initial, max, pas, controles) {
  const entree = element("input");
  entree.type = "number";
  entree.min = "0";
  entree.max = max;
  entree.step = pas;
  entree.defaultValue = initial;
  controles.append(champ(libelle, entree));
  return () => Number.isFinite(entree.valueAsNumber) ? Math.min(max, Math.max(0, entree.valueAsNumber)) : null;
}

function caseACocher(libelle, initial, controles) {
  const entree = element("input");
  entree.type = "checkbox";
  entree.defaultChecked = initial;
  const label = element("label", undefined, "option");
  label.append(entree, element("span", libelle));
  controles.append(label);
  return entree;
}

function jauges(valeurs) {
  const maximum = Math.max(...valeurs.map(([, valeur]) => valeur), 1);
  const liste = element("ul", undefined, "demo-jauges");
  for (const [titre, valeur, libelle] of valeurs) {
    const item = element("li");
    const ligne = element("div");
    ligne.append(element("span", titre), element("strong", libelle));
    const barre = element("div", undefined, "demo-jauge");
    barre.setAttribute("aria-hidden", "true");
    const niveau = element("span");
    niveau.style.inlineSize = (valeur / maximum) * 100 + "%";
    barre.append(niveau);
    item.append(ligne, barre);
    liste.append(item);
  }
  return liste;
}

function lireScenario({ scenarios }, controles, libelle = "Situation") {
  const option = choix(libelle, scenarios.map(([label], index) => [index, label]), controles);
  return () => [listeResultats(scenarios[option.selectedIndex][1])];
}

const rendus = {
  connaissances: lireScenario,
  donnees: lireScenario,
  formation: (data, controles) => lireScenario(data, controles, "Métier ou responsabilité"),
  prospects(data, controles) {
    const enrichir = caseACocher("Simuler la recherche d’informations", false, controles);
    const decision = choix("Votre décision", [["", "Aucune décision"], ...data.decisions.map(label => [label, label])], controles);
    return () => [
      listeResultats(enrichir.checked ? data.enrichie : data.initiale),
      ...(decision.value ? [element("p", "Décision sélectionnée : " + decision.value + ".")] : [])
    ];
  },
  paiements(data, controles) {
    const option = choix("Projection mise en avant", [["echeances", "Échéances contractuelles"], ["estimation", "Dates estimées"]], controles);
    const { projections, mois } = projeterPaiements(data.factures);
    return () => [
      jauges(mois.map(([periode, totaux]) => [
        moisEnClair.format(new Date(periode + "-01T00:00:00Z")), totaux[option.value], euros.format(totaux[option.value])
      ])),
      listeResultats(mois.map(([periode, totaux]) => [
        moisEnClair.format(new Date(periode + "-01T00:00:00Z")),
        "Contractuel : " + euros.format(totaux.echeances) + " · Estimé : " + euros.format(totaux.estimation)
      ])),
      table("Factures de la simulation", ["Client", "Montant", "Échéance", "Retard habituel", "Date estimée"],
        projections.map(({ client, montant, echeance, retard, estimation }) =>
          [client, euros.format(montant), formatDate(echeance), retard + " j", formatDate(estimation)]))
    ];
  },
  rapport(data, controles) {
    const scenario = choix("Situation de la journée", data.scenarios.map(({ libelle }, i) => [i, libelle]), controles);
    const seuil = nombre("Seuil d’alerte pour les relances en retard", data.seuil, 500, 1, controles);
    return () => {
      const { valeurs, statut } = data.scenarios[scenario.selectedIndex];
      const seuilActuel = seuil() ?? data.seuil;
      return [
        element("p", statut),
        listeResultats(data.indicateurs.map(([id, label]) => {
          const valeur = valeurs[id];
          return [label, typeof valeur === "number" ? (id === "ca" ? euros : nombres).format(valeur) : valeur ?? "Donnée absente"];
        })),
        element("p", valeurs.relances > seuilActuel ? "Alerte : relances en retard au-delà du seuil de " + seuilActuel + "."
          : "Le seuil de relances n’est pas dépassé.")
      ];
    };
  },
  segments(data, controles) {
    const option = choix("Client à classer", data.clients.map(([nom], i) => [i, nom]), controles);
    return () => {
      const client = data.clients[option.selectedIndex];
      const [, achats, jours] = client;
      const { profil, voisins } = classerClient(data.exemples, client);
      return [
        listeResultats([
          ["Achats sur douze mois", nombres.format(achats)],
          ["Jours depuis le dernier achat", nombres.format(jours)],
          ["Profil proposé", profil ?? "À vérifier avec l’équipe : aucun profil majoritaire."]
        ]),
        element("p", "Les trois exemples utilisés pour cette prédiction :"),
        listeResultats(voisins.map(([nom, frequence, delai, etiquette]) => [
          nom + " · " + etiquette, nombres.format(frequence) + " achats, dernier achat il y a " + nombres.format(delai) + " jours."
        ]))
      ];
    };
  },
  fiabilite(data, controles) {
    const evenement = choix("Situation à simuler", data.scenarios.map(([libelle], i) => [i, libelle]), controles);
    const protections = new Map(data.protections.map(([id, libelle, initial]) => [id, caseACocher(libelle, initial, controles)]));
    return () => {
      const [, prerequis, couvert, absent] = data.scenarios[evenement.selectedIndex];
      const manquants = prerequis.filter(id => !protections.get(id).checked);
      const paires = [["Conséquence dans la simulation", manquants.length ? absent : couvert]];
      if (manquants.length) paires.push(["À vérifier", data.protections.filter(([id]) => manquants.includes(id)).map(([, nom]) => nom).join(" · ")]);
      return [listeResultats(paires)];
    };
  }
};

export async function ouvrirDemonstration(zone) {
  const id = zone.dataset.demonstration;
  if (zone.dataset.etat || !Object.hasOwn(rendus, id)) return;
  zone.dataset.etat = "chargement";
  try {
    donnees ??= fetch(new URL("../donnees/demonstrations.json", import.meta.url)).then(reponse => {
      if (!reponse.ok) throw new Error("Données de démonstration indisponibles");
      return reponse.json();
    });
    const data = (await donnees)[id];
    const controles = element("fieldset", undefined, "demo-controles");
    controles.append(element("legend", "Réglages de la simulation", "sr-only"));
    const afficher = rendus[id](data, controles);
    const rendu = element("div", undefined, "demo-rendu");
    rendu.setAttribute("aria-live", "polite");
    const actualiser = () => rendu.replaceChildren(...afficher());
    const formulaire = element("form");
    formulaire.append(controles, rendu);
    if (id !== "formation") {
      const reset = element("button", "Réinitialiser la simulation", "button secondary");
      reset.type = "reset";
      formulaire.append(reset);
      formulaire.addEventListener("reset", () => requestAnimationFrame(actualiser));
    }
    formulaire.addEventListener("input", actualiser);
    formulaire.addEventListener("submit", evenement => evenement.preventDefault());
    zone.append(element("h3", data.titre), element("p", data.note, "demo-note"), formulaire);
    actualiser();
    zone.hidden = false;
    zone.dataset.etat = "pret";
  } catch {
    donnees = undefined;
    delete zone.dataset.etat;
  }
}
