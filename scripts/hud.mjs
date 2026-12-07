// CHM//OS: desenha os painéis animados do README a partir dos dados reais do GitHub.
//
//   hud-boot.svg     abertura: o K.A.I. (o robô) liga o sistema, faz a checagem e mostra o nome
//   nucleo.svg       reator: contribuições no centro, linguagens no anel, energia por semana
//   radar.svg        só os projetos do arsenal; mais perto do centro = push mais recente
//   sistemas.svg     os ícones das tecnologias (assets/icones), como módulos carregados
//   mark-1..5.svg    arsenal: um projeto por "armadura" (os mesmos do README do perfil)
//   terminal.svg     registro dos comandos que os visitantes mandaram ao K.A.I. pelas issues
//   canal-*.svg      botões de contato
//   estacao-1..7.svg a linha de montagem: em cada seção do README o K.A.I. solda uma peça da armadura
//   armadura.svg     a armadura completa, ligando peça por peça (desenho em scripts/armadura.mjs)
//
// Cada um sai também em versão clara (nome-light.svg), que o README usa no tema claro do GitHub.
//
// Se alguém acionou "kai: protocolo festa" na última hora, tudo sai em dourado e vermelho, com confete.
//
// Uso:
//   GITHUB_TOKEN=... node scripts/hud.mjs --usuario ChMoreiraa --saida dist --log dist/comandos.json
//   node scripts/hud.mjs --entrada dados/amostra.json --saida dist      (sem rede, para testar)
//   --agora 2026-12-05T22:00:00Z força o relógio (testes)

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { carregarUsuario, resumir, vitrine, maisQuente, horaBrasilia, saudacao, quandoFoi } from "./dados.mjs";
import { desenharRobo } from "./robo.mjs";
import { ORDEM, PECAS, CSS_ARMADURA, defsArmadura, desenharArmadura, desenharPeca } from "./armadura.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1]]);
    return acc;
  }, []),
);
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(join(raiz, "hud.config.json"), "utf8"));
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

// Cada painel sai em dois temas: escuro (nome.svg) e claro (nome-light.svg). O README escolhe pelo
// tema de quem visita, com <picture>. O fundo do GitHub não muda, então o roxo vem dos painéis.
// sobre = cor do número em cima do miolo claro do reator; placa1/2 e visor = a armadura.
const PALETAS = {
  // roxo do perfil (o mesmo do robô e da frota), num tom que aparece sobre o fundo do GitHub, com ciano de destaque
  escuro: { fundo1: "#2a1d5c", fundo2: "#160f33", holo: "#b9a2ff", fraco: "#8a78cc", linha: "rgba(185,162,255,.42)", grade: "rgba(185,162,255,.10)", grade2: "rgba(185,162,255,.2)",
    acento: "#67e8f9", branco: "#f7f4ff", texto: "#d2c8f2", alerta: "#ff6b85", nucleo: "#f4f0ff", metal: "#140d30", sobre: "#160f33",
    placa1: "#5b47b0", placa2: "#2a1d5c", visor: "#07060c" },
  // lilás claro, para quem usa o GitHub no tema claro
  claro: { fundo1: "#f6f2ff", fundo2: "#e5dbff", holo: "#6d4fd8", fraco: "#8d7cc9", linha: "rgba(109,79,216,.42)", grade: "rgba(109,79,216,.09)", grade2: "rgba(109,79,216,.18)",
    acento: "#0b8fa6", branco: "#1b1340", texto: "#3b3169", alerta: "#d6284a", nucleo: "#ffffff", metal: "#d8cdfa", sobre: "#1b1340",
    placa1: "#ffffff", placa2: "#cfc2fb", visor: "#1b1340" },
  festaEscuro: { fundo1: "#2a1508", fundo2: "#120803", holo: "#ffc451", fraco: "#b07a26", linha: "rgba(255,196,81,.38)", grade: "rgba(255,196,81,.08)", grade2: "rgba(255,196,81,.17)",
    acento: "#ff4b3a", branco: "#fff6e4", texto: "#f1d9b0", alerta: "#ff4b3a", nucleo: "#fff1c9", metal: "#1c0d04", sobre: "#120803",
    placa1: "#a8661c", placa2: "#4a2508", visor: "#120803" },
  festaClaro: { fundo1: "#fffaf0", fundo2: "#ffe9c2", holo: "#b06d12", fraco: "#c49352", linha: "rgba(176,109,18,.42)", grade: "rgba(176,109,18,.09)", grade2: "rgba(176,109,18,.18)",
    acento: "#d63a2a", branco: "#3a2208", texto: "#5c3d14", alerta: "#d63a2a", nucleo: "#ffffff", metal: "#f3dcae", sobre: "#3a2208",
    placa1: "#ffffff", placa2: "#f5cf8a", visor: "#3a2208" },
};
let C;
const projetos = vitrine(d, config);
const quente = maisQuente(projetos);

const MONO = "'JetBrains Mono','Cascadia Code',Consolas,'Courier New',monospace";
const SANS = "'Segoe UI','Inter',system-ui,-apple-system,Helvetica,Arial,sans-serif";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => n.toLocaleString("pt-BR");
const r1 = (n) => Math.round(n * 10) / 10;
const polar = (cx, cy, r, graus) => [r1(cx + r * Math.sin((graus * Math.PI) / 180)), r1(cy - r * Math.cos((graus * Math.PI) / 180))];

function arco(cx, cy, r0, r1_, a0, a1) {
  const g = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r1_, a0), [x1, y1] = polar(cx, cy, r1_, a1);
  const [x2, y2] = polar(cx, cy, r0, a1), [x3, y3] = polar(cx, cy, r0, a0);
  return `M${x0} ${y0}A${r1_} ${r1_} 0 ${g} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${g} 0 ${x3} ${y3}Z`;
}

