#!/bin/sh
# Publica no Firebase Hosting (https://torre-das-nuvens.web.app) o último commit, e só os arquivos do app.
# O site fica no projeto cavaleiro-mago, ao lado do Cavaleiro Mago; "site", no firebase.json, garante que só este muda.
# Antes: npx firebase-tools@14 login. Some 1 no ?v= quando mudar algum .js ou .css.
set -e
cd "$(dirname "$0")"
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
git archive HEAD firebase.json index.html nucleo.js conta.js app.js estilo.css icone.svg icones manifest.webmanifest fontes jogo | tar -x -C "$d"
cd "$d"
# Os .js ficam guardados no aparelho por um ano: cada import leva o mesmo ?v= da página.
v=$(sed -n 's/.*jogo\.js?v=\([0-9]*\).*/\1/p' jogo/index.html)
sed -i "s/\(from '\.[^']*\.js\)'/\1?v=$v'/g" jogo/jogo.js jogo/motor/*.js jogo/tela/*.js
if grep -hE "from '\.[^']*\.js'" jogo/jogo.js jogo/motor/*.js jogo/tela/*.js; then echo 'import sem versão'; exit 1; fi
npx -y firebase-tools@14 deploy --only hosting --project cavaleiro-mago --non-interactive
