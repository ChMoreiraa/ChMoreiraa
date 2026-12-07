// O robô do K.A.I.: o mesmo mascote do portfólio, em pixel. Este arquivo guarda o desenho (a placa
// do portfólio usa daqui) e desenharRobo(), que monta o robô em pé, com os dois braços, para os
// painéis do HUD: ele respira, pisca, sorri e, se pedirem, acena.

// Cabeça branca arredondada, visor preto, orelhas com anel de luz lilás, antena com bolinha,
// corpo de ovo com o núcleo no peito. Os olhos e os braços são desenhados à parte.
export const CORPO = [
  "...........ll...........",
  "..........lLLl..........",
  "...........DD...........",
  "......KKKKKKKKKKKK......",
  "....KKWWCCCCCCCCCcKK....",
  "...KWWCCCCCCCCCCCCcsK...",
  "..KWCKKKKKKKKKKKKKKcsK..",
  "EEKCCKVvvVVVVVVVVVKcsKEE",
  "LEKCCKvVVVVVVVVVVVKcsKEL",
  "LEKCCKVVVVVVVVVVVVKcsKEL",
  "LEKCCKVVVVVVVVVVVVKcsKEL",
  "EEKCCKVVVVVVVVVVVVKcsKEE",
  "..KCCKKKKKKKKKKKKKKcsK..",
  "..KcCCCCCCCCCCCCCCCcsK..",
  "...KscccccccccccccsK....",
  "....KKKKKKKKKKKKKKKK....",
  "..........KDDK..........",
  ".......KKKKKKKKKK.......",
  ".....KKWCCCCCCCcsKK.....",
  "....KWCCCCCLLCCCCcsK....",
  "...KWCCCCCLggLCCCCcsK...",
  "...KWCCCCCLggLCCCCcsK...",
  "....KCCCCCCLLCCCCcsK....",
  "....KCCCCCCCCCCCCcsK....",
  "....KcCCCCCCCCCCCcsK....",
  ".....KccCCCCCCCccsK.....",
  "......KsccccccccsK......",
  ".......KKKKKKKKKK.......",
];
// braço que segura o cabo da placa (lado direito); o cabo passa pelo meio da mão, na coluna 23
export const BRACO_PLACA = {
  col: 19,
  lin: 11,
  desenho: [
    "...KKK.",
    "..KWCCK",
    "..KCCcK",
    "..KCccK",
    "...KKK.",
    "..KCcK.",
    "..KCcK.",
    ".KCcK..",
    "KDDK...",
  ],
};
// braço livre (lado esquerdo), parado para baixo; gira no ombro para acenar
export const BRACO_ACENO = {
  col: 0,
  lin: 18,
  desenho: [
    "...KK",
    "..KDK",
    ".KCCK",
    ".KCcK",
    ".KCcK",
    "KCCCK",
    "KWCcK",
    "KCccK",
    ".KKK.",
  ],
};
// o mesmo braço espelhado, para o lado direito quando ele não segura nada
export const BRACO_DIREITO = { col: 19, lin: 18, desenho: BRACO_ACENO.desenho.map((l) => [...l].reverse().join("")) };

// olhos no visor: normal (cápsula), olhando para cima (um pixel acima) e feliz (^ ^)
export const OLHOS = {
  normal: [[8, 8, "l"], [9, 8, "L"], [8, 9, "L"], [9, 9, "L"], [8, 10, "L"], [9, 10, "L"], [14, 8, "l"], [15, 8, "L"], [14, 9, "L"], [15, 9, "L"], [14, 10, "L"], [15, 10, "L"]],
  feliz: [[8, 8, "L"], [9, 8, "L"], [7, 9, "L"], [10, 9, "L"], [7, 10, "L"], [10, 10, "L"], [14, 8, "L"], [15, 8, "L"], [13, 9, "L"], [16, 9, "L"], [13, 10, "L"], [16, 10, "L"]],
};
OLHOS.cima = OLHOS.normal.map(([x, y, c]) => [x + 1, y - 1, c]);

export const COR = {
  K: "#0d0b14", W: "#ffffff", C: "#ECE9F4", c: "#c9c4d8", s: "#9f98b5", V: "#07060C", v: "#2c2742",
  E: "#1B1926", D: "#2a2738", L: "#C9BBFF", l: "#F4F0FF", g: "#8f7ff0",
};