const CSS_BASE = `
text{font-family:${SANS}}
.m{font-family:${MONO}}
.gira{transform-box:fill-box;transform-origin:center;animation:gira 24s linear infinite}
.gira.r{animation-direction:reverse;animation-duration:14s}
.gira.l{animation-duration:60s}
.pulsa{animation:pulsa 3.2s ease-in-out infinite}
.pisca{animation:pisca 1.1s steps(1) infinite}
.surge{animation:surge .7s ease-out both}
.digita{animation:digita 1s steps(36) both}
.desenha{stroke-dasharray:420;animation:desenha 2.6s ease-out both}
.desenha.longo{stroke-dasharray:1400;animation-name:desenhaLongo}
.barra{transform-box:fill-box;transform-origin:left;animation:barra 1.4s cubic-bezier(.2,.8,.2,1) both}
.varre{animation:varre 7s linear infinite}
.confete{animation:cai linear infinite}
@keyframes gira{to{transform:rotate(360deg)}}
@keyframes pulsa{0%,100%{opacity:.75}50%{opacity:1}}
@keyframes pisca{50%{opacity:0}}
@keyframes surge{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes digita{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes desenha{from{stroke-dashoffset:420}to{stroke-dashoffset:0}}
@keyframes desenhaLongo{from{stroke-dashoffset:1400}to{stroke-dashoffset:0}}
@keyframes barra{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes cai{from{transform:translateY(-40px) rotate(0)}to{transform:translateY(560px) rotate(540deg)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
// Toda animação de entrada parte do estado escondido só no keyframe "from" (fill both):
// onde a animação não roda, o painel aparece completo em vez de vazio.

// conector: o encaixe no meio da borda de cima e de baixo, como as ligações de uma prancha técnica
function painel(w, h, corpo, { css = "", id = "p", conector = true } = {}) {
  const canto = (x, y, sx, sy) => `<path d="M${x} ${y + sy * 18}V${y}H${x + sx * 18}" fill="none" stroke="${C.holo}" stroke-width="2"/>`;
  const confete = festa ? confetes(w, h, id) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<style>${CSS_BASE}${css}</style>
<defs>
<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.fundo1}"/><stop offset="1" stop-color="${C.fundo2}"/></linearGradient>
<pattern id="${id}g" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="${C.grade}"/></pattern>
<pattern id="${id}G" width="110" height="110" patternUnits="userSpaceOnUse"><path d="M110 0H0V110" fill="none" stroke="${C.grade2}"/></pattern>
<radialGradient id="${id}n"><stop offset="0" stop-color="${C.nucleo}"/><stop offset=".45" stop-color="${C.holo}"/><stop offset="1" stop-color="${C.holo}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}h"><stop offset="0" stop-color="${C.holo}" stop-opacity=".28"/><stop offset="1" stop-color="${C.holo}" stop-opacity="0"/></radialGradient>
<clipPath id="${id}c"><rect width="${w}" height="${h}" rx="16"/></clipPath>
</defs>
<g clip-path="url(#${id}c)">
<rect width="${w}" height="${h}" fill="url(#${id}f)"/>
<rect width="${w}" height="${h}" fill="url(#${id}g)"/>
<rect width="${w}" height="${h}" fill="url(#${id}G)"/>
${corpo}
${confete}
</g>
<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="16" fill="none" stroke="${C.linha}" stroke-width="1.5"/>
${canto(10, 10, 1, 1)}${canto(w - 10, 10, -1, 1)}${canto(10, h - 10, 1, -1)}${canto(w - 10, h - 10, -1, -1)}
${conector ? `<path d="M${w / 2} 0V7M${w / 2} ${h}V${h - 7}" stroke="${C.holo}" stroke-width="2"/><circle cx="${w / 2}" cy="8" r="2.5" fill="${C.holo}"/><circle cx="${w / 2}" cy="${h - 8}" r="2.5" fill="${C.holo}"/>` : ""}
</svg>`;
}

function confetes(w, h, id) {
  let s = id.split("").reduce((a, c) => a + c.charCodeAt(0), 7) * 99991;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cores = ["#ffc451", "#ff4b3a", "#fff1c9", "#ff8a3d"];
  return Array.from({ length: Math.round(w / 22) }, (_, i) => {
    const x = r1(rnd() * w), dur = r1(3 + rnd() * 4), atraso = r1(-rnd() * 7);
    return `<rect class="confete" x="${x}" y="-10" width="${r1(3 + rnd() * 4)}" height="${r1(6 + rnd() * 6)}" fill="${cores[i % 4]}" opacity=".85" style="animation-duration:${dur}s;animation-delay:${atraso}s;transform-box:fill-box;transform-origin:center"/>`;
  }).join("");
}

function reator(cx, cy, R, id, aneis = "") {
  const bobinas = Array.from({ length: 10 }, (_, i) => {
    const a = i * 36;
    return `<path d="${arco(cx, cy, R * 0.6, R * 0.8, a + 4, a + 32)}" fill="${C.metal}" stroke="${C.holo}" stroke-width="1.2"/>`;
  }).join("");
  const hex = Array.from({ length: 6 }, (_, i) => polar(cx, cy, R * 0.34, i * 60 + 30).join(" ")).join("L");
  return `
<circle cx="${cx}" cy="${cy}" r="${R * 1.2}" fill="url(#${id}h)" class="pulsa"/>
${aneis}
<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.fraco}" stroke-width="1.5"/>
<circle class="gira" cx="${cx}" cy="${cy}" r="${R * 0.9}" fill="none" stroke="${C.holo}" stroke-width="${R * 0.05}" stroke-dasharray="3 9" opacity=".8"/>
${bobinas}
<circle class="gira r" cx="${cx}" cy="${cy}" r="${R * 0.52}" fill="none" stroke="${C.holo}" stroke-width="2.5" stroke-dasharray="26 10"/>
<path d="M${hex}Z" fill="${C.metal}" stroke="${C.holo}" stroke-width="1.5"/>
<circle class="pulsa" cx="${cx}" cy="${cy}" r="${R * 0.32}" fill="url(#${id}n)"/>`;
}

const pontos = (texto, largura) => texto + " " + ".".repeat(Math.max(3, largura - texto.length - 1));

// ---------- 1. abertura ----------

