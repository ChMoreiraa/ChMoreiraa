// K.A.I. (Kernel de Assistência Inteligente): responde a quem abre uma issue com "kai: <comando>".
// Comenta a resposta na issue, fecha a issue e anota o comando em comandos.json, que o hud.mjs
// desenha no terminal do README. "kai: protocolo festa" deixa o painel inteiro dourado por 1 hora.
//
// O título e o corpo da issue são texto de estranhos: nada deles vai para o shell, e na resposta
// só entra o comando reconhecido, nunca o texto que a pessoa escreveu.
//
// Uso (na Action):  node scripts/kai.mjs --log dist/comandos.json
// Teste local:      node scripts/kai.mjs --evento evento.json --entrada dados/amostra.json --log x.json --seco

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { carregarUsuario, resumir, vitrine, maisQuente, horaBrasilia, quandoFoi } from "./dados.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1]?.startsWith("--") ? true : all[i + 1] ?? true]);
    return acc;
  }, []),
);
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(join(raiz, "hud.config.json"), "utf8"));
const evento = JSON.parse(await readFile(args.evento ?? process.env.GITHUB_EVENT_PATH, "utf8"));
const repo = process.env.GITHUB_REPOSITORY ?? config.repositorio;
const issue = evento.issue;
const login = String(evento.sender?.login ?? issue.user.login).replace(/[^A-Za-z0-9-]/g, "");

if (evento.sender?.type === "Bot") process.exit(0);
const m = /^\s*kai\s*[:,.-]?\s*(.*)$/i.exec(issue.title ?? "");
if (!m) process.exit(0);
const pedido = m[1].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const COMANDOS = [
  ["festa", /festa|party/],
  ["status", /status|relatorio|diagnostico/],
  ["scan", /scan|radar|varre/],
  ["arsenal", /arsenal|projetos|mark/],
  ["contato", /contato|contratar|hire|linkedin/],
  ["piada", /piada|joke|humor/],
];
const comando = COMANDOS.find(([, re]) => re.test(pedido))?.[0] ?? "ajuda";

let log = { entradas: [], festaAte: null, festaPor: null };
try { log = { ...log, ...JSON.parse(await readFile(args.log, "utf8")) }; } catch { /* primeiro comando */ }

const agora = new Date();
const precisaDados = ["status", "scan", "arsenal"].includes(comando);
const d = precisaDados
  ? resumir(await carregarUsuario({ usuario: process.env.GITHUB_REPOSITORY_OWNER ?? repo.split("/")[0], entrada: args.entrada }), config, agora)
  : null;

const caixa = (titulo, linhas) => {
  const w = 46;
  const lin = (t) => `│ ${t.padEnd(w - 2)} │`;
  return ["```", `╭─ ${titulo} ${"─".repeat(Math.max(0, w - titulo.length - 3))}╮`, ...linhas.map(lin), `╰${"─".repeat(w)}╯`, "```"].join("\n");
};
const par = (k, v) => `${k.padEnd(24, ".")} ${v}`;

const PIADAS = [
  "Existem 10 tipos de pessoas: as que entendem binário e as que não entendem.",
  "Meu código não tem bugs. Ele desenvolve funcionalidades aleatórias.",
  "Funciona na minha máquina. Então vamos mandar a minha máquina para produção.",
  "Um SQL entra num bar, vai até duas mesas e pergunta: posso fazer um JOIN?",
  "Programar é 10% escrever código e 90% entender por que ele não funciona.",
  "O agente de IA revisou meu PR e pediu ajuste. Na minha própria piada.",
];

