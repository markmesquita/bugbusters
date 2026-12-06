/**
 * Configuração Centralizada de Escala Artística e Física do Mundo — BUGBUSTERS R03-C1
 *
 * Unidade de Referência Antropométrica (1.00 U):
 * - Altura visível real (bounding box de pixels opacos, ignorando margens transparentes da célula)
 *   de Róberio em pose IDLE na resolução lógica 1280 × 720: 172 pixels lógicos.
 * - Calibrada segundo a proporção arcade clássica de Cadillacs and Dinosaurs (~23.9% da altura da tela).
 * - Todas as escalas de renderização (renderScale), footprints, hurtboxes, alcances de ataque e
 *   alturas físicas de obstáculos derivam desta tabela central, evitando escalas arbitrárias espalhadas.
 */

export type AssetPhysicsCategory =
  | 'DECORATION'
  | 'SOLID'
  | 'LOW_OBSTACLE'
  | 'HIGH_OBSTACLE'
  | 'DESTRUCTIBLE'
  | 'INTERACTIVE'
  | 'DYNAMIC_GATE'
  | 'GROUND_HAZARD'
  | 'COLLECTIBLE'
  | 'OCCLUDER';

export interface EntityScaleSpec {
  id: string;
  label: string;
  category: AssetPhysicsCategory;
  /** Proporção em relação à altura visível de Róberio em IDLE (172 px = 1.00 U) */
  proportionToRoberio: number;
  /** Dimensões visíveis reais (bounding box opaco) no frame base do atlas antes de escalar */
  rawVisiblePx: { w: number; h: number };
  /** Escala uniforme (scaleX = scaleY) aplicada ao sprite */
  renderScale: number;
  /** Dimensões visuais efetivas renderizadas em tela (1280x720) */
  targetVisiblePx: { w: number; h: number };
  /** Pivô cravado no ponto real de contato com o solo */
  pivot: { x: number; y: number };
  /** Área física ocupada no solo (footprint 2.5D separado do bounding box visual) */
  footprint: { w: number; h: number };
  /** Deslocamento opcional do centro do footprint relativo ao pivô visual (ex.: alinhar base dos pneus em veículos 3/4) */
  footprintOffset?: { x: number; y: number };
  /** Altura física em Z para avaliação de transposição por salto */
  physicalHeightZ: number;
  blocksJump: boolean;
  causesDamage: boolean;
}

export const HERO_REFERENCE_VISIBLE_HEIGHT_PX = 172;