function abertura() {
  const t = horaBrasilia(agora);
  const proxima = horaBrasilia(new Date(agora.getTime() + 3600e3));
  const linhas = [
    [`> CHM//OS · inicializando a oficina`, ""],
    [pontos(`> conectando ao GitHub`, 44), "OK"],
    [pontos(`> ${fmt(d.total)} contribuições em 12 meses`, 44), "OK"],
    [pontos(`> ${projetos.length} projetos em destaque no radar`, 44), "OK"],
    [festa ? `> PROTOCOLO FESTA ATIVO. ${saudacao(t.h)}, visitante.` : `> K.A.I. online. ${saudacao(t.h)}, visitante.`, ""],
  ];
  // o K.A.I. em pé sobre um projetor holográfico, com os anéis do reator girando atrás
  const rb = desenharRobo({ px: 6, x: 78, y: 80, aceno: true });
  const [rx, ry] = [78 + rb.largura / 2, 80 + rb.altura / 2];
  const holo = `
<circle cx="${rx}" cy="${ry}" r="128" fill="url(#ah)" class="pulsa"/>
<circle class="gira l" cx="${rx}" cy="${ry}" r="118" fill="none" stroke="${C.holo}" stroke-width="1" stroke-dasharray="2 6" opacity=".7"/>
<circle class="gira r" cx="${rx}" cy="${ry}" r="104" fill="none" stroke="${C.holo}" stroke-width="2" stroke-dasharray="40 14 6 14" opacity=".55"/>
<circle class="gira" cx="${rx}" cy="${ry}" r="92" fill="none" stroke="${C.acento}" stroke-width="1" stroke-dasharray="1 9" opacity=".7"/>
<path d="M${rx - 64} 252L${rx - 34} ${ry + 20}H${rx + 34}L${rx + 64} 252Z" fill="${C.holo}" opacity=".07"/>
<ellipse class="pulsa" cx="${rx}" cy="252" rx="70" ry="10" fill="none" stroke="${C.holo}" stroke-width="2"/>
<ellipse cx="${rx}" cy="252" rx="46" ry="6" fill="${C.holo}" opacity=".35"/>
${rb.svg}
<text class="m" x="${rx}" y="272" font-size="11" font-weight="700" text-anchor="middle" fill="${C.acento}" letter-spacing="2">K.A.I.</text>`;
  const texto = linhas.map(([l, ok], i) => `<text class="m digita" x="300" y="${58 + i * 22}" font-size="13" fill="${i === 4 ? C.holo : C.texto}" style="animation-delay:${r1(0.3 + i * 0.55)}s">${esc(l)}${ok ? ` <tspan fill="${C.acento}" font-weight="700">${ok}</tspan>` : ""}</text>`).join("");
  const faixa = festa
    ? `PROTOCOLO FESTA · ACIONADO POR ${esc(String(log.festaPor ?? "visitante").toUpperCase())} · ATÉ ${horaBrasilia(new Date(log.festaAte)).hora} BRT`
    : `SINCRONIZADO ${t.dia} · ${t.hora} BRT   │   PRÓXIMA VARREDURA ${proxima.hora}   │   K.A.I. AGUARDANDO COMANDOS`;
  return painel(880, 320, `
<rect class="varre" x="0" y="0" width="880" height="2" fill="${C.holo}" opacity=".22"/>
${holo}
<text class="m" x="852" y="38" font-size="12" text-anchor="end" fill="${C.acento}" font-weight="700">CHM//OS</text>
<text class="m" x="852" y="56" font-size="11" text-anchor="end" fill="${C.holo}"><tspan class="pisca">●</tspan> ONLINE</text>
${texto}
<g class="surge" style="animation-delay:3.3s">
<text x="300" y="222" font-size="36" font-weight="700" fill="${C.branco}" letter-spacing=".3">${esc(d.nome)}</text>
<text x="301" y="252" font-size="15" fill="${C.holo}">${esc(config.cargo)}</text>
</g>
<path d="M30 276H850" stroke="${C.linha}"/>
<text class="m surge" x="440" y="300" font-size="11" text-anchor="middle" fill="${festa ? C.acento : C.fraco}" style="animation-delay:3.8s">${faixa}</text>
`, { id: "a", css: `.varre{animation-name:varreY}@keyframes varreY{from{transform:translateY(0)}to{transform:translateY(320px)}}${rb.css}` });
}

// ---------- 2. núcleo ----------

function nucleo() {
  const cx = 190, cy = 190;
  let a = 0;
  const anel = d.linguagens.map((l) => {
    const fatia = (l.pct / 100) * 360, p = arco(cx, cy, 134, 152, a + 0.8, a + Math.max(fatia - 0.8, 1));
    a += fatia;
    return `<path d="${p}" fill="${l.cor}" opacity=".92"/>`;
  }).join("");
  const aneis = `${anel}<circle class="gira l" cx="${cx}" cy="${cy}" r="126" fill="none" stroke="${C.holo}" stroke-width="1" stroke-dasharray="1 5"/>`;

  const linhas = [["Commits", d.commits], ["Pull requests", d.prs], ["Revisões de PR", d.revisoes], ["Issues", d.issues]];
  const maior = Math.max(...linhas.map((l) => l[1]), 1);
  const barras = linhas.map(([rot, v], i) => {
    const y = 104 + i * 24, w = Math.max(2, (v / maior) * 236);
    return `<text class="m" x="400" y="${y}" font-size="12" fill="${C.texto}">${rot}</text>
<text x="600" y="${y}" font-size="14" font-weight="700" fill="${C.branco}" text-anchor="end">${fmt(v)}</text>
<rect x="614" y="${y - 9}" width="236" height="8" rx="4" fill="${C.metal}"/>
<rect class="barra" x="614" y="${y - 9}" width="${r1(w)}" height="8" rx="4" fill="${C.holo}" style="animation-delay:${0.2 + i * 0.15}s"/>`;
  }).join("");

  const pico = d.pico.data ? `${d.pico.data.slice(8, 10)}/${d.pico.data.slice(5, 7)}` : "—";
  const celulas = [[`${d.seqAtual} d`, "sequência atual"], [`${d.seqMax} d`, "maior sequência"], [`${d.pico.n}`, `no dia de pico (${pico})`]]
    .map(([v, rot], i) => `<g class="surge" style="animation-delay:${0.8 + i * 0.15}s"><text x="${400 + i * 152}" y="214" font-size="22" font-weight="700" fill="${C.acento}">${v}</text><text class="m" x="${400 + i * 152}" y="232" font-size="11" fill="${C.texto}">${esc(rot)}</text></g>`).join("");

  const legenda = d.linguagens.map((l, i) => {
    const x = 400 + (i % 3) * 152, y = 262 + Math.floor(i / 3) * 18;
    return `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="${l.cor}"/><text class="m" x="${x + 15}" y="${y}" font-size="11" fill="${C.texto}">${esc(l.nome)} <tspan fill="${C.branco}">${Math.round(l.pct)}%</tspan></text>`;
  }).join("");

  const s = d.semanas, sx = 400, sw = 450, sy = 352, sh = 40, smax = Math.max(...s, 1);
  const pts = s.map((v, i) => [r1(sx + (i / (s.length - 1)) * sw), r1(sy - (v / smax) * sh)]);
  const linha = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join("");
  const iPico = s.indexOf(smax);

  return painel(880, 380, `
${reator(cx, cy, 116, "n", aneis)}
<text x="${cx}" y="${cy + 6}" font-size="${fmt(d.total).length > 3 ? 24 : 32}" font-weight="800" fill="${C.sobre}" text-anchor="middle">${fmt(d.total)}</text>
<text class="m" x="${cx}" y="${cy + 168}" font-size="11" fill="${C.texto}" text-anchor="middle">contribuições nos últimos 12 meses</text>
<text x="400" y="50" font-size="20" font-weight="700" fill="${C.branco}">Núcleo de energia</text>
<text class="m" x="400" y="70" font-size="12" fill="${C.fraco}">anel: linguagens dos repositórios públicos · centro: contribuições</text>
${barras}
${celulas}
${legenda}
<defs><linearGradient id="nsa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.holo}" stop-opacity=".35"/><stop offset="1" stop-color="${C.holo}" stop-opacity="0"/></linearGradient></defs>
<path d="${linha}L${sx + sw} ${sy}L${sx} ${sy}Z" fill="url(#nsa)"/>
<path class="desenha longo" d="${linha}" fill="none" stroke="${C.holo}" stroke-width="1.6"/>
<circle cx="${pts[iPico][0]}" cy="${pts[iPico][1]}" r="3.5" fill="${C.acento}"/>
<text class="m" x="${sx + sw}" y="${sy + 16}" font-size="10" fill="${C.fraco}" text-anchor="end">energia por semana · pico de ${smax}</text>
`, { id: "n" });
}

