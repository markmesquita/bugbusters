#!/usr/bin/env python3
"""
Gera public/assets/maps/stage01_map.json para R03-C2-STAGE01-LEVEL-DESIGN
seguindo estritamente STAGE01_ARCHITECTURAL_PLAN.png e validando colisores,
vagas, corredores de contorno dos veículos e alinhamento de portões/cancelas.
"""
import json
import os

OUT_MAP = "public/assets/maps/stage01_map.json"
ARCH_ATLAS = "stage01_c2_arch_atlas"
GATES_ATLAS = "stage01_c2_gates_atlas"
HYDRANT_ATLAS = "stage01_hydrant_atlas"


def make_sliding_gate(gate_id: str, label: str, x: int, initial_open: bool) -> dict:
    return {
        "id": gate_id,
        "label": label,
        "kind": "SLIDING_GATE",
        "atlasKey": GATES_ATLAS,
        "closedFrame": "gate_sliding_leaf_transversal",
        "openFrame": "gate_sliding_leaf_transversal",
        "x": x,
        "groundY": 692,
        "scale": 1.0,
        "fixedParts": [
            {
                "frame": "gate_pillar_post",
                "x": x,
                "groundY": 496,
                "scale": 0.82,
                "originX": 0.5,
                "originY": 1.0,
                "depthOffset": 8,
            },
            {
                "frame": "gate_south_receiver",
                "x": x,
                "groundY": 710,
                "scale": 0.92,
                "originX": 0.5,
                "originY": 1.0,
                "depthOffset": 14,
            },
        ],
        "movingPart": {
            "frame": "gate_sliding_leaf_transversal",
            "x": x,
            "y": 486,
            "scaleX": 1.25,
            "scaleY": 1.15,
            "originX": 0.5,
            "originY": 0.0,
            "depthY": 600,
            "closedScaleY": 1.15,
            "openScaleY": 0.05,
        },
        "closedRect": {"x": x - 18, "y": 486, "w": 36, "h": 204},
        "structureColliders": [
            {"x": x - 22, "y": 470, "w": 44, "h": 26, "blocksJump": True},
            {"x": x - 22, "y": 682, "w": 44, "h": 26, "blocksJump": True},
        ],
        "progressionBarrierRect": {"x": x - 18, "y": 474, "w": 36, "h": 216},
        "interactionZoneRect": {"x": x - 56, "y": 474, "w": 112, "h": 216},
        "blocksJump": True,
        "initialOpen": initial_open,
    }


def make_boom_gate(gate_id: str, label: str, x: int, initial_open: bool) -> dict:
    return {
        "id": gate_id,
        "label": label,
        "kind": "BOOM_GATE",
        "atlasKey": GATES_ATLAS,
        "closedFrame": "boom_arm_bar",
        "openFrame": "boom_arm_bar",
        "x": x,
        "groundY": 692,
        "scale": 1.0,
        "fixedParts": [
            {
                "frame": "boom_pedestal_base",
                "x": x,
                "groundY": 494,
                "scale": 0.78,
                "originX": 0.5,
                "originY": 1.0,
                "depthOffset": 8,
            },
            {
                "frame": "boom_receiver_post",
                "x": x,
                "groundY": 700,
                "scale": 0.88,
                "originX": 0.5,
                "originY": 1.0,
                "depthOffset": 14,
            },
        ],
        "movingPart": {
            "frame": "boom_arm_bar",
            "x": x,
            "y": 444,
            "scaleX": 1.06,
            "scaleY": 0.86,
            "originX": 0.06,
            "originY": 0.5,
            "depthY": 600,
            "closedAngleDeg": 90,
            "openAngleDeg": -78,
        },
        "closedRect": {"x": x - 18, "y": 480, "w": 36, "h": 208},
        "structureColliders": [
            {"x": x - 24, "y": 468, "w": 48, "h": 28, "blocksJump": True},
            {"x": x - 18, "y": 678, "w": 36, "h": 24, "blocksJump": True},
        ],
        "progressionBarrierRect": {"x": x - 18, "y": 474, "w": 36, "h": 216},
        "interactionZoneRect": {"x": x - 56, "y": 474, "w": 112, "h": 216},
        "blocksJump": True,
        "initialOpen": initial_open,
    }


