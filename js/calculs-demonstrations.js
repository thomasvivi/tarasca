export function classerClient(exemples, [, achats, jours]) {
  const frequences = exemples.map(([, frequence]) => frequence);
  const recences = exemples.map(([, , delai]) => delai);
  const etendueAchats = Math.max(...frequences) - Math.min(...frequences) || 1;
  const etendueJours = Math.max(...recences) - Math.min(...recences) || 1;
  function distance([, frequence, delai]) {
    return ((frequence - achats) / etendueAchats) ** 2 + ((delai - jours) / etendueJours) ** 2;
  }
  const voisins = [...exemples].sort((a, b) => distance(a) - distance(b)).slice(0, 3);
  const profils = voisins.map(([, , , profil]) => profil);
  return { profil: profils.find((profil, i) => profils.indexOf(profil) < i) ?? null, voisins };
}

function dateEstimee(echeance, retard) {
  const date = new Date(echeance + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + retard);
  return date.toISOString().slice(0, 10);
}

export function projeterPaiements(factures) {
  const sommes = new Map();
  function ajouter(date, colonne, montant) {
    const mois = date.slice(0, 7);
    if (!sommes.has(mois)) sommes.set(mois, { echeances: 0, estimation: 0 });
    sommes.get(mois)[colonne] += montant;
  }
  const projections = factures.map(([client, montant, echeance, retard]) => {
    const estimation = dateEstimee(echeance, retard);
    ajouter(echeance, "echeances", montant);
    ajouter(estimation, "estimation", montant);
    return { client, montant, echeance, retard, estimation };
  });
  return { projections, mois: [...sommes].sort(([a], [b]) => a.localeCompare(b)) };
}
