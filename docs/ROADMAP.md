# Roadmap Técnico — BUGBUSTERS

## R01 — Fundação Técnica e Organização de Assets *(Concluída)*
- Inicialização do projeto com **Phaser 3**, **TypeScript** e **Vite** via `pnpm`.
- Preservação integral dos 26 assets originais em `assets/originals/` e cópia do GDD em `docs/GDD.md`.
- Implementação das 5 cenas base e do `InputAdapter` desacoplado (Teclado, Gamepad, Touch).

## R02 & R02-CORRECTION — Pipeline de Texture Atlas e Cenário Modular Inicial *(Concluídas)*
- Extração não destrutiva de canal alfa e geração de atlas Phaser 3 (`.json`) para os 3 heróis e props iniciais da Fase 1.
- Sistema de mapas JSON (`stage01_map.json`) com colisão baseada nos pés (`HERO_FOOT_BOX`) e ordenação `Y-sort`.

## R03-STAGE01-PLAYABLE — Vertical Slice Jogável da Fase 1 *(Concluída)*
- Auditoria dos 43 novos PNGs do Art Studio (`assets/originals/art-r03/`) e pipeline determinístico (`scripts/process-assets-r03.py`).
- Novos atlas RGBA de 52 frames para **Róberio**, **Carlos** e **Mark** (incluindo `IDLE`, `WALK`, `RUN`, `ATTACK_1`, `ATTACK_2`, `ATTACK_3`, `SPECIAL`, `JUMP`, `HURT`, `KNOCKDOWN`, `VICTORY`).
- Reconstrução modular completa das 3 zonas da Fase 1 (*Calçadão da PLAC*, *Estacionamento & Serviços*, *Portaria Principal & Arena*) com portões dinâmicos e hidrantes animados com gêiser de água.
- Sistema de combate 2.5D completo contra **Bugs de Sintaxe**, **Erros 400** e **Spammers de Requisição `<REQ>`**.
- Eventos obrigatórios da Fase 1: **João (Client)** com Balões de Escopo atordoantes, **Renata (AM)** com Kanban e Cafés Expressos (`+35% HP`), e **Luciano (PO)** acionado via Rádio RDM com o **Carro Blindado da PLAC**.
- Confronto completo e conclusão da Fase 1 contra o chefão **Capitão Timeout** com mecânica funcional de congelamento do relógio da Sprint.

## R03-C2-STAGE01-LEVEL-DESIGN — Level Design, Escala e Salto da Fase 1 *(Concluída)*
- Planta arquitetônica contínua `6720 × 720`, portões/cancelas compostos, salto recalibrado e Capitão Timeout rebalanceado (ADR-010..ADR-012).

## R04.03-V3-ARCADE-EXPERIENCE — Abertura, Title, Menu e Identificação *(Concluída)*
- Abertura institucional CSOL-4 → PLAC → Design by Mark Mesquita → PRODEB, Title Screen com `splash`, Menu V3 com IDLE real dos 3 heróis, identificação, opções persistentes, créditos oficiais, áudio procedural provisório (ADR-013..ADR-016).
- Pendências para rodadas futuras: trilha/identidade musical definitiva, Attract Mode, migração/aposentadoria dos scripts E2E R03-C2 ao novo fluxo, validação em gamepad e dispositivos móveis físicos.

## R04.04-CHARACTER-SELECT-AND-POLISH — Identificação, Seleção de Herói e Correção do `<JSON>` *(Concluída, validação do PO pendente)*
- Correção estrutural do alinhamento do `<input>` (ADR-019), seleção de herói V3 com atributos do config, prévias visuais e contagem até a Fase 1 (ADR-020), restauração do efeito `<JSON>` do Mark (ADR-021).

## R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE — Câmera/Softlock, NPCs, Diálogos e Mobile *(Entregue, validação do PO pendente)*
- Softlock da câmera corrigido na raiz (ADR-023), ciclo de vida/tempo de diálogo de NPCs (ADR-024), camada mobile por toque na mesma engine (ADR-025/026), diagnóstico de Carlos e higiene Git. Pendências: validação em **aparelho real** (`MOBILE_DEVICE_VALIDATION_PENDING`), decisões do PO (saída antecipada de NPCs, falas sugeridas do Luciano, possível balanceamento do chefe), merge em `main` concluído na consolidação STAGE01-BASELINE.

## STAGE01-BASELINE — Consolidação da Fase 1 em `main` *(Concluída; tag `v0.2.0-stage01-baseline`)*
- `main` consolidada como baseline de desenvolvimento (R03-C2 + R03-C3 + R04.04 + R03-C4), por fast-forward, sem reescrita de histórico. **Não** representa homologação mobile definitiva.
- **Pendências preservadas (não encerradas):**
  - Validação em **aparelho móvel físico** (`MOBILE_DEVICE_VALIDATION_PENDING`).
  - **Áudio** (trilha/identidade musical definitiva e efeitos).
  - **Botões pequenos** (Opções 23–26 px; menu principal 37–43 px; confirmar do Character Select 46 px).
  - **NPCs**: saída antecipada (`earlyExit`), falas sugeridas do Luciano, Luciano com Renata ativa.
  - **Avaliação humana do Carlos** (mortes contra o chefe; sem problema de balanceamento comprovado; nenhuma alteração de balanceamento nesta etapa).
- **Política de artefatos:** nas próximas rodadas, evitar versionar vídeos/screenshots grandes no Git; usar armazenamento externo e manter apenas manifestos (caminho, tamanho, hash) no repositório. Os artefatos já publicados permanecem.

## R04.05 *(proposta)* — HUD mobile redesenhado e Opções paginadas
- HUD completo para telas pequenas; paginação das Opções (alvos < 44 px hoje em celular); possível redução do painel do Character Select para alvos 48–64 px.

## Fases 2 e 3 + Novos Inimigos e Chefões *(Próxima Rodada de Conteúdo — antes citada como "R04")*
- Implementação da **Fase 2 (Sala de Justiça – Time PLAC)** com o chefão **Golem do Escopo Inchado** (`boss_02_golem_escopo_sheet.png`) e da **Fase 3 (Corredor da SEFAZ-BA)** com a chefona **Dona Fisco** (`boss_03_dona_fisco_sheet.png`).
- Integração de **Zé da Infra** (`npc_ze_da_infra_sheet.png`) e dos inimigos das Fases 2 e 3.

## R05 — Fases 4, 5 e 6 + Chefão Final Apocalipse Zero-Day
- Implementação das Fases 4 (*Data Center PRODEB* / **Mecha-Mainframe**), 5 (*Portal das Registradoras* / **Banco Parceiro**) e 6 (*A Alavanca do Deploy* / **Apocalipse Zero-Day**).
- Efeitos sonoros arcade, trilha sintética e sequência final da Alavanca Vermelha.

## R06 — Salas Cooperativas (Até 3 Jogadores), Ranking Top 10 Persistente e PWA Vercel
- Multiplayer cooperativo completo, lobby de salas com senha opcional e Parceiros Bot IA.
- Persistência de Ranking Top 10 e publicação PWA.
