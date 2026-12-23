# Morenos Champions (placar do Letterboxd)

O placar fica no GitHub Pages. O GitHub Actions lê os perfis a cada 6 horas (`.github/workflows/placar.yml`), guarda o histórico e publica a página.

Para ler na hora: no GitHub, aba Actions, "Atualizar placar", "Run workflow".

Para ver neste PC, abra `iniciar.cmd` (http://localhost:3210). Essa cópia guarda o próprio histórico e não altera o site.

## O campeonato

Conta os filmes vistos de 1º de janeiro a 31 de dezembro de 2027. Antes disso, todo mundo aparece com zero. Depois, o placar lê por mais 7 dias, para pegar filme de dezembro registrado com atraso, e para.

## Colocar os nomes

Edite `jogadores.json`, de preferência antes de 1º de janeiro:

- `nome`: como aparece no placar.
- `usuario`: o nome no Letterboxd (`letterboxd.com/ESTE_NOME`).

Editando pelo site do GitHub, o placar é publicado de novo sozinho.

## Como a leitura funciona

- Abre só o RSS público de cada perfil, um por vez, com 10 segundos de pausa, a cada 6 horas (`intervaloHoras`, mínimo 1).
- O RSS traz só os registros mais recentes. Por isso o placar guarda o que já leu em `dados/historico.json`.
- Se as leituras falharem por muito tempo e alguém registrar muitos filmes, pode faltar algum; quando percebe isso, a página avisa.
- Conta registros do diário, com data, incluindo filmes revistos. Filme marcado como visto sem data não aparece no RSS.
- Registro apagado no Letterboxd depois de lido continua contando aqui.

## Corrigir um total

Se o placar perder filmes (leituras falhando por muito tempo, por exemplo), acrescente ao jogador `"jaContados": 40, "contadosAte": "2027-05-10"`: o total do ano no perfil dele e o dia em que você olhou. O placar soma só os filmes com data posterior.
