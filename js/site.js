import { courriel } from "./configuration.js";

if (courriel) {
  const lien = document.querySelector("[data-contact]");
  lien.href = "mailto:" + courriel;
  lien.hidden = false;
}