const LARGURA = CORPO[0].length, ALTURA = CORPO.length;

function pixels(desenho, px, col = 0, lin = 0, grupos = {}) {
  const saida = { base: [] };
  desenho.forEach((linha, y) => {
    for (let x = 0; x < linha.length; ) {
      const ch = linha[x];
      if (ch === ".") { x++; continue; }
      let n = 1;
      while (linha[x + n] === ch) n++;
      (saida[grupos[ch] ?? "base"] ??= []).push(`<rect x="${(col + x) * px}" y="${(lin + y) * px}" width="${n * px}" height="${px}" fill="${COR[ch]}"/>`);
      x += n;
    }
  });
  for (const k of Object.keys(saida)) saida[k] = saida[k].join("");
  return saida;
}
const pontos = (lista, px) => lista.map(([x, y, c]) => `<rect x="${x * px}" y="${y * px}" width="${px}" height="${px}" fill="${COR[c]}"/>`).join("");

/**
 * Robô em pé, com o canto superior esquerdo em (x, y). Cada SVG tem um robô só, então as classes
 * (rb-*) e os filtros não colidem. Devolve { svg, css, largura, altura }.
 *   px     tamanho do pixel
 *   aceno  acena com a mão esquerda no meio do ciclo
 *   ciclo  duração do roteiro (pisca, olha para cima, sorri)
 *   braco  ângulo fixo do braço esquerdo (90 = erguido, apontando para a esquerda), no lugar do aceno
 *   naMao  ferramenta na mão esquerda: retângulos [x, y, largura, altura, cor] em pixels do robô,
 *          desenhados com o braço para baixo (eles giram junto com o braço)
 * naPosicao(x, y) converte um ponto da mão (em pixels do robô) para as coordenadas do painel.
 */
