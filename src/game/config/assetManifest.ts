export type AssetCategory =
  | 'hero_concept'
  | 'hero_spritesheet'
  | 'npc_concept'
  | 'npc_spritesheet'
  | 'enemy_spritesheet'
  | 'boss_spritesheet'
  | 'stage_environment';

export type AssetProcessingStatus =
  | 'STAGE_NON_DESTRUCTIVE_R01'
  | 'PROCESSED_ATLAS_R02'
  | 'CATALOGED_AWAITING_ATLAS_R03';

export interface AssetCatalogEntry {
  textureKey: string;
  originalFileName: string;
  stagedFilePath: string;
  processedAtlasPng?: string;
  processedAtlasJson?: string;
  category: AssetCategory;
  width: number;
  height: number;
  realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)' | 'PNG (RGBA 8-bit)';
  hasAlphaTransparency: boolean;
  chromaBackgroundNote: string;
  processingState: AssetProcessingStatus;
  preloadInR01: boolean;
  gameDestination: string;
  limitationNote: string;
}

export const ASSET_MANIFEST: readonly AssetCatalogEntry[] = [
  {
    textureKey: 'hero_roberio_concept',
    originalFileName: 'roberio.jpeg',
    stagedFilePath: 'assets/processed/hero_roberio_concept.jpg',
    category: 'hero_concept',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 113,214,118)',
    processingState: 'STAGE_NON_DESTRUCTIVE_R01',
    preloadInR01: true,
    gameDestination: 'Retrato/card em CharacterSelectScene e MainMenuScene',
    limitationNote: 'Folha conceitual com 2 poses; exibida com chroma-key não destrutivo em memória.'
  },
  {
    textureKey: 'hero_roberio_sheet',
    originalFileName: 'roberio_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/hero_roberio_sheet.jpg',
    processedAtlasPng: 'assets/processed/heroes/roberio_atlas.png',
    processedAtlasJson: 'assets/processed/heroes/roberio_atlas.json',
    category: 'hero_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: true,
    chromaBackgroundNote: 'Convertido em R02 para PNG RGBA com despill cromático (16 frames extraídos por limites reais)',
    processingState: 'PROCESSED_ATLAS_R02',
    preloadInR01: true,
    gameDestination: 'Atlas RGBA + Animações de Róberio em HeroEntity, CharacterSelectScene e Stage01Scene',
    limitationNote: '16 frames ativos com origem alinhada aos pés; consultar RELATORIO_R02.md para frames complementares sugeridos.'
  },
  {
    textureKey: 'hero_carlos_concept',
    originalFileName: 'carlos.jpeg',
    stagedFilePath: 'assets/processed/hero_carlos_concept.jpg',
    category: 'hero_concept',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 113,210,115)',
    processingState: 'STAGE_NON_DESTRUCTIVE_R01',
    preloadInR01: true,
    gameDestination: 'Retrato/card em CharacterSelectScene e MainMenuScene',
    limitationNote: 'Folha conceitual com 2 poses; exibida com chroma-key não destrutivo em memória.'
  },
  {
    textureKey: 'hero_carlos_sheet',
    originalFileName: 'carlos_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/hero_carlos_sheet.jpg',
    processedAtlasPng: 'assets/processed/heroes/carlos_atlas.png',
    processedAtlasJson: 'assets/processed/heroes/carlos_atlas.json',
    category: 'hero_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: true,
    chromaBackgroundNote: 'Convertido em R02 para PNG RGBA com despill cromático (16 frames extraídos por limites reais)',
    processingState: 'PROCESSED_ATLAS_R02',
    preloadInR01: true,
    gameDestination: 'Atlas RGBA + Animações de Carlos em HeroEntity, CharacterSelectScene e Stage01Scene',
    limitationNote: '16 frames ativos com origem alinhada aos pés; consultar RELATORIO_R02.md para frames complementares sugeridos.'
  },
  {
    textureKey: 'hero_mark_concept',
    originalFileName: 'Mark.jpeg',
    stagedFilePath: 'assets/processed/hero_mark_concept.jpg',
    category: 'hero_concept',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 112,206,110)',
    processingState: 'STAGE_NON_DESTRUCTIVE_R01',
    preloadInR01: true,
    gameDestination: 'Retrato/card em CharacterSelectScene e MainMenuScene',
    limitationNote: 'Folha conceitual com 2 poses; exibida com chroma-key não destrutivo em memória.'
  },
  {
    textureKey: 'hero_mark_sheet',
    originalFileName: 'mark_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/hero_mark_sheet.jpg',
    processedAtlasPng: 'assets/processed/heroes/mark_atlas.png',
    processedAtlasJson: 'assets/processed/heroes/mark_atlas.json',
    category: 'hero_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: true,
    chromaBackgroundNote: 'Convertido em R02 para PNG RGBA com despill cromático (16 frames extraídos por limites reais)',
    processingState: 'PROCESSED_ATLAS_R02',
    preloadInR01: true,
    gameDestination: 'Atlas RGBA + Animações de Mark em HeroEntity, CharacterSelectScene e Stage01Scene',
    limitationNote: '16 frames ativos com origem alinhada aos pés; quadro #10 é pose aérea sem chute (documentado em RELATORIO_R02.md).'
  },
  {
    textureKey: 'stage01_bg_sheet',
    originalFileName: 'stage1_bg.png.jpeg',
    stagedFilePath: 'assets/processed/stage01_bg_sheet.jpg',
    category: 'stage_environment',
    width: 2752,
    height: 1536,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 98,195,92) nas faixas y=0..199, y=820..976 e ao redor dos props (y=977..1445)',
    processingState: 'STAGE_NON_DESTRUCTIVE_R01',
    preloadInR01: true,
    gameDestination: 'Cenário principal da Fase 1 (A Rua do Escritório & A Paz do Lado de Fora) + props quebráveis',
    limitationNote: 'Faixa panorâmica (y=200..819) enquadrada via viewport não destrutivo em Stage01Scene.'
  },
  {
    textureKey: 'stage02_bg_sheet',
    originalFileName: 'stage2_bg.png.jpeg',
    stagedFilePath: 'assets/processed/stage02_bg_sheet.jpg',
    category: 'stage_environment',
    width: 2752,
    height: 1536,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 100,195,95)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Cenário e props da Fase 2 (Invasão na Sala de Justiça – Time PLAC)',
    limitationNote: 'Reservado para implementação da Fase 2.'
  },
  {
    textureKey: 'stage03_bg_sheet',
    originalFileName: 'stage3_bg.png.jpeg',
    stagedFilePath: 'assets/processed/stage03_bg_sheet.jpg',
    category: 'stage_environment',
    width: 2752,
    height: 1536,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 96,192,92)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Cenário e props da Fase 3 (O Corredor da SEFAZ-BA – Autorização Fiscal)',
    limitationNote: 'Reservado para implementação da Fase 3.'
  },
  {
    textureKey: 'stage04_bg_sheet',
    originalFileName: 'stage4_bg.png',
    stagedFilePath: 'assets/processed/stage04_bg_sheet.png',
    category: 'stage_environment',
    width: 1536,
    height: 1024,
    realFormat: 'PNG (RGBA 8-bit)',
    hasAlphaTransparency: true,
    chromaBackgroundNote: 'Fundo verde sólido nos props inferiores',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Cenário e props da Fase 4 (Data Center & Infraestrutura da PRODEB)',
    limitationNote: 'Catalogado e preservado para a Fase 4.'
  },
  {
    textureKey: 'stage05_bg_sheet',
    originalFileName: 'stage5_bg.png',
    stagedFilePath: 'assets/processed/stage05_bg_sheet.png',
    category: 'stage_environment',
    width: 1536,
    height: 1024,
    realFormat: 'PNG (RGBA 8-bit)',
    hasAlphaTransparency: true,
    chromaBackgroundNote: 'Fundo verde sólido nos props inferiores',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Cenário e props da Fase 5 (O Portal das Registradoras – Núclea, CERC e B3)',
    limitationNote: 'Catalogado e preservado para a Fase 5.'
  },
  {
    textureKey: 'stage06_bg_sheet',
    originalFileName: 'stage6_bg.png',
    stagedFilePath: 'assets/processed/stage06_bg_sheet.png',
    category: 'stage_environment',
    width: 1536,
    height: 1024,
    realFormat: 'PNG (RGBA 8-bit)',
    hasAlphaTransparency: true,
    chromaBackgroundNote: 'Fundo verde sólido nos props inferiores',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Cenário e props da Fase 6 (A Alavanca do Deploy & O Crédito na Conta)',
    limitationNote: 'Catalogado e preservado para a Fase 6.'
  },
  {
    textureKey: 'npc_renata_concept',
    originalFileName: 'Renata.jpeg',
    stagedFilePath: 'assets/processed/npc_renata_concept.jpg',
    category: 'npc_concept',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 97,198,96)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: true,
    gameDestination: 'Arte conceitual de Renata (Agile Master – Suporte Kanban)',
    limitationNote: 'Folha conceitual carregada para catálogo.'
  },
  {
    textureKey: 'npc_renata_sheet',
    originalFileName: 'renata_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/npc_renata_sheet.jpg',
    category: 'npc_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 98,195,92)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Sprites de suporte de Renata + itens Café Expresso (+35% HP) e Lanche da Madrugada (+80% HP)',
    limitationNote: 'Reservado para rodada de NPCs/combate.'
  },
  {
    textureKey: 'npc_luciano_concept',
    originalFileName: 'Luciano.jpeg',
    stagedFilePath: 'assets/processed/npc_luciano_concept.jpg',
    category: 'npc_concept',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 98,193,91)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: true,
    gameDestination: 'Arte conceitual de Luciano (Product Owner – Chamada RDM / Carro Blindado da PLAC)',
    limitationNote: 'Folha conceitual carregada para catálogo.'
  },
  {
    textureKey: 'npc_luciano_sheet',
    originalFileName: 'luciano_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/npc_luciano_sheet.jpg',
    category: 'npc_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 87,189,80)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Sprites de Luciano, Carro Blindado da PLAC e itens especiais (Rádio RDM, Moeda Alada, Chave de Consentimento)',
    limitationNote: 'Reservado para rodada de NPCs/combate.'
  },
  {
    textureKey: 'npc_ze_infra_concept',
    originalFileName: 'ZeDaInfra.jpeg',
    stagedFilePath: 'assets/processed/npc_ze_infra_concept.jpg',
    category: 'npc_concept',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 97,194,91)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: true,
    gameDestination: 'Arte conceitual de Zé da Infra (Bloqueio de RTM / Barreira de Firewall)',
    limitationNote: 'Folha conceitual carregada para catálogo.'
  },
  {
    textureKey: 'npc_ze_infra_sheet',
    originalFileName: 'ze_infra_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/npc_ze_infra_sheet.jpg',
    category: 'npc_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 96,193,86)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Sprites 3x3 de Zé da Infra e Barreiras de Firewall',
    limitationNote: 'Reservado para rodada de NPCs/combate.'
  },
  {
    textureKey: 'npc_joao_client_concept',
    originalFileName: 'João_client.jpeg',
    stagedFilePath: 'assets/processed/npc_joao_client_concept.jpg',
    category: 'npc_concept',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 80,199,99)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: true,
    gameDestination: 'Arte conceitual de João (Client – Tempestade de Novos Pedidos)',
    limitationNote: 'Nome original com acento normalizado em public/assets/processed.'
  },
  {
    textureKey: 'npc_joao_client_sheet',
    originalFileName: 'joao_client_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/npc_joao_client_sheet.jpg',
    category: 'npc_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 76,199,93)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Sprites 3x3 de João (Client) lançando Balões de Escopo na Zona 2 da Fase 1',
    limitationNote: 'Reservado para rodada de NPCs/combate.'
  },
  {
    textureKey: 'npc_banco_parceiro_sheet',
    originalFileName: 'banco_parceiro_sheet.jpeg',
    stagedFilePath: 'assets/processed/npc_banco_parceiro_sheet.jpg',
    category: 'npc_spritesheet',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 90,195,102)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Sprites de suporte do Banco Parceiro + Moeda Alada e Escudo de Consentimento (Fase 5)',
    limitationNote: 'Reservado para a Fase 5.'
  },
  {
    textureKey: 'enemies_group1_sheet',
    originalFileName: 'enemies_group1_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/enemies_group1_sheet.jpg',
    category: 'enemy_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 84,199,95)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: true,
    gameDestination: 'Inimigos comuns Grupo 1 (4x4): Bugs de Sintaxe {}, Robô Erro 400, Spammer de Requisição <REQ>, Glitch/Null Pointer',
    limitationNote: 'Reservado para pipeline de inimigos e combate (R03).'
  },
  {
    textureKey: 'enemies_group2_sheet',
    originalFileName: 'enemies_group2_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/enemies_group2_sheet.jpg',
    category: 'enemy_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 83,195,95)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Inimigos comuns Grupo 2 (4x4): Auditor Corrompido/Glosa 404, Drone de Erro 500, Cavalo Trojan, Parasita de Duplicidade',
    limitationNote: 'Reservado para as Fases 2 a 6.'
  },
  {
    textureKey: 'boss_capitao_timeout_sheet',
    originalFileName: 'capital_timeout_sheet.jpeg',
    stagedFilePath: 'assets/processed/boss_capitao_timeout_sheet.jpg',
    category: 'boss_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 81,193,93)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: true,
    gameDestination: 'Chefão da Fase 1 (Zona 3 – Portaria Principal): CAPITÃO TIMEOUT (grade 3x3)',
    limitationNote: 'Reservado para pipeline de chefões (R03).'
  },
  {
    textureKey: 'boss_golem_escopo_sheet',
    originalFileName: 'golem_escopo_inchado_sheet.jpeg',
    stagedFilePath: 'assets/processed/boss_golem_escopo_sheet.jpg',
    category: 'boss_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 82,199,92)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Chefão da Fase 2 (Zona 3 – Sala de Guerra): GOLEM DO ESCOPO INCHADO (grade 3x3)',
    limitationNote: 'Reservado para a Fase 2.'
  },
  {
    textureKey: 'boss_dona_fisco_sheet',
    originalFileName: 'dona_fisco_sheet.jpeg',
    stagedFilePath: 'assets/processed/boss_dona_fisco_sheet.jpg',
    category: 'boss_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 80,195,92)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Chefona da Fase 3 (Zona 3 – Gabinete Fiscal): DONA FISCO – Modo Auditoria Suprema (grade 3x3)',
    limitationNote: 'Reservado para a Fase 3.'
  },
  {
    textureKey: 'boss_mecha_mainframe_sheet',
    originalFileName: 'mecha_mainframe_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/boss_mecha_mainframe_sheet.jpg',
    category: 'boss_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 82,193,91)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Chefão da Fase 4 (Zona 3 – Subestação Principal): MECHA-MAINFRAME SOBRECARREGADO (grade 3x3)',
    limitationNote: 'Reservado para a Fase 4.'
  },
  {
    textureKey: 'boss_genio_corrompido_sheet',
    originalFileName: 'genio_sheet.jpeg',
    stagedFilePath: 'assets/processed/boss_genio_corrompido_sheet.jpg',
    category: 'boss_spritesheet',
    width: 2400,
    height: 1792,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 80,201,98)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Chefão da Fase 5 (Zona 3 – O Núcleo do Portal): O GÊNIO CORROMPIDO – DOCS B3/CERC (grade 3x3)',
    limitationNote: 'Reservado para a Fase 5.'
  },
  {
    textureKey: 'boss_apocalipse_zeroday_sheet',
    originalFileName: 'apocalipse_zeroday_sheet.png.jpeg',
    stagedFilePath: 'assets/processed/boss_apocalipse_zeroday_sheet.jpg',
    category: 'boss_spritesheet',
    width: 2048,
    height: 2048,
    realFormat: 'JPEG (JFIF 1.01 / RGB 8-bit)',
    hasAlphaTransparency: false,
    chromaBackgroundNote: 'Fundo verde sólido (~RGB 82,201,97)',
    processingState: 'CATALOGED_AWAITING_ATLAS_R03',
    preloadInR01: false,
    gameDestination: 'Chefão Final da Fase 6 (Zona 3 – Batalha Final): APOCALIPSE ZERO-DAY (grade 3x3)',
    limitationNote: 'Reservado para a Fase 6.'
  }
] as const;

export const R01_PRELOAD_ASSETS = ASSET_MANIFEST.filter((asset) => asset.preloadInR01);
