// Os dois painéis do README que saem dos dados reais do GitHub:
//
//   reator.svg     núcleo de plasma: contribuições no centro, um anel em órbita por linguagem, energia por semana
//   terminal.svg   registro dos comandos que os visitantes mandaram ao K.A.I. pelas issues
//
// Cada um sai também em versão clara (nome-light.svg), que o README usa no tema claro do GitHub.
// Se alguém acionou "kai: protocolo festa" na última hora, os dois saem em dourado, com confete.
//
// Uso:
//   GITHUB_TOKEN=... node scripts/paineis.mjs --usuario ChMoreiraa --saida dist --log dist/comandos.json
//   node scripts/paineis.mjs --entrada dados/amostra.json --saida dist      (sem rede, para testar)
//   --agora 2026-12-05T22:00:00Z força o relógio (testes)

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { carregarUsuario, resumir, horaBrasilia } from "./dados.mjs";
import { desenharRobo } from "./robo.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1]]);
    return acc;
  }, []),
);
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(join(raiz, "perfil.config.json"), "utf8"));
const saida = args.saida ?? "dist";
const agora = args.agora ? new Date(args.agora) : new Date();

let log = { entradas: [], festaAte: null, festaPor: null };
if (args.log) {
  try { log = { ...log, ...JSON.parse(await readFile(args.log, "utf8")) }; } catch { /* primeiro uso: sem registro */ }
}
const festa = log.festaAte && new Date(log.festaAte) > agora;

const user = await carregarUsuario({ usuario: args.usuario ?? process.env.GITHUB_REPOSITORY_OWNER, entrada: args.entrada });
const d = resumir(user, config, agora);

// ---------- paleta e utilitários ----------

// fundo1/fundo2 são o grafite e o roxo do banner do topo. esfera1/2/3 = o núcleo, do miolo à borda.
const PALETAS = {
  escuro: { fundo1: "#0E0D13", fundo2: "#1E1530", borda: "#352a52", roxo: "#A78BFA", fraco: "#8d84a8", trilho: "#2b2342",
    acento: "#C9BBFF", forte: "#EDEDF0", texto: "#c3bcd6", alerta: "#ff6b85", barra: "#15131C",
    esfera1: "#1a1036", esfera2: "#4c2a9c", esfera3: "#a78bfa", plasma1: "#d9ccff", plasma2: "#8b5cf6", numero: "#ffffff" },
  claro: { fundo1: "#ffffff", fundo2: "#f1ecff", borda: "#d9cef8", roxo: "#7C3AED", fraco: "#7a7195", trilho: "#e4dcfa",
    acento: "#6d28d9", forte: "#1d1733", texto: "#4a4263", alerta: "#d6284a", barra: "#e9e2fc",
    esfera1: "#241549", esfera2: "#5b32b8", esfera3: "#a78bfa", plasma1: "#e6dcff", plasma2: "#9b6dff", numero: "#ffffff" },
  festaEscuro: { fundo1: "#120c04", fundo2: "#2a1a08", borda: "#5a3d14", roxo: "#ffc451", fraco: "#b08a4c", trilho: "#3d2910",
    acento: "#ffd98a", forte: "#fff6e4", texto: "#f1d9b0", alerta: "#ff4b3a", barra: "#1c1206",
    esfera1: "#2e1a04", esfera2: "#94590c", esfera3: "#ffc451", plasma1: "#fff1c9", plasma2: "#ff9d2e", numero: "#ffffff" },
  festaClaro: { fundo1: "#fffdf7", fundo2: "#ffeccb", borda: "#f0cf94", roxo: "#b06d12", fraco: "#94703a", trilho: "#f7e0b8",
    acento: "#a35a06", forte: "#3a2208", texto: "#5c3d14", alerta: "#d63a2a", barra: "#fbe6c2",
    esfera1: "#3a2208", esfera2: "#a8661c", esfera3: "#ffc451", plasma1: "#fff1c9", plasma2: "#ffab3d", numero: "#ffffff" },
};
let C;

const MONO = "'JetBrains Mono','Cascadia Code',Consolas,'Courier New',monospace";
const SANS = "'Segoe UI','Inter',system-ui,-apple-system,Helvetica,Arial,sans-serif";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => n.toLocaleString("pt-BR");
const r1 = (n) => Math.round(n * 10) / 10;

// Toda animação de entrada parte do estado escondido só no keyframe "from" (fill both):
// onde a animação não roda, o painel aparece completo em vez de vazio.
const CSS_BASE = `
text{font-family:${SANS}}
.m{font-family:${MONO}}
.pisca{animation:pisca 1.1s steps(1) infinite}
.surge{animation:surge .7s ease-out both}
.digita{animation:digita 1s steps(36) both}
.confete{animation:cai linear infinite}
@keyframes pisca{50%{opacity:0}}
@keyframes surge{from{opacity:0}to{opacity:1}}
@keyframes digita{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes cai{from{transform:translateY(-40px) rotate(0)}to{transform:translateY(560px) rotate(540deg)}}`;

