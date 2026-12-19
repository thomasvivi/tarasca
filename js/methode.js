const etapes = document.querySelectorAll(".method-steps button");
for (const bouton of etapes) {
  bouton.addEventListener("click", () => {
    const ouvrir = bouton.getAttribute("aria-expanded") !== "true";
    for (const etape of etapes) {
      const active = ouvrir && etape === bouton;
      etape.setAttribute("aria-expanded", String(active));
      document.getElementById(etape.getAttribute("aria-controls")).hidden = !active;
    }
  });
}

const anciennesAncres = new Set([
  "classeur", "application", "assistance", "revision", "architecture-chiffrage",
  "titre-cycles-chiffrage", "titre-architecture-chiffrage", "titre-benefices-chiffrage",
  "titre-philosophie-chiffrage"
]);
function ouvrirAncienneAncre() {
  const id = location.hash.slice(1);
  if (!anciennesAncres.has(id)) return;
  const cible = document.getElementById(id);
  if (!cible) location.replace("./cas-chiffrage/" + location.hash);
  else if (cible instanceof HTMLDetailsElement) cible.open = true;
}
window.addEventListener("hashchange", ouvrirAncienneAncre);
ouvrirAncienneAncre();
