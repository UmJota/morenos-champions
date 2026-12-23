import test from 'node:test';
import assert from 'node:assert/strict';
import { limparUsuario, validarConfig, lerFeed, juntar, montarPlacar as montar, aindaLe } from './placar.js';

const item = (id, titulo, data) => `<item><guid isPermaLink="false">${id}</guid>${data ? `<letterboxd:watchedDate>${data}</letterboxd:watchedDate>` : ''}<letterboxd:filmTitle>${titulo}</letterboxd:filmTitle></item>`;
const rss = (...itens) => `<rss version="2.0"><channel>${itens.join('')}</channel></rss>`;
const config = (j, ano = 2026) => validarConfig({ ano, jogadores: [].concat(j) });
const montarPlacar = (c, h, hoje = `${c.ano}-12-22`) => montar(c, h, hoje);
const ler = (antes, ...itens) => juntar(antes, lerFeed(rss(...itens)), '2026-12-22T12:00:00Z');

test('aceita nome, @nome e link; recusa o resto', () => {
  for (const t of ['Ana_1', '@ana_1', 'https://letterboxd.com/ana_1/films/']) assert.equal(limparUsuario(t), 'ana_1');
  assert.equal(limparUsuario(''), '');
  assert.throws(() => limparUsuario('ana silva'));
});

test('feed: ignora listas e decodifica títulos', () => {
  assert.deepEqual(lerFeed(rss(item('w1', 'Tom &amp; Jerry &#039;92', '2026-01-02'), item('l1', 'Lista'))), { w1: { titulo: "Tom & Jerry '92", data: '2026-01-02' } });
  assert.throws(() => lerFeed('<html>Just a moment...</html>'));
});

test('acumula leituras sem contar duas vezes e separa o ano', () => {
  let h = ler(null, item('w1', 'A', '2025-12-31'), item('w2', 'B', '2026-01-01'));
  h = ler(h, item('w2', 'B', '2026-01-01'), item('w3', 'C', '2026-01-05'));
  const [l] = montarPlacar(config({ nome: 'Ana', usuario: 'ana' }), { ana: h }).linhas;
  assert.equal(l.total, 2);
  assert.equal(l.aviso, null);
});

test('soma os já contados só com filmes depois da data', () => {
  const h = ler(null, item('w1', 'A', '2026-12-20'), item('w2', 'B', '2026-12-22'));
  const j = { nome: 'Ana', usuario: 'ana', jaContados: 100, contadosAte: '2026-12-21' };
  assert.equal(montarPlacar(config(j), { ana: h }).linhas[0].total, 101);
  assert.equal(montarPlacar(config(j, 2027), { ana: h }).linhas[0].total, 0);
  assert.throws(() => config({ ...j, contadosAte: '' }));
});

test('avisa quando pode faltar filme', () => {
  const j = config({ nome: 'Ana', usuario: 'ana' });
  const parcial = ler(null, item('w5', 'A', '2026-06-01'));
  assert.match(montarPlacar(j, { ana: parcial }).linhas[0].aviso, /Pode faltar/);
  let h = ler(null, item('w1', 'A', '2025-12-31'));
  h = ler(h, item('w9', 'Z', '2026-03-01'));
  assert.match(montarPlacar(j, { ana: h }).linhas[0].aviso, /Pode faltar/);
});

test('empate divide a posição e quem não foi lido fica no fim', () => {
  const h = { a: ler(null, item('w1', 'A', '2026-01-01')), b: ler(null, item('w2', 'B', '2026-01-01')) };
  const { linhas } = montarPlacar(config([{ nome: 'C', usuario: 'c' }, { nome: 'A', usuario: 'a' }, { nome: 'B', usuario: 'b' }]), h);
  assert.deepEqual(linhas.map((l) => [l.nome, l.posicao, l.total]), [['A', 1, 1], ['B', 1, 1], ['C', null, null]]);
});

test('conta só de 1º de janeiro a 31 de dezembro', () => {
  const c = config({ nome: 'Ana', usuario: 'ana' }, 2027);
  const h = { ana: ler(null, item('w1', 'A', '2026-12-31'), item('w2', 'B', '2027-01-01'), item('w3', 'C', '2027-12-31'), item('w4', 'D', '2028-01-01')) };
  const antes = montarPlacar(c, {}, '2026-12-31');
  assert.deepEqual([antes.fase, antes.linhas[0].total, antes.linhas[0].posicao], ['antes', 0, null]);
  const fim = montarPlacar(c, h, '2028-01-02');
  assert.deepEqual([fim.fase, fim.linhas[0].total, fim.linhas[0].aviso], ['fim', 2, null]);
  assert.equal(montarPlacar(c, h, '2027-01-01').fase, 'valendo');
  assert.deepEqual([aindaLe(2027, '2028-01-07'), aindaLe(2027, '2028-01-08')], [true, false]);
});

test('perfil vazio na primeira leitura não gera aviso falso depois', () => {
  const h = ler(ler(null), item('w1', 'A', '2027-01-03'));
  const [l] = montarPlacar(config({ nome: 'Ana', usuario: 'ana' }, 2027), { ana: h }).linhas;
  assert.deepEqual([l.total, l.aviso], [1, null]);
});
