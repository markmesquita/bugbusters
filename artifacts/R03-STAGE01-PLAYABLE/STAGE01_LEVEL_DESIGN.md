# LEVEL DESIGN MODULAR DA FASE 1 — R03 (`STAGE01_LEVEL_DESIGN.md`)

## 1. Visão Geral e Dimensionamento

- **Fase 1:** *A Rua do Escritório & A Paz do Lado de Fora*
- **Resolução Lógica:** `1280 × 720 px` (`Phaser.Scale.FIT` + `CENTER_BOTH`)
- **Extensão Autoral Homologada em R03:** `5504 × 720 px` (~4,3 telas horizontais contínuas, divididas em **3 Zonas Distintas** com ritmo de ~3 minutos de duração conforme GDD).
- **Nota de Escalabilidade (`dimensions.recommendedExpandedWorldWidth`):** A estrutura JSON (`public/assets/maps/stage01_map.json`) suporta extensão até `11.520 px` (9 telas), tendo sido calibrada em `5.504 px` para evitar repetição artificial de corredores vazios e manter densidade constante de combates, eventos e objetos interativos.

---

## 2. Separação Modular das 10 Camadas (Seção 8)

1. **Background Céu Base:** Retângulo atmosférico (`#0b1324`, `depth = -100`).
2. **Parallax:** Horizonte urbano noturno/crepúsculo (`stage01_parallax_sky`, `scrollFactorX = 0.35`, `depth = -95`).
3. **Arquitetura:** Fachadas modulares do Calçadão, Cafeteria, Estacionamento e Portaria Principal da **PLAC** (`stage01_panorama`, `depth = -80`). Nenhuma imagem conceitual com banners de texto ou marcas não canônicas (`MAGNI`) foi utilizada como fundo de gameplay.
4. **Piso:** Calçamento urbano contínuo (`stage01_floor_tile`, `y: 576..720`, `depth = -60`).
5. **Decals de Solo e Sinalização (`groundDecals`):** Bueiros de fibra óptica abertos (`manhole_open`), crateras de cabos (`cable_crater_open`), poças de glitch azul (`blue_glitch_puddle`) e placas `ESTACIONAMENTO` / `VAGA 78-80` (`depth = -45..-40`).
6. **Portões e Cancelas Dinâmicos (`dynamicGates`):** 4 barreiras com estados visuais e físicos sincronizados (`gate_zone1_barrier`, `gate_zone2_boom`, `gate_zone3_arena`, `gate_stage01_exit`).
7. **Objetos Sólidos e Interativos (`props`):** 18 objetos gráficos independentes com `depth = groundY` e footprints nos pés (`StagePropEntity`).
8. **Foreground (`foreground`):** Canteiros de arbustos (`planter_hedge_long`) e grades frontais (`fence_iron_segment`) na borda inferior (`y: 732..738`, `depth = 950`), ocultando parcialmente os pés do personagem quando caminha rente ao primeiro plano.
9. **Efeitos (`shared_vfx_atlas` / `stage01_hydrant_atlas`):** Gêiseres de água verticais nos hidrantes quebrados, poeira de emergência nos bueiros, faíscas de impacto (*hit sparks*), ondas de choque e aura azul da Chave de Consentimento.
10. **Geometria de Colisão e Gatilhos (`walkableBands`, `staticColliders`, `combatZones`):** Polígonos/faixas caminháveis por segmento, colisores arquitetônicos que bloqueiam saltos e gatilhos da máquina de progressão de 15 estados.

---

## 3. Detalhamento das Três Zonas

### 3.1 Zona 1 — Calçadão da PLAC (`x: 0 .. 1800`)
- **Ambientação:** Calçada em frente ao escritório da PLAC e à Cafeteria externa, com Quiosque Digital Worker, bancos de madeira, bueiros de fibra óptica (`x: 540`, `x: 980`, `x: 1480`), hidrantes vermelhos quebráveis (`x: 500`, `x: 1380`) e caixas de madeira/equipamento contendo **Café Expresso** e **Chave de Consentimento**.
- **Confrontos Obrigatórios:**
  - *Onda 1 (`hx >= 420`):* 2 **Bugs de Sintaxe** + 1 **Erro 400** emergindo dos bueiros em frente à Cafeteria (`camMinX = 80, camMaxX = 1480`).
  - *Onda 2 (`hx >= 1060` ou Onda 1 derrotada):* 2 **Bugs de Sintaxe** + 2 **Erros 400** no calçadão leste (`camMinX = 420, camMaxX = 1820`).
- **Liberação:** Derrotar todos os inimigos abre `gate_zone1_barrier` (`x: 1790`) e ativa o indicador `GO! AVANCE ➔`.

### 3.2 Zona 2 — Estacionamento & Serviços (`x: 1800 .. 3680`)
- **Ambientação:** Pátio de estacionamento sinalizado com placas `ESTACIONAMENTO` e `VAGA 78`, `VAGA 79`, `VAGA 80`. Possui veículos independentes estacionados em profundidades alternadas (`prop_z2_sedan_white` em `y: 558`, `prop_z2_pickup_red` em `y: 642`, `prop_z2_suv_silver` em `y: 562`, `prop_z2_Forklift` em `y: 548`), permitindo contornar cada veículo por trás (`y ~ 520`) e pela frente (`y ~ 615..670`).
- **Eventos e Confrontos Obrigatórios:**
  - *Evento João (`hx >= 2080`):* **João (Client)** surge no pátio (`x: 2420, y: 560`) pedindo alterações urgentes no escopo e disparando **Balões de Escopo** que atordoam o herói por `1.2s`. Em seguida, emergem **Bugs de Sintaxe**, **Erros 400** e **Spammers de Requisição `<REQ>`**.
  - *Rádio RDM:* A caixa `prop_z2_crate_rdm` (`x: 2660, y: 638`) libera o **Rádio RDM**, permitindo acionar **Luciano (PO)**, que cruza a pista com o **Carro Blindado da PLAC** atropelando os inimigos ativos.
  - *Suporte Renata (`hx >= 2850` ou 1ª onda do pátio limpa):* **Renata (AM)** surge (`x: 2960, y: 560`) apresentando o quadro Kanban e entregando **2 Cafés Expressos (+35% HP cada)** para a onda final do estacionamento.
- **Liberação:** Derrotar todos os inimigos abre a cancela automática `gate_zone2_boom` (`x: 3670`).

### 3.3 Zona 3 — Portaria Principal & Arena do Capitão Timeout (`x: 3680 .. 5504`)
- **Ambientação:** Fachada principal da Portaria da PLAC, guarita de segurança, catracas eletrônicas, grades altas intransponíveis, hidrante de arena (`x: 4380`), pallet com **Lanche da Madrugada (+80% HP)** (`x: 4680`) e portão final de saída (`gate_stage01_exit` em `x: 5280`).
- **Bloqueio de Arena e Confronto Final:**
  - Ao cruzar `x >= 4040`, o portão `gate_zone3_arena` (`x: 3980`) se fecha atrás do herói e a câmera trava na arena (`[3820..5504]`).
  - **Capitão Timeout** (`320 HP`) faz sua apresentação e inicia o combate final acompanhado de 2 guardas iniciais.
  - Quando derrotado, `gate_stage01_exit` se abre e o jogador conclui a Fase 1.