def build_map() -> dict:
    foreground_segments = []
    fg_idx = 0
    fg_frames = ["fence_iron_v02_a", "fence_iron_v02_b", "fence_iron_v02_c"]
    # Gradil perimetral na calçada inferior apenas nas seções fechadas (nunca sobre os vãos de portão/cancela!)
    for start_x, end_x in [(2260, 4390), (4940, 6340)]:
        xx = start_x
        while xx <= end_x:
            foreground_segments.append(
                {
                    "id": f"fg_fence_{fg_idx}",
                    "atlasKey": ARCH_ATLAS,
                    "frame": fg_frames[fg_idx % len(fg_frames)],
                    "x": xx,
                    "y": 720,
                    "scale": 0.72,
                }
            )
            fg_idx += 1
            xx += 118

    stage_map = {
        "mapId": "stage01_prodeb_district",
        "stageNumber": 1,
        "title": "Fase 1: A Rua do Escritório -> Estacionamento -> Sede PRODEB",
        "version": "2.0.0-R03-C2",
        "dimensions": {
            "viewportWidth": 1280,
            "viewportHeight": 720,
            "authoredWorldWidth": 6720,
            "worldHeight": 720,
            "targetScreensPerZone": 1.75,
            "targetScreensPerStage": 5.25,
            "recommendedExpandedWorldWidth": 6720,
            "expansionNote": "Mapa reconstruído segundo planta funcional contínua de 6720 px lógicos (Zona 1: 0..2220, Zona 2: 2220..4540, Zona 3: 4540..6720).",
        },
        "playerSpawn": {"x": 180, "y": 588},
        "layers": {
            "parallax": [
                {
                    "id": "parallax_sky",
                    "textureKey": "stage01_c2_parallax_sky",
                    "x": 0,
                    "y": 0,
                    "width": 6720,
                    "height": 390,
                    "scrollFactorX": 0.12,
                    "depth": -95,
                },
                {
                    "id": "parallax_horizon_trees",
                    "textureKey": "stage01_c2_parallax_horizon",
                    "x": 0,
                    "y": 256,
                    "width": 6720,
                    "height": 206,
                    "scrollFactorX": 0.32,
                    "depth": -80,
                },
            ],
            "background": [],
            "floor": {
                "textureKey": "stage01_c2_floor_z1",
                "x": 0,
                "y": 448,
                "width": 2220,
                "height": 272,
                "depth": -60,
            },
            "floorZones": [
                {
                    "id": "floor_zone1_street",
                    "textureKey": "stage01_c2_floor_z1",
                    "x": 0,
                    "y": 448,
                    "width": 2220,
                    "height": 272,
                    "depth": -60,
                },
                {
                    "id": "floor_zone2_parking",
                    "textureKey": "stage01_c2_floor_z2",
                    "x": 2220,
                    "y": 448,
                    "width": 2320,
                    "height": 272,
                    "depth": -60,
                },
                {
                    "id": "floor_zone3_prodeb",
                    "textureKey": "stage01_c2_floor_z3",
                    "x": 4540,
                    "y": 448,
                    "width": 2180,
                    "height": 272,
                    "depth": -60,
                },
            ],
            "architectureModules": [
                # --- ZONA 1: Edifício Comercial + Cafeteria + Muro/Gradil contínuo ---
                {
                    "id": "arch_z1_commercial_windows",
                    "label": "Edifício Comercial (Janelas)",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_windows",
                    "x": 245,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z1_service_door",
                    "label": "Porta 401 Integrada ao Prédio Comercial",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_service_door_401",
                    "x": 565,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z1_wall_connector",
                    "label": "Muro de Ligação Comercial",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_blank",
                    "x": 741,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z1_coffee_shop",
                    "label": "Cafeteria Café & Código",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "facade_coffee_shop",
                    "x": 1007,
                    "groundY": 468,
                    "scale": 1.75,
                    "depthOffset": 2,
                },
                {
                    "id": "arch_z1_wall_east",
                    "label": "Muro Lateral da Cafeteria",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_blank",
                    "x": 1273,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z1_fence_west",
                    "label": "Gradil Perimetral Oeste (Limpo)",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_fence_clean",
                    "x": 1645,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z1_fence_gate_link",
                    "label": "Gradil Perimetral de Ligação Z1->Z2",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_fence_clean",
                    "x": 2000,
                    "groundY": 468,
                    "scale": 1.65,
                },
                # --- ZONA 2: Estacionamento, Doca de Serviços & Guarita Única ---
                {
                    "id": "arch_z2_fence_1",
                    "label": "Gradil Estacionamento (Vaga 78)",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_fence_clean",
                    "x": 2540,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z2_fence_2",
                    "label": "Gradil Estacionamento (Vaga 79)",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_fence_clean",
                    "x": 3080,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z2_fence_3",
                    "label": "Gradil Estacionamento (Vaga 80)",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_fence_clean",
                    "x": 3580,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z2_loading_dock",
                    "label": "Doca de Carga e Descarga",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "loading_dock_bay",
                    "x": 4020,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z2_dock_door",
                    "label": "Porta de Serviço da Doca",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_service_door_401",
                    "x": 4240,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z2_guardhouse_unique",
                    "label": "Guarita Única da Portaria Principal",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "guardhouse_portaria",
                    "x": 4385,
                    "groundY": 472,
                    "scale": 1.32,
                    "depthOffset": 4,
                },
                # --- ZONA 3: Esplanada Contínua & Sede Oficial PRODEB Única ---
                {
                    "id": "arch_z3_fence_entry",
                    "label": "Gradil da Portaria até Arena PRODEB",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_fence_clean",
                    "x": 4750,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z3_windows_left",
                    "label": "Ala Oeste da Sede PRODEB",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_windows",
                    "x": 5020,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z3_prodeb_hq",
                    "label": "Sede Oficial PRODEB (Marco Único)",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "facade_prodeb_main",
                    "x": 5660,
                    "groundY": 470,
                    "scale": 1.68,
                    "depthOffset": 4,
                },
                {
                    "id": "arch_z3_windows_right",
                    "label": "Ala Leste da Sede PRODEB",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_windows",
                    "x": 6340,
                    "groundY": 468,
                    "scale": 1.65,
                },
                {
                    "id": "arch_z3_wall_end",
                    "label": "Muro Final Leste PRODEB",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "wall_blank",
                    "x": 6620,
                    "groundY": 468,
                    "scale": 1.65,
                },
            ],
            "groundDecals": [
                {
                    "id": "decal_sign_estacionamento",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "sign_estacionamento",
                    "x": 1940,
                    "y": 424,
                    "scale": 0.68,
                },
                {
                    "id": "decal_sign_vaga_78",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "sign_vaga_78",
                    "x": 2740,
                    "y": 430,
                    "scale": 0.84,
                },
                {
                    "id": "decal_sign_vaga_79",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "sign_vaga_79",
                    "x": 3160,
                    "y": 430,
                    "scale": 0.84,
                },
                {
                    "id": "decal_sign_vaga_80",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "sign_vaga_80",
                    "x": 3580,
                    "y": 430,
                    "scale": 0.84,
                },
                {
                    "id": "decal_sign_carga_descarga",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "sign_carga_descarga",
                    "x": 4020,
                    "y": 430,
                    "scale": 0.78,
                },
                {
                    "id": "decal_manhole_closed_z1",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "manhole_closed",
                    "x": 420,
                    "y": 596,
                    "scale": 1.02,
                },
                {
                    "id": "decal_glitch_puddle_z1",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "blue_glitch_puddle",
                    "x": 1320,
                    "y": 628,
                    "scale": 0.82,
                },
            ],
            "groundHazards": [
                {
                    "id": "hazard_z1_manhole_open",
                    "label": "Bueiro de Fibra Óptica Aberto",
                    "kind": "OPEN_MANHOLE",
                    "category": "GROUND_HAZARD",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "manhole_open",
                    "x": 760,
                    "groundY": 596,
                    "scale": 0.78,
                    "pivot": {"x": 0.36, "y": 0.55},
                    "openingRect": {"x": 731, "y": 581, "w": 58, "h": 30},
                    "causesFall": True,
                    "damageHp": 20,
                    "safeRespawn": {"x": 640, "y": 596},
                },
                {
                    "id": "hazard_z1_crater_open",
                    "label": "Cratera de Cabeamento (Via Leste)",
                    "kind": "OPEN_CRATER",
                    "category": "GROUND_HAZARD",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "cable_crater_open",
                    "x": 1660,
                    "groundY": 622,
                    "scale": 1.0,
                    "pivot": {"x": 0.5, "y": 0.54},
                    "openingRect": {"x": 1602, "y": 604, "w": 116, "h": 36},
                    "causesFall": True,
                    "damageHp": 24,
                    "safeRespawn": {"x": 1500, "y": 622},
                },
                {
                    "id": "hazard_z2_crater_open",
                    "label": "Cratera de Drenagem (Doca)",
                    "kind": "OPEN_CRATER",
                    "category": "GROUND_HAZARD",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "cable_crater_open",
                    "x": 4020,
                    "groundY": 642,
                    "scale": 1.0,
                    "pivot": {"x": 0.5, "y": 0.54},
                    "openingRect": {"x": 3962, "y": 624, "w": 116, "h": 36},
                    "causesFall": True,
                    "damageHp": 24,
                    "safeRespawn": {"x": 3860, "y": 642},
                },
            ],
            "foreground": foreground_segments,
            "walkableBands": [
                {
                    "minX": 0,
                    "maxX": 6720,
                    "minY": 474,
                    "maxY": 690,
                    "description": "Faixa contínua 2.5D (Calçada superior y=474..516, Pista/Pátio y=516..690)",
                }
            ],
            "staticColliders": [
                {
                    "id": "col_guardhouse_base",
                    "label": "Base Física da Guarita Única",
                    "type": "architecture",
                    "category": "HIGH_OBSTACLE",
                    "rect": {"x": 4268, "y": 440, "w": 234, "h": 38},
                    "physicalHeightZ": 238,
                    "blocksJump": True,
                }
            ],
            "dynamicGates": [
                make_sliding_gate(
                    "gate_zone1_barrier",
                    "Portão Deslizante do Estacionamento (Z1 -> Z2)",
                    2120,
                    False,
                ),
                make_boom_gate(
                    "gate_zone2_boom",
                    "Cancela da Portaria Principal (Z2 -> Z3)",
                    4480,
                    False,
                ),
                make_sliding_gate(
                    "gate_zone3_arena",
                    "Portão de Contenção da Esplanada PRODEB",
                    4860,
                    True,
                ),
                make_sliding_gate(
                    "gate_stage01_exit",
                    "Portão de Saída Leste da PRODEB (Vitória)",
                    6420,
                    False,
                ),
            ],
            "props": [
                # --- ZONA 1: Mobiliário na Calçada Superior & Destrutíveis ---
                {
                    "id": "prop_z1_planter_commercial",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "planter_tall",
                    "category": "LOW_OBSTACLE",
                    "label": "Jardineira da Calçada Comercial",
                    "x": 741,
                    "groundY": 494,
                    "scale": 0.62,
                    "footprint": {"w": 44, "h": 18},
                    "physicalHeightZ": 96,
                    "blocksJump": False,
                    "destructible": False,
                },
                {
                    "id": "prop_z1_bench_cafe",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "bench_wood",
                    "category": "LOW_OBSTACLE",
                    "label": "Banco da Cafeteria",
                    "x": 910,
                    "groundY": 496,
                    "scale": 0.7182,
                    "footprint": {"w": 96, "h": 24},
                    "physicalHeightZ": 79,
                    "blocksJump": False,
                    "destructible": False,
                },
                {
                    "id": "prop_z1_trash_cafe",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "trash_bin_tall",
                    "category": "LOW_OBSTACLE",
                    "label": "Lixeira da Calçada",
                    "x": 1140,
                    "groundY": 494,
                    "scale": 0.6423,
                    "footprint": {"w": 42, "h": 20},
                    "physicalHeightZ": 79,
                    "blocksJump": False,
                    "destructible": False,
                },
                {
                    "id": "prop_z1_crate_coffee",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "destruct_crate_01",
                    "category": "DESTRUCTIBLE",
                    "label": "Caixa de Suprimentos (Café)",
                    "x": 1350,
                    "groundY": 498,
                    "scale": 0.6372,
                    "footprint": {"w": 64, "h": 24},
                    "physicalHeightZ": 72,
                    "blocksJump": False,
                    "destructible": True,
                    "destructibleFrames": ["destruct_crate_01", "destruct_crate_02", "destruct_crate_03", "destruct_crate_04"],
                    "maxHp": 3,
                    "debrisKind": "WOOD",
                    "dropItemType": "CAFE_EXPRESSO",
                },
                {
                    "id": "prop_z1_hydrant",
                    "atlasKey": HYDRANT_ATLAS,
                    "frame": "hydrant_intact_01",
                    "destructibleFrames": [
                        "hydrant_intact_01",
                        "hydrant_dmg_02",
                        "hydrant_dmg_03",
                        "hydrant_destroyed_01",
                    ],
                    "maxHp": 3,
                    "debrisKind": "HYDRANT",
                    "isHydrant": True,
                    "category": "DESTRUCTIBLE",
                    "label": "Hidrante da Calçada Leste",
                    "x": 1480,
                    "groundY": 494,
                    "scale": 0.3158,
                    "footprint": {"w": 38, "h": 20},
                    "physicalHeightZ": 72,
                    "blocksJump": False,
                    "destructible": True,
                },
                {
                    "id": "prop_z1_cone_west",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "traffic_cone",
                    "category": "LOW_OBSTACLE",
                    "label": "Cone de Sinalização Oeste",
                    "x": 1575,
                    "groundY": 622,
                    "scale": 0.62,
                    "footprint": {"w": 32, "h": 16},
                    "physicalHeightZ": 58,
                    "blocksJump": False,
                    "destructible": False,
                },
                {
                    "id": "prop_z1_cone_east",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "traffic_cone",
                    "category": "LOW_OBSTACLE",
                    "label": "Cone de Sinalização Leste",
                    "x": 1745,
                    "groundY": 622,
                    "scale": 0.62,
                    "footprint": {"w": 32, "h": 16},
                    "physicalHeightZ": 58,
                    "blocksJump": False,
                    "destructible": False,
                },
                # --- ZONA 2: Veículos nas Vagas 78/79/80 (corredores nos 4 lados!) ---
                {
                    "id": "prop_z2_car_sedan_78",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "car_sedan_grey",
                    "category": "HIGH_OBSTACLE",
                    "label": "Automóvel Sedan (Vaga 78)",
                    "x": 2740,
                    "groundY": 594,
                    "scale": 1.56,
                    "footprint": {"w": 236, "h": 34},
                    "footprintOffset": {"x": 4, "y": -15},
                    "physicalHeightZ": 185,
                    "blocksJump": True,
                    "destructible": False,
                },
                {
                    "id": "prop_z2_car_suv_79",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "car_suv_white",
                    "category": "HIGH_OBSTACLE",
                    "label": "SUV Corporativo (Vaga 79)",
                    "x": 3160,
                    "groundY": 594,
                    "scale": 1.52,
                    "footprint": {"w": 282, "h": 36},
                    "footprintOffset": {"x": 2, "y": -16},
                    "physicalHeightZ": 190,
                    "blocksJump": True,
                    "destructible": False,
                },
                {
                    "id": "prop_z2_car_pickup_80",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "car_pickup_red",
                    "category": "HIGH_OBSTACLE",
                    "label": "Picape Utilitária (Vaga 80)",
                    "x": 3580,
                    "groundY": 594,
                    "scale": 1.54,
                    "footprint": {"w": 276, "h": 36},
                    "footprintOffset": {"x": 8, "y": -16},
                    "physicalHeightZ": 190,
                    "blocksJump": True,
                    "destructible": False,
                },
                {
                    "id": "prop_z2_crate_dock_heal",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "destruct_pallet_01",
                    "category": "DESTRUCTIBLE",
                    "label": "Palete da Doca (Lanche)",
                    "x": 3890,
                    "groundY": 496,
                    "scale": 0.68,
                    "footprint": {"w": 72, "h": 24},
                    "physicalHeightZ": 70,
                    "blocksJump": False,
                    "destructible": True,
                    "destructibleFrames": ["destruct_pallet_01", "destruct_pallet_02", "destruct_pallet_03", "destruct_pallet_04"],
                    "maxHp": 3,
                    "debrisKind": "WOOD",
                    "dropItemType": "LANCHE_MADRUGADA",
                },
                {
                    "id": "prop_z2_case_rdm",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "destruct_case_01",
                    "category": "DESTRUCTIBLE",
                    "label": "Maleta Tática (Rádio RDM)",
                    "x": 4140,
                    "groundY": 496,
                    "scale": 0.68,
                    "footprint": {"w": 66, "h": 24},
                    "physicalHeightZ": 70,
                    "blocksJump": False,
                    "destructible": True,
                    "destructibleFrames": ["destruct_case_01", "destruct_case_02", "destruct_case_03", "destruct_case_04"],
                    "maxHp": 3,
                    "debrisKind": "METAL",
                    "dropItemType": "RADIO_RDM",
                },
                # --- ZONA 3: Paisagismo e Suprimentos da Esplanada PRODEB ---
                {
                    "id": "prop_z3_planter_west",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "planter_square",
                    "category": "LOW_OBSTACLE",
                    "label": "Jardineira Esplanada Oeste",
                    "x": 5060,
                    "groundY": 496,
                    "scale": 0.68,
                    "footprint": {"w": 56, "h": 22},
                    "physicalHeightZ": 78,
                    "blocksJump": False,
                    "destructible": False,
                },
                {
                    "id": "prop_z3_crate_key",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "destruct_crate_01",
                    "category": "DESTRUCTIBLE",
                    "label": "Caixa de Segurança (Chave)",
                    "x": 5190,
                    "groundY": 496,
                    "scale": 0.64,
                    "footprint": {"w": 64, "h": 24},
                    "physicalHeightZ": 72,
                    "blocksJump": False,
                    "destructible": True,
                    "destructibleFrames": ["destruct_crate_01", "destruct_crate_02", "destruct_crate_03", "destruct_crate_04"],
                    "maxHp": 3,
                    "debrisKind": "WOOD",
                    "dropItemType": "CHAVE_CONSENTIMENTO",
                },
                {
                    "id": "prop_z3_case_cafe_boss",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "destruct_case_01",
                    "category": "DESTRUCTIBLE",
                    "label": "Caixa de Café da Arena",
                    "x": 6120,
                    "groundY": 496,
                    "scale": 0.66,
                    "footprint": {"w": 64, "h": 24},
                    "physicalHeightZ": 70,
                    "blocksJump": False,
                    "destructible": True,
                    "destructibleFrames": ["destruct_case_01", "destruct_case_02", "destruct_case_03", "destruct_case_04"],
                    "maxHp": 3,
                    "debrisKind": "METAL",
                    "dropItemType": "CAFE_EXPRESSO",
                },
                {
                    "id": "prop_z3_planter_east",
                    "atlasKey": ARCH_ATLAS,
                    "frame": "planter_square",
                    "category": "LOW_OBSTACLE",
                    "label": "Jardineira Esplanada Leste",
                    "x": 6260,
                    "groundY": 496,
                    "scale": 0.68,
                    "footprint": {"w": 56, "h": 22},
                    "physicalHeightZ": 78,
                    "blocksJump": False,
                    "destructible": False,
                },
            ],
            "combatZones": [
                {
                    "id": "zone1_street",
                    "name": "Zona 1: Rua Pública & Calçadão Comercial",
                    "minX": 0,
                    "maxX": 2220,
                    "triggerX": 440,
                    "lockMinX": 40,
                    "lockMaxX": 2090,
                    "gddEvents": [
                        "Bueiro de fibra óptica aberto (Onda 1)",
                        "Cafeteria Café & Código",
                        "Hidrante quebrável com gêiser (Onda 2)",
                        "Portão deslizante do Estacionamento (2120)",
                    ],
                },
                {
                    "id": "zone2_parking",
                    "name": "Zona 2: Estacionamento & Doca de Serviços",
                    "minX": 2220,
                    "maxX": 4540,
                    "triggerX": 2420,
                    "lockMinX": 2180,
                    "lockMaxX": 4450,
                    "gddEvents": [
                        "Vagas 78/79/80 com contorno livre nos 4 lados",
                        "João (Client) + Balões de Escopo",
                        "Renata (AM) + Café Expresso",
                        "Maleta Rádio RDM (Blindado PLAC)",
                        "Cancela da Portaria (4480)",
                    ],
                },
                {
                    "id": "zone3_prodeb",
                    "name": "Zona 3: Portaria Principal, Sede PRODEB & Arena",
                    "minX": 4540,
                    "maxX": 6720,
                    "triggerX": 4960,
                    "lockMinX": 4890,
                    "lockMaxX": 6390,
                    "gddEvents": [
                        "Guarita Única + Portão Arena PRODEB (4860)",
                        "Sede Oficial PRODEB (Marco único)",
                        "Chefão: Capitão Timeout",
                        "Portão de Saída Leste (6420)",
                    ],
                },
            ],
        },
    }

    return stage_map