export const WORLD_CHARACTER_SCALES: Record<string, EntityScaleSpec> = {
  roberio: {
    id: 'roberio',
    label: 'Róberio (O Tanque Fullstack)',
    category: 'SOLID',
    proportionToRoberio: 1.0,
    rawVisiblePx: { w: 116, h: 158 },
    renderScale: 1.0886,
    targetVisiblePx: { w: 126, h: 172 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 44, h: 16 },
    physicalHeightZ: 172,
    blocksJump: false,
    causesDamage: false
  },
  carlos: {
    id: 'carlos',
    label: 'Carlos (O Ágil)',
    category: 'SOLID',
    proportionToRoberio: 0.97,
    rawVisiblePx: { w: 129, h: 162 },
    renderScale: 1.0309,
    targetVisiblePx: { w: 133, h: 167 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 42, h: 15 },
    physicalHeightZ: 167,
    blocksJump: false,
    causesDamage: false
  },
  mark: {
    id: 'mark',
    label: 'Mark (O Técnico Preciso)',
    category: 'SOLID',
    proportionToRoberio: 0.98,
    rawVisiblePx: { w: 133, h: 161 },
    renderScale: 1.0497,
    targetVisiblePx: { w: 140, h: 169 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 42, h: 15 },
    physicalHeightZ: 169,
    blocksJump: false,
    causesDamage: false
  },
  npc_renata: {
    id: 'npc_renata',
    label: 'Renata (Agile Master)',
    category: 'INTERACTIVE',
    proportionToRoberio: 0.94,
    rawVisiblePx: { w: 88, h: 163 },
    renderScale: 0.9939,
    targetVisiblePx: { w: 87, h: 162 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 38, h: 14 },
    physicalHeightZ: 162,
    blocksJump: false,
    causesDamage: false
  },
  npc_joao: {
    id: 'npc_joao',
    label: 'João (Client)',
    category: 'INTERACTIVE',
    proportionToRoberio: 0.96,
    rawVisiblePx: { w: 86, h: 166 },
    renderScale: 0.994,
    targetVisiblePx: { w: 85, h: 165 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 38, h: 14 },
    physicalHeightZ: 165,
    blocksJump: false,
    causesDamage: false
  },
  npc_luciano: {
    id: 'npc_luciano',
    label: 'Luciano (Product Owner)',
    category: 'INTERACTIVE',
    proportionToRoberio: 0.96,
    rawVisiblePx: { w: 93, h: 166 },
    renderScale: 0.994,
    targetVisiblePx: { w: 92, h: 165 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 38, h: 14 },
    physicalHeightZ: 165,
    blocksJump: false,
    causesDamage: false
  },
  enemy_syntax_bug: {
    id: 'enemy_syntax_bug',
    label: 'Bug de Sintaxe',
    category: 'SOLID',
    proportionToRoberio: 0.5,
    rawVisiblePx: { w: 152, h: 97 },
    renderScale: 0.8866,
    targetVisiblePx: { w: 135, h: 86 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 38, h: 14 },
    physicalHeightZ: 86,
    blocksJump: false,
    causesDamage: true
  },
  enemy_http_400: {
    id: 'enemy_http_400',
    label: 'Erro 400 (Bad Request)',
    category: 'SOLID',
    proportionToRoberio: 1.02,
    rawVisiblePx: { w: 140, h: 159 },
    renderScale: 1.1006,
    targetVisiblePx: { w: 154, h: 175 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 42, h: 15 },
    physicalHeightZ: 175,
    blocksJump: false,
    causesDamage: true
  },
  enemy_req_spammer: {
    id: 'enemy_req_spammer',
    label: 'Spammer de Requisição <REQ>',
    category: 'SOLID',
    proportionToRoberio: 0.9,
    rawVisiblePx: { w: 135, h: 151 },
    renderScale: 1.0265,
    targetVisiblePx: { w: 139, h: 155 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 40, h: 14 },
    physicalHeightZ: 155,
    blocksJump: false,
    causesDamage: true
  },
  boss_capitao_timeout: {
    id: 'boss_capitao_timeout',
    label: 'Capitão Timeout (Chefão Fase 1)',
    category: 'SOLID',
    proportionToRoberio: 1.3,
    rawVisiblePx: { w: 140, h: 171 },
    renderScale: 1.3099,
    targetVisiblePx: { w: 183, h: 224 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 54, h: 18 },
    physicalHeightZ: 224,
    blocksJump: true,
    causesDamage: true
  },
  enemy_memory_virus: {
    id: 'enemy_memory_virus',
    label: 'Vírus de Memória',
    category: 'SOLID',
    proportionToRoberio: 0.85,
    rawVisiblePx: { w: 120, h: 140 },
    renderScale: 0.92,
    targetVisiblePx: { w: 110, h: 146 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 36, h: 12 },
    physicalHeightZ: 146,
    blocksJump: false,
    causesDamage: true
  },
  enemy_null_pointer: {
    id: 'enemy_null_pointer',
    label: 'Null Pointer',
    category: 'SOLID',
    proportionToRoberio: 0.9,
    rawVisiblePx: { w: 150, h: 110 },
    renderScale: 0.96,
    targetVisiblePx: { w: 144, h: 155 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 48, h: 16 },
    physicalHeightZ: 120,
    blocksJump: false,
    causesDamage: true
  },
  boss_golem_escopo: {
    id: 'boss_golem_escopo',
    label: 'Golem do Escopo Inchado',
    category: 'SOLID',
    proportionToRoberio: 1.45,
    rawVisiblePx: { w: 160, h: 180 },
    renderScale: 1.38,
    targetVisiblePx: { w: 220, h: 250 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 64, h: 22 },
    physicalHeightZ: 250,
    blocksJump: true,
    causesDamage: true
  },
  boss_dona_fisco: {
    id: 'boss_dona_fisco',
    label: 'Dona Fisco',
    category: 'SOLID',
    proportionToRoberio: 1.32,
    rawVisiblePx: { w: 150, h: 176 },
    renderScale: 1.29,
    targetVisiblePx: { w: 194, h: 227 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 58, h: 20 },
    physicalHeightZ: 227,
    blocksJump: true,
    causesDamage: true
  },
  npc_ze_infra: {
    id: 'npc_ze_infra',
    label: 'Zé da Infra',
    category: 'INTERACTIVE',
    proportionToRoberio: 0.96,
    rawVisiblePx: { w: 93, h: 166 },
    renderScale: 0.994,
    targetVisiblePx: { w: 92, h: 165 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 38, h: 14 },
    physicalHeightZ: 165,
    blocksJump: false,
    causesDamage: false
  },
  boss_mecha_mainframe: {
    id: 'boss_mecha_mainframe',
    label: 'Mecha-Mainframe Sobrecarregado',
    category: 'SOLID',
    proportionToRoberio: 1.4,
    rawVisiblePx: { w: 180, h: 190 },
    renderScale: 0.38,
    targetVisiblePx: { w: 227, h: 239 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 70, h: 22 },
    physicalHeightZ: 239,
    blocksJump: true,
    causesDamage: true
  },
  enemy_glosa_401: {
    id: 'enemy_glosa_401',
    label: 'Glosa 401',
    category: 'SOLID',
    proportionToRoberio: 1.0,
    rawVisiblePx: { w: 140, h: 159 },
    renderScale: 1.08,
    targetVisiblePx: { w: 151, h: 172 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 42, h: 15 },
    physicalHeightZ: 172,
    blocksJump: false,
    causesDamage: true
  }
};

