import { courriel, premierEchangeGratuit } from "./configuration.js";

const adresse = courriel.trim();
const lien = document.querySelector("[data-adresse-contact]");
if (adresse && lien) {
  lien.href = "mailto:" + encodeURIComponent(adresse).replace("%40", "@");
  document.querySelector("[data-courriel-contact]").textContent = adresse;
  document.querySelector("[data-contact-disponible]").hidden = false;
  document.querySelector("[data-contact-indisponible]").hidden = true;
  document.querySelector("[data-premier-echange]").hidden = !premierEchangeGratuit;
}
