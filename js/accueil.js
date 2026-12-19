const rapport = document.querySelector("#rapport");
const options = document.querySelector("#rapport-options");
const provisoire = document.querySelector("#provisoire");
const complet = document.querySelector("#complet");

function actualiserRapport() {
  const manque = options.querySelector(":checked").value === "absent";
  rapport.dataset.incomplet = String(manque);
  document.querySelector("#fichier-c").textContent = manque ? "Fichier absent" : "0 vente";
  document.querySelector("#nombre-fichiers").textContent = manque ? "2 sur 3" : "3 sur 3";
  provisoire.querySelector("strong").textContent = manque ? "20 ventes" : "Si un fichier manque";
  complet.querySelector("strong").textContent = manque ? "Si les 3 fichiers sont reçus" : "20 ventes";
  provisoire.classList.toggle("is-current", manque);
  complet.classList.toggle("is-current", !manque);
  provisoire.setAttribute("aria-current", String(manque));
  complet.setAttribute("aria-current", String(!manque));
  document.querySelector("#action-rapport").textContent = manque
    ? "2 fichiers reçus sur 3. Relancer l’agence C ou diffuser un total provisoire de 20 ventes."
    : "3 fichiers reçus sur 3. Le rapport complet de 20 ventes peut être diffusé après validation.";
}

options.addEventListener("change", actualiserRapport);
window.addEventListener("pageshow", actualiserRapport);
options.hidden = false;
actualiserRapport();
