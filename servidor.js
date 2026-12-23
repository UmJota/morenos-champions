import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { lerConfig, lerHistorico, atualizar } from './leitor.js';
import { montarPlacar } from './placar.js';

const PORTA = 3210;
const pagina = new URL('publico/index.html', import.meta.url);

createServer(async (req, res) => {
  const responder = (status, tipo, corpo) => {
    res.writeHead(status, { 'content-type': `${tipo}; charset=utf-8`, 'cache-control': 'no-store' });
    res.end(corpo);
  };
  try {
    if (req.url === '/') return responder(200, 'text/html', await readFile(pagina));
    if (req.url === '/placar.json') {
      return responder(200, 'application/json', JSON.stringify(montarPlacar(await lerConfig(), await lerHistorico())));
    }
    responder(404, 'text/plain', 'Não encontrado');
  } catch (e) {
    responder(500, 'application/json', JSON.stringify({ erro: e.message }));
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`Placar em http://localhost:${PORTA}  (feche esta janela para parar)`));

// A cada 5 minutos vê se alguém já passou do intervalo; só então abre o perfil.
async function rodada() {
  try { await atualizar(); } catch (e) { console.error(e.message); }
  setTimeout(rodada, 5 * 60_000);
}
rodada();
