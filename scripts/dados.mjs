// Carrega os dados do GitHub que alimentam o HUD e os resume em números prontos para desenhar.
// Usado por hud.mjs (desenha os painéis) e kai.mjs (responde aos comandos das issues).

import { readFile } from "node:fs/promises";

export const QUERY = `query($login:String!){user(login:$login){name login createdAt followers{totalCount}
  contributionsCollection{totalCommitContributions totalPullRequestContributions totalIssueContributions
    totalPullRequestReviewContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}
  repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,orderBy:{field:PUSHED_AT,direction:DESC}){totalCount
    nodes{name description pushedAt createdAt stargazerCount isFork primaryLanguage{name color}
      languages(first:8,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}}}`;

export async function carregarUsuario({ usuario, entrada }) {
  if (entrada) {
    const texto = await readFile(entrada, "utf8");
    return JSON.parse(texto.slice(texto.indexOf("{"))).data.user;
  }
  const token = process.env.GITHUB_TOKEN;
  if (!token || !usuario) throw new Error("Faltam GITHUB_TOKEN e/ou --usuario.");
  const resp = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "oficina-hud" },
    body: JSON.stringify({ query: QUERY, variables: { login: usuario } }),
  });
  const json = await resp.json();
  if (!resp.ok || json.errors) throw new Error(`GraphQL falhou: ${resp.status} ${JSON.stringify(json.errors ?? json)}`);
  return json.data.user;
}

const DIA = 864e5;

export function resumir(user, config, agora = new Date()) {
  const cc = user.contributionsCollection;
  const dias = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays).map((d) => ({ data: d.date, n: d.contributionCount }));
  const semanas = cc.contributionCalendar.weeks.map((w) => w.contributionDays.reduce((s, d) => s + d.contributionCount, 0));

  // sequência atual: hoje ainda sem commit não quebra a sequência
  let i = dias.length - 1;
  if (i >= 0 && dias[i].n === 0) i--;
  let seqAtual = 0;
  while (i >= 0 && dias[i].n > 0) { seqAtual++; i--; }
  let seqMax = 0, corrida = 0;
  for (const d of dias) { corrida = d.n > 0 ? corrida + 1 : 0; seqMax = Math.max(seqMax, corrida); }
  const pico = dias.reduce((a, d) => (d.n > a.n ? d : a), { data: null, n: 0 });

  const ocultar = new Set((config.ocultar ?? []).map((s) => s.toLowerCase()));
  ocultar.add(user.login.toLowerCase());
  const repos = user.repositories.nodes
    .filter((r) => !r.isFork && !ocultar.has(r.name.toLowerCase()))
    .map((r) => ({
      nome: r.name,
      descricao: r.description,
      pushedAt: r.pushedAt,
      criadoEm: r.createdAt,
      dias: Math.max(0, Math.floor((agora - new Date(r.pushedAt)) / DIA)),
      linguagem: r.primaryLanguage?.name ?? "—",
      cor: r.primaryLanguage?.color ?? "#8b949e",
      estrelas: r.stargazerCount,
      langs: r.languages.edges,
    }));

  const porLingua = new Map();
  for (const r of repos) for (const e of r.langs) {
    const atual = porLingua.get(e.node.name) ?? { nome: e.node.name, cor: e.node.color ?? "#8b949e", bytes: 0 };
    atual.bytes += e.size;
    porLingua.set(e.node.name, atual);
  }
  const totalBytes = [...porLingua.values()].reduce((s, l) => s + l.bytes, 0) || 1;
  const ordenadas = [...porLingua.values()].sort((a, b) => b.bytes - a.bytes);
  const linguagens = ordenadas.slice(0, 5).map((l) => ({ ...l, pct: (l.bytes / totalBytes) * 100 }));
  const resto = ordenadas.slice(5).reduce((s, l) => s + l.bytes, 0);
  if (resto > 0) linguagens.push({ nome: "Outras", cor: "#5b6b78", bytes: resto, pct: (resto / totalBytes) * 100 });

  return {
    nome: user.name ?? user.login,
    login: user.login,
    criadoEm: user.createdAt,
    seguidores: user.followers.totalCount,
    total: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions,
    prs: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    revisoes: cc.totalPullRequestReviewContributions ?? 0,
    dias, semanas, seqAtual, seqMax, pico,
    repos, linguagens,
  };
}

// Os projetos que aparecem na página: só os do arsenal (os mesmos do README do perfil), nunca a
// lista inteira de repositórios. Os da empresa vêm sem data, porque o repositório é privado.
export function vitrine(d, config) {
  return config.arsenal.map((a) => {
    if (a.classificado) return { nome: a.nome, mark: a.mark, classificado: true, dias: null, linguagem: "repositório da empresa", cor: "#8b949e" };
    const r = d.repos.find((x) => x.nome.toLowerCase() === String(a.repo).toLowerCase());
    // "linguagem" no config corrige quando a principal do GitHub engana (o Barbú aparece como HTML)
    const [linguagem, cor] = a.linguagem ?? [r?.linguagem ?? "—", r?.cor ?? "#8b949e"];
    return { nome: a.nome, mark: a.mark, repo: a.repo, classificado: false, dias: r?.dias ?? null, linguagem, cor };
  });
}

// o mais recente entre os públicos da vitrine
export function maisQuente(lista) {
  return lista.filter((p) => p.dias != null).sort((a, b) => a.dias - b.dias)[0] ?? null;
}

export function horaBrasilia(data) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(data).map((x) => [x.type, x.value]),
  );
  return { dia: `${p.day}/${p.month}`, hora: `${p.hour}:${p.minute}`, h: Number(p.hour) };
}

export function saudacao(h) {
  return h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite";
}

export function quandoFoi(dias) {
  return dias === 0 ? "hoje" : dias === 1 ? "ontem" : `há ${dias} dias`;
}
