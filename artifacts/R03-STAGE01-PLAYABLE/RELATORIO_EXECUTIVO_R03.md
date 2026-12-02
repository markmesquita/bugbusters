# RELATÓRIO EXECUTIVO — BUGBUSTERS (`R03-STAGE01-PLAYABLE`)

## 1. Resumo Executivo da Entrega

A rodada **`R03-STAGE01-PLAYABLE`** entregou a *vertical slice* integralmente jogável da **Fase 1 — A Rua do Escritório & A Paz do Lado de Fora** do jogo **BUGBUSTERS — A Batalha pela Antecipação**, evoluindo a arquitetura Phaser 3 + TypeScript + Vite (`1280 × 720`) e integrando os novos recursos gráficos produzidos pelo Art Studio em `assets/originals/art-r03/`.

Todos os critérios técnicos, funcionais e documentais das Seções 1 a 21 foram cumpridos, validados em navegador real e documentados em `artifacts/R03-STAGE01-PLAYABLE/`.

---

## 2. Principais Entregas Realizadas

1. **Auditoria dos 43 Novos PNGs e Pipeline Determinístico (`scripts/process-assets-r03.py`):**
   - Preservação integral de todos os arquivos originais (`assets/originals/`) e dos assets anteriores de `R01`/`R02` (`public/assets/processed/heroes/` e `stage01/`).
   - Limpeza determinística de ruído residual de matting no fundo (`a <= 26 ➔ 0`) e normalização de opacidade (`[26..248] ➔ [0..255]`).
   - Remoção seletiva dos **16.793 pixels de halo verde chroma-key** na borda de `hero_roberio_base_sheet.png`, preservando 100% do **emblema amarelo Java** e das calças verde-oliva de Róberio.
   - Geração de **13 novos atlas RGBA + JSON** em `public/assets/processed/r03/`, além de frames intermediários, 16 *contact sheets*, 13 GIFs demonstrativos e `ASSET_MANIFEST.json` em `artifacts/R03-STAGE01-PLAYABLE/`.
   - Filtragem rigorosa de elementos não respaldados pelo GDD (rejeição de banners conceituais com marcas `"MAGNI"`, tilesets com *checkerboard* incorporado, destruição generalizada de prédios/carros em `stage01_destruction_sheet_v02.png` e torreta bélica na linha 4 de `vehicle_plac_armored_sheet.png`).

2. **Três Heróis Jogáveis com 52 Frames RGBA e Diferenciação Real de Atributos:**
   - **Róberio (*O Tanque Fullstack*):** `140 HP`, maior força (`18/24/34`), especial *Stack Overflow* (`42 dmg` em área).
   - **Carlos (*O Ágil*):** `110 HP`, maior velocidade de caminhada (`268 px/s`) e corrida (`420 px/s`), especial *Hotfix Relâmpago* com avanço elétrico rápido.
   - **Mark (*O Técnico Preciso*):** `125 HP`, maior alcance horizontal (`112 px`), especial *Onda Sonora Bass* com atordoamento (*stun*) nos inimigos.
   - Registro completo de `IDLE` (6 FPS loop), `WALK` (10 FPS loop), `RUN` (14 FPS loop), `ATTACK_1` (14 FPS), `ATTACK_2` (14 FPS), `ATTACK_3`, `SPECIAL`, `JUMP` (sincronizado com física Z), `HURT` (12 FPS), `KNOCKDOWN` e `VICTORY` (8 FPS).

3. **Movimentação 2.5D, Corrida Independente e Colisores Separados:**
   - Caminhada horizontal/diagonal normalizada, corrida independente (`SHIFT`, `C`, duplo toque horizontal ou botão `CORRER` no touch) e salto no eixo `Z` isolado da profundidade `Y` com câmera horizontal estável (`scrollY = 0`).
   - Separação estrita entre colisor físico de pés (`38 × 14 px`), hurtbox (`48 × 115 px`) e hitbox ativa de ataque (janela `20%..82%` com `swingId` único por golpe).

4. **Reconstrução Modular da Fase 1 em 3 Zonas (`stage01_map.json` + `StageMapSystem.ts`):**
   - **Zona 1 — Calçadão da PLAC (`x: 0..1800`):** Cafeteria, Quiosque Digital Worker, fachada PLAC, bueiros de fibra óptica, hidrantes quebráveis com gêiser de água e confrontos contra **Bugs de Sintaxe** e **Erros 400**.
   - **Zona 2 — Estacionamento & Serviços (`x: 1800..3680`):** Veículos estacionados contornáveis pela frente e por trás, corredores em profundidade, evento obrigatório de **João (Client)** com **Balões de Escopo** atordoantes, **Spammers de Requisição `<REQ>`**, suporte obrigatório de **Renata (AM)** com **Cafés Expressos (+35% HP)** e chamada RDM de **Luciano (PO)** com o **Carro Blindado da PLAC**.
   - **Zona 3 — Portaria Principal & Arena (`x: 3680..5504`):** Guarita, catracas, grades altas intransponíveis, portões dinâmicos com bloqueio de arena e confronto final contra o **Capitão Timeout**.

5. **Chefão Capitão Timeout e Equilíbrio Documentado do Poder Temporal:**
   - **HP:** `320 HP`.
   - **Poder Temporal (*Ampulheta do Timeout*):** Cooldown de `12.0s`, preparação visual de `0.85s`, congela funcionalmente o cronômetro da Sprint no HUD (`❄️ [CONGELADO]`) e reduz a velocidade do herói em `45%` durante **`4.0 segundos`**.
   - **Janela de Contra-Ataque (`VULNERABLE`):** Após disparar o poder temporal, a ampulheta recarrega por **`2.4 segundos`**, deixando o Capitão Timeout vulnerável (`1.5x` de dano recebido).
   - A derrota do Capitão Timeout abre o portão final de saída e conclui efetivamente a Fase 1.

---

## 3. Como Executar e Validar Localmente

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm dev
```

Acesse `http://127.0.0.1:5173/` no navegador:
- **Movimentação:** `WASD` ou `Setas` | **Corrida:**Segurar `SHIFT` / `C` ou duplo toque `◀/▶`
- **Pular:** `ESPAÇO` ou `K` | **Atacar (Combo):** `J` ou `Z` | **Especial:** `L` ou `X`
- **Trocar Herói em Tempo Real:** `1` (Róberio), `2` (Carlos), `3` (Mark)
- **Pausa / Menu:** `ESC` | **Inspetor Técnico (Debug):** `TAB` | **Overlay de Colisões 2.5D (Debug):** `F3`

---

## 4. Status Final da Rodada

`BUGBUSTERS|R03-STAGE01-PLAYABLE|READY|BUILD_OK|PO_VALIDATION_PENDING`