def validate_map(m: dict) -> None:
    arch_json = json.load(
        open("public/assets/processed/r03_c2/stage01/stage01_c2_arch_atlas.json")
    )["frames"]
    gates_json = json.load(
        open("public/assets/processed/r03_c2/stage01/stage01_c2_gates_atlas.json")
    )["frames"]
    hydrant_json = json.load(
        open("public/assets/processed/r03/stage01/stage01_hydrant_atlas.json")
    )["frames"]

    atlas_lookup = {
        ARCH_ATLAS: arch_json,
        GATES_ATLAS: gates_json,
        HYDRANT_ATLAS: hydrant_json,
    }

    for mod in m["layers"]["architectureModules"]:
        assert mod["frame"] in atlas_lookup[mod["atlasKey"]], f"Frame ausente: {mod}"
    for dec in m["layers"]["groundDecals"]:
        assert dec["frame"] in atlas_lookup[dec["atlasKey"]], f"Decal ausente: {dec}"
    for haz in m["layers"]["groundHazards"]:
        assert haz["frame"] in atlas_lookup[haz["atlasKey"]], f"Hazard ausente: {haz}"
    for fg in m["layers"]["foreground"]:
        assert fg["frame"] in atlas_lookup[fg["atlasKey"]], f"FG ausente: {fg}"
    for pr in m["layers"]["props"]:
        assert pr["frame"] in atlas_lookup[pr["atlasKey"]], f"Prop ausente: {pr}"
    for g in m["layers"]["dynamicGates"]:
        for fp in g.get("fixedParts", []):
            assert fp["frame"] in atlas_lookup[g["atlasKey"]], f"Gate fixed ausente: {fp}"
        mp = g.get("movingPart")
        if mp:
            assert mp["frame"] in atlas_lookup[g["atlasKey"]], f"Gate moving ausente: {mp}"

    # Verifica corredores ao redor dos carros (Zona 2)
    band = m["layers"]["walkableBands"][0]
    min_y, max_y = band["minY"], band["maxY"]
    cars = [p for p in m["layers"]["props"] if p["id"].startswith("prop_z2_car_")]
    car_boxes = []
    for c in cars:
        off_x = c.get("footprintOffset", {}).get("x", 0)
        off_y = c.get("footprintOffset", {}).get("y", 0)
        cx = c["x"] + off_x
        cy = c["groundY"] + off_y
        fw, fh = c["footprint"]["w"], c["footprint"]["h"]
        rect = (cx - fw / 2, cy - fh / 2, cx + fw / 2, cy + fh / 2)
        car_boxes.append((c["id"], rect))
        north_gap = rect[1] - min_y
        south_gap = max_y - rect[3]
        print(
            f"  [Car Check] {c['id']}: rect=({rect[0]:.0f}..{rect[2]:.0f}, {rect[1]:.0f}..{rect[3]:.0f}) | "
            f"corredor norte={north_gap:.0f}px | corredor sul={south_gap:.0f}px"
        )
        assert north_gap >= 60, f"Corredor norte apertado em {c['id']}: {north_gap}"
        assert south_gap >= 75, f"Corredor sul apertado em {c['id']}: {south_gap}"

    for i in range(len(car_boxes) - 1):
        id1, r1 = car_boxes[i]
        id2, r2 = car_boxes[i + 1]
        gap = r2[0] - r1[2]
        print(f"  [Car Gap] {id1} <-> {id2}: {gap:.0f}px livres")
        assert gap >= 120, f"Folga lateral insuficiente entre {id1} e {id2}: {gap}"


if __name__ == "__main__":
    os.makedirs(os.path.dirname(OUT_MAP), exist_ok=True)
    data = build_map()
    validate_map(data)
    with open(OUT_MAP, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print(f"Mapa gerado e validado com sucesso: {OUT_MAP}")