function painel(w, h, corpo, { css = "", id, rotulo }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(rotulo)}">
<style>${CSS_BASE}${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs>
<linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.fundo1}"/><stop offset="1" stop-color="${C.fundo2}"/></linearGradient>
<clipPath id="${id}c"><rect width="${w}" height="${h}" rx="12"/></clipPath>
</defs>
<g clip-path="url(#${id}c)">
<rect width="${w}" height="${h}" fill="url(#${id}f)"/>
${corpo}
${festa ? confetes(w, id) : ""}
</g>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="12" fill="none" stroke="${C.borda}"/>
</svg>`;
}

function confetes(w, id) {
  let s = id.charCodeAt(0) * 99991;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cores = ["#ffc451", "#ff4b3a", "#fff1c9", "#ff8a3d"];
  return Array.from({ length: Math.round(w / 22) }, (_, i) =>
    `<rect class="confete" x="${r1(rnd() * w)}" y="-10" width="${r1(3 + rnd() * 4)}" height="${r1(6 + rnd() * 6)}" fill="${cores[i % 4]}" opacity=".85" style="animation-duration:${r1(3 + rnd() * 4)}s;animation-delay:${r1(-rnd() * 7)}s;transform-box:fill-box;transform-origin:center"/>`).join("");
}

// ---------- reator: núcleo de plasma ----------

function reator() {
  const W = 880, H = 340, cx = 214, cy = 170, R = 84, ACHATA = 0.3, INCLINA = -16;

  // Um anel por linguagem, do mais usado (perto do núcleo e mais grosso) ao menos usado. A metade de
  // trás fica atrás da esfera e a da frente passa por cima, o que dá a profundidade.
  const maiorPct = Math.max(...d.linguagens.map((l) => l.pct), 1);
  const aneis = d.linguagens.map((l, i) => {
    const rx = 112 + i * 13;
    return { ...l, rx, ry: r1(rx * ACHATA), esp: r1(1.2 + (l.pct / maiorPct) * 2.6), volta: 14 + i * 5, fase: (i * 0.382) % 1 };
  });
  const meia = (a, frente) => `<path d="M${-a.rx} 0A${a.rx} ${a.ry} 0 0 ${frente ? 0 : 1} ${a.rx} 0" fill="none" stroke="${a.cor}" stroke-width="${a.esp}" opacity="${frente ? 0.95 : 0.45}"/>`;
  // A partícula anda na elipse com dois vaivéns em seno (x e y), defasados em um quarto de volta.
  // y > 0 é a frente: a cópia da frente só aparece nessa metade; a de trás some atrás da esfera.
  const particula = (a, i, frente) => {
    const t = -a.fase * a.volta, q = a.volta / 4;
    const ponto = `<g class="pt px${i}" style="animation-delay:${r1(t)}s"><g class="py${i}" style="animation-delay:${r1(t - q)}s"><circle r="${r1(a.esp / 2 + 2.2)}" fill="${C.forte}" stroke="${a.cor}" stroke-width="1.6"/></g></g>`;
    return frente ? `<g class="pf${i}" style="animation-delay:${r1(t - q)}s">${ponto}</g>` : ponto;
  };
  const css = aneis.map((a, i) => `
.px${i}{animation:px${i} ${a.volta / 2}s cubic-bezier(.3642,0,.6358,1) infinite alternate}
.py${i}{animation:py${i} ${a.volta / 2}s cubic-bezier(.3642,0,.6358,1) infinite alternate}
.pf${i}{animation:pf ${a.volta}s steps(1) infinite}
@keyframes px${i}{from{transform:translateX(${-a.rx}px)}to{transform:translateX(${a.rx}px)}}
@keyframes py${i}{from{transform:translateY(${-a.ry}px)}to{transform:translateY(${a.ry}px)}}`).join("") + `
@keyframes pf{0%{opacity:0}25%{opacity:1}75%{opacity:0}}
.respira{animation:respira 5s ease-in-out infinite alternate}
@keyframes respira{from{opacity:.35}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.pt{display:none}}`;

  const orbita = (frente) => `<g transform="translate(${cx} ${cy}) rotate(${INCLINA})">${aneis.map((a, i) => meia(a, frente) + particula(a, i, frente)).join("")}</g>`;
  const ruido = (id, seed, cor) => `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="turbulence" baseFrequency=".017 .024" numOctaves="3" seed="${seed}" result="n"/>
<feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -7 0 0 0 1.35" result="a"/>
<feFlood flood-color="${cor}"/><feComposite in2="a" operator="in"/></filter>`;
  const nucleo = `
<circle cx="${cx}" cy="${cy}" r="${R * 1.75}" fill="url(#rh)" class="respira"/>
${orbita(false)}
<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#re)"/>
<g mask="url(#rm)">
<rect x="${cx - R}" y="${cy - R}" width="${R * 2}" height="${R * 2}" filter="url(#rp1)"/>
<g class="respira"><rect x="${cx - R}" y="${cy - R}" width="${R * 2}" height="${R * 2}" filter="url(#rp2)"/></g>
</g>
<circle cx="${cx}" cy="${cy}" r="${R - 0.75}" fill="none" stroke="${C.plasma1}" stroke-opacity=".55" stroke-width="1.5"/>
<text x="${cx}" y="${cy + 3}" font-size="${fmt(d.total).length > 5 ? 28 : 34}" font-weight="700" fill="${C.numero}" text-anchor="middle">${fmt(d.total)}</text>
${orbita(true)}`;

  const x0 = 452, larg = 392;
  const pico = d.pico.data ? `${d.pico.data.slice(8, 10)}/${d.pico.data.slice(5, 7)}` : "—";
  const dias = (n) => `${n} ${n === 1 ? "dia" : "dias"}`;
  const numeros = [[dias(d.seqAtual), "sequência atual"], [dias(d.seqMax), "maior sequência"], [fmt(d.pico.n), `no pico, em ${pico}`]]
    .map(([v, rot], i) => `<text x="${x0 + i * 134}" y="112" font-size="21" font-weight="700" fill="${C.forte}">${v}</text><text x="${x0 + i * 134}" y="131" font-size="12" fill="${C.fraco}">${esc(rot)}</text>`).join("");

  const legenda = aneis.map((a, i) => {
    const x = x0 + (i % 2) * 204, y = 168 + Math.floor(i / 2) * 27, w = 188;
    return `<text x="${x}" y="${y}" font-size="12.5" fill="${C.texto}">${esc(a.nome)}</text><text x="${x + w}" y="${y}" font-size="12.5" font-weight="600" fill="${C.forte}" text-anchor="end">${Math.round(a.pct)}%</text>
<rect x="${x}" y="${y + 6}" width="${w}" height="3" rx="1.5" fill="${C.trilho}"/><rect x="${x}" y="${y + 6}" width="${r1(Math.max(3, (a.pct / 100) * w))}" height="3" rx="1.5" fill="${a.cor}"/>`;
  }).join("");

  const s = d.semanas, smax = Math.max(...s, 1), passo = larg / s.length, base = 300, alt = 44;
  const semanas = s.map((v, i) => {
    const h = v ? Math.max(2, (v / smax) * alt) : 1;
    return `<rect x="${r1(x0 + i * passo)}" y="${r1(base - h)}" width="${r1(passo - 2)}" height="${r1(h)}" rx="1" fill="${v ? C.roxo : C.trilho}"/>`;
  }).join("");

  return painel(W, H, `
