# choroBook

Partituras de choro para ouvir e tocar junto no navegador: melodia, cifra e violão de 7 cordas. Site estático, sem etapa de build, feito para o GitHub Pages.

## Rodar localmente

    python3 -m http.server 8000

Abra http://localhost:8000 (abrir o `index.html` direto do disco não funciona, porque a página busca os dados por HTTP).

## Publicar

No GitHub: Settings → Pages → Deploy from a branch → `main`, pasta `/ (root)`.

## Estrutura

- `index.html`, `js/lista.js`: página inicial, com busca por música, autor e tom
- `musica.html`, `js/player.js`: player, igual para todas (`musica.html?m=<slug>`)
- `js/gravura.js`: lê a transcrição e monta na hora a partitura (SVG), a sequência tocada e o MIDI; `js/glifos.json` tem os desenhos das notas e sinais
- `js/pdf.js`: gera na hora, no navegador, o PDF da partitura com a versão e o tom escolhidos. A diagramação é própria, diferente da tela: compassos de largura fixa (só um compasso cheio demais ocupa dois lugares), linhas que não esticam, a mesma distância entre todas as linhas e o máximo de linhas em cada folha (o branco que sobra fica no fim da última; `paraFolhas()`, em `js/gravura.js`, e `diagrama()`, em `js/pdf.js`)
- Leitura (Ajustes → Partitura): partes que aparecem (melodia, cifra e baixaria, em qualquer combinação), tamanho das letras, compassos por linha, melodia para instrumento em si bemol (com ou sem as cifras) e baixaria em clave de fá; muda só o desenho e o PDF, nunca o som (`VISTA`, em `js/gravura.js`)
- Braço e tablatura (Ajustes → Instrumentos): opcionais; a digitação é sugerida por `finger()`, em `js/player.js`
- Mudança de tom: `transpor()`, em `js/gravura.js`, muda notas, cifras e armadura antes de desenhar; não há arquivo por tom
- `musicas/<slug>/musica.json`: título, autor, gênero, fonte, tom e andamento; `tags` (opcional) são etiquetas que aparecem na lista e no player e entram na busca, como `["JP2L"]`, das partituras do site Doce de Choro
- `musicas/<slug>/transcricao.txt`: notas, cifras e forma da música
- `musicas/<slug>/variacoes/<id>.txt` (opcional): outras versões da melodia, do 7 cordas ou da cifra, só com o que muda na versão base
- `musicas/index.json`: lista das músicas com partitura, gerada por `tools/indice.py`
- `musicas/catalogo.json`: músicas do livro sem partitura aqui (autor, tom e página), escrita à mão; ao transcrever uma delas, tire-a daqui
- As explicações ficam só na página inicial (`index.html`). As `notas` do `musica.json` são guardadas, mas não aparecem no player.
- `sw.js`, `js/offline.js`: uso sem internet. O primeiro responde com a cópia guardada quando não há rede; o segundo guarda as músicas escolhidas (uma a uma ou todas, a partir de `musicas/index.json`) e cuida do botão de instalar. Ao criar um arquivo novo de código, imagem ou som, ponha-o em `FIXOS`, em `js/offline.js`
- `sobre.html`: quem faz o app
- `icones/`, `favicon.ico`, `manifest.webmanifest`: logo (`logo.webp`; `logo-escuro.webp` no modo escuro), ícones do app instalado, da aba do navegador (só a clave, para ler em tamanho pequeno) e imagem de prévia de links (`previa.jpg`, com o endereço do GitHub Pages escrito em `index.html` e `musica.html`)
- `sons/`: gravações dos instrumentos, compartilhadas. `pandeiro.mp3` tem quatro gravações de cada toque, montadas com amostras CC0 (Versilian Community Sample Library)
- Violão da cifra: a batida muda com o gênero da música (choro, valsa, choro-canção, samba, maxixe e tango, polca, schottisch, baião, frevo, mazurca). Os desenhos estão em `BATIDAS`, em `js/gravura.js`: polegar (`p`) nos bordões, indicador, médio e anelar (`d`) nas cordas de cima; o toque e a caixa do violão estão em `dedilha()` e `caixa()`, em `js/player.js`
- Pandeiro: a levada, o balanço e as viradas estão em `pandeiro()`, em `js/gravura.js`; valsas e 3/8 têm um padrão simples próprio

## Adicionar uma música

1. Crie `musicas/<slug>/` com `musica.json` e `transcricao.txt` (copie de outra música; o formato está explicado no começo de `js/gravura.js`).
2. Rode `python3 tools/indice.py` para ela aparecer na busca.
3. Abra `musica.html?m=<slug>`. Se um compasso não fechar ou uma nota estiver mal escrita, a página diz qual.

## Variações: uma entrada por música

Cada música aparece uma vez só. A `transcricao.txt` é a versão base, a que abre primeiro; outras versões (outro livro, uma gravação, um intérprete) entram como variações, e no player a melodia, o 7 cordas e a cifra são escolhidos separadamente.

Crie `musicas/<slug>/variacoes/<id>.txt` só com os compassos que mudam, na numeração e no tom da base (formato no começo de `js/gravura.js`), e acrescente ao `musica.json`:

    "versao": "Songbook, vol. 2",
    "variacoes": [{"id": "duetos-2", "nome": "Duetos, vol. 2", "pautas": ["melodia", "baixo", "cifra"]}]

`"semBase": true` marca a música que só tem gravação transcrita, enquanto a partitura original não chega: a `transcricao.txt` fica só com os compassos vazios (`R`), a música abre com a primeira variação de cada pauta, e a base não aparece nos seletores (exemplo: `musicas/desolado/`). Ao receber a partitura, troque a base e tire essa linha.

`versao` é o nome da base nos seletores, e `pautas` diz o que a variação oferece. Se a base não tem nenhuma cifra, a música já abre com a da primeira variação que traz uma (exemplo: `musicas/choro-da-manga/`). `antigos` (opcional) lista endereços que devem abrir esta música. `tools/indice.py` recusa duas músicas com o mesmo título e autor; obras diferentes com o mesmo nome, como os dois “Dengoso”, são aceitas. Exemplos: `musicas/cheguei/` e `musicas/enclausurado/`. Quando cada repetição da gravação é tocada de um jeito, `desdobra: sim` no cabeçalho da variação mostra a música por extenso, na ordem em que foi tocada (exemplo: `musicas/choro-da-manga/`).

## Importar

Para importar várias de uma vez, de um `.zip` com pastas `NN_<slug>/` (`musica.txt` e `musica.json`): `python3 tools/importar.py sources/arquivo.zip` e depois `python3 tools/indice.py`. As que já existem ficam como estão, e as novas saem do catálogo.

Aceita 2/4, 3/4, 2/2 e 4/4 (`compasso: 4` com `formula: 4/4`), também com mudança no meio da música. Para corrigir uma nota, edite a transcrição e recarregue a página: não há nada para gerar.
