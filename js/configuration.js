export const courriel = "test@mail.com";
export const telephone = "";
export const linkedin = "";
export const rendezVous = "";
const regions = ["Occitanie", "Provence-Alpes-Côte d’Azur"];
const paysADistance = "France";
export const zoneIntervention = {
  courte: [...regions, paysADistance + " à distance"].join(" · "),
  detaillee: `Nous intervenons en ${regions.join(" et en ")}, ainsi qu’à distance dans toute la ${paysADistance}.`
};
export const premierEchange = "";
export const identiteJuridique = "";
export const hebergeur = "";
export const liensSociaux = [];
