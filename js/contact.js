import { courriel, linkedin, rendezVous, telephone } from "./configuration.js";

function urlPublique(valeur) {
  try {
    const url = new URL(valeur);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

const adresse = courriel.trim();
const numero = telephone.trim().replace(/[\s().-]/g, "");

export const canauxContact = {
  courriel: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse) ? "mailto:" + encodeURIComponent(adresse).replace("%40", "@") : null,
  telephone: /^\+?\d{6,15}$/.test(numero) ? "tel:" + numero : null,
  linkedin: urlPublique(linkedin.trim()),
  rendezVous: urlPublique(rendezVous.trim())
};

export const contactDisponible = Object.values(canauxContact).some(Boolean);

export function lienCourriel(objet, texte = "") {
  if (!canauxContact.courriel) return null;
  const sujet = "subject=" + encodeURIComponent(objet);
  const corps = texte ? "&body=" + encodeURIComponent(texte.replace(/\r?\n/g, "\r\n")) : "";
  return canauxContact.courriel + "?" + sujet + corps;
}
