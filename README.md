# choroBook

Partituras de choro para ouvir e tocar junto no navegador: melodia, cifra e violão de 7 cordas. Site estático, sem etapa de build, feito para o GitHub Pages.

## Rodar localmente

    python3 -m http.server 8000

Abra http://localhost:8000 (abrir o `index.html` direto do disco não funciona, porque a página busca os dados por HTTP).

## Publicar

No GitHub: Settings → Pages → Deploy from a branch → `main`, pasta `/ (root)`.

## Estrutura

- `index.html`, `js/lista.js`: lista de músicas
- `musica.html`, `js/player.js`: player, igual para todas (`musica.html?m=<slug>`)
- `musicas/<slug>/`: `musica.json` (notas, cifras, posições na partitura), `larga.svg` e `estreita.svg` (partitura para tela larga e celular), `musica.mid`
- `musicas/index.json`: lista gerada pelo importador
- As explicações ficam só na página inicial (`index.html`). As `notas` do `musica.json` são guardadas, mas não aparecem no player.
- `sons/`: gravações dos instrumentos, compartilhadas

## Adicionar uma música

Com os arquivos do artefato (`index.html`, `w.svg`, `n.svg` e os `.mp3`) numa pasta:

    python3 tools/importar.py PASTA slug-da-musica

Ou direto do livro: escreva a transcrição em `musicas/<slug>/transcricao.txt` (veja a de `tico-tico-no-fuba`; o formato está explicado em `tools/gravar.py`) e rode

    python3 tools/gravar.py <slug>

Isso desenha as duas partituras e gera os dados e o MIDI. Só para compasso 2/4.

Se editar um `musica.json` à mão, refaça a lista com `python3 tools/importar.py --indice`.

O player supõe 2 tempos por compasso; para outro compasso, ponha `"tempos": 3` no `musica.json`.
