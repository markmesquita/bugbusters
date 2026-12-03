#!/usr/bin/env node
/**
 * R03-C4 — Teste unitário do tempo/segmentação de diálogo (config centralizada) + preservação das falas existentes.
 * Uso: node scripts/validate-r03-c4-dialogue-timing.mjs   (Node >= 22.6 com remoção nativa de tipos TS)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const mod = await import(path.resolve('src/game/config/dialogueTimingConfig.ts'));
const { DIALOGUE_TIMING, NPC_DWELL, computeDialogueDurationMs, segmentDialogueText, maxCharsPerSegment } = mod;

const results = [];
const chk = (name, pass, detail = '') => {
  results.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? '✔' : '✘'} ${name}${detail ? ' — ' + detail : ''}`);
};

chk('Constantes: mín 5000, 12 car/s, margem 1000, máx 12000, intervalo 800',
  DIALOGUE_TIMING.minMessageMs === 5000 && DIALOGUE_TIMING.readingCharsPerSecond === 12 && DIALOGUE_TIMING.extraMarginMs === 1000 &&
  DIALOGUE_TIMING.maxMessageMs === 12000 && DIALOGUE_TIMING.gapBetweenMessagesMs === 800, JSON.stringify(DIALOGUE_TIMING));
chk('Permanência: Renata 20 s, João 25 s, Luciano 20 s, 5 s após a última fala',
  NPC_DWELL.renataMinStayMs === 20000 && NPC_DWELL.joaoMinStayMs === 25000 && NPC_DWELL.lucianoMinStayMs === 20000 && NPC_DWELL.postLastLineMs === 5000, JSON.stringify(NPC_DWELL));

const mk = (n) => 'x'.repeat(n);
const cases = [
  { name: 'curta (20 car)', text: mk(20), expect: 5000 },
  { name: 'média (60 car)', text: mk(60), expect: 6000 },
  { name: 'média-longa (100 car)', text: mk(100), expect: Math.round((100 / 12) * 1000 + 1000) },
  { name: 'longa (160 car) → teto', text: mk(160), expect: 12000 },
  { name: 'muito longa (400 car) → teto', text: mk(400), expect: 12000 }
];
for (const c of cases) {
  const d = computeDialogueDurationMs(c.text);
  chk(`Duração ${c.name} = ${c.expect} ms`, d === c.expect, `obtido ${d}`);
}
chk('Com efeito de digitação o tempo de leitura conta APÓS a revelação (soma revealMs)', computeDialogueDurationMs(mk(20), 1500) === 6500, String(computeDialogueDurationMs(mk(20), 1500)));

const long = Array.from({ length: 30 }, (_, i) => `Frase número ${i + 1} do relatório de sprint com bastante conteúdo narrativo.`).join(' ');
const segs = segmentDialogueText(long);
const rejoined = segs.join(' ').replace(/\s+/g, ' ').trim();
const original = long.replace(/\s+/g, ' ').trim();
chk('Segmentação preserva TODO o conteúdo', rejoined === original, `${segs.length} segmentos`);
chk(`Cada segmento cabe no teto (<= ${maxCharsPerSegment()} car e <= 12000 ms)`, segs.every((s) => Array.from(s).length <= maxCharsPerSegment() && computeDialogueDurationMs(s) <= 12000));
chk('Mensagem curta não é segmentada', segmentDialogueText('Olá!').length === 1);

// Falas existentes preservadas (literais; origem 'existing')
const src = fs.readFileSync('src/game/systems/NpcSupportSystem.ts', 'utf8');
const existing = [
  '📱 JOÃO (CLIENT): "Só mais um botãozinho hoje!"',
  '📢 JOÃO: "Muda a regra de negócio agora!"',
  '📋 RENATA (AM): "Sprint protegida! Café Expresso pro time!"',
  '☕ RENATA (AM): "Recuperem o fôlego e avancem para a Portaria!"',
  '🚓 LUCIANO (PO) — CHAMADA RDM AUTORIZADA! BLINDADO PLAC EM TRÂNSITO!'
];
for (const t of existing) chk(`Fala existente preservada: ${t.slice(0, 48)}…`, src.includes(t));
chk('Falas SUGERIDAS (PO) permanecem desativadas por padrão (ENABLE_PO_SUGGESTED_LINES = false)', /ENABLE_PO_SUGGESTED_LINES\s*=\s*false/.test(src));

// Linhas do original (checkpoint pré-R03-C4): todas as falas literais do commit base continuam presentes
try {
  const base = execSync('git show checkpoint-r04-04-pre-r03-c4:src/game/scenes/Stage01Scene.ts', { encoding: 'utf8', maxBuffer: 1 << 26 });
  const literals = [...base.matchAll(/'((?:📱|📢|📋|☕|🚓)[^']*)'/g)].map((m) => m[1]).concat([...base.matchAll(/"((?:📱|📢|📋|☕|🚓)[^"]*)"/g)].map((m) => m[1]));
  const missing = literals.filter((l) => !(src + fs.readFileSync('src/game/scenes/Stage01Scene.ts', 'utf8')).includes(l.replace(/\\'/g, "'")));
  chk(`Falas do checkpoint pré-R03-C4 (${literals.length} literais) continuam presentes`, missing.length === 0, missing.join(' | '));
} catch (e) {
  chk('Comparação com checkpoint', false, String(e).slice(0, 120));
}

const failed = results.filter((r) => !r.pass);
console.log(`\nResumo: ${results.length - failed.length}/${results.length} OK`);
const out = path.resolve('artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE/data/dialogue_timing_unit.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ results }, null, 2));
process.exit(failed.length ? 1 : 0);
