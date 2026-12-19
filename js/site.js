import { courriel, premierEchange, telephone, zoneIntervention } from "./configuration.js";
import { canauxContact, contactDisponible } from "./contact.js";

for (const lien of document.querySelectorAll("[data-contact-link]")) lien.hidden = !contactDisponible;
for (const lien of document.querySelectorAll("[data-canal-contact]")) {
  const canal = lien.dataset.canalContact;
  const href = canauxContact[canal];
  if (!href) continue;
  lien.href = href;
  const valeur = lien.querySelector("[data-coordonnees]");
  if (valeur) valeur.textContent = canal === "courriel" ? courriel.trim() : telephone.trim();
  lien.hidden = false;
}
for (const noeud of document.querySelectorAll("[data-zone-intervention]")) {
  if (zoneIntervention.trim()) noeud.textContent = " " + zoneIntervention.trim();
}
const premierContact = document.querySelector("[data-premier-echange]");
if (premierContact && premierEchange.trim()) {
  premierContact.textContent = premierEchange.trim();
  premierContact.parentElement.hidden = false;
}
for (const lien of document.querySelectorAll("[data-contact-fallback]")) lien.hidden = contactDisponible;

const menu = document.querySelector("#menu-principal");
const declencheur = document.querySelector(".menu-toggle");
const petitEcran = window.matchMedia("(max-width: 1020px)");

function fermerMenu(rendreFocus = false) {
  declencheur.setAttribute("aria-expanded", "false");
  menu.hidden = petitEcran.matches;
  if (rendreFocus) declencheur.focus();
}

function adapterMenu() {
  declencheur.hidden = !petitEcran.matches;
  fermerMenu();
}

declencheur.addEventListener("click", () => {
  if (!menu.hidden) {
    fermerMenu(true);
    return;
  }
  menu.hidden = false;
  declencheur.setAttribute("aria-expanded", "true");
  menu.querySelector("a:not([hidden])").focus();
});
menu.addEventListener("click", evenement => {
  if (petitEcran.matches && evenement.target.closest("a")) fermerMenu();
});
document.addEventListener("keydown", evenement => {
  if (evenement.key === "Escape" && petitEcran.matches && !menu.hidden) {
    evenement.preventDefault();
    fermerMenu(true);
  }
});
document.addEventListener("focusin", evenement => {
  if (petitEcran.matches && !menu.hidden && evenement.target !== declencheur &&
      !menu.contains(evenement.target)) fermerMenu();
});
petitEcran.addEventListener("change", adapterMenu);
adapterMenu();
