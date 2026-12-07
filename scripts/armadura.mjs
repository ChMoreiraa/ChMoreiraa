// A armadura do piloto, montada pelo K.A.I. ao longo do README: cada seção é uma estação da oficina
// que solda uma peça. Desenho original, na linguagem do próprio K.A.I. (visor escuro com dois olhos
// de luz, roxo e lilás, luzes em ciano), em vista frontal.
//
// Coordenadas da armadura: x = 0 no eixo do corpo, y de 0 (topo do capacete) a ~412 (chama das botas).
// As formas marcadas "e" são do lado esquerdo e ganham um espelho; as "c" ficam no centro.
// Tipos: p = placa, v = visor, l = linha de painel, z = luz.

const r1 = (n) => Math.round(n * 10) / 10;
const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const hex = (cx, cy, r) => "M" + Array.from({ length: 6 }, (_, i) => {
  const a = ((i * 60 + 30) * Math.PI) / 180;
  return `${r1(cx + r * Math.cos(a))} ${r1(cy + r * Math.sin(a))}`;
}).join("L") + "Z";

// ordem de montagem: a mesma das seções do README
export const ORDEM = ["bracos", "peitoral", "reator", "capacete", "pernas", "ombros"];

export const PECAS = {
  capacete: {
    nome: "Capacete", par: false, caixa: [-43, 5, 43, 82],
    formas: [
      ["p", "c", "M-30 72L-33 38Q-31 8 0 5Q31 8 33 38L30 72Q16 82 0 82Q-16 82 -30 72Z"],
      ["p", "e", "M-31 30L-43 12L-27 21Z"],
      ["v", "c", "M-25 33H25Q29 33 29 38V44Q29 51 22 51H-22Q-29 51 -29 44V38Q-29 33 -25 33Z"],
      ["z", "e", "M-17 38.5h9v7h-9Z"],
      ["l", "c", "M0 6V31M-13 66H13M-8 72H8"],
      ["l", "e", "M-31 58L-19 62"],
    ],
  },
  ombros: {
    nome: "Ombreiras", par: true, caixa: [-90, 65, -46, 129],
    formas: [
      ["p", "e", "M-48 94Q-74 84 -88 104Q-90 122 -74 128L-56 118Q-50 104 -48 94Z"],
      ["l", "e", "M-84 112Q-70 103 -55 108M-78 90L-86 72"],
      ["z", "e", circ(-86, 69, 3.2)],
    ],
  },
  peitoral: {
    nome: "Peitoral", par: false, caixa: [-58, 80, 58, 225],
    formas: [
      ["p", "c", "M-12 80H12V94H-12Z"],
      ["p", "c", "M-50 92H50L58 122L46 186L30 208H-30L-46 186L-58 122Z"],
      ["p", "c", "M-36 211H36L38 225H-38Z"],
      ["l", "c", "M-40 100L-24 150H24L40 100M-27 162H27M-29 176H29M-27 190H27M0 150V208M-12 218H12"],
    ],
  },
  reator: {
    nome: "Reator", par: false, caixa: [-20, 104, 20, 144],
    formas: [
      ["p", "c", hex(0, 124, 15)],
      ["l", "c", circ(0, 124, 19)],
      ["z", "c", hex(0, 124, 7.5)],
    ],
  },
  bracos: {
    nome: "Braços", par: true, caixa: [-101, 123, -69, 293],
    formas: [
      ["p", "e", "M-70 126L-86 124L-92 188L-76 192Z"],
      ["p", "e", circ(-84, 195, 5)],
      ["p", "e", "M-76 200L-94 198L-100 262L-80 266Z"],
      ["p", "e", "M-99 268H-80V284Q-81 292 -90 292Q-99 292 -100 284Z"],
      ["l", "e", "M-95 220L-78 222M-96 236L-79 238M-89 132L-74 134"],
      ["z", "e", "M-93 250h9v4h-9Z"],
    ],
  },
  pernas: {
    nome: "Pernas", par: true, caixa: [-42, 225, -1, 412],
    formas: [
      ["p", "e", "M-34 226H-6L-8 300H-30Z"],
      ["p", "e", circ(-19, 308, 8.5)],
      ["p", "e", "M-32 318H-6L-8 378H-30Z"],
      ["p", "e", "M-36 380H-4L-2 400H-41Z"],
      ["l", "e", "M-28 334H-10M-27 350H-11M-30 240H-10"],
      ["z", "e", circ(-19, 308, 3)],
      ["z", "e", "M-31 403H-11L-15 411H-27Z", "fogo"],
    ],
  },
};

