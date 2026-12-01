import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const ORIGINALS_DIR = path.join(ROOT_DIR, 'assets', 'originals');
const PROCESSED_DIR = path.join(ROOT_DIR, 'public', 'assets', 'processed');

const ASSET_MAP = [
  { original: 'roberio.jpeg', staged: 'hero_roberio_concept.jpg' },
  { original: 'roberio_sheet.png.jpeg', staged: 'hero_roberio_sheet.jpg' },
  { original: 'carlos.jpeg', staged: 'hero_carlos_concept.jpg' },
  { original: 'carlos_sheet.png.jpeg', staged: 'hero_carlos_sheet.jpg' },
  { original: 'Mark.jpeg', staged: 'hero_mark_concept.jpg' },
  { original: 'mark_sheet.png.jpeg', staged: 'hero_mark_sheet.jpg' },
  { original: 'Renata.jpeg', staged: 'npc_renata_concept.jpg' },
  { original: 'renata_sheet.png.jpeg', staged: 'npc_renata_sheet.jpg' },
  { original: 'Luciano.jpeg', staged: 'npc_luciano_concept.jpg' },
  { original: 'luciano_sheet.png.jpeg', staged: 'npc_luciano_sheet.jpg' },
  { original: 'ZeDaInfra.jpeg', staged: 'npc_ze_infra_concept.jpg' },
  { original: 'ze_infra_sheet.png.jpeg', staged: 'npc_ze_infra_sheet.jpg' },
  { original: 'João_client.jpeg', staged: 'npc_joao_client_concept.jpg' },
  { original: 'joao_client_sheet.png.jpeg', staged: 'npc_joao_client_sheet.jpg' },
  { original: 'banco_parceiro_sheet.jpeg', staged: 'npc_banco_parceiro_sheet.jpg' },
  { original: 'enemies_group1_sheet.png.jpeg', staged: 'enemies_group1_sheet.jpg' },
  { original: 'enemies_group2_sheet.png.jpeg', staged: 'enemies_group2_sheet.jpg' },
  { original: 'capital_timeout_sheet.jpeg', staged: 'boss_capitao_timeout_sheet.jpg' },
  { original: 'golem_escopo_inchado_sheet.jpeg', staged: 'boss_golem_escopo_sheet.jpg' },
  { original: 'dona_fisco_sheet.jpeg', staged: 'boss_dona_fisco_sheet.jpg' },
  { original: 'mecha_mainframe_sheet.png.jpeg', staged: 'boss_mecha_mainframe_sheet.jpg' },
  { original: 'genio_sheet.jpeg', staged: 'boss_genio_corrompido_sheet.jpg' },
  { original: 'apocalipse_zeroday_sheet.png.jpeg', staged: 'boss_apocalipse_zeroday_sheet.jpg' },
  { original: 'stage1_bg.png.jpeg', staged: 'stage01_bg_sheet.jpg' },
  { original: 'stage2_bg.png.jpeg', staged: 'stage02_bg_sheet.jpg' },
  { original: 'stage3_bg.png.jpeg', staged: 'stage03_bg_sheet.jpg' },
  { original: 'stage4_bg.png', staged: 'stage04_bg_sheet.png' },
  { original: 'stage5_bg.png', staged: 'stage05_bg_sheet.png' },
  { original: 'stage6_bg.png', staged: 'stage06_bg_sheet.png' }
];

fs.mkdirSync(PROCESSED_DIR, { recursive: true });

let stagedCount = 0;
for (const entry of ASSET_MAP) {
  const srcPath = path.join(ORIGINALS_DIR, entry.original);
  const dstPath = path.join(PROCESSED_DIR, entry.staged);
  if (!fs.existsSync(srcPath)) {
    continue;
  }
  fs.copyFileSync(srcPath, dstPath);
  stagedCount++;
}

console.log(`[assets:stage] ${stagedCount} arquivos preparados em public/assets/processed/ sem alteração destrutiva.`);
