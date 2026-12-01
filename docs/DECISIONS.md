# Registro de Decisões Técnicas (ADRs) — BUGBUSTERS (R01)

## ADR-001: Preservação Intacta de `assets/originals/` e Staging ASCII em `public/assets/processed/`
- **Contexto:** Os recursos originais estavam empacotados com extensões duplas (`.png.jpeg`), caracteres acentuados (`João_client.jpeg`) e codificação real JPEG (RGB sem transparência). Além disso, o Vite serve estaticamente apenas o conteúdo de `public/`.
- **Decisão:** Manter os 26 arquivos originais intocados em `assets/originals/` e criar o script `scripts/stage-assets.mjs` para copiá-los de forma idêntica (sem recorte nem recompressão) para `public/assets/processed/` usando nomes ASCII padronizados (`hero_roberio_concept.jpg`, `stage01_bg_sheet.jpg`, etc.).
- **Consequência:** Zero risco de perda de qualidade ou alteração dos originais, carregamento HTTP confiável em qualquer sistema operacional/servidor web e rastreabilidade total via `src/game/config/assetManifest.ts`.

## ADR-002: Não Fatiar Automaticamente Spritesheets sem Atlas Homologado em R01
- **Contexto:** As lâminas `roberio_sheet.png.jpeg`, `carlos_sheet.png.jpeg` e `mark_sheet.png.jpeg` (`2048×2048`) possuem fundo verde sólido JPEG e alguns quadros com efeitos visuais ultrapassam a divisão matemática de `512×512` (ex.: `y=518` em Róberio e `x=1547` em Mark). O escopo proíbe recortes automáticos destrutivos e invenção de coordenadas de frames.
- **Decisão:** Carregar os spritesheets em `PreloadScene` como texturas completas (`this.load.image`), registrar formalmente a especificação de animações em `HeroAnimationRegistry` com `atlasCoordinatesHomologated: false`, utilizar um rig 2.5D funcional combinado ao retrato conceitual em `HeroEntity` e disponibilizar um Inspetor Técnico (`TAB`) em `CharacterSelectScene` e `Stage01Scene`.
- **Consequência:** A aplicação permanece 100% funcional, honesta quanto ao estado dos assets e pronta para receber os arquivos `.json` de atlas na R02.

## ADR-003: Chroma-Key Não Destrutivo em Memória (`CanvasTexture`) para Retratos de UI
- **Contexto:** Os arquivos conceituais dos heróis (`roberio.jpeg`, `carlos.jpeg`, `Mark.jpeg`) têm fundo verde sólido que prejudicaria a leitura visual nos cards de seleção se exibidos como retângulos opacos.
- **Decisão:** Implementar `ChromaPreviewSystem` para gerar em memória (`CanvasTexture`) uma versão com transparência nos pixels verdes de fundo, mantendo as dimensões originais (`2400×1792`) e sem tocar nos arquivos em disco.
- **Consequência:** Interface limpa e fiel à direção de arte original sem violar a restrição de não modificar nem recortar os assets originais.

## ADR-004: Enquadramento Não Destrutivo da Faixa Panorâmica da Fase 1 (`setCrop`)
- **Contexto:** O arquivo `stage1_bg.png.jpeg` (`2752×1536`) contém a rua da Fase 1 na faixa `y=200..819` (`2752×620`) e os *props* isolados na faixa `y=977..1445`, separados por faixas de fundo verde.
- **Decisão:** Em `Stage01Scene`, aplicar `setCrop(0, 200, 2752, 620)` em tempo de execução sobre a textura completa `stage01_bg_sheet` para renderizar o cenário contínuo da Fase 1, mantendo a textura inteira disponível no Inspetor de Assets (`TAB`).
- **Consequência:** O jogador caminha pelo cenário real da Fase 1 (*Calçadão*, *Cafeteria*, *Prédio da PLAC*, *Portaria Principal*) sem recortes destrutivos no arquivo original.

## ADR-005: Configuração `onlyBuiltDependencies` do pnpm v12 em `pnpm-workspace.yaml`
- **Contexto:** O `pnpm v12.3.4` bloqueia por padrão scripts de pós-instalação de dependências como `esbuild` (utilizado pelo Vite), retornando `ERR_PNPM_IGNORED_BUILDS`.
- **Decisão:** Aprovar explicitamente `esbuild` em `pnpm-workspace.yaml` (`onlyBuiltDependencies: [esbuild]`).
- **Consequência:** Instalação e build reprodutíveis sem alertas ou falhas.
