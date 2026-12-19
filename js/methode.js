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
