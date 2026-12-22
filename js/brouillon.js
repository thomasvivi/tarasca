const cleSession = "tarasca.evaluation.v1";
let stockage;
let etat = {};

try {
  stockage = window.sessionStorage;
  const sauvegarde = JSON.parse(stockage.getItem(cleSession) ?? "{}");
  if (sauvegarde && typeof sauvegarde === "object" && !Array.isArray(sauvegarde)) etat = sauvegarde;
} catch {
  // Le parcours reste utilisable dans la mémoire de la page.
}

function stockageIndisponible() {
  stockage = undefined;
  const note = document.querySelector("#information-brouillon");
  if (note) {
    note.textContent = "Le stockage de session est indisponible. Vos réponses restent dans cette page et seront perdues si vous la quittez ou la rechargez.";
    note.closest("details").open = true;
  }
}

export function lireBrouillon(partie) {
  return etat[partie];
}

export function conserverBrouillon(partie, valeur) {
  etat[partie] = valeur;
  persister();
}

function persister() {
  if (!stockage) {
    stockageIndisponible();
    return;
  }
  try {
    if (Object.keys(etat).length) stockage.setItem(cleSession, JSON.stringify(etat));
    else stockage.removeItem(cleSession);
  } catch {
    stockageIndisponible();
  }
}

export function effacerBrouillon(partie) {
  if (partie) delete etat[partie];
  else etat = {};
  persister();
}

window.addEventListener("pageshow", evenement => {
  // Le cache de navigation peut réafficher un état effacé depuis une autre entrée de l’historique.
  if (evenement.persisted) location.reload();
});