export const WORLD_OBJECT_SCALES: Record<string, EntityScaleSpec> = {
  door_office_glass: {
    id: 'door_office_glass',
    label: 'Porta de Vidro Corporativa PLAC',
    category: 'SOLID',
    proportionToRoberio: 1.22,
    rawVisiblePx: { w: 76, h: 157 },
    renderScale: 1.3376,
    targetVisiblePx: { w: 102, h: 210 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 96, h: 24 },
    physicalHeightZ: 210,
    blocksJump: true,
    causesDamage: false
  },
  hydrant_intact: {
    id: 'hydrant_intact',
    label: 'Hidrante Urbano Vermelho',
    category: 'DESTRUCTIBLE',
    proportionToRoberio: 0.42,
    rawVisiblePx: { w: 112, h: 228 },
    renderScale: 0.3158,
    targetVisiblePx: { w: 35, h: 72 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 38, h: 20 },
    physicalHeightZ: 72,
    blocksJump: false,
    causesDamage: false
  },
  crate_medium: {
    id: 'crate_medium',
    label: 'Caixa de Homologação Média',
    category: 'DESTRUCTIBLE',
    proportionToRoberio: 0.42,
    rawVisiblePx: { w: 124, h: 113 },
    renderScale: 0.6372,
    targetVisiblePx: { w: 79, h: 72 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 68, h: 26 },
    physicalHeightZ: 72,
    blocksJump: false,
    causesDamage: false
  },
  trash_bin: {
    id: 'trash_bin',
    label: 'Lixeira Urbana Metálica',
    category: 'LOW_OBSTACLE',
    proportionToRoberio: 0.46,
    rawVisiblePx: { w: 74, h: 123 },
    renderScale: 0.6423,
    targetVisiblePx: { w: 48, h: 79 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 42, h: 22 },
    physicalHeightZ: 79,
    blocksJump: false,
    causesDamage: false
  },
  bench_wood: {
    id: 'bench_wood',
    label: 'Banco de Calçadão',
    category: 'LOW_OBSTACLE',
    proportionToRoberio: 0.46,
    rawVisiblePx: { w: 174, h: 110 },
    renderScale: 0.7182,
    targetVisiblePx: { w: 125, h: 79 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 96, h: 26 },
    physicalHeightZ: 79,
    blocksJump: false,
    causesDamage: false
  },
  boom_gate: {
    id: 'boom_gate',
    label: 'Cancela Automática do Estacionamento',
    category: 'DYNAMIC_GATE',
    proportionToRoberio: 0.62,
    rawVisiblePx: { w: 201, h: 144 },
    renderScale: 0.7431,
    targetVisiblePx: { w: 149, h: 107 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 148, h: 32 },
    physicalHeightZ: 107,
    blocksJump: true,
    causesDamage: false
  },
  car_sedan: {
    id: 'car_sedan',
    label: 'Automóvel Sedan Estacionado (Vaga 78)',
    category: 'HIGH_OBSTACLE',
    proportionToRoberio: 0.78,
    rawVisiblePx: { w: 171, h: 83 },
    renderScale: 1.56,
    targetVisiblePx: { w: 267, h: 129 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 236, h: 34 },
    footprintOffset: { x: 4, y: -15 },
    physicalHeightZ: 185,
    blocksJump: true,
    causesDamage: false
  },
  car_suv: {
    id: 'car_suv',
    label: 'SUV Corporativo Estacionado (Vaga 79)',
    category: 'HIGH_OBSTACLE',
    proportionToRoberio: 0.94,
    rawVisiblePx: { w: 215, h: 106 },
    renderScale: 1.52,
    targetVisiblePx: { w: 327, h: 161 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 282, h: 36 },
    footprintOffset: { x: 2, y: -16 },
    physicalHeightZ: 190,
    blocksJump: true,
    causesDamage: false
  },
  car_pickup: {
    id: 'car_pickup',
    label: 'Picape Utilitária Estacionada (Vaga 80)',
    category: 'HIGH_OBSTACLE',
    proportionToRoberio: 0.86,
    rawVisiblePx: { w: 214, h: 95 },
    renderScale: 1.54,
    targetVisiblePx: { w: 330, h: 146 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 276, h: 36 },
    footprintOffset: { x: 8, y: -16 },
    physicalHeightZ: 190,
    blocksJump: true,
    causesDamage: false
  },
  plac_armored_van: {
    id: 'plac_armored_van',
    label: 'Carro Blindado PLAC (Suporte RDM)',
    category: 'SOLID',
    proportionToRoberio: 1.12,
    rawVisiblePx: { w: 314, h: 141 },
    renderScale: 1.3617,
    targetVisiblePx: { w: 428, h: 192 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 360, h: 64 },
    physicalHeightZ: 192,
    blocksJump: true,
    causesDamage: true
  },
  guardhouse_portaria: {
    id: 'guardhouse_portaria',
    label: 'Guarita Única da Portaria Principal',
    category: 'HIGH_OBSTACLE',
    proportionToRoberio: 1.38,
    rawVisiblePx: { w: 195, h: 180 },
    renderScale: 1.32,
    targetVisiblePx: { w: 257, h: 238 },
    pivot: { x: 0.5, y: 1.0 },
    footprint: { w: 236, h: 52 },
    physicalHeightZ: 238,
    blocksJump: true,
    causesDamage: false
  },
  manhole_open: {
    id: 'manhole_open',
    label: 'Bueiro de Fibra Óptica Aberto (Risco de Queda)',
    category: 'GROUND_HAZARD',
    proportionToRoberio: 0.36,
    rawVisiblePx: { w: 182, h: 80 },
    renderScale: 0.775,
    targetVisiblePx: { w: 141, h: 62 },
    pivot: { x: 0.36, y: 0.55 },
    footprint: { w: 58, h: 30 },
    physicalHeightZ: 0,
    blocksJump: false,
    causesDamage: true
  },
  cable_crater_open: {
    id: 'cable_crater_open',
    label: 'Cratera de Cabeamento Aberta (Risco de Queda)',
    category: 'GROUND_HAZARD',
    proportionToRoberio: 0.48,
    rawVisiblePx: { w: 201, h: 81 },
    renderScale: 1.0123,
    targetVisiblePx: { w: 203, h: 82 },
    pivot: { x: 0.5, y: 0.54 },
    footprint: { w: 116, h: 36 },
    physicalHeightZ: 0,
    blocksJump: false,
    causesDamage: true
  },
  manhole_closed: {
    id: 'manhole_closed',
    label: 'Bueiro Fechado (Superfície Caminhável)',
    category: 'DECORATION',
    proportionToRoberio: 0.24,
    rawVisiblePx: { w: 67, h: 40 },
    renderScale: 1.025,
    targetVisiblePx: { w: 69, h: 41 },
    pivot: { x: 0.5, y: 0.5 },
    footprint: { w: 0, h: 0 },
    physicalHeightZ: 0,
    blocksJump: false,
    causesDamage: false
  }
};