// ---------- 3. radar ----------

function radar() {
  const cx = 215, cy = 212, R = 178, periodo = 8;
  const marcos = [[0, 0], [7, 45], [30, 90], [90, 135], [365, 178]];
  const raio = (dias) => {
    for (let i = 1; i < marcos.length; i++) {
      const [d0, r0] = marcos[i - 1], [d1, rr] = marcos[i];
      if (dias <= d1) return r0 + ((dias - d0) / (d1 - d0)) * (rr - r0);
    }
    return R;
  };
  // só os projetos da vitrine; os da empresa entram como sinal criptografado, em posição embaralhada
  const aneis = marcos.slice(1).map(([dd, r], i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.fraco}" stroke-opacity="${i === 3 ? 0.9 : 0.5}"/><text class="m" x="${cx + 4}" y="${cy - r + 12}" font-size="10" fill="${C.fraco}">${["7 d", "30 d", "90 d", "1 ano"][i]}</text>`).join("");
  const varredura = [0, 1, 2, 3].map((k) => `<path d="M${cx} ${cy}L${polar(cx, cy, R, -10 * (k + 1)).join(" ")}A${R} ${R} 0 0 1 ${polar(cx, cy, R, -10 * k).join(" ")}Z" fill="${C.holo}" opacity="${r1(0.28 - k * 0.065)}"/>`).join("");
  const pontosRadar = projetos.map((p, i) => {
    const ang = (40 + i * 137.508) % 360;
    const dist = p.classificado ? 70 + ((i * 53) % 60) : p.dias == null ? R : raio(p.dias);
    const [x, y] = polar(cx, cy, dist, ang);
    const atraso = r1((ang / 360) * periodo);
    const esquerda = x > cx + 60;
    const rotulo = `<text class="m" x="${esquerda ? x - 10 : x + 10}" y="${y + 4}" font-size="10.5" fill="${C.branco}" text-anchor="${esquerda ? "end" : "start"}" stroke="${C.fundo2}" stroke-width="3" paint-order="stroke">${esc(p.nome)}</text>`;
    const marca = p.classificado
      ? `<path class="blip" d="M${x} ${y - 6}L${x + 6} ${y}L${x} ${y + 6}L${x - 6} ${y}Z" fill="none" stroke="${C.alerta}" stroke-width="2" style="animation-delay:${atraso}s"/>`
      : `<circle class="blip" cx="${x}" cy="${y}" r="5" fill="${p === quente ? C.acento : C.holo}" style="animation-delay:${atraso}s"/>`;
    return marca + rotulo;
  }).join("");
  const lista = projetos.map((p, i) => {
    const y = 108 + i * 34;
    const quando = p.classificado ? "criptografado" : p.dias == null ? "—" : quandoFoi(p.dias);
    const lingua = p.classificado
      ? `<text class="m" x="672" y="${y}" font-size="11" fill="${C.alerta}">◆ empresa</text>`
      : `<circle cx="676" cy="${y - 4}" r="4" fill="${p.cor}"/><text class="m" x="685" y="${y}" font-size="11" fill="${C.texto}">${esc(p.linguagem)}</text>`;
    return `<g class="surge" style="animation-delay:${r1(0.2 + i * 0.12)}s">
<text class="m" x="440" y="${y}" font-size="11" fill="${C.acento}">${String(i + 1).padStart(2, "0")}</text>
<text x="468" y="${y}" font-size="14" font-weight="600" fill="${C.branco}">${esc(p.nome)}</text>
${lingua}
<text class="m" x="850" y="${y}" font-size="11" fill="${p.classificado ? C.fraco : C.texto}" text-anchor="end">${quando}</text>
<path d="M440 ${y + 12}H850" stroke="${C.grade}" stroke-width="1"/></g>`;
  }).join("");
  const yFim = 108 + projetos.length * 34 + 14;
  return painel(880, 424, `
<circle cx="${cx}" cy="${cy}" r="${R}" fill="${C.holo}" fill-opacity=".03"/>
${aneis}
<path d="M${cx - R} ${cy}H${cx + R}M${cx} ${cy - R}V${cy + R}" stroke="${C.fraco}" stroke-opacity=".4"/>
<g class="gira" style="transform-box:view-box;transform-origin:${cx}px ${cy}px;animation-duration:${periodo}s">${varredura}<path d="M${cx} ${cy}L${cx} ${cy - R}" stroke="${C.holo}" stroke-width="2"/></g>
${pontosRadar}
<circle cx="${cx}" cy="${cy}" r="4" fill="${C.holo}"/>
<text x="440" y="50" font-size="20" font-weight="700" fill="${C.branco}">Radar de projetos</text>
<text class="m" x="440" y="70" font-size="12" fill="${C.fraco}">distância do centro = tempo desde o último push</text>
${lista}
${quente ? `<text class="m" x="440" y="${yFim + 16}" font-size="12" fill="${C.acento}">▸ alvo mais quente: ${esc(quente.nome)} · ${quandoFoi(quente.dias)}</text>` : ""}
<text class="m" x="440" y="${yFim + 40}" font-size="10.5" fill="${C.fraco}"><tspan fill="${C.alerta}">◆</tspan> repositório da empresa: o sinal existe, a posição é embaralhada</text>
`, { id: "r", css: `.blip{opacity:.35;transform-box:fill-box;transform-origin:center;animation:ping ${periodo}s linear infinite backwards}@keyframes ping{0%{opacity:1;transform:scale(1.9)}22%{opacity:.4;transform:scale(1)}100%{opacity:.4;transform:scale(1)}}` });
}

// ---------- 4. arsenal ----------

const GLIFOS = {
  tesoura: "M14 46m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M14 18m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M20 41L58 12M20 23L58 52",
  mao: "M18 58V36L12 27Q10 21 16 21L22 30V11Q22 6 26 6T30 11V28V7Q30 2 34 2T38 7V28V10Q38 5 42 5T46 10V30V16Q46 11 50 11T54 16V40Q54 52 46 58Z",
  pino: "M31 56C31 56 12 36 12 24A19 19 0 1 1 50 24C50 36 31 56 31 56ZM31 24m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M16 60H46",
  radar: "M31 60V34M16 60H46M31 34m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M19 23A17 17 0 0 1 43 23M11 15A28 28 0 0 1 51 15M44 40L31 34",
  escudo: "M31 4L54 12V30Q54 48 31 58Q8 48 8 30V12ZM20 31L28 39L43 23",
  carro: "M5 42V34L14 31L22 19H42L50 31L59 34V42ZM10 42a6 6 0 1 0 12 0M42 42a6 6 0 1 0 12 0M24 21L19 31H45L40 21",
};

function quebra(texto, max) {
  const out = [""];
  for (const p of texto.split(" ")) {
    if ((out.at(-1) + " " + p).trim().length > max) out.push(p);
    else out[out.length - 1] = (out.at(-1) + " " + p).trim();
  }
  return out.slice(0, 2);
}

function mark(item, i) {
  const repo = item.repo && d.repos.find((r) => r.nome.toLowerCase() === item.repo.toLowerCase());
  const dias = repo?.dias;
  const status = item.classificado ? ["CLASSIFICADO", C.alerta] : dias == null ? ["EM TESTE", C.texto] : dias <= 30 ? ["EM VOO", C.acento] : dias <= 180 ? ["OPERACIONAL", C.holo] : ["NO HANGAR", C.texto];
  const voo = item.classificado ? "—" : dias == null ? "—" : quandoFoi(dias);
  const resumo = quebra(item.resumo, 38).map((l, k) => `<text x="20" y="${88 + k * 17}" font-size="12.5" fill="${C.texto}">${esc(l)}</text>`).join("");
  const carimbo = item.classificado
    ? `<g transform="rotate(-8 214 176)" opacity=".9"><rect x="164" y="164" width="100" height="24" rx="3" fill="${C.fundo2}" stroke="${C.alerta}" stroke-width="2"/><text class="m" x="214" y="181" font-size="11.5" font-weight="700" fill="${C.alerta}" text-anchor="middle" letter-spacing="1">CONFIDENCIAL</text></g>`
    : "";
  return painel(280, 200, `
<text class="m" x="20" y="32" font-size="12" font-weight="700" fill="${C.acento}" letter-spacing="1">MARK ${esc(item.mark)}</text>
<text x="20" y="60" font-size="21" font-weight="700" fill="${C.branco}">${esc(item.nome)}</text>
<g transform="translate(200 14)"><circle cx="31" cy="31" r="34" fill="${C.holo}" fill-opacity=".05"/><path class="desenha" d="${GLIFOS[item.glifo] ?? GLIFOS.escudo}" fill="none" stroke="${C.holo}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" style="animation-delay:${r1(i * 0.25)}s"/></g>
${resumo}
<path d="M20 124H260" stroke="${C.linha}"/>
<text class="m" x="20" y="144" font-size="10.5" fill="${C.fraco}">STACK <tspan fill="${C.branco}">${esc(item.stack)}</tspan></text>
<text class="m" x="20" y="164" font-size="10.5" fill="${C.fraco}">STATUS <tspan fill="${status[1]}" font-weight="700">■ ${status[0]}</tspan></text>
<text class="m" x="20" y="184" font-size="10.5" fill="${C.fraco}">ÚLT. VOO <tspan fill="${C.texto}">${esc(voo)}</tspan></text>
${carimbo}
`, { id: `k${i}`, conector: false });
}

// ---------- 5. terminal ----------

function terminal() {
  const fmtQuando = (iso) => { const t = horaBrasilia(new Date(iso)); return `${t.dia} ${t.hora}`; };
  const linhas = [];
  const recentes = (log.entradas ?? []).slice(-4);
  if (!recentes.length) {
    linhas.push([`K.A.I. ▸ canal aberto. Nenhum comando recebido ainda.`, C.texto]);
    linhas.push([`K.A.I. ▸ abra uma issue com "kai: status" e eu respondo em cerca de um minuto.`, C.texto]);
  } else {
    for (const e of recentes) {
      linhas.push([`[${fmtQuando(e.quando)}] <tspan fill="${C.acento}">${esc(e.login)}</tspan> ▸ <tspan fill="${C.branco}">kai: ${esc(e.comando)}</tspan>`, C.fraco, true]);
      linhas.push([`   K.A.I. ▸ ${esc(e.resposta ?? "respondido")} (issue #${Number(e.issue) || 0})`, C.texto, true]);
    }
  }
  // o K.A.I. em pessoa, à direita, com ondas de voz saindo enquanto ele "fala" as respostas
  const h = Math.max(70 + linhas.length * 22 + 34, 214);
  const yRobo = Math.round(36 + (h - 36 - 28 * 4 - 26) / 2); // 28 linhas de pixel de 4 px
  const rb = desenharRobo({ px: 4, x: 742, y: yRobo, ciclo: 7 });
  const cabeca = yRobo + 9 * 4, xr = 742 - 6;
  const ondas = [0, 1, 2].map((k) => `<path class="onda" d="M${xr - k * 9} ${cabeca - 8 - k * 4}Q${xr - 6 - k * 9} ${cabeca} ${xr - k * 9} ${cabeca + 8 + k * 4}" fill="none" stroke="${C.acento}" stroke-width="2" stroke-linecap="round" style="animation-delay:${r1(k * 0.18)}s"/>`).join("");
  const corpo = linhas.map(([l, cor, cru], i) => `<text class="m digita" x="24" y="${66 + i * 22}" font-size="12.5" fill="${cor}" style="animation-delay:${r1(0.2 + i * 0.35)}s;animation-duration:.8s">${cru ? l : esc(l)}</text>`).join("");
  const yPrompt = 66 + linhas.length * 22;
  return painel(880, h, `
<rect width="880" height="36" fill="${C.metal}" opacity=".9"/>
<circle cx="24" cy="18" r="5" fill="${C.alerta}"/><circle cx="42" cy="18" r="5" fill="${C.acento}"/><circle cx="60" cy="18" r="5" fill="${C.holo}"/>
<text class="m" x="440" y="22" font-size="12" fill="${C.texto}" text-anchor="middle">K.A.I. · canal de comandos${festa ? " · PROTOCOLO FESTA" : ""}</text>
<text class="m" x="856" y="22" font-size="11" fill="${C.holo}" text-anchor="end"><tspan class="pisca">●</tspan> conectado</text>
<path d="M712 52V${h - 16}" stroke="${C.linha}" stroke-dasharray="2 5"/>
<ellipse cx="${742 + rb.largura / 2}" cy="${yRobo + rb.altura + 6}" rx="44" ry="6" fill="${C.holo}" opacity=".3" class="pulsa"/>
${ondas}
${rb.svg}
<text class="m" x="${742 + rb.largura / 2}" y="${yRobo + rb.altura + 26}" font-size="10.5" font-weight="700" text-anchor="middle" fill="${C.acento}" letter-spacing="2">K.A.I.</text>
${corpo}
<text class="m surge" x="24" y="${yPrompt}" font-size="12.5" fill="${C.acento}" style="animation-delay:${r1(0.2 + linhas.length * 0.35)}s"><tspan class="pisca">▾</tspan> clique num comando abaixo para falar comigo</text>
`, { id: "t", css: `.onda{opacity:.15;animation:onda 1.4s ease-in-out infinite}@keyframes onda{0%,100%{opacity:.15}40%{opacity:1}}${rb.css}` });
}

// ---------- 6. sistemas instalados (os ícones das tecnologias, como módulos carregados) ----------
// Os ícones moram em assets/icones (skillicons e Simple Icons) e entram no SVG como data URI:
// o GitHub não deixa uma imagem carregar outra de fora.

function sistemas() {
  const x0 = 236, lado = 48, folga = 14;
  let y = 100, k = 0;
  const partes = [];
  const icone = (id) => {
    try { return "data:image/svg+xml;base64," + readFileSync(join(raiz, "assets", "icones", `${id}.svg`)).toString("base64"); } catch { return null; }
  };
  for (const g of config.sistemas ?? []) {
    g.itens.forEach(([nome, cor, id], i) => {
      const x = x0 + i * (lado + folga), uri = id && icone(id);
      const desenho = uri
        ? `<image href="${uri}" x="${x}" y="${y}" width="${lado}" height="${lado}"><title>${esc(nome)}</title></image>`
        : `<rect x="${x}" y="${y}" width="${lado}" height="${lado}" rx="11" fill="${C.metal}"/><text class="m" x="${x + lado / 2}" y="${y + 29}" font-size="11" text-anchor="middle" fill="${cor}">${esc(nome.slice(0, 4))}</text>`;
      partes.push(`<g class="surge" style="animation-delay:${r1(0.25 + k * 0.07)}s"><rect x="${x - 4}" y="${y - 4}" width="${lado + 8}" height="${lado + 8}" rx="14" fill="none" stroke="${C.linha}"/>${desenho}</g>`);
      k++;
    });
    partes.push(`<text class="m" x="30" y="${y + 20}" font-size="11.5" fill="${C.acento}" letter-spacing=".5">${esc(g.grupo.toUpperCase())}</text>
<text class="m" x="30" y="${y + 37}" font-size="10" fill="${C.fraco}">${g.itens.length} ${g.itens.length === 1 ? "módulo" : "módulos"} · <tspan fill="${C.holo}">OK</tspan></text>
<path d="M200 ${y + lado / 2}H222" stroke="${C.linha}"/>`);
    y += lado + 26;
  }
  const h = y + 8;
  const total = (config.sistemas ?? []).reduce((s, g) => s + g.itens.length, 0);
  return painel(880, h, `
<rect class="varre" x="0" y="0" width="880" height="2" fill="${C.holo}" opacity=".25"/>
<text x="30" y="50" font-size="20" font-weight="700" fill="${C.branco}">Sistemas instalados</text>
<text class="m" x="30" y="70" font-size="12" fill="${C.fraco}">${total} módulos carregados · o que roda na oficina hoje</text>
<text class="m" x="850" y="50" font-size="11" fill="${C.holo}" text-anchor="end"><tspan class="pisca">●</tspan> TODOS OS SISTEMAS OPERANDO</text>
${partes.join("")}
`, { id: "s", css: `.varre{animation-name:varreS}@keyframes varreS{from{transform:translateY(0)}to{transform:translateY(${h}px)}}` });
}
// ---------- 7. estações da oficina (uma por seção do README: o K.A.I. solda uma peça da armadura) ----------

const TOCHA = [[1.25, 24.5, 2.5, 7, "#4a4360"], [1.25, 24.5, 2.5, 1, "#0d0b14"], [1.75, 31.5, 1.5, 3, "#c9c4d8"], [2, 34.5, 1, 0.7, "#67e8f9"]];
const SCANNER = [[0.25, 24, 4.5, 5, "#2a2738"], [1, 29, 3, 3, "#4a4360"], [1.25, 32, 2.5, 1, "#67e8f9"]];

function estacoes() {
  const modulos = (config.sistemas ?? []).reduce((s, g) => s + g.itens.length, 0);
  return [
    { peca: null, titulo: "Projeto da armadura", desc: "leitura do piloto · planta liberada", agindo: "ESCANEANDO", feito: "PLANTA PRONTA" },
    { peca: "bracos", titulo: "Braços", desc: "manoplas: cada projeto vira um mark" },
    { peca: "peitoral", titulo: "Peitoral", desc: `blindagem com ${modulos} módulos encaixados` },
    { peca: "reator", titulo: "Reator", desc: `alimentado por ${fmt(d.total)} contribuições` },
    { peca: "capacete", titulo: "Capacete", desc: "visor com os sensores do radar" },
    { peca: "pernas", titulo: "Pernas e propulsores", desc: "teste de voo: piloto ocupado", feito: "TESTE ADIADO", corFeito: C.alerta },
    { peca: "ombros", titulo: "Ombreiras", desc: "antenas do canal de voz do K.A.I." },
  ];
}

function estacao(n) {
  const lista = estacoes(), e = lista[n - 1], total = lista.length, id = `e${n}`;
  const W = 880, H = 160, SOLDA = 3; // em SOLDA segundos a peça termina de soldar
  const idx = e.peca ? ORDEM.indexOf(e.peca) : -1;

  // à esquerda, a armadura inteira em miniatura: o que já foi montado, a peça da vez e o resto na planta
  const estados = Object.fromEntries(ORDEM.map((p, i) => [p, i < idx ? "pronta" : i === idx ? "agora" : "falta"]));
  const mini = `<g transform="translate(95 13) scale(.33)">${desenharArmadura(C, id, estados, { [e.peca]: SOLDA })}</g>`;

  // no meio, a bancada: a peça ampliada (ou a planta inteira) e o K.A.I. trabalhando nela
  let bancada, ponta, rb, rotulo;
  if (!e.peca) {
    const todas = Object.fromEntries(ORDEM.map((p) => [p, "planta"]));
    ponta = [384, 92];
    rb = desenharRobo({ px: 3, x: 0, y: 0, braco: 90, naMao: SCANNER, ciclo: 7 });
    const [tx, ty] = rb.naPosicao(2.5, 33);
    rb = desenharRobo({ px: 3, x: ponta[0] - tx, y: ponta[1] - ty, braco: 90, naMao: SCANNER, ciclo: 7 });
    bancada = `
<g transform="translate(318 38) scale(.265)">${desenharArmadura(C, id, todas)}</g>
<path class="feixe" d="M${ponta[0]} ${ponta[1]}L350 40V146Z" fill="${C.acento}" opacity=".08"/>
<rect class="scan" x="282" y="38" width="72" height="2" fill="${C.acento}" filter="url(#${id}gl)"/>`;
    rotulo = "PLANTA · VISTA FRONTAL";
  } else {
    const p = PECAS[e.peca];
    const [x0, y0, x1, y1] = p.caixa;
    const deitada = p.par && y1 - y0 > 2 * (x1 - x0); // braço e perna deitados na bancada
    const [w, h] = deitada ? [y1 - y0, x1 - x0] : [x1 - x0, y1 - y0];
    const s = Math.min(230 / w, 100 / h, 3);
    const cx = 318, cy = 90;
    const giro = deitada ? ` rotate(-90)` : "";
    ponta = [r1(cx + (w * s) / 2 + 8), cy];
    rb = desenharRobo({ px: 3, x: 0, y: 0, braco: 90, naMao: TOCHA, ciclo: 7 });
    const [tx, ty] = rb.naPosicao(2.5, 35.2);
    rb = desenharRobo({ px: 3, x: r1(ponta[0] - tx), y: r1(ponta[1] - ty), braco: 90, naMao: TOCHA, ciclo: 7 });
    const base = r1(cy + (h * s) / 2 + 9);
    const cota = base < 150
      ? `<path d="M${r1(cx - (w * s) / 2)} ${base}H${r1(cx + (w * s) / 2)}M${r1(cx - (w * s) / 2)} ${base - 4}V${base + 4}M${r1(cx + (w * s) / 2)} ${base - 4}V${base + 4}" stroke="${C.fraco}" stroke-width="1"/>`
      : "";
    bancada = `
<g transform="translate(${cx} ${cy}) scale(${r1(s * 100) / 100})${giro} translate(${-(x0 + x1) / 2} ${-(y0 + y1) / 2})">${desenharPeca(C, id, e.peca, "agora", SOLDA)}</g>
${cota}`;
    rotulo = `VISTA AMPLIADA · PEÇA ${String(idx + 1).padStart(2, "0")}${p.par ? " · ×2" : ""}`;
  }

  // faíscas na ponta da ferramenta enquanto solda (ou o pulso do scanner)
  const [fx, fy] = ponta;
  let cssFaiscas = "";
  const faiscas = Array.from({ length: 12 }, (_, k) => {
    const ang = ((140 + k * 22) * Math.PI) / 180, dist = 16 + ((k * 7) % 14);
    const dx = r1(Math.cos(ang) * dist), dy = r1(Math.sin(ang) * dist + 8);
    cssFaiscas += `@keyframes fa${k}{0%{opacity:1;transform:translate(0,0)}100%{opacity:0;transform:translate(${dx}px,${dy}px)}}.fa${k}{animation-name:fa${k}}`;
    return `<circle class="fa fa${k}" cx="${fx}" cy="${fy}" r="${k % 3 ? 1.7 : 2.4}" fill="${k % 2 ? C.acento : "#fff3b0"}" style="animation-delay:${r1(0.4 + k * 0.045)}s"/>`;
  }).join("");
  const brasa = e.peca ? `<circle class="brasa" cx="${fx}" cy="${fy}" r="5" fill="#fffbe6" filter="url(#${id}gl)"/>${faiscas}` : "";

  // à direita, o carimbo da prancha: estação, nome da peça e o andamento
  const quadrados = Array.from({ length: total }, (_, k) => `<rect x="${762 + k * 12}" y="29" width="8" height="8" rx="1.5" fill="${k < n ? C.holo : "none"}" stroke="${C.holo}" stroke-opacity="${k < n ? 1 : 0.5}"/>`).join("");
  const agindo = e.agindo ?? "SOLDANDO", feito = e.feito ?? "PEÇA INSTALADA";
  const carimbo = `
<rect x="600" y="18" width="260" height="124" rx="6" fill="${C.fundo2}" fill-opacity=".55" stroke="${C.linha}"/>
<text class="m" x="614" y="37" font-size="11" font-weight="700" fill="${C.acento}" letter-spacing="1">ESTAÇÃO ${String(n).padStart(2, "0")}/${String(total).padStart(2, "0")}</text>
${quadrados}
<path d="M600 48H860M600 110H860" stroke="${C.linha}"/>
<text x="614" y="78" font-size="${e.titulo.length > 14 ? 20 : 23}" font-weight="700" fill="${C.branco}">${esc(e.titulo)}</text>
<text x="614" y="99" font-size="12" fill="${C.texto}">${esc(e.desc)}</text>
<text class="m agindo" x="614" y="131" font-size="11" font-weight="700" fill="${C.acento}">${agindo}…</text>
<rect x="736" y="123" width="110" height="7" rx="3.5" fill="${C.metal}"/>
<rect class="barra" x="736" y="123" width="110" height="7" rx="3.5" fill="${C.acento}" style="animation-delay:.3s;animation-duration:${SOLDA - 0.3}s;animation-timing-function:linear"/>
<text class="m feito" x="614" y="131" font-size="11" font-weight="700" fill="${e.corFeito ?? C.holo}">${feito} ✓</text>`;

  return painel(W, H, `
<defs>${defsArmadura(C, id)}</defs>
${mini}
<path d="M182 22V138" stroke="${C.linha}" stroke-dasharray="2 5"/>
<text class="m" x="196" y="30" font-size="9.5" fill="${C.fraco}" letter-spacing=".5">${rotulo}</text>
${bancada}
<ellipse cx="${r1(rb.x + rb.largura / 2)}" cy="${r1(rb.y + rb.altura + 3)}" rx="30" ry="4" fill="${C.holo}" opacity=".25"/>
${rb.svg}
${brasa}
${carimbo}
`, { id, css: `${CSS_ARMADURA}${rb.css}${cssFaiscas}
.fa{opacity:0;animation-duration:.55s;animation-timing-function:ease-out;animation-iteration-count:${Math.round((SOLDA - 0.4) / 0.55)};animation-fill-mode:forwards}
.brasa{opacity:0;animation:brasa .12s steps(2) .4s ${Math.round((SOLDA - 0.4) / 0.12)} forwards}
@keyframes brasa{0%{opacity:1}50%{opacity:.35}100%{opacity:0}}
.agindo{opacity:0;animation:agindo ${SOLDA}s linear forwards}
@keyframes agindo{0%,96%{opacity:1}100%{opacity:0}}
.feito{animation:surge .5s ease-out ${SOLDA}s both}
.scan{animation:scan 2.6s ease-in-out infinite alternate}
@keyframes scan{from{transform:translateY(0)}to{transform:translateY(108px)}}
.feixe{animation:pulsa 1.3s ease-in-out infinite}` });
}

// ---------- 8. armadura montada (o fim da linha de montagem) ----------

function montagem() {
  const id = "am", W = 880, H = 470, ax = 250, ay = 32;
  const estados = Object.fromEntries(ORDEM.map((p) => [p, "pronta"]));
  // liga peça por peça, na ordem em que foram montadas
  const em = Object.fromEntries(ORDEM.map((p, i) => [p, r1(0.3 + i * 0.35)]));
  const rotulos = [
    ["capacete", [32, 40], "estação 05 · Radar"],
    ["ombros", [84, 100], "estação 07 · K.A.I."],
    ["reator", [16, 124], "estação 04 · Núcleo"],
    ["peitoral", [48, 168], "estação 03 · Sistemas"],
    ["bracos", [96, 232], "estação 02 · Arsenal"],
    ["pernas", [30, 344], "estação 06 · Intervalo"],
  ];
  // as linhas passam atrás da armadura; o ponto de encaixe e o texto ficam na frente
  const linhas = [], chamadas = rotulos.map(([p, [px_, py_], onde], i) => {
    const x = ax + px_, y = ay + py_, ly = 112 + i * 50, atraso = r1(2.6 + i * 0.15);
    linhas.push(`<path class="surge" style="animation-delay:${atraso}s" d="M${x} ${y}H${Math.max(x + 14, 372)}L${430} ${ly - 4}H${444}" fill="none" stroke="${C.linha}" stroke-width="1.2"/>`);
    return `<g class="surge" style="animation-delay:${atraso}s">
<circle cx="${x}" cy="${y}" r="3" fill="${C.acento}"/>
<text x="452" y="${ly}" font-size="15" font-weight="700" fill="${C.branco}">${esc(PECAS[p].nome)}${PECAS[p].par ? ` <tspan class="m" font-size="11" font-weight="400" fill="${C.fraco}">×2</tspan>` : ""}</text>
<text class="m" x="452" y="${ly + 17}" font-size="11" fill="${C.texto}">${esc(onde)}</text></g>`;
  }).join("");
  const rb = desenharRobo({ px: 4, x: 44, y: 326, aceno: true, ciclo: 8 });
  return painel(W, H, `
<defs>${defsArmadura(C, id)}</defs>
<circle cx="${ax}" cy="${ay + 205}" r="190" fill="url(#${id}h)" class="pulsa"/>
<circle class="gira l" cx="${ax}" cy="${ay + 205}" r="176" fill="none" stroke="${C.holo}" stroke-width="1" stroke-dasharray="2 7" opacity=".6"/>
<circle class="gira r" cx="${ax}" cy="${ay + 205}" r="160" fill="none" stroke="${C.holo}" stroke-width="1.5" stroke-dasharray="44 16 6 16" opacity=".35"/>
<ellipse class="pulsa" cx="${ax}" cy="${ay + 426}" rx="96" ry="11" fill="none" stroke="${C.holo}" stroke-width="2"/>
<ellipse cx="${ax}" cy="${ay + 426}" rx="64" ry="6" fill="${C.holo}" opacity=".3"/>
${linhas.join("")}
<g transform="translate(${ax} ${ay})">${desenharArmadura(C, id, estados, em)}</g>
${chamadas}
<text x="452" y="52" font-size="22" font-weight="700" fill="${C.branco}">Armadura montada</text>
<text class="m" x="452" y="74" font-size="11.5" fill="${C.fraco}">CHM-01 · 6 peças · 7 estações · piloto ${esc(d.nome.split(" ")[0])}</text>
<path d="M452 88H850" stroke="${C.linha}"/>
<path d="M452 418H850" stroke="${C.linha}"/>
<text class="m surge" x="452" y="440" font-size="11.5" font-weight="700" fill="${C.acento}" style="animation-delay:3.6s"><tspan class="pisca">●</tspan> TODOS OS SISTEMAS DA ARMADURA ONLINE</text>
${rb.svg}
<text class="m surge" x="${44 + rb.largura / 2}" y="${326 - 12}" font-size="10.5" font-weight="700" text-anchor="middle" fill="${C.acento}" style="animation-delay:3.2s">pronta, piloto.</text>
`, { id, css: `${CSS_ARMADURA}${rb.css}` });
}

// ---------- 9. canais ----------

function canal(c, i) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="44" viewBox="0 0 200 44" role="img">
<style>text{font-family:${MONO}}</style>
<rect x=".75" y=".75" width="198.5" height="42.5" rx="10" fill="${C.fundo1}" stroke="${C.linha}" stroke-width="1.5"/>
<path d="M8 16V8H16M192 28V36H184" fill="none" stroke="${C.holo}" stroke-width="2"/>
<text x="22" y="27" font-size="12" fill="${C.acento}" font-weight="700">0${i + 1}</text>
<text x="48" y="27" font-size="13" fill="${C.branco}">${esc(c.rotulo)}</text>
<text x="180" y="27" font-size="13" fill="${C.holo}" text-anchor="end">↗</text>
</svg>`;
}

// ---------- gravar ----------

await mkdir(saida, { recursive: true });
let gravados = 0;
for (const [tema, sufixo] of [["escuro", ""], ["claro", "-light"]]) {
  C = PALETAS[festa ? (tema === "escuro" ? "festaEscuro" : "festaClaro") : tema];
  const arquivos = {
    "hud-boot": abertura(),
    "nucleo": nucleo(),
    "radar": radar(),
    "terminal": terminal(),
    "sistemas": sistemas(),
    "armadura": montagem(),
  };
  estacoes().forEach((_, i) => (arquivos[`estacao-${i + 1}`] = estacao(i + 1)));
  config.arsenal.forEach((item, i) => (arquivos[`mark-${i + 1}`] = mark(item, i)));
  (config.canais ?? []).forEach((c, i) => (arquivos[`canal-${c.id}`] = canal(c, i)));
  for (const [nome, svg] of Object.entries(arquivos)) await writeFile(join(saida, `${nome}${sufixo}.svg`), svg);
  gravados += Object.keys(arquivos).length;
}
console.log(`CHM//OS: ${gravados} painéis (tema escuro e claro) em ${saida}${festa ? " (protocolo festa)" : ""}`);