let corpo, resposta;
const ate = (data) => horaBrasilia(data).hora;
switch (comando) {
  case "status": {
    const lingua = d.linguagens[0]?.nome ?? "—";
    corpo = caixa("K.A.I. · relatório de status", [
      par("contribuições (12 m)", d.total.toLocaleString("pt-BR")),
      par("commits", String(d.commits)),
      par("pull requests", String(d.prs)),
      par("sequência atual", `${d.seqAtual} dias`),
      par("maior sequência", `${d.seqMax} dias`),
      par("linguagem dominante", lingua),
      par("alvo mais quente", maisQuente(vitrine(d, config))?.nome ?? "—"),
    ]);
    resposta = "relatório de status enviado";
    break;
  }
  case "scan": {
    // só os projetos da vitrine (os do arsenal), nunca a lista inteira de repositórios
    const lista = vitrine(d, config);
    const alvos = lista.map((p, i) => p.classificado
      ? `${i + 1}. **${p.nome}** · repositório da empresa · sinal criptografado`
      : `${i + 1}. [**${p.nome}**](https://github.com/${d.login}/${p.repo}) · ${p.linguagem} · último push ${p.dias == null ? "—" : quandoFoi(p.dias)}`);
    corpo = `📡 **Varredura completa.** ${lista.length} projetos em destaque no radar:\n\n${alvos.join("\n")}`;
    resposta = `varredura: ${lista.length} projetos no radar`;
    break;
  }
  case "arsenal": {
    const itens = config.arsenal.map((a) => `- **Mark ${a.mark} · ${a.nome}**: ${a.resumo} ${a.classificado ? "_(classificado: repositório da empresa)_" : `[ver projeto](https://github.com/${d.login}/${a.repo})`}`);
    corpo = `🛠️ **Arsenal da oficina**\n\n${itens.join("\n")}`;
    resposta = `arsenal listado: ${config.arsenal.length} marks`;
    break;
  }
  case "contato": {
    corpo = `📨 **Canal seguro aberto.**\n\n${(config.canais ?? []).map((c) => `- [${c.rotulo}](${c.url})`).join("\n")}\n\nO humano responsável costuma responder mais rápido pelo LinkedIn.`;
    resposta = "canais de contato enviados";
    break;
  }
  case "piada": {
    const p = PIADAS[(issue.number ?? 0) % PIADAS.length];
    corpo = `🎭 ${p}\n\n<sub>K.A.I. está em treinamento de humor. Nível atual: tio do pavê.</sub>`;
    resposta = "piada entregue (qualidade não garantida)";
    break;
  }
  case "festa": {
    const ativa = log.festaAte && new Date(log.festaAte) > agora;
    if (ativa) {
      corpo = `🎉 O protocolo festa já está ativo, acionado por **${log.festaPor}**, até ${ate(new Date(log.festaAte))} (horário de Brasília). Aproveite enquanto dura.`;
      resposta = "protocolo festa já estava ativo";
    } else {
      log.festaAte = new Date(agora.getTime() + 3600e3).toISOString();
      log.festaPor = login;
      corpo = `🎉 **PROTOCOLO FESTA ATIVADO.**\n\nO reator do README ficou dourado, com confete, para todo mundo que abrir a página até ${ate(new Date(log.festaAte))} (horário de Brasília). Seu nome está na faixa do painel. Leva cerca de um minuto para aparecer.`;
      resposta = `protocolo festa ativado até ${ate(new Date(log.festaAte))}`;
    }
    break;
  }
  default:
    corpo = `🤖 Comando não reconhecido. Eu entendo:\n\n| Comando | O que faz |\n|---|---|\n| \`kai: status\` | relatório do sistema com os números do momento |\n| \`kai: scan\` | varredura dos repositórios mais ativos |\n| \`kai: arsenal\` | lista dos projetos (marks) |\n| \`kai: contato\` | canais para falar com o humano responsável |\n| \`kai: piada\` | humor de máquina |\n| \`kai: protocolo festa\` | deixa o README dourado por 1 hora |`;
    resposta = "lista de comandos enviada";
}

const rodape = `\n\n---\n<sub>K.A.I. · Kernel de Assistência Inteligente da oficina · seu comando entrou no registro do README. Esta issue fecha sozinha.</sub>`;
const mensagem = `Olá, **${login}**.\n\n${corpo}${rodape}`;

log.entradas = [...(log.entradas ?? []), { quando: agora.toISOString(), login, comando: comando === "festa" ? "protocolo festa" : comando, resposta, issue: issue.number }].slice(-20);

if (args.seco) {
  console.log(mensagem);
} else {
  const api = (caminho, metodo, corpoJson) => fetch(`https://api.github.com/repos/${repo}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "oficina-kai" },
    body: JSON.stringify(corpoJson),
  }).then((r) => { if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status}`); });
  await api(`/issues/${issue.number}/comments`, "POST", { body: mensagem });
  await api(`/issues/${issue.number}`, "PATCH", { state: "closed", state_reason: "completed" });
}
await mkdir(dirname(args.log), { recursive: true });
await writeFile(args.log, JSON.stringify(log, null, 2));
console.log(`K.A.I.: ${login} → ${comando}`);
