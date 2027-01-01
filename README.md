# Torre das Nuvens

App pessoal, de acesso restrito: catálogo de um jogo de tabuleiro e cenários solo jogáveis. Este repositório tem só o código; imagens e textos ficam num repositório privado.

- `index.html`, `estilo.css`, `app.js`: as telas, sem dependências. O endereço (`#/peca/177`, `#/faccoes/Keel`…) diz qual mostrar.
- Os textos aparecem em português (campos `pt` dos dados); o botão "Ver o original em inglês" troca, e a escolha fica no aparelho.
- `nucleo.js`: lê `catalogo.json` e as imagens do repositório privado e guarda no aparelho.
- `conta.js`: criar conta e entrar.
- `fontes/`: Cinzel e Alegreya Sans, com as licenças (OFL).

## Jogo

- `jogo/motor/`: as regras, sem tela. A partida é determinística: `{config, respostas}` refaz tudo, e é isso que se guarda. Cada arquivo estende o anterior: `nucleo` (perguntas, sorteio, desfazer), `tabuleiro` (consultas), `combate`, `movimento`, `fases` (Market, Build, Prep), `partida` (set-up, Onslaught, fim).
- `jogo/jogo.js`: a tela. Mostra o pedido atual do motor e devolve a opção escolhida. Em `jogo/tela/`:
  - `cenas.js`: guarda como estava a mesa a cada linha do diário e junta as linhas em cenas, mostradas uma a uma. Usa as etiquetas que o motor põe em `diz` (`k`, o tipo; `q`, quem fez; `a`, quem sofreu), que não mudam regra nem sorteio.
  - `mapa.js`: mapa, câmera, gestos e efeitos. `cartao.js`: as fichas de informação (flutuam com o mouse; no toque, abrem embaixo). `ajuda.js`: explicações das perguntas e das cenas. `util.js`: elementos e ícones.
  - `inicio.js`: a tela inicial (partidas, cenários, estatísticas, novidades). `unidades.js` e `tabuleiro.js`: o que cada facção tem. `livro.js`: a história, as regras na íntegra e os objetivos do cenário.
- `jogo/online.js`: as partidas, no aparelho e na conta (`cs_partidas`), e as estatísticas (`cs_estatisticas`). Sem conexão ou sem permissão, o jogo segue no aparelho e envia depois.
- `jogo/relato.js`: relatar, sugerir ou elogiar (`cs_relatos`). `ferramentas/relatos.mjs` lê, refaz a partida e responde.
- `jogo/novidades.js`: uma entrada por versão publicada; um teste cobra a da versão atual.
- O cenário (mapa, waves, objetivos) vem de `jogo` no `catalogo.json`. Mudou uma regra de modo que partidas guardadas não se refaçam? Some 1 em `VERSAO`, no `jogo.js`.

## Contas

São as mesmas do Cavaleiro Mago (projeto `cavaleiro-mago` do Firebase). As regras do Firestore, o painel Pessoas e a chave dos dados ficam no repositório `mk_catalogo`. As coleções deste app começam com `cs_`; `testes/regras.test.mjs` testa as regras delas no emulador (o uso está no começo do arquivo).

A chave do GitHub, em `segredos/github`, é só de leitura e precisa alcançar os dois repositórios de dados. Sem isso, o app avisa que ela ainda não alcança o repositório dele.

## Dados

`cloudspire_catalogo_dados` (privado) é gerado pelo projeto `cloudspire`, com `tools/catalogador/exportar.py`. Para atualizar: exportar e dar push lá. O app percebe a versão nova ao abrir, sem publicar de novo.

## Ler uma partida pelo ID

Toda partida tem um ID e um endereço, `https://torre-das-nuvens.web.app/jogo/#p/<id>`, que abre direto nela. O ID aparece também na tela da partida e na lista. Quando alguém mandar o ID ou o endereço, comece por aqui, antes de perguntar o que aconteceu:

```
node ferramentas/relatos.mjs partidas              # as mais recentes
node ferramentas/relatos.mjs partida <id>          # como está agora
node ferramentas/relatos.mjs partida <id> diario   # tudo o que aconteceu, com cada escolha
```

A ferramenta só lê, com a conta do robô de ajuda, e refaz a partida com o motor deste repositório.

## Testar e publicar

```
(cd jogo && npm test)
PLAYWRIGHT=/pasta/node_modules/playwright node testes/navegador.mjs [pasta das fotos]
PLAYWRIGHT=/pasta/node_modules/playwright node testes/jogo.mjs [pasta das fotos]   # SO=conta,toque roda só essas partes
./publicar.sh
```

Os testes de navegador imitam o Firebase e o GitHub; todos precisam de `cloudspire_catalogo_dados` ao lado. `publicar.sh` publica o último commit em https://torre-das-nuvens.web.app. Mudou algum `.js` ou `.css`? Some 1 no `?v=` do `index.html` e do `jogo/index.html`: o navegador guarda esses arquivos por um ano.
