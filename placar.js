// Regras do placar: sem rede e sem disco, para dar para testar.

export const dataLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const fase = (ano, hoje) => (hoje < `${ano}-01-01` ? 'antes' : hoje > `${ano}-12-31` ? 'fim' : 'valendo');

// Depois do fim, lê por mais 7 dias para pegar filme de dezembro registrado com atraso.
export const aindaLe = (ano, hoje) => hoje <= `${ano + 1}-01-07`;

// Aceita "nome", "@nome" ou o link do perfil. Vazio continua vazio.
export function limparUsuario(texto) {
  const u = String(texto ?? '').trim()
    .replace(/^(https?:\/\/)?(www\.)?letterboxd\.com\//i, '')
    .replace(/^@/, '').replace(/\/.*$/, '').toLowerCase();
  if (u && !/^[a-z0-9_]+$/.test(u)) throw new Error(`Usuário inválido em jogadores.json: "${texto}"`);
  return u;
}

export function validarConfig(c) {
  if (!Number.isInteger(c.ano)) throw new Error('"ano" precisa ser um número, como 2026.');
  if (!Array.isArray(c.jogadores) || !c.jogadores.length) throw new Error('"jogadores" está vazio.');
  const jogadores = c.jogadores.map((j) => {
    const usuario = limparUsuario(j.usuario);
    const jaContados = j.jaContados ?? 0;
    const contadosAte = j.contadosAte ?? '';
    if (!Number.isInteger(jaContados) || jaContados < 0) throw new Error(`"jaContados" de ${j.nome} precisa ser um número inteiro.`);
    if (contadosAte && !/^\d{4}-\d{2}-\d{2}$/.test(contadosAte)) throw new Error(`"contadosAte" de ${j.nome} precisa ser uma data como 2026-12-22.`);
    if (usuario && jaContados > 0 && !contadosAte) throw new Error(`Preencha "contadosAte" de ${j.nome}, senão filmes podem contar duas vezes.`);
    return { nome: j.nome || usuario || 'Sem nome', usuario, jaContados, contadosAte };
  });
  // Mínimo de 1 hora entre leituras do mesmo perfil.
  return { ano: c.ano, intervaloHoras: Math.max(1, Number(c.intervaloHoras) || 6), jogadores };
}

const entidades = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decodificar = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (tudo, e) => {
  if (e[0] !== '#') return entidades[e] ?? tudo;
  return String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
});

// Só entram itens do diário (com data em que o filme foi visto). Listas ficam fora.
export function lerFeed(xml) {
  if (!/<rss[\s>]/.test(xml)) throw new Error('A resposta não é um feed RSS.');
  const filmes = {};
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const campo = (tag) => item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim();
    const id = campo('guid');
    const data = campo('letterboxd:watchedDate');
    if (id && data) filmes[id] = { titulo: decodificar(campo('letterboxd:filmTitle') ?? 'Sem título'), data };
  }
  return filmes;
}

// Junta a leitura nova ao que já estava guardado.
export function juntar(antes, feed, agora) {
  const novos = Object.keys(feed);
  const guardados = antes?.filmes ?? {};
  const semLigacao = Object.keys(guardados).length > 0 && novos.length > 0 && !novos.some((id) => id in guardados);
  return {
    filmes: { ...guardados, ...feed },
    // Data mais antiga que a primeira leitura alcançou.
    desde: antes?.lidoEm ? antes.desde : (Object.values(feed).map((f) => f.data).sort()[0] ?? null),
    // Nenhum filme em comum com a leitura anterior: pode ter faltado algum no meio.
    lacunaEm: semLigacao ? agora.slice(0, 10) : antes?.lacunaEm ?? null,
    lidoEm: agora, tentativaEm: agora, erro: null,
  };
}

function linhaReal(j, ano, h) {
  const baseVale = j.contadosAte.startsWith(`${ano}-`);
  const corte = baseVale ? j.contadosAte : `${ano - 1}-12-31`;
  const doAno = Object.values(h?.filmes ?? {}).filter((f) => f.data.startsWith(`${ano}-`)).sort((a, b) => b.data.localeCompare(a.data));
  const lidos = doAno.filter((f) => f.data > corte).length;
  const temNumero = Boolean(h?.lidoEm) || baseVale;
  let aviso = h?.erro ?? null;
  if (!aviso && h?.lidoEm && ((h.desde && h.desde > corte) || (h.lacunaEm && h.lacunaEm > corte))) {
    aviso = 'Pode faltar filme: confira o total no perfil e preencha "jaContados".';
  }
  return {
    nome: j.nome, usuario: j.usuario, exemplo: false,
    total: temNumero ? (baseVale ? j.jaContados : 0) + lidos : null,
    ultimo: doAno[0] ?? null, aviso, lidoEm: h?.lidoEm ?? null,
  };
}

export function montarPlacar(config, historico, hoje = dataLocal()) {
  const agora = fase(config.ano, hoje);
  const linhas = config.jogadores.map((j) => {
    if (!j.usuario) return { nome: j.nome, usuario: '', exemplo: true, total: 0, ultimo: null, aviso: null, lidoEm: null };
    const l = linhaReal(j, config.ano, historico[j.usuario]);
    return agora === 'antes' ? { ...l, total: 0 } : l;
  }).sort((a, b) => (b.total ?? -1) - (a.total ?? -1));
  const alguemPontuou = linhas.some((l) => l.total > 0);
  for (const l of linhas) l.posicao = l.total === null || !alguemPontuou ? null : 1 + linhas.filter((o) => (o.total ?? -1) > l.total).length;
  return { ano: config.ano, fase: agora, intervaloHoras: config.intervaloHoras, linhas };
}
