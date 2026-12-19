const espaceSvg = "http://www.w3.org/2000/svg";
const source = new URL("../images/icones.svg", import.meta.url);

export function icone(nom, classe = "icone") {
  const svg = document.createElementNS(espaceSvg, "svg");
  svg.setAttribute("class", classe);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 24 24");
  const use = document.createElementNS(espaceSvg, "use");
  use.setAttribute("href", source.href + "#" + nom);
  svg.append(use);
  return svg;
}
