# Roadmap Técnico — BUGBUSTERS

## R01 — Fundação Técnica e Organização de Assets *(Concluída)*
- Inicialização do projeto com **Phaser 3**, **TypeScript** e **Vite** via `pnpm`.
- Preservação integral dos 26 assets originais em `assets/originals/` e cópia do GDD em `docs/GDD.md`.
- Catalogação técnica completa (`docs/ASSET_CATALOG.md` e `src/game/config/assetManifest.ts`).
- Implementação das 5 cenas base (`BootScene`, `PreloadScene`, `MainMenuScene`, `CharacterSelectScene`, `Stage01Scene`).
- Implementação do `InputAdapter` desacoplado para Teclado, Gamepad e Touchscreen (`VirtualPadOverlay`).
- Movimentação 2.5D com separação de plano `X/Y` e salto em `Z`, ordenação de profundidade (`DepthSystem`) e botão sempre visível `⏸ Menu / Sair`.

## R02 — Pipeline de Texture Atlas (PNG RGBA + JSON) e Animações dos Heróis
- Extração não destrutiva de canal alfa (*flood-fill chroma-key* das bordas externas + *despill* de artefatos JPEG) gerando PNGs RGBA em `public/assets/processed/`.
- Geração de arquivos de atlas Phaser 3 (`.json`) com coordenadas exatas e pivôs de pés para **Róberio**, **Carlos** e **Mark**, além dos *props* da Fase 1.
- Ativação das animações de spritesheet em `HeroAnimationRegistry` e `HeroEntity`.

## R03 — Sistema de Combate Beat 'em up 2.5D e Fase 1 Completa
- Implementação de *Hitboxes* e *Hurtboxes* 2.5D (com tolerância de faixa Z/Y).
- Combos básicos de 3 estágios, ataques aéreos e golpes especiais de área (*Stack Overflow*, *Hotfix Relâmpago*, *Onda Sonora Bass*).
- Inimigos da Fase 1 (*Bugs de Sintaxe*, *Erros 400*, *Spammers de Requisição*) com IA de aproximação e ataque.
- Eventos da Fase 1: **João (Client)** na Zona 2, **Renata (AM)** entregando cafés, objetos quebráveis e batalha contra o chefão **Capitão Timeout** na Zona 3.

## R04 — Fases 2 e 3 + NPCs e Armas Coletáveis
- Implementação da **Fase 2 (Sala de Justiça – Time PLAC)** com o chefão **Golem do Escopo Inchado** e da **Fase 3 (Corredor da SEFAZ-BA)** com a chefona **Dona Fisco**.
- Armas coletáveis no chão (*Teclado Mecânico Pesado*, *Notebook PLAC*, *Pistola de Código API/REST*).
- Eventos de **Zé da Infra (Bloqueio de RTM / Firewall)** e **Luciano (PO – Chamada RDM com Carro Blindado da PLAC)**.

## R05 — Fases 4, 5 e 6 + Cenários Finais e Polimento Visual/Sonoro
- Implementação das Fases 4 (*Data Center PRODEB* / **Mecha-Mainframe**), 5 (*Portal das Registradoras* / **O Gênio Corrompido** + **Banco Parceiro**) e 6 (*A Alavanca do Deploy* / **Apocalipse Zero-Day**).
- Efeitos sonoros arcade, trilha sintética e sequência final da Alavanca Vermelha e Moeda Alada.

## R06 — Salas Cooperativas (Até 3 Jogadores), Ranking Top 10 e PWA Vercel
- Lobby de salas multiplayer (até 3 jogadores reais ou Parceiros Bot IA) com suporte a senha opcional.
- Persistência de Ranking Top 10 (*Nome do Jogador*, *Sala*, *Herói*, *Pontuação*, *Combos Máximos*, *Fase Alcançada*).
- Manifesto PWA, orientação landscape mobile e configuração de deploy para Vercel.
