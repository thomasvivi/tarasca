import { courriel, premierEchange, telephone, zoneIntervention } from "./configuration.js";
import { canauxContact, contactDisponible, lienCourriel } from "./contact.js";

const canalDisponible = canal => canal ? Boolean(canauxContact[canal]) : contactDisponible;
for (const lien of document.querySelectorAll("[data-contact-link]")) lien.hidden = !canalDisponible(lien.dataset.contactLink);
for (const lien of document.querySelectorAll("[data-canal-contact]")) {
  const canal = lien.dataset.canalContact;
  const objet = lien.dataset.objetContact;
  const href = objet ? lienCourriel(objet) : canauxContact[canal];
  if (!href) continue;
  lien.href = href;
  const valeur = lien.querySelector("[data-coordonnees]");
  if (valeur) valeur.textContent = canal === "courriel" ? courriel.trim() : telephone.trim();
  lien.hidden = false;
}
for (const noeud of document.querySelectorAll("[data-zone-intervention]")) {
  const format = noeud.dataset.zoneIntervention || "courte";
  const texte = zoneIntervention[format]?.trim();
  if (!texte) continue;
  noeud.textContent = format === "courte" ? " " + texte : texte;
  noeud.hidden = false;
}
const premierContact = document.querySelector("[data-premier-echange]");
if (premierContact && contactDisponible && premierEchange.trim()) {
  premierContact.textContent = premierEchange.trim();
  premierContact.parentElement.hidden = false;
}
for (const lien of document.querySelectorAll("[data-contact-fallback]")) lien.hidden = canalDisponible(lien.dataset.contactFallback);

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
