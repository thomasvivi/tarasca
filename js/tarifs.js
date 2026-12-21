import { element, lireJSON } from "./donnees.js";

const nombres = new Intl.NumberFormat("fr-FR");
let chargement;

export function chargerTarifs() {
  return chargement ??= lireJSON("tarifs").catch(() => {
    chargement = undefined;
    return null;
  });
}

function euros(montant) {
  return nombres.format(montant) + "\u00a0€\u00a0HT";
}

function libelleDepart(tarif) {
  if (!Number.isFinite(tarif?.montant)) return "Sur devis";
  return "À partir de " + euros(tarif.montant) + (tarif.unite === "jour" ? " / jour" : "");
}

function tarifFiche(tarifs, id) {
  const depart = tarifs.fiches?.[id]?.depart;
  return typeof depart === "string" ? tarifs.references?.[depart] : depart;
}

export function departFiche(tarifs, id) {
  const tarif = tarifFiche(tarifs, id);
  const individuel = tarifs.fiches?.[id]?.depart === "formation-individuelle" && Number.isFinite(tarif?.montant);
  return libelleDepart(tarif) + (individuel ? " en individuel" : "");
}

export function repereReference(tarif, avecLibelle = true) {
  const ligne = element("span", undefined, "tarif-ligne");
  if (avecLibelle && tarif.libelle) ligne.append(tarif.libelle + " · ");
  ligne.append(element("strong", libelleDepart(tarif)));
  if (tarif.precision) ligne.append(" · " + tarif.precision);
  return ligne;
}

export function repereExemple(tarifs, id, { accueil = false, afficherPerimetreDepart = !accueil } = {}) {
  const exemple = tarifs.fiches?.[id]?.exemple;
  const perimetreDepart = tarifs.fiches?.[id]?.perimetreDepart;
  const montant = tarifFiche(tarifs, id)?.montant;
  const budgetChiffre = Number.isFinite(montant) && Number.isFinite(exemple?.budget);
  const repere = element("div", undefined, "tarif-repere");
  if (accueil) repere.append(element("p", departFiche(tarifs, id), "tarif-depart"));
  if (afficherPerimetreDepart && perimetreDepart) {
    const perimetre = element("p");
    if (!accueil) perimetre.append(element("strong", "Périmètre du tarif de départ"), " · ");
    perimetre.append(perimetreDepart);
    repere.append(perimetre);
  }
  if (exemple?.perimetre) repere.append(element("p", exemple.perimetre));
  if (!accueil || budgetChiffre) {
    const budget = element("p");
    const details = [budgetChiffre ? euros(exemple.budget) : "Sur devis",
      exemple?.duree ?? "Selon projet", exemple?.contexte];
    if (exemple?.participants) {
      details.push(exemple.participants + (exemple.participants === 1 ? " participant" : " participants"));
    }
    budget.append(element("strong", "Budget indicatif"), " · " + details.filter(Boolean).join(" · "));
    repere.append(budget);
  }
  return repere;
}
