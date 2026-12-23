// Lê o RSS público de cada perfil: uma página por pessoa, uma de cada vez, sem login.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { validarConfig, lerFeed, juntar, aindaLe, dataLocal } from './placar.js';

const arquivo = (nome) => new URL(nome, import.meta.url);
const PAUSA_MS = 10_000;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function lerConfig() {
  return validarConfig(JSON.parse((await readFile(arquivo('jogadores.json'), 'utf8')).replace(/^\uFEFF/, '')));
}

export async function lerHistorico() {
  try {
    return JSON.parse(await readFile(arquivo('dados/historico.json'), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw e;
  }
}

async function salvar(historico) {
  await mkdir(arquivo('dados/'), { recursive: true });
  await writeFile(arquivo('dados/historico.tmp'), JSON.stringify(historico, null, 2));
  await rename(arquivo('dados/historico.tmp'), arquivo('dados/historico.json'));
}

async function baixar(usuario) {
  const r = await fetch(`https://letterboxd.com/${usuario}/rss/`, {
    headers: { 'user-agent': 'placar-letterboxd/0.1 (uso pessoal)' },
    signal: AbortSignal.timeout(20_000),
  });
  if (r.status === 404) throw new Error('Perfil não encontrado. Confira o nome em jogadores.json.');
  // Bloqueio não é contornado: fica o último número e tenta só na próxima rodada.
  if (r.status === 403 || r.status === 429) throw new Error('O Letterboxd recusou a leitura. Nova tentativa na próxima rodada.');
  if (!r.ok) throw new Error(`O Letterboxd respondeu com erro ${r.status}.`);
  return lerFeed(await r.text());
}

// folgaHoras: quanto antes do intervalo já pode ler (o agendamento do GitHub não é pontual).
export async function atualizar(folgaHoras = 0) {
  const { ano, jogadores, intervaloHoras } = await lerConfig();
  if (!aindaLe(ano, dataLocal())) return;
  const historico = await lerHistorico();
  const usuarios = [...new Set(jogadores.map((j) => j.usuario).filter(Boolean))];
  let primeiro = true;
  for (const u of usuarios) {
    const ultima = Date.parse(historico[u]?.tentativaEm ?? 0);
    if (Date.now() - ultima < (intervaloHoras - folgaHoras) * 3_600_000) continue;
    if (!primeiro) await espera(PAUSA_MS);
    primeiro = false;
    const agora = new Date().toISOString();
    try {
      historico[u] = juntar(historico[u], await baixar(u), agora);
      console.log(`${u}: lido`);
    } catch (e) {
      const erro = e.name === 'TimeoutError' || e.message === 'fetch failed' ? 'Sem resposta do Letterboxd. Confira a internet.' : e.message;
      historico[u] = { ...historico[u], tentativaEm: agora, erro };
      console.log(`${u}: ${erro}`);
    }
    await salvar(historico);
  }
}
