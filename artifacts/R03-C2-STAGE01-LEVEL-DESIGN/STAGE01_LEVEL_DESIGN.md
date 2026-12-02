# Level Design da Fase 1 (`STAGE01_LEVEL_DESIGN.md`) — `BUGBUSTERS R03-C2`

## 1. Visão Geral e Dimensões do Mundo

- **Identidade do Distrito:** Rua comercial e complexo institucional da **PRODEB** (coordenação **CSOL-4**, sistema protegido **PLAC**).
- **Dimensões Lógicas:** `6720 × 720 px` (`5,25` telas horizontais de `1280 × 720 px`).
- **Faixa Caminhável Contínua (`walkableBands`):** `x: 0..6720`, `y: 474..690` (calçada superior `y: 474..516`, via/pátio/esplanada `y: 516..690`).
- **Planta de Referência:** `artifacts/R03-C2-STAGE01-LEVEL-DESIGN/STAGE01_ARCHITECTURAL_PLAN.png`.
- **Arquivo de Mapa Runtime:** `public/assets/maps/stage01_map.json` (gerado por `scripts/generate-stage01-map-r03-c2.py`).

---

## 2. Arquitetura das 11 Camadas e Continuidade Visual

| Camada | Recurso / Profundidade (`depth`) | Papel Espacial |
|---|---|---|
| 1. Céu Base | Fundo `#19122b` (`depth: -100`) | Base uniforme de renderização |
| 2. Céu Parallax | `stage01_c2_parallax_sky` (`scrollFactorX: 0.12`, `y: 0..390`, `depth: -95`) | Céu contínuo seamless ao entardecer sem cortes horizontais |
| 3. Horizonte Arborizado | `stage01_c2_parallax_horizon` (`scrollFactorX: 0.32`, `y: 256..462`, `depth: -80`) | Copas de árvores e skyline distante contínuos atrás dos gradis |
| 4. Piso Contextualizado Z1 | `stage01_c2_floor_z1` (`x: 0..2220`, `y: 448..720`, `depth: -60`) | Via pública com faixa dupla amarela, faixa de pedestres e calçadas |
| 5. Piso Contextualizado Z2 | `stage01_c2_floor_z2` (`x: 2220..4540`, `y: 448..720`, `depth: -60`) | Pátio liso sem faixa de avenida, 3 baias pintadas (`340 px` cada), faixa da doca e zebra da cancela |
| 6. Piso Contextualizado Z3 | `stage01_c2_floor_z3` (`x: 4540..6720`, `y: 448..720`, `depth: -60`) | Esplanada institucional, trilhos embutidos (`4860`, `6420`) e faixa da Sede PRODEB (`5560`) |
| 7. Módulos Arquitetônicos | `architectureModules` (`groundY: 468..472`, `depth: -32..-28`) | Edifício comercial + porta 401, Cafeteria, muros/gradis limpos, Doca, Guarita única e Sede única **PRODEB** |
| 8. Placas & Decais | `groundDecals` (`y: 424..430` no muro; `596..628` no solo) | Placas `ESTACIONAMENTO`, `VAGA 78/79/80`, `CARGA DESCARGA`, bueiro fechado e poça |
| 9. Riscos Ambientais | `groundHazards` (`depth: -42`) | Bueiro aberto (`x=760`), Cratera Z1 (`x=1660`), Cratera Z2 (`x=4020`) |
| 10. Entidades, Props & Portões | `StagePropEntity`, `DynamicGate`, `Hero`, `Enemy`, `Boss`, `NPC` (`DepthSystem`) | Y-sort dinâmico (`groundY`) garantindo oclusão 2.5D natural atrás/à frente de carros e pilares |
| 11. Foreground | `fence_iron_v02_a/b/c` (`y: 720`, `depth: 950`) | Gradil perimetral inferior nas áreas fechadas Z2/Z3 (nunca sobre os vãos de portões/cancelas) |

---

## 3. Zoneamento Funcional

### Zona 1 — Rua Pública & Calçadão Comercial (`x: 0 .. 2220`)
- **Função:** Introdução ao movimento, bueiro aberto, quebra de hidrante/caixas e combate inicial.
- **Marcos:** Edifício Comercial + Porta 401 integrada (`x=565`), Cafeteria *Café & Código* (`x=1007`), Hidrante na calçada (`x=1480`), Cratera sinalizada com cones (`x=1660`), Placa `ESTACIONAMENTO ->` (`x=1940`), Portão Deslizante `gate_zone1_barrier` (`x=2120`).
- **Eventos:** Onda 1 (`hx >= 440`) e Onda 2 (`hx >= 1220` ou `aliveEnemies === 0`).

### Zona 2 — Estacionamento & Doca de Serviços (`x: 2220 .. 4540`)
- **Função:** Navegação em corredores entre veículos estacionados, eventos narrativos e suporte RDM.
- **Vagas Pintadas & Corredores:**
  - `VAGA 78`: `car_sedan_grey` em `(2740, 594)` — corredor norte `88 px`, sul `94 px`.
  - `VAGA 79`: `car_suv_white` em `(3160, 594)` — corredor norte `86 px`, sul `94 px`.
  - `VAGA 80`: `car_pickup_red` em `(3580, 594)` — corredor norte `86 px`, sul `94 px`.
  - Corredores laterais: `159 px` entre Vaga 78/79 e `147 px` entre Vaga 79/80.
- **Setor de Serviços & Controle:** Doca de Carga (`x=4020`) com palete (Lanche) e maleta (`RADIO_RDM` para Blindado PLAC), Cratera de drenagem (`x=4020, y=642`), **Guarita Única (`x=4385`)** ligada diretamente à **Cancela (`gate_zone2_boom`, `x=4480`)**.
- **Eventos:** João (`hx >= 2420`) e Renata (`!joaoActive && (aliveEnemies === 0 || hx >= 3380)`).

### Zona 3 — Portaria Principal, Sede PRODEB & Arena (`x: 4540 .. 6720`)
- **Função:** Confronto final contra Capitão Timeout em frente à **Sede Oficial da PRODEB** e saída triunfal.
- **Marcos:** Portão da Esplanada `gate_zone3_arena` (`x=4860`, fecha ao iniciar combate do boss), **Sede Oficial PRODEB única (`x=5660`)**, arena livre e sem buracos (`4890..6390`, `1500 px` de largura), e Portão de Saída `gate_stage01_exit` (`x=6420`).
