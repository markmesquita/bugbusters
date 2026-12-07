# R05-STAGE05-PLAYABLE — Relatório Executivo

## Entrega
- Fase 5 jogável: **O Portal das Registradoras — Núclea, CERC e B3**, em três zonas e mapa modular `6400×720`.
- Parasitas de Duplicidade com comportamento de clonagem limitado a quatro clones. A aparência reutiliza provisoriamente o Vírus de Memória e não é definitiva.
- Câmara dos Cofres com João, Zé da Infra, Banco Parceiro, consentimento e barreira da **RDM** sincronizada entre VFX, colisão e dano.
- Chefão **O GÊNIO CORROMPIDO** com as nove poses disponíveis, ataques preparados e esquiváveis.
- Stage Clear da Fase 4 abre a Fase 5. Como a Fase 6 não foi implementada, o fim da Fase 5 volta ao menu.

## Arte
O processador `scripts/process-assets-r05-stage05.py` gera paredes, pisos, props, mapa, atlas do Gênio e do Banco Parceiro, contatos e panorama de evidência. `stage05_reference_panorama.png` não é usado como mapa jogável.

## Validação
- `pnpm typecheck` e `pnpm build`: OK.
- Autoplay dos três heróis, F4→F5, RDM, consentimento, clones e smoke das fases 2–4: **30/30** em `TEST_RESULTS.json`.
- Abismos da Ponte de Dados ficam na faixa sul; o corredor norte permanece transitável.

## Limitações declaradas
- Não existe folha oficial dos Parasitas de Duplicidade.
- As folhas do Gênio e Banco Parceiro possuem nove poses estáticas; o runtime não inventa quadros intermediários.
- Validação humana de áudio, mobile físico e acabamento visual continua pendente (R08).

Consulte `TEST_RESULTS.json`, `MISSING_ASSETS.json`, `ASSET_MANIFEST.json`, `screenshots/`, `logs/` e `contact/`.