<defs>
<radialGradient id="rh"><stop offset=".4" stop-color="${C.plasma2}" stop-opacity=".42"/><stop offset="1" stop-color="${C.plasma2}" stop-opacity="0"/></radialGradient>
<radialGradient id="re"><stop offset="0" stop-color="${C.esfera1}"/><stop offset=".55" stop-color="${C.esfera1}"/><stop offset=".85" stop-color="${C.esfera2}"/><stop offset="1" stop-color="${C.esfera3}"/></radialGradient>
<radialGradient id="rg"><stop offset=".3" stop-color="#fff" stop-opacity=".12"/><stop offset=".72" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="rm"><circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#rg)"/></mask>
${ruido("rp1", 7, C.plasma2)}${ruido("rp2", 23, C.plasma1)}
</defs>
${nucleo}
<text x="${cx}" y="318" font-size="12" fill="${C.fraco}" text-anchor="middle">contribuições nos últimos 12 meses</text>
<text x="${x0}" y="46" font-size="20" font-weight="700" fill="${C.forte}">Reator de plasma</text>
<text x="${x0}" y="68" font-size="12.5" fill="${C.fraco}">Cada anel é uma linguagem dos meus repositórios públicos.</text>
${numeros}
${legenda}
${semanas}
<text x="${x0}" y="318" font-size="12" fill="${C.fraco}">energia por semana</text>
<text x="${x0 + larg}" y="318" font-size="12" fill="${C.fraco}" text-anchor="end">pico de ${fmt(smax)}</text>
`, { id: "r", css, rotulo: `Reator de plasma: ${fmt(d.total)} contribuições nos últimos 12 meses` });
}

// ---------- terminal do K.A.I. ----------

function terminal() {
  const fmtQuando = (iso) => { const t = horaBrasilia(new Date(iso)); return `${t.dia} ${t.hora}`; };
  const linhas = [];
  const recentes = (log.entradas ?? []).slice(-4);
  if (!recentes.length) {
    linhas.push([`K.A.I. ▸ canal aberto. Nenhum comando recebido ainda.`, C.texto]);
    linhas.push([`K.A.I. ▸ abra uma issue com "kai: status" e eu respondo em cerca de um minuto.`, C.texto]);
  } else {
    for (const e of recentes) {
      linhas.push([`[${fmtQuando(e.quando)}] <tspan fill="${C.acento}">${esc(e.login)}</tspan> ▸ <tspan fill="${C.forte}">kai: ${esc(e.comando)}</tspan>`, C.fraco, true]);
      linhas.push([`   K.A.I. ▸ ${esc(e.resposta ?? "respondido")} (issue #${Number(e.issue) || 0})`, C.texto, true]);
    }
  }
  if (festa) linhas.push([`PROTOCOLO FESTA · acionado por ${log.festaPor ?? "visitante"} · até ${horaBrasilia(new Date(log.festaAte)).hora} (Brasília)`, C.roxo]);
  // o K.A.I. em pessoa, à direita, com ondas de voz saindo enquanto ele "fala" as respostas
  const h = Math.max(70 + linhas.length * 22 + 34, 214);
  const yRobo = Math.round(36 + (h - 36 - 28 * 4 - 26) / 2); // 28 linhas de pixel de 4 px
  const rb = desenharRobo({ px: 4, x: 742, y: yRobo, ciclo: 7 });
  const cabeca = yRobo + 9 * 4, xr = 742 - 6;
  const ondas = [0, 1, 2].map((k) => `<path class="onda" d="M${xr - k * 9} ${cabeca - 8 - k * 4}Q${xr - 6 - k * 9} ${cabeca} ${xr - k * 9} ${cabeca + 8 + k * 4}" fill="none" stroke="${C.acento}" stroke-width="2" stroke-linecap="round" style="animation-delay:${r1(k * 0.18)}s"/>`).join("");
  const corpo = linhas.map(([l, cor, cru], i) => `<text class="m digita" x="24" y="${66 + i * 22}" font-size="12.5" fill="${cor}" style="animation-delay:${r1(0.2 + i * 0.35)}s;animation-duration:.8s">${cru ? l : esc(l)}</text>`).join("");
  const yPrompt = 66 + linhas.length * 22;
  return painel(880, h, `
<rect width="880" height="36" fill="${C.barra}"/>
<circle cx="24" cy="18" r="5" fill="${C.alerta}"/><circle cx="42" cy="18" r="5" fill="${C.acento}"/><circle cx="60" cy="18" r="5" fill="${C.roxo}"/>
<text class="m" x="440" y="22" font-size="12" fill="${C.texto}" text-anchor="middle">K.A.I. · canal de comandos</text>
<text class="m" x="856" y="22" font-size="11" fill="${C.roxo}" text-anchor="end"><tspan class="pisca">●</tspan> conectado</text>
<ellipse cx="${742 + rb.largura / 2}" cy="${yRobo + rb.altura + 6}" rx="44" ry="6" fill="${C.roxo}" opacity=".25"/>
${ondas}
${rb.svg}
<text class="m" x="${742 + rb.largura / 2}" y="${yRobo + rb.altura + 26}" font-size="10.5" font-weight="700" text-anchor="middle" fill="${C.acento}" letter-spacing="2">K.A.I.</text>
${corpo}
<text class="m surge" x="24" y="${yPrompt}" font-size="12.5" fill="${C.acento}" style="animation-delay:${r1(0.2 + linhas.length * 0.35)}s"><tspan class="pisca">▾</tspan> clique num comando abaixo para falar comigo</text>
`, { id: "t", css: `.onda{opacity:.15;animation:onda 1.4s ease-in-out infinite}@keyframes onda{0%,100%{opacity:.15}40%{opacity:1}}${rb.css}`, rotulo: "Terminal do K.A.I. com os últimos comandos recebidos" });
}

// ---------- gravar ----------

await mkdir(saida, { recursive: true });
for (const [tema, sufixo] of [["escuro", ""], ["claro", "-light"]]) {
  C = PALETAS[festa ? (tema === "escuro" ? "festaEscuro" : "festaClaro") : tema];
  for (const [nome, svg] of Object.entries({ reator: reator(), terminal: terminal() })) await writeFile(join(saida, `${nome}${sufixo}.svg`), svg);
}
console.log(`Painéis: reator e terminal (tema escuro e claro) em ${saida}${festa ? " (protocolo festa)" : ""}`);