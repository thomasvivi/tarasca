import { element } from "./donnees.js";

export function bouton(libelle, action, classe = "button secondary") {
  const controle = element("button", libelle, classe);
  controle.type = "button";
  controle.addEventListener("click", action);
  return controle;
}

export function champ(id, libelle, valeur, action, { multilignes = true, exemple = "" } = {}) {
  const groupe = element("div", undefined, "field");
  const etiquette = element("label", libelle);
  etiquette.htmlFor = id;
  const zone = element(multilignes ? "textarea" : "input");
  zone.id = id;
  zone.value = valeur ?? "";
  if (exemple) zone.placeholder = exemple;
  zone.addEventListener("input", () => action(zone.value));
  groupe.append(etiquette, zone);
  return groupe;
}