export function desenharRobo({ px = 5, x = 0, y = 0, aceno = false, ciclo = 8, braco = null, naMao = [] } = {}) {
  const pct = (t) => `${+((t / ciclo) * 100).toFixed(2)}%`;
  const quadros = (paradas) => paradas.map(([t, r]) => `${pct(t)}{${r}}`).join("");
  const corpo = pixels(CORPO, px, 0, 0, { L: "luz", l: "luz", g: "miolo", v: "reflexo" });
  const esq = pixels(BRACO_ACENO.desenho, px, BRACO_ACENO.col, BRACO_ACENO.lin).base;
  const dir = pixels(BRACO_DIREITO.desenho, px, BRACO_DIREITO.col, BRACO_DIREITO.lin).base;
  const ombro = `${(BRACO_ACENO.col + 3.5) * px}px ${(BRACO_ACENO.lin + 1.5) * px}px`;
  const olhos = `${11.5 * px}px ${9 * px}px`;
  const t0 = ciclo * 0.475, t1 = ciclo * 0.7625; // janela do sorriso (e do aceno)
  const css = `
@keyframes rbRespira{0%,100%{transform:translateY(0)}50%{transform:translateY(-${r2(px / 2)}px)}}
.rb-respira{animation:rbRespira 1.7s ease-in-out infinite}
@keyframes rbLuz{from{opacity:.6}to{opacity:1}}
.rb-luz{animation:rbLuz .9s ease-in-out infinite alternate}
@keyframes rbMiolo{from{opacity:.35}to{opacity:.95}}
.rb-miolo{animation:rbMiolo .9s ease-in-out infinite alternate}
@keyframes rbReflexo{0%,70%{opacity:.5}85%{opacity:1}100%{opacity:.5}}
.rb-reflexo{animation:rbReflexo 2.6s infinite}
@keyframes rbOlho{${quadros([[0, "opacity:1;transform:scaleY(1)"], [ciclo * 0.2125, "opacity:1;transform:scaleY(1)"], [ciclo * 0.225, "opacity:1;transform:scaleY(.15)"], [ciclo * 0.2375, "opacity:1;transform:scaleY(1)"], [ciclo * 0.3, "opacity:1;transform:scaleY(1)"], [ciclo * 0.3013, "opacity:0;transform:scaleY(1)"], [t1, "opacity:0;transform:scaleY(1)"], [t1 + 0.01, "opacity:1;transform:scaleY(1)"], [ciclo * 0.8875, "opacity:1;transform:scaleY(1)"], [ciclo * 0.9, "opacity:1;transform:scaleY(.15)"], [ciclo * 0.9125, "opacity:1;transform:scaleY(1)"], [ciclo, "opacity:1;transform:scaleY(1)"]])}}
.rb-olho{animation:rbOlho ${ciclo}s infinite;transform-origin:${olhos}}
@keyframes rbCima{${quadros([[0, "opacity:0"], [ciclo * 0.3, "opacity:0"], [ciclo * 0.3013, "opacity:1"], [t0, "opacity:1"], [t0 + 0.01, "opacity:0"], [ciclo, "opacity:0"]])}}
.rb-cima{animation:rbCima ${ciclo}s infinite}
@keyframes rbFeliz{${quadros([[0, "opacity:0"], [t0, "opacity:0"], [t0 + 0.01, "opacity:1"], [t1, "opacity:1"], [t1 + 0.01, "opacity:0"], [ciclo, "opacity:0"]])}}
.rb-feliz{animation:rbFeliz ${ciclo}s infinite}
@keyframes rbAceno{${quadros([[0, "transform:rotate(0deg)"], [t0, "transform:rotate(0deg)"], [t0 + 0.4, "transform:rotate(150deg)"], [t0 + 0.7, "transform:rotate(122deg)"], [t0 + 1, "transform:rotate(160deg)"], [t0 + 1.3, "transform:rotate(122deg)"], [t0 + 1.6, "transform:rotate(160deg)"], [t0 + 1.85, "transform:rotate(145deg)"], [t1 + 0.1, "transform:rotate(0deg)"], [ciclo, "transform:rotate(0deg)"]])}}
.rb-aceno{animation:rbAceno ${ciclo}s ease-in-out infinite;transform-origin:${ombro}}
@media (prefers-reduced-motion:reduce){.rb-cima,.rb-feliz{opacity:0}}`;
  const defs = `<filter id="rbBrilho" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${r2(px * 0.37)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="rbBrilhoFino" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${r2(px * 0.17)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  const piv = [(BRACO_ACENO.col + 3.5) * px, (BRACO_ACENO.lin + 1.5) * px];
  const ferramenta = naMao.map(([fx, fy, fw, fh, cor]) => `<rect x="${r2(fx * px)}" y="${r2(fy * px)}" width="${r2(fw * px)}" height="${r2(fh * px)}" fill="${cor}"/>`).join("");
  const bracoEsq = braco != null
    ? `<g transform="rotate(${braco} ${piv[0]} ${piv[1]})">${ferramenta}${esq}</g>`
    : `<g${aceno ? ` class="rb-aceno"` : ""}>${esq}</g>`;
  const naPosicao = (cx, cy) => {
    const a = ((braco ?? 0) * Math.PI) / 180, dx = cx * px - piv[0], dy = cy * px - piv[1];
    return [r2(x + piv[0] + dx * Math.cos(a) - dy * Math.sin(a)), r2(y + piv[1] + dx * Math.sin(a) + dy * Math.cos(a))];
  };
  const svg = `<defs>${defs}</defs>
<g transform="translate(${x} ${y})" shape-rendering="crispEdges"><g class="rb-respira">
${bracoEsq}${dir}
${corpo.base}<g class="rb-reflexo">${corpo.reflexo}</g><g class="rb-miolo" filter="url(#rbBrilho)">${corpo.miolo}</g><g class="rb-luz" filter="url(#rbBrilho)">${corpo.luz}</g>
<g filter="url(#rbBrilhoFino)"><g class="rb-olho">${pontos(OLHOS.normal, px)}</g><g class="rb-cima" style="opacity:0">${pontos(OLHOS.cima, px)}</g><g class="rb-feliz" style="opacity:0">${pontos(OLHOS.feliz, px)}</g></g>
</g></g>`;
  return { svg, css, x, y, largura: LARGURA * px, altura: ALTURA * px, naPosicao };
}

function r2(n) { return Math.round(n * 100) / 100; }
