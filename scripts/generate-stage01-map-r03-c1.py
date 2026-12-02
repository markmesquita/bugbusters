#!/usr/bin/env python3
"""
Gera public/assets/maps/stage01_map.json para a rodada R03-C1-STAGE01-SCALE-PHYSICS:
- Extensão calibrada: 6400 x 720 px (5 telas lógicas de 1280px).
- Composição 100% modular (sem stage01_panorama.png e sem objetos duplicados pintados no fundo).
- Escalas derivadas de WORLD_OBJECT_SCALES (referência Róberio IDLE = 172px = 1.00 U).
- Ground Hazards reais (Bueiro fechado caminhável, Bueiros abertos com queda, Cratera aberta com queda,
  Poça decorativa e Buraco fora da área caminhável).
- Dynamic Gates sincronizados (CLOSED / OPENING / OPEN / CLOSING) com structureColliders nas bordas
  para impedir contorno indevido e closedRect alinhado ao braço/folha móvel.
- Corredores amplos pela frente e por trás dos veículos estacionados na Zona 2.
"""

import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_MAP = os.path.join(ROOT, "public", "assets", "maps", "stage01_map.json")


def build_map():
    world_w = 6400
    world_h = 720

    map_data = {
        "mapId": "stage01_rua_do_escritorio_r03_c1",
        "stageNumber": 1,
        "title": "FASE 1: A RUA DO ESCRITÓRIO (SEDE PLAC)",
        "version": "R03-C1-SCALE-PHYSICS",
        "dimensions": {
            "viewportWidth": 1280,
            "viewportHeight": 720,
            "authoredWorldWidth": world_w,
            "worldHeight": world_h,
            "targetScreensPerZone": 1.67,
            "targetScreensPerStage": 5.0,
            "recommendedExpandedWorldWidth": 6400,
            "expansionNote": "Dimensionado em 6400x720px para a escala antropométrica 172px (Cadillacs and Dinosaurs), garantindo corredores reais no estacionamento e arena ampla na Portaria Principal sem alongamento artificial."
        },
        "playerSpawn": {"x": 220, "y": 590},
        "layers": {
            "parallax": [
                {
                    "id": "par_sky_horizon",
                    "textureKey": "stage01_parallax_sky",
                    "x": 0,
                    "y": 0,
                    "width": world_w,
                    "height": 350,
                    "scrollFactorX": 0.22,
                    "depth": -95
                },
                {
                    "id": "par_distant_trees",
                    "textureKey": "stage01_parallax_trees",
                    "x": 0,
                    "y": 145,
                    "width": world_w,
                    "height": 260,
                    "scrollFactorX": 0.48,
                    "depth": -85
                }
            ],
            "background": [],
            "architectureModules": [
                # ZONA 1: Calçadão & Cafeteria da Sede PLAC (x = 0 .. 2050)
                {"id": "arch_z1_office_west", "label": "Edifício Anexo Oeste", "atlasKey": "stage01_r03_props_atlas", "frame": "facade_modern_office", "x": 250, "groundY": 462, "scale": 1.65},
                {"id": "arch_z1_tree_01", "label": "Árvore Urbana Calçadão Oeste", "atlasKey": "stage01_r03_props_atlas", "frame": "tree_urban_large", "x": 520, "groundY": 464, "scale": 1.22, "depthOffset": 2},
                {"id": "arch_z1_coffee_shop", "label": "Cafeteria Café & Código", "atlasKey": "stage01_r03_props_atlas", "frame": "facade_coffee_shop", "x": 760, "groundY": 462, "scale": 1.62},
                {"id": "arch_z1_tree_02", "label": "Árvore Urbana Central", "atlasKey": "stage01_r03_props_atlas", "frame": "tree_urban_large", "x": 990, "groundY": 464, "scale": 1.22, "depthOffset": 2},
                {"id": "arch_z1_plac_hq", "label": "Edifício Sede Oficial PLAC", "atlasKey": "stage01_r03_props_atlas", "frame": "facade_plac_official", "x": 1420, "groundY": 464, "scale": 0.92, "depthOffset": 1},
                {"id": "arch_z1_wall_east", "label": "Muro Corporativo Leste Z1", "atlasKey": "stage01_r03_props_atlas", "frame": "wall_brick_fence_segment", "x": 1910, "groundY": 464, "scale": 1.15},

                # ZONA 2: Estacionamento & Pátio de Serviços (x = 2050 .. 4250)
                {"id": "arch_z2_wall_01", "label": "Muro e Grade do Estacionamento 01", "atlasKey": "stage01_r03_props_atlas", "frame": "wall_fence_pillar_segment", "x": 2240, "groundY": 462, "scale": 1.28},
                {"id": "arch_z2_wall_02", "label": "Muro e Grade do Estacionamento 02", "atlasKey": "stage01_r03_props_atlas", "frame": "wall_fence_pillar_segment", "x": 2680, "groundY": 462, "scale": 1.28},
                {"id": "arch_z2_dock_01", "label": "Doca de Carga e Homologação PLAC", "atlasKey": "stage01_r03_props_atlas", "frame": "loading_dock_bay", "x": 3120, "groundY": 464, "scale": 1.34, "depthOffset": 1},
                {"id": "arch_z2_wall_03", "label": "Muro e Grade do Estacionamento 03", "atlasKey": "stage01_r03_props_atlas", "frame": "wall_fence_pillar_segment", "x": 3560, "groundY": 462, "scale": 1.28},
                {"id": "arch_z2_tree_03", "label": "Árvore do Pátio Leste", "atlasKey": "stage01_r03_props_atlas", "frame": "tree_urban_large", "x": 3880, "groundY": 464, "scale": 1.22, "depthOffset": 2},
                {"id": "arch_z2_guardhouse", "label": "Guarita do Estacionamento", "atlasKey": "stage01_r03_props_atlas", "frame": "guardhouse_portaria", "x": 4140, "groundY": 472, "scale": 1.16, "depthOffset": 3},

                # ZONA 3: Portaria Principal & Arena do Capitão Timeout (x = 4250 .. 6400)
                {"id": "arch_z3_portaria_arch", "label": "Pórtico da Portaria Principal", "atlasKey": "stage01_r03_props_atlas", "frame": "gate_arch_portaria", "x": 4460, "groundY": 468, "scale": 1.65, "depthOffset": 2},
                {"id": "arch_z3_fence_01", "label": "Gradil Alto da Portaria 01", "atlasKey": "stage01_r03_props_atlas", "frame": "wall_brick_fence_segment", "x": 4790, "groundY": 464, "scale": 1.26},
                {"id": "arch_z3_plac_annex", "label": "Bloco de Operações PLAC", "atlasKey": "stage01_r03_props_atlas", "frame": "facade_plac_building", "x": 5240, "groundY": 464, "scale": 1.32, "depthOffset": 1},
                {"id": "arch_z3_fence_02", "label": "Gradil Alto da Portaria 02", "atlasKey": "stage01_r03_props_atlas", "frame": "wall_brick_fence_segment", "x": 5690, "groundY": 464, "scale": 1.26},
                {"id": "arch_z3_exit_booth", "label": "Guarita de Saída da Fase 1", "atlasKey": "stage01_r03_props_atlas", "frame": "guardhouse_portaria", "x": 6040, "groundY": 472, "scale": 1.16, "depthOffset": 3},
                {"id": "arch_z3_tree_04", "label": "Árvore da Saída Leste", "atlasKey": "stage01_r03_props_atlas", "frame": "tree_urban_large", "x": 6290, "groundY": 464, "scale": 1.22, "depthOffset": 2}
            ],
            "floor": {
                "textureKey": "stage01_floor_tile",
                "x": 0,
                "y": 320,
                "width": world_w,
                "height": 400,
                "depth": -60
            },
            "groundDecals": [
                # Placas de parede e sinalização horizontal sem colisão física
                {"id": "dec_z2_sign_estac", "atlasKey": "stage01_r03_props_atlas", "frame": "sign_estacionamento", "x": 2160, "y": 445, "scale": 0.72},
                {"id": "dec_z2_vaga_78", "atlasKey": "stage01_r03_props_atlas", "frame": "sign_vaga_78", "x": 2480, "y": 452, "scale": 0.78},
                {"id": "dec_z2_vaga_79", "atlasKey": "stage01_r03_props_atlas", "frame": "sign_vaga_79", "x": 3260, "y": 452, "scale": 0.78},
                {"id": "dec_z2_vaga_80", "atlasKey": "stage01_r03_props_atlas", "frame": "sign_vaga_80", "x": 3760, "y": 452, "scale": 0.78},
                {"id": "dec_z2_sign_carga", "atlasKey": "stage01_r03_props_atlas", "frame": "sign_carga_descarga", "x": 3120, "y": 445, "scale": 0.78},
                {"id": "dec_z2_speedbump_01", "atlasKey": "stage01_r03_props_atlas", "frame": "speed_bump_asphalt", "x": 2120, "y": 590, "scale": 0.85},
                {"id": "dec_z3_speedbump_02", "atlasKey": "stage01_r03_props_atlas", "frame": "speed_bump_asphalt", "x": 4360, "y": 590, "scale": 0.85}
            ],
            "groundHazards": [
                # 1. Bueiro fechado (superfície caminhável — causesFall: false)
                {
                    "id": "haz_z1_manhole_closed_01",
                    "label": "Bueiro Fechado (Caminhável)",
                    "kind": "CLOSED_MANHOLE",
                    "category": "DECORATION",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "manhole_closed",
                    "x": 430,
                    "groundY": 590,
                    "scale": 1.02,
                    "pivot": {"x": 0.5, "y": 0.5},
                    "openingRect": {"x": 402, "y": 574, "w": 56, "h": 32},
                    "causesFall": False,
                    "damageHp": 0,
                    "safeRespawn": {"x": 360, "y": 590}
                },
                # 2. Bueiro aberto na Zona 1 (risco real de queda — causesFall: true)
                {
                    "id": "haz_z1_manhole_open_01",
                    "label": "Bueiro de Fibra Óptica Aberto Z1",
                    "kind": "OPEN_MANHOLE",
                    "category": "GROUND_HAZARD",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "manhole_open",
                    "x": 690,
                    "groundY": 596,
                    "scale": 0.78,
                    "pivot": {"x": 0.36, "y": 0.55},
                    "openingRect": {"x": 658, "y": 580, "w": 60, "h": 32},
                    "causesFall": True,
                    "damageHp": 15,
                    "safeRespawn": {"x": 585, "y": 596}
                },
                # 3. Poça comum na Zona 1 (decoração caminhável — causesFall: false)
                {
                    "id": "haz_z1_puddle_01",
                    "label": "Poça D'Água Decorativa",
                    "kind": "DECORATIVE_PUDDLE",
                    "category": "DECORATION",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "blue_glitch_puddle",
                    "x": 1160,
                    "groundY": 642,
                    "scale": 0.72,
                    "pivot": {"x": 0.5, "y": 0.5},
                    "openingRect": {"x": 1110, "y": 626, "w": 100, "h": 32},
                    "causesFall": False,
                    "damageHp": 0,
                    "safeRespawn": {"x": 1060, "y": 642}
                },
                # 4. Cratera de cabeamento aberta na Zona 2 (risco real de queda — causesFall: true)
                {
                    "id": "haz_z2_crater_open_01",
                    "label": "Cratera de Cabeamento Aberta Z2",
                    "kind": "OPEN_CRATER",
                    "category": "GROUND_HAZARD",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "cable_crater_open",
                    "x": 2890,
                    "groundY": 616,
                    "scale": 1.02,
                    "pivot": {"x": 0.5, "y": 0.54},
                    "openingRect": {"x": 2836, "y": 598, "w": 108, "h": 36},
                    "causesFall": True,
                    "damageHp": 18,
                    "safeRespawn": {"x": 2755, "y": 616}
                },
                # 5. Buraco fora da área caminhável (elemento ambiental inacessível — causesFall: false)
                {
                    "id": "haz_z2_oob_hole_01",
                    "label": "Abertura de Manutenção na Calçada Superior (Inacessível)",
                    "kind": "OUT_OF_BOUNDS_HOLE",
                    "category": "DECORATION",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "manhole_open",
                    "x": 3040,
                    "groundY": 438,
                    "scale": 0.68,
                    "pivot": {"x": 0.36, "y": 0.55},
                    "openingRect": {"x": 3012, "y": 424, "w": 52, "h": 26},
                    "causesFall": False,
                    "damageHp": 0,
                    "safeRespawn": {"x": 3040, "y": 510}
                },
                # 6. Bueiro aberto no pátio leste da Zona 2 (risco real de queda — causesFall: true)
                {
                    "id": "haz_z2_manhole_open_02",
                    "label": "Bueiro de Fibra Óptica Aberto Z2 Leste",
                    "kind": "OPEN_MANHOLE",
                    "category": "GROUND_HAZARD",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "manhole_open",
                    "x": 3560,
                    "groundY": 546,
                    "scale": 0.78,
                    "pivot": {"x": 0.36, "y": 0.55},
                    "openingRect": {"x": 3528, "y": 530, "w": 60, "h": 32},
                    "causesFall": True,
                    "damageHp": 15,
                    "safeRespawn": {"x": 3455, "y": 546}
                },
                # 7. Bueiro fechado na Arena da Zona 3 (superfície caminhável — causesFall: false)
                {
                    "id": "haz_z3_manhole_closed_02",
                    "label": "Bueiro Fechado da Portaria (Caminhável)",
                    "kind": "CLOSED_MANHOLE",
                    "category": "DECORATION",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "manhole_closed",
                    "x": 5180,
                    "groundY": 595,
                    "scale": 1.02,
                    "pivot": {"x": 0.5, "y": 0.5},
                    "openingRect": {"x": 5152, "y": 579, "w": 56, "h": 32},
                    "causesFall": False,
                    "damageHp": 0,
                    "safeRespawn": {"x": 5100, "y": 595}
                }
            ],
            "foreground": [
                {"id": "fg_hedge_z1", "atlasKey": "stage01_r03_props_atlas", "frame": "planter_hedge_long", "x": 360, "y": 718, "scale": 0.82},
                {"id": "fg_bollard_z2", "atlasKey": "stage01_r03_props_atlas", "frame": "security_bollard_tall", "x": 2320, "y": 718, "scale": 0.54},
                {"id": "fg_hedge_z3", "atlasKey": "stage01_r03_props_atlas", "frame": "planter_hedge_long", "x": 4960, "y": 718, "scale": 0.82}
            ],
            "walkableBands": [
                {
                    "minX": 0,
                    "maxX": 2050,
                    "minY": 482,
                    "maxY": 692,
                    "description": "Zona 1: Calçadão e Via em frente à Cafeteria e Sede PLAC"
                },
                {
                    "minX": 2050,
                    "maxX": 4250,
                    "minY": 476,
                    "maxY": 696,
                    "description": "Zona 2: Pátio amplo do Estacionamento com corredores superior e inferior"
                },
                {
                    "minX": 4250,
                    "maxX": 6400,
                    "minY": 480,
                    "maxY": 694,
                    "description": "Zona 3: Portaria Principal e Arena do Capitão Timeout"
                }
            ],
            "staticColliders": [
                {
                    "id": "col_z1_upper_curb_wall",
                    "label": "Fachadas Corporativas e Meio-Fio Superior Z1",
                    "type": "architecture",
                    "category": "SOLID",
                    "rect": {"x": 0, "y": 360, "w": 2050, "h": 118},
                    "physicalHeightZ": 240,
                    "blocksJump": True
                },
                {
                    "id": "col_z2_upper_parking_wall",
                    "label": "Muros e Docas do Estacionamento Z2",
                    "type": "wall",
                    "category": "SOLID",
                    "rect": {"x": 2050, "y": 360, "w": 2200, "h": 112},
                    "physicalHeightZ": 220,
                    "blocksJump": True
                },
                {
                    "id": "col_z3_upper_portaria_fence",
                    "label": "Gradil Alto e Guaritas da Portaria Principal Z3",
                    "type": "fence",
                    "category": "HIGH_OBSTACLE",
                    "rect": {"x": 4250, "y": 360, "w": 2150, "h": 116},
                    "physicalHeightZ": 230,
                    "blocksJump": True
                }
            ],
            "dynamicGates": [
                # 1. Barreira da Zona 1 -> Zona 2 (Portão Deslizante + Grades Altas Laterais)
                {
                    "id": "gate_zone1_barrier",
                    "label": "Portão Deslizante de Acesso ao Estacionamento",
                    "atlasKey": "stage01_gates_atlas",
                    "closedFrame": "sliding_gate_closed",
                    "transitionFrames": ["sliding_gate_half"],
                    "openFrame": "sliding_gate_open",
                    "x": 1990,
                    "groundY": 646,
                    "scale": 1.1,
                    "closedRect": {"x": 1954, "y": 512, "w": 72, "h": 136},
                    "structureColliders": [
                        {"x": 1948, "y": 465, "w": 84, "h": 48, "blocksJump": True},
                        {"x": 1948, "y": 648, "w": 84, "h": 62, "blocksJump": True}
                    ],
                    "progressionBarrierRect": {"x": 1958, "y": 470, "w": 64, "h": 236},
                    "interactionZoneRect": {"x": 1880, "y": 480, "w": 220, "h": 210},
                    "blocksJump": True,
                    "initialOpen": False
                },
                # 2. Cancela Automática da Zona 2 -> Zona 3 (Braço Articulado + Pilares/Grades Laterais)
                {
                    "id": "gate_zone2_boom",
                    "label": "Cancela Automática da Saída do Estacionamento",
                    "atlasKey": "stage01_gates_atlas",
                    "closedFrame": "boom_gate_closed",
                    "transitionFrames": ["boom_gate_rising_01", "boom_gate_rising_02"],
                    "openFrame": "boom_gate_open",
                    "x": 4190,
                    "groundY": 644,
                    "scale": 0.96,
                    "closedRect": {"x": 4154, "y": 514, "w": 72, "h": 132},
                    "structureColliders": [
                        {"x": 4148, "y": 465, "w": 84, "h": 50, "blocksJump": True},
                        {"x": 4148, "y": 646, "w": 84, "h": 64, "blocksJump": True}
                    ],
                    "progressionBarrierRect": {"x": 4158, "y": 470, "w": 64, "h": 236},
                    "interactionZoneRect": {"x": 4080, "y": 480, "w": 220, "h": 210},
                    "blocksJump": True,
                    "initialOpen": False
                },
                # 3. Portão de Entrada da Arena da Portaria Principal (Inicia OPEN e tranca no Boss)
                {
                    "id": "gate_zone3_arena",
                    "label": "Portão de Contenção da Arena da Portaria Principal",
                    "atlasKey": "stage01_gates_atlas",
                    "closedFrame": "sliding_gate_closed",
                    "transitionFrames": ["sliding_gate_half"],
                    "openFrame": "sliding_gate_open",
                    "x": 4460,
                    "groundY": 646,
                    "scale": 1.1,
                    "closedRect": {"x": 4424, "y": 512, "w": 72, "h": 136},
                    "structureColliders": [
                        {"x": 4418, "y": 465, "w": 84, "h": 48, "blocksJump": True},
                        {"x": 4418, "y": 648, "w": 84, "h": 62, "blocksJump": True}
                    ],
                    "progressionBarrierRect": {"x": 4428, "y": 470, "w": 64, "h": 236},
                    "interactionZoneRect": {"x": 4360, "y": 480, "w": 200, "h": 210},
                    "blocksJump": True,
                    "initialOpen": True
                },
                # 4. Portão Final de Saída da Fase 1 (Abre após derrotar Capitão Timeout)
                {
                    "id": "gate_stage01_exit",
                    "label": "Portão Principal de Acesso ao Lobby PLAC (Saída Fase 1)",
                    "atlasKey": "stage01_gates_atlas",
                    "closedFrame": "sliding_gate_closed",
                    "transitionFrames": ["sliding_gate_half"],
                    "openFrame": "sliding_gate_open",
                    "x": 6090,
                    "groundY": 646,
                    "scale": 1.1,
                    "closedRect": {"x": 6054, "y": 512, "w": 72, "h": 136},
                    "structureColliders": [
                        {"x": 6048, "y": 465, "w": 84, "h": 48, "blocksJump": True},
                        {"x": 6048, "y": 648, "w": 84, "h": 62, "blocksJump": True}
                    ],
                    "progressionBarrierRect": {"x": 6058, "y": 470, "w": 64, "h": 236},
                    "interactionZoneRect": {"x": 5980, "y": 480, "w": 220, "h": 210},
                    "blocksJump": True,
                    "initialOpen": False
                }
            ],
            "props": [
                # === ZONA 1: Calçadão & Cafeteria (x = 0 .. 2050) ===
                {
                    "id": "prop_z1_bench_01",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "bench_wood",
                    "category": "LOW_OBSTACLE",
                    "label": "Banco de Madeira Calçadão Oeste",
                    "x": 340,
                    "groundY": 506,
                    "scale": 0.72,
                    "footprint": {"w": 96, "h": 24},
                    "physicalHeightZ": 58,
                    "blocksJump": False,
                    "destructible": False
                },
                {
                    "id": "prop_z1_cafe_table_01",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "cafe_table_umbrella",
                    "category": "HIGH_OBSTACLE",
                    "label": "Empilhamento de Caixas da Cafeteria",
                    "x": 760,
                    "groundY": 512,
                    "scale": 0.68,
                    "footprint": {"w": 78, "h": 26},
                    "physicalHeightZ": 82,
                    "blocksJump": False,
                    "destructible": False
                },
                {
                    "id": "prop_z1_trash_01",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "trash_bin_tall",
                    "category": "LOW_OBSTACLE",
                    "label": "Lixeira Seletiva Calçadão",
                    "x": 920,
                    "groundY": 504,
                    "scale": 0.64,
                    "footprint": {"w": 42, "h": 20},
                    "physicalHeightZ": 62,
                    "blocksJump": False,
                    "destructible": False
                },
                {
                    "id": "prop_z1_crate_coffee",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "destruct_crate_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["destruct_crate_01", "destruct_crate_02", "destruct_crate_03", "destruct_crate_04"],
                    "dropItemType": "CAFE_EXPRESSO",
                    "label": "Caixa de Homologação (Café Expresso)",
                    "x": 1050,
                    "groundY": 546,
                    "scale": 0.64,
                    "footprint": {"w": 66, "h": 24},
                    "physicalHeightZ": 62,
                    "blocksJump": False,
                    "destructible": True
                },
                {
                    "id": "prop_z1_hydrant_01",
                    "atlasKey": "stage01_hydrant_atlas",
                    "frame": "hydrant_intact_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["hydrant_intact_01", "hydrant_dmg_02", "hydrant_burst_01"],
                    "isHydrant": True,
                    "label": "Hidrante Urbano Vermelho Z1",
                    "x": 1310,
                    "groundY": 516,
                    "scale": 0.32,
                    "footprint": {"w": 38, "h": 20},
                    "physicalHeightZ": 58,
                    "blocksJump": False,
                    "destructible": True
                },
                {
                    "id": "prop_z1_crate_coin",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "destruct_boxes_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["destruct_boxes_01", "destruct_boxes_02", "destruct_boxes_03", "destruct_boxes_04"],
                    "dropItemType": "MOEDA_ALADA",
                    "label": "Caixas de Servidor (Moeda Alada)",
                    "x": 1680,
                    "groundY": 636,
                    "scale": 0.68,
                    "footprint": {"w": 72, "h": 26},
                    "physicalHeightZ": 60,
                    "blocksJump": False,
                    "destructible": True
                },
                # Grades altas fixas nas extremidades da barreira da Zona 1 (visuais sincronizados com structureColliders)
                {
                    "id": "prop_z1_gate_fence_top",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "fence_iron_segment",
                    "category": "HIGH_OBSTACLE",
                    "label": "Grade Alta Superior da Barreira Z1",
                    "x": 1990,
                    "groundY": 512,
                    "scale": 0.85,
                    "footprint": {"w": 82, "h": 24},
                    "physicalHeightZ": 165,
                    "blocksJump": True,
                    "destructible": False
                },
                {
                    "id": "prop_z1_gate_fence_bot",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "fence_iron_segment",
                    "category": "HIGH_OBSTACLE",
                    "label": "Grade Alta Inferior da Barreira Z1",
                    "x": 1990,
                    "groundY": 698,
                    "scale": 0.85,
                    "footprint": {"w": 82, "h": 28},
                    "physicalHeightZ": 165,
                    "blocksJump": True,
                    "destructible": False
                },

                # === ZONA 2: Estacionamento & Serviços (x = 2050 .. 4250) ===
                # Veículo 1 (Automóvel Sedan) em y=584 -> Corredor superior livre [476..558] (82px) e inferior [610..696] (86px)!
                {
                    "id": "prop_z2_car_red",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "car_sedan_grey",
                    "category": "HIGH_OBSTACLE",
                    "label": "Automóvel Sedan Corporativo (Vaga 78)",
                    "x": 2480,
                    "groundY": 584,
                    "scale": 1.54,
                    "footprint": {"w": 224, "h": 52},
                    "physicalHeightZ": 146,
                    "blocksJump": True,
                    "destructible": False
                },
                {
                    "id": "prop_z2_crate_consent",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "destruct_case_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["destruct_case_01", "destruct_case_02", "destruct_case_03", "destruct_case_04"],
                    "dropItemType": "CHAVE_CONSENTIMENTO",
                    "label": "Case de Segurança (Chave de Consentimento)",
                    "x": 2690,
                    "groundY": 520,
                    "scale": 0.66,
                    "footprint": {"w": 72, "h": 24},
                    "physicalHeightZ": 62,
                    "blocksJump": False,
                    "destructible": True
                },
                # Veículo 2 (SUV Corporativo) em y=592 -> Corredor superior livre [476..564] (88px) e inferior [620..696] (76px)!
                {
                    "id": "prop_z2_suv_blue",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "car_suv_white",
                    "category": "HIGH_OBSTACLE",
                    "label": "SUV Corporativo (Vaga 79)",
                    "x": 3260,
                    "groundY": 592,
                    "scale": 1.50,
                    "footprint": {"w": 248, "h": 56},
                    "physicalHeightZ": 168,
                    "blocksJump": True,
                    "destructible": False
                },
                {
                    "id": "prop_z2_crate_rdm",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "destruct_barrel_blue_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["destruct_barrel_blue_01", "destruct_barrel_blue_02", "destruct_barrel_blue_03", "destruct_barrel_blue_04"],
                    "dropItemType": "RADIO_RDM",
                    "label": "Container de Telecom (Rádio RDM do Luciano)",
                    "x": 3420,
                    "groundY": 654,
                    "scale": 0.68,
                    "footprint": {"w": 54, "h": 24},
                    "physicalHeightZ": 64,
                    "blocksJump": False,
                    "destructible": True
                },
                # Veículo 3 (Picape de Serviço) em y=542 -> Corredor superior [476..518] e corredor inferior amplo [566..696] (130px)!
                {
                    "id": "prop_z2_pickup_red",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "car_pickup_red",
                    "category": "HIGH_OBSTACLE",
                    "label": "Picape de Manutenção (Vaga 80)",
                    "x": 3780,
                    "groundY": 542,
                    "scale": 1.48,
                    "footprint": {"w": 220, "h": 48},
                    "physicalHeightZ": 152,
                    "blocksJump": True,
                    "destructible": False
                },
                {
                    "id": "prop_z2_hydrant_02",
                    "atlasKey": "stage01_hydrant_atlas",
                    "frame": "hydrant_intact_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["hydrant_intact_01", "hydrant_dmg_02", "hydrant_burst_01"],
                    "isHydrant": True,
                    "label": "Hidrante do Pátio Leste Z2",
                    "x": 3980,
                    "groundY": 642,
                    "scale": 0.32,
                    "footprint": {"w": 38, "h": 20},
                    "physicalHeightZ": 58,
                    "blocksJump": False,
                    "destructible": True
                },
                # Grades altas laterais da Cancela da Zona 2
                {
                    "id": "prop_z2_gate_fence_top",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "fence_iron_segment",
                    "category": "HIGH_OBSTACLE",
                    "label": "Grade Alta Superior da Cancela Z2",
                    "x": 4190,
                    "groundY": 514,
                    "scale": 0.85,
                    "footprint": {"w": 82, "h": 24},
                    "physicalHeightZ": 165,
                    "blocksJump": True,
                    "destructible": False
                },
                {
                    "id": "prop_z2_gate_fence_bot",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "fence_iron_segment",
                    "category": "HIGH_OBSTACLE",
                    "label": "Grade Alta Inferior da Cancela Z2",
                    "x": 4190,
                    "groundY": 698,
                    "scale": 0.85,
                    "footprint": {"w": 82, "h": 28},
                    "physicalHeightZ": 165,
                    "blocksJump": True,
                    "destructible": False
                },

                # === ZONA 3: Portaria Principal & Arena do Capitão Timeout (x = 4250 .. 6400) ===
                {
                    "id": "prop_z3_arena_fence_top",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "fence_iron_segment",
                    "category": "HIGH_OBSTACLE",
                    "label": "Grade Alta Superior da Portaria Z3",
                    "x": 4460,
                    "groundY": 512,
                    "scale": 0.85,
                    "footprint": {"w": 82, "h": 24},
                    "physicalHeightZ": 165,
                    "blocksJump": True,
                    "destructible": False
                },
                {
                    "id": "prop_z3_arena_fence_bot",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "fence_iron_segment",
                    "category": "HIGH_OBSTACLE",
                    "label": "Grade Alta Inferior da Portaria Z3",
                    "x": 4460,
                    "groundY": 698,
                    "scale": 0.85,
                    "footprint": {"w": 82, "h": 28},
                    "physicalHeightZ": 165,
                    "blocksJump": True,
                    "destructible": False
                },
                {
                    "id": "prop_z3_crate_snack",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "destruct_pallet_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["destruct_pallet_01", "destruct_pallet_02", "destruct_pallet_03", "destruct_pallet_04"],
                    "dropItemType": "LANCHE_MADRUGADA",
                    "label": "Suprimento de Plantão (Lanche da Madrugada +80% HP)",
                    "x": 4760,
                    "groundY": 518,
                    "scale": 0.68,
                    "footprint": {"w": 74, "h": 24},
                    "physicalHeightZ": 60,
                    "blocksJump": False,
                    "destructible": True
                },
                {
                    "id": "prop_z3_hydrant_arena",
                    "atlasKey": "stage01_hydrant_atlas",
                    "frame": "hydrant_intact_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["hydrant_intact_01", "hydrant_dmg_02", "hydrant_burst_01"],
                    "isHydrant": True,
                    "label": "Hidrante Tático da Arena Z3",
                    "x": 5320,
                    "groundY": 514,
                    "scale": 0.32,
                    "footprint": {"w": 38, "h": 20},
                    "physicalHeightZ": 58,
                    "blocksJump": False,
                    "destructible": True
                },
                {
                    "id": "prop_z3_crate_coffee_arena",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "destruct_crate_01",
                    "category": "DESTRUCTIBLE",
                    "destructibleFrames": ["destruct_crate_01", "destruct_crate_02", "destruct_crate_03", "destruct_crate_04"],
                    "dropItemType": "CAFE_EXPRESSO",
                    "label": "Caixa de Café da Arena Z3",
                    "x": 5740,
                    "groundY": 654,
                    "scale": 0.64,
                    "footprint": {"w": 66, "h": 24},
                    "physicalHeightZ": 62,
                    "blocksJump": False,
                    "destructible": True
                },
                {
                    "id": "prop_z3_exit_fence_top",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "fence_iron_segment",
                    "category": "HIGH_OBSTACLE",
                    "label": "Grade Alta Superior de Saída Z3",
                    "x": 6090,
                    "groundY": 512,
                    "scale": 0.85,
                    "footprint": {"w": 82, "h": 24},
                    "physicalHeightZ": 165,
                    "blocksJump": True,
                    "destructible": False
                },
                {
                    "id": "prop_z3_exit_fence_bot",
                    "atlasKey": "stage01_r03_props_atlas",
                    "frame": "fence_iron_segment",
                    "category": "HIGH_OBSTACLE",
                    "label": "Grade Alta Inferior de Saída Z3",
                    "x": 6090,
                    "groundY": 698,
                    "scale": 0.85,
                    "footprint": {"w": 82, "h": 28},
                    "physicalHeightZ": 165,
                    "blocksJump": True,
                    "destructible": False
                }
            ],
            "combatZones": [
                {
                    "id": "zone_01_calcadao",
                    "name": "ZONA 1 — CALÇADÃO & CAFETERIA DA PLAC",
                    "minX": 0,
                    "maxX": 2050,
                    "triggerX": 440,
                    "lockMinX": 0,
                    "lockMaxX": 2050,
                    "gddEvents": [
                        "Surto inicial nos bueiros de fibra óptica",
                        "Hidrante destrutível com gêiser de água",
                        "Abertura do portão deslizante para o Estacionamento"
                    ]
                },
                {
                    "id": "zone_02_estacionamento",
                    "name": "ZONA 2 — ESTACIONAMENTO & PÁTIO DE SERVIÇOS",
                    "minX": 2050,
                    "maxX": 4250,
                    "triggerX": 2260,
                    "lockMinX": 2050,
                    "lockMaxX": 4250,
                    "gddEvents": [
                        "Corredores superior e inferior contornando veículos estacionados",
                        "Evento João (Client) com Balões de Escopo atordoantes",
                        "Cratera de cabeamento aberta e bueiro aberto com risco de queda",
                        "Suporte da Renata (AM) com Kanban e Café Expresso",
                        "Suporte do Luciano (PO) via Rádio RDM com Carro Blindado PLAC",
                        "Abertura da cancela automática para a Portaria Principal"
                    ]
                },
                {
                    "id": "zone_03_portaria_boss",
                    "name": "ZONA 3 — PORTARIA PRINCIPAL (ARENA CAPITÃO TIMEOUT)",
                    "minX": 4250,
                    "maxX": 6400,
                    "triggerX": 4620,
                    "lockMinX": 4460,
                    "lockMaxX": 6120,
                    "gddEvents": [
                        "Trancamento do portão da arena na Portaria Principal",
                        "Confronto contra o Chefão Capitão Timeout e poder de congelamento temporal",
                        "Desbloqueio do portão final de acesso ao Lobby da PLAC"
                    ]
                }
            ]
        }
    }

    with open(OUT_MAP, "w", encoding="utf-8") as f:
        json.dump(map_data, f, indent=2, ensure_ascii=False)
    print(f"[OK] stage01_map.json gerado em {OUT_MAP} ({world_w}x{world_h}px)")


if __name__ == "__main__":
    build_map()