export const CSS_ARMADURA = `
.ar-traca{stroke-dasharray:100;animation:arTraca 1.6s ease-out both}
.ar-traca.ar-brilha{animation:arTraca 1.6s ease-out both,arBrilha 1.6s ease-in-out 1.6s infinite}
.ar-solda{animation:arSolda .9s ease-out both}
.ar-luz{animation:arSolda .9s ease-out both,arLuz 2.4s ease-in-out infinite}
.ar-fogo{transform-box:fill-box;transform-origin:top;animation:arSolda .9s ease-out both,arFogo .2s steps(2) infinite}
@keyframes arTraca{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
@keyframes arSolda{from{opacity:0}to{opacity:1}}
@keyframes arBrilha{0%,100%{stroke-opacity:.5}50%{stroke-opacity:1}}
@keyframes arLuz{0%,100%{fill-opacity:.7}50%{fill-opacity:1}}
@keyframes arFogo{50%{transform:scaleY(.55)}}`;

/** Gradiente da placa e brilho das luzes; vão uma vez por SVG. */
export function defsArmadura(C, id) {
  return `<linearGradient id="${id}pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.placa1}"/><stop offset="1" stop-color="${C.placa2}"/></linearGradient>
<filter id="${id}gl" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}

/**
 * Desenha formas de uma peça num estado:
 *   pronta  placa cheia, luzes acesas (com "em" > 0, tudo aparece aos poucos a partir desse segundo)
 *   agora   o contorno se desenha em ciano e a placa "solda" (preenche) em "em" segundos
 *   falta   só o contorno tracejado, como na planta
 *   planta  o contorno se desenha (o projeto sendo traçado)
 * so = "e" desenha só um lado (vista ampliada de peça em par).
 */
function formas(C, id, peca, estado, { em = 0, so = null } = {}) {
  const fino = `vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"`;
  const atraso = (t) => (t > 0 ? ` style="animation-delay:${r1(t)}s"` : "");
  const saida = { c: [], e: [] };
  for (const [tipo, lado, d, extra] of PECAS[peca].formas) {
    let s = "";
    const cheia = tipo === "v" ? C.visor : `url(#${id}pl)`;
    if (estado === "falta") {
      if (tipo === "p" || tipo === "v") s = `<path d="${d}" fill="none" stroke="${C.fraco}" stroke-width="1" stroke-dasharray="3 3" ${fino}/>`;
    } else if (estado === "planta") {
      if (tipo !== "z") s = `<path class="ar-traca" pathLength="100" d="${d}" fill="none" stroke="${C.holo}" stroke-width="1.1" ${fino}${atraso(em)}/>`;
    } else if (estado === "agora") {
      if (tipo === "p" || tipo === "v") s = `<path class="ar-solda" d="${d}" fill="${cheia}"${atraso(em)}/><path class="ar-traca ar-brilha" pathLength="100" d="${d}" fill="none" stroke="${C.acento}" stroke-width="1.6" ${fino}/>`;
      else if (tipo === "l") s = `<path class="ar-solda" d="${d}" fill="none" stroke="${C.holo}" stroke-opacity=".6" stroke-width="1" ${fino}${atraso(em)}/>`;
      else s = `<path class="${extra === "fogo" ? "ar-fogo" : "ar-luz"}" d="${d}" fill="${C.acento}" filter="url(#${id}gl)"${atraso(em + 0.4)}/>`;
    } else {
      const anima = em > 0 ? ` class="ar-solda"${atraso(em)}` : "";
      if (tipo === "p" || tipo === "v") s = `<path${anima} d="${d}" fill="${cheia}" stroke="${C.holo}" stroke-width="1.2" ${fino}/>`;
      else if (tipo === "l") s = `<path${anima} d="${d}" fill="none" stroke="${C.holo}" stroke-opacity=".6" stroke-width="1" ${fino}/>`;
      else s = `<path class="${extra === "fogo" ? "ar-fogo" : "ar-luz"}" d="${d}" fill="${C.acento}" filter="url(#${id}gl)"${atraso(em + 0.6)}/>`;
    }
    if (s) saida[lado].push(s);
  }
  if (so === "e") return saida.e.join("");
  const e = saida.e.join("");
  return `${saida.c.join("")}${e}${e ? `<g transform="scale(-1 1)">${e}</g>` : ""}`;
}

/**
 * A armadura inteira. estados: { peca: estado }; quem não aparece fica "falta".
 * em: { peca: segundos } para o momento em que cada peça solda ou acende.
 */
export function desenharArmadura(C, id, estados = {}, em = {}) {
  // de trás para a frente: pernas e braços atrás do peitoral, reator e capacete na frente
  const camadas = ["pernas", "bracos", "peitoral", "ombros", "reator", "capacete"];
  return camadas.map((p) => formas(C, id, p, estados[p] ?? "falta", { em: em[p] ?? 0 })).join("");
}

/** Uma peça sozinha (um lado só, se for par), para a vista ampliada da bancada. */
export function desenharPeca(C, id, peca, estado, em = 0) {
  return formas(C, id, peca, estado, { em, so: PECAS[peca].par ? "e" : null });
}
