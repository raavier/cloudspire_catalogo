# Torre das Nuvens

App pessoal, de acesso restrito: catálogo de um jogo de tabuleiro. Este repositório tem só o código; imagens e textos ficam num repositório privado.

- `index.html`, `estilo.css`, `app.js`: as telas, sem dependências. O endereço (`#/peca/177`, `#/faccoes/Keel`…) diz qual mostrar.
- Os textos aparecem em português (campos `pt` dos dados); o botão "Ver o original em inglês" troca, e a escolha fica no aparelho.
- `nucleo.js`: lê `catalogo.json` e as imagens do repositório privado e guarda no aparelho.
- `conta.js`: criar conta e entrar.

## Contas

São as mesmas do Cavaleiro Mago (projeto `cavaleiro-mago` do Firebase). As regras do Firestore, o painel Pessoas e a chave dos dados ficam no repositório `mk_catalogo`. Este app só grava ao criar uma conta.

A chave do GitHub, em `segredos/github`, é só de leitura e precisa alcançar os dois repositórios de dados. Sem isso, o app avisa que ela ainda não alcança o repositório dele.

## Dados

`cloudspire_catalogo_dados` (privado) é gerado pelo projeto `cloudspire`, com `tools/catalogador/exportar.py`. Para atualizar: exportar e dar push lá. O app percebe a versão nova ao abrir, sem publicar de novo.

## Testar e publicar

```
PLAYWRIGHT=/pasta/node_modules/playwright node testes/navegador.mjs [pasta das fotos]
./publicar.sh
```

O teste imita o Firebase e o GitHub, abre todas as páginas e precisa de `cloudspire_catalogo_dados` ao lado. `publicar.sh` publica o último commit em https://torre-das-nuvens.web.app. Mudou algum `.js` ou `.css`? Some 1 no `?v=` do `index.html`: o navegador guarda esses arquivos por um ano.
