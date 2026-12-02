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

## R04 — Fases 2 e 3 + Novos Inimigos e Chefões *(Próxima Rodada)*
- Implementação da **Fase 2 (Sala de Justiça – Time PLAC)** com o chefão **Golem do Escopo Inchado** (`boss_02_golem_escopo_sheet.png`) e da **Fase 3 (Corredor da SEFAZ-BA)** com a chefona **Dona Fisco** (`boss_03_dona_fisco_sheet.png`).
- Integração de **Zé da Infra** (`npc_ze_da_infra_sheet.png`) e dos inimigos das Fases 2 e 3.

## R05 — Fases 4, 5 e 6 + Chefão Final Apocalipse Zero-Day
- Implementação das Fases 4 (*Data Center PRODEB* / **Mecha-Mainframe**), 5 (*Portal das Registradoras* / **Banco Parceiro**) e 6 (*A Alavanca do Deploy* / **Apocalipse Zero-Day**).
- Efeitos sonoros arcade, trilha sintética e sequência final da Alavanca Vermelha.

## R06 — Salas Cooperativas (Até 3 Jogadores), Ranking Top 10 Persistente e PWA Vercel
- Multiplayer cooperativo completo, lobby de salas com senha opcional e Parceiros Bot IA.
- Persistência de Ranking Top 10 e publicação PWA.
