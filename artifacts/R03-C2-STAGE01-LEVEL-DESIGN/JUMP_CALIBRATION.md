# Calibração da Física de Salto (`JUMP_CALIBRATION.md`) — `BUGBUSTERS R03-C2`

## 1. Diagnóstico do Baseline (`R03-C1`)

No Playtest 01, o salto base foi reprovado pelo PO por parecer curto e apressado demais:
- **Configuração anterior:** `gravity = 1350 px/s²`, `jumpVelocity = 500 px/s` (Róberio).
- **Altura teórica anterior:** \( Z_{\max} = \frac{500^2}{2 \times 1350} = 92{,}6\text{ px} \) (medida em tela: `97 px`, equivalendo a apenas `0,56 U`).
- **Duração total anterior:** \( T = \frac{2 \times 500}{1350} = 0{,}74\text{ s} \).

---

## 2. Nova Configuração Centralizada (`src/game/config/jumpConfig.ts`)

Criado o módulo central `JUMP_PHYSICS_CONFIG` mantendo a separação estrita entre o plano do solo `(X, Y)` e o eixo vertical `Z`:

| Parâmetro Global | Valor `R03-C1` | Valor `R03-C2` | Justificativa Técnica |
|---|---:|---:|---|
| `gravity` | `1350 px/s²` | **`1220 px/s²`** | Reduz queda apressada e dá melhor arco no ápice |
| `airHorizontalMultiplier` | `~0.92–1.0` | **`1.06`** | Controle aéreo responsivo para transpor crateras (`116 px`) |
| `airVerticalYMultiplier` | `0.65` | **`0.72`** | Ajuste suave em profundidade `Y` durante o salto |
| `landingLockMs` | `~60 ms` | **`90 ms`** | Exibe claramente o frame `jump_06` na aterrissagem |
| `jumpAttackDurationMs` | `300 ms` | **`380 ms`** | Janela clara para golpe aéreo em progresso |
| `hazardClearanceZ` | `12 px` | **`12 px`** | Mantido para garantir transposição de buracos |

### Parâmetros Individuais por Herói (Base Róberio `1.00 U = 172 px`)

| Herói | `initialVelocityZ` | Altura Teórica `Z_max` | Altura Medida em Navegador | Proporção a Róberio | Duração Teórica | Duração Medida (CDP) |
|---|---:|---:|---:|---:|---:|---:|
| **Róberio** | `590 px/s` | `142,7 px` | **`149 px`** | `0,87 U` | `0,967 s` | `~1,0–1,24 s` |
| **Carlos** | `626 px/s` | `160,6 px` | **`171 px`** | `0,99 U` | `1,026 s` | `~1,01–1,06 s` |
| **Mark** | `606 px/s` | `150,5 px` | **`161 px`** | `0,94 U` | `0,993 s` | `~1,00–1,02 s` |

---

## 3. Fases Visuais do Salto e Sombra no Solo (`HeroEntity.ts`)

- **Preparação / Decolagem (`jump_01`, `jump_02`):** transição ao iniciar `vz > 240`.
- **Subida & Ápice (`jump_03`, `jump_04`):** `jump_04` ativado próximo do ápice (`|vz| < 185`).
- **Descida (`jump_05`):** queda controlada (`vz < -185`).
- **Aterrissagem (`jump_06`):** exibido durante `landingLockMs = 90 ms` ao tocar `Z = 0`.
- **Sombra Dinâmica:** mantém a projeção contínua no solo `(groundX, groundY)`, encolhendo suavemente de `1.0x` até `0.45x` conforme `jumpHeightZ` cresce e retornando a `1.0x` no pouso.

---

## 4. Comparativo Antes / Depois e Segurança Física

- **Comparativo gráfico + ápice real em cena:** `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/screenshots/compare_jump_before_after.png` e `evidence_jump_apex.png`.
- **Transposição de buracos preservada:** validada por salto real correndo sobre `hazard_z1_manhole_open` (`endX: 936`, `fallCountDelta: 0`).
- **Bloqueio em grades e cancelas preservado:** saltos em frente a `gate_zone1_barrier` (`CLOSED`) e `gate_zone2_boom` (`CLOSED`) continuam estritamente bloqueados (`blocksJump: true`, `endX: 2081 < 2102` e `4441 < 4462`).
