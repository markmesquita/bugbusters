# Relatório de Animações Ausentes ou Inadequadas — BUGBUSTERS (R02)

Este documento detalha o diagnóstico técnico-artístico dos spritesheets originais dos três heróis (`roberio_sheet.png.jpeg`, `carlos_sheet.png.jpeg` e `mark_sheet.png.jpeg`) para orientar a **complementação artística pelo ChatGPT** nas próximas rodadas.

---

## 1. Resumo do que já existe nos Sheets `4×4` (16 Frames por Herói)

Cada lâmina `2048 × 2048` contém exatamente **16 poses**, distribuídas em:

| Índice | Linha / Coluna | Estado Mapeado | Róberio | Carlos | Mark | Situação Atual |
|---|---|---|---|---|---|---|
| `#00` | `(0, 0)` | `idle_01` | Guarda Fullstack (`JS`) | Guarda Ágil | Guarda Tática | **Estático (1 único frame)** |
| `#01..#03` | `(0, 1..3)` | `walk_01..03` | Caminhada pesada (3 frames) | Corrida ágil (3 frames) | Caminhada tática (3 frames) | **Funcional em loop ping-pong** (`01 -> 02 -> 03 -> 02`) |
| `#04` | `(1, 0)` | `attack_1` | Soco Direto (Jab) | Soco Rápido | Golpe de Palma | **Apenas 1 keyframe de impacto** |
| `#05` | `(1, 1)` | `attack_2` | Cruzado de Código | Gancho (Uppercut) | Chute Lateral | **Apenas 1 keyframe de impacto** |
| `#06` | `(1, 2)` | `attack_3` | Impacto `JAVA` no chão | Voadora Dupla `Python` | Rajada `<JSON> </>` | **Apenas 1 keyframe de impacto** |
| `#07` | `(1, 3)` | `weapon` | Golpe com Teclado Mecânico | Arremesso Notebook `PLAC` | Disparo Pistola `API/REST` | **Apenas 1 keyframe com arma** |
| `#08` | `(2, 0)` | `special` | *Stack Overflow* (giro de capa) | *Hotfix Relâmpago* (dash azul) | *Onda Sonora Bass* (headphone) | **Apenas 1 keyframe de especial** |
| `#09` | `(2, 1)` | `jump_rise_01` | Impulso de salto | Impulso de salto | Impulso de salto | **Funcional (subida)** |
| `#10` | `(2, 2)` | `jump_2 / kick` | Voadora aérea (`jump_kick_02`) | Chute aéreo (`jump_kick_02`) | **Apenas flutuação (`jump_air_02`)** | **Inconsistente em Mark (sem chute aéreo)** |
| `#11` | `(2, 3)` | `crouch_land_03` | Pouso / Agachamento | Pouso acrobático | Pouso em um joelho | **Funcional** |
| `#12` | `(3, 0)` | `hurt_01` | Impacto de dano | Impacto de dano | Impacto de dano | **Funcional (1 frame)** |
| `#13` | `(3, 1)` | `knockdown_02` | Caído de costas | Caído de costas | Caído de costas | **Funcional (1 frame)** |
| `#14` | `(3, 2)` | `getup_03` | Levantando-se | Rolamento/Recuperação | Levantando-se | **Funcional (1 frame)** |
| `#15` | `(3, 3)` | `victory_01` | Punho erguido | Ajustando a boina | Sinal positivo (joinha) | **Estático (1 frame)** |

---

## 2. Animações Ausentes ou Inadequadas para Complementação pelo ChatGPT

### 2.1. Inconsistência Direta Entre os Três Heróis
1. **Mark (`mark_sheet.png.jpeg`) — Ausência de Ataque Aéreo (`jump_kick`)**:
   - Enquanto **Róberio** e **Carlos** possuem um ataque aéreo dedicado no quadro `#10` (`jump_kick_02`), o quadro `#10` de **Mark** (`jump_air_02`) mostra apenas o personagem encolhido no ar sem atacar.
   - **Pedido para o ChatGPT:** Gerar `mark_jump_kick` (voadora tática ou disparo aéreo diagonal com a pistola `API/REST`) mantendo o estilo pixel art e paleta de `mark_sheet.png.jpeg`.

### 2.2. Animações de Pose Única que Precisam de Frames Intermediários (In-betweens)
1. **Ciclo de Respiração em `IDLE` (+2 frames por herói)**:
   - Atualmente `idle_01` possui apenas 1 quadro estático. Em um beat 'em up estilo *Cadillacs and Dinosaurs*, o estado `IDLE` precisa de **3 frames** (leve oscilação do tronco/joelhos e movimento da capa vermelha/azul/escura).
2. **Antecipação (*Startup*) e Recuperação (*Recovery*) dos Ataques e Especiais (+1 frame de preparação por golpe)**:
   - Os golpes `#04`, `#05`, `#06`, `#07` e `#08` mostram apenas o frame de extensão máxima (*active frame*). Adicionar 1 quadro de preparação antes do golpe finalizador (`JAVA`, `Python`, `<JSON>`) e 1 quadro extra de rotação/expansão para os golpes especiais (*Stack Overflow*, *Hotfix Relâmpago*, *Onda Sonora Bass*) dará peso real de fliperama.

### 2.3. Estados de Gameplay do GDD Completamente Ausentes nos 3 Heróis
Para atender integralmente às mecânicas descritas nas Seções 2, 3 e 6 do GDD, faltam os seguintes estados:
1. **`PICKUP / INTERACT` (1 a 2 frames por herói)**:
   - Agachar estendendo a mão para coletar itens no chão (**Cafés Expressos**, **Lanches da Madrugada**, **Rádio RDM**, **Moeda Alada**, **Chave de Consentimento** e armas caídas) e para **puxar a Alavanca Vermelha** na Fase 6.
2. **`WEAPON_IDLE` e `WEAPON_WALK` (3 frames por herói)**:
   - No GDD, os heróis coletam armas pelo cenário (*Teclado Mecânico Pesado*, *Notebook PLAC*, *Pistola de Código API/REST*), mas atualmente só existe o frame do golpe (`#07`), não havendo sprites do herói parado ou andando enquanto segura a arma equipada.
3. **`GRAB / THROW` (2 frames por herói)**:
   - Segurar inimigo pelo colarinho e arremessar (mecânica clássica de *Cadillacs and Dinosaurs*).
4. **`KO / DEFEATED` (1 a 2 frames por herói)**:
   - Estado de nocaute derrotado quando o HP chega a zero (distinto do `knockdown_02` temporário).

### 2.4. Padronização Visual Futura (Restrição Documentada)
- **Róberio (`JS` ➔ `Java`)**:
  - Nos 16 frames atuais de `roberio_sheet.png.jpeg`, a camiseta exibe o emblema amarelo **`JS`**, enquanto o impacto no chão (`#06`) exibe **`JAVA`**. Conforme instruído nas restrições da R02, essa substituição artística pelo símbolo **Java** não foi feita via código e deve ser solicitada na revisão artística futura.
