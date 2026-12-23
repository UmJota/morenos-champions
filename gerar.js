// Usado pelo GitHub Actions: lê os perfis e monta a pasta "site" para publicar.
import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { lerConfig, lerHistorico, atualizar } from './leitor.js';
import { montarPlacar } from './placar.js';

// "--agora" ignora o intervalo entre leituras.
await atualizar(process.argv.includes('--agora') ? Infinity : 1);
await mkdir('site', { recursive: true });
await copyFile('publico/index.html', 'site/index.html');
await writeFile('site/placar.json', JSON.stringify(montarPlacar(await lerConfig(), await lerHistorico())));
