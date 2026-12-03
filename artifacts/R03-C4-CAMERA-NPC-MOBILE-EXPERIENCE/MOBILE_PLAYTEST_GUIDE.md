# MOBILE_PLAYTEST_GUIDE — como o PO testa no celular (rede local)

> Todos os testes automatizados desta rodada rodaram em **emulação de Chrome**. A validação em aparelho real é do PO e está registrada como `MOBILE_DEVICE_VALIDATION_PENDING`.

## 1. Servir na rede local (LAN)

1. Celular e computador na **mesma rede Wi‑Fi** (evite redes de convidados/isolamento de cliente).
2. No computador, na raiz do projeto:
   ```bash
   pnpm dev:lan          # Vite em 0.0.0.0:5173 (--strictPort: falha se a porta estiver ocupada)
   ```
   Para um teste mais próximo do que será publicado (bundle de produção):
   ```bash
   pnpm build && pnpm preview:lan   # 0.0.0.0:4173
   ```
3. Descubra o IP do computador: macOS `ipconfig getifaddr en0` (Wi‑Fi) — ex.: `192.168.0.25`.
4. No celular, abra `http://<IP>:5173/` (dev) ou `http://<IP>:4173/` (preview).
5. **Firewall do macOS**: Ajustes › Rede › Firewall — permitir conexões de entrada para `node`. Se não carregar: confira VPN ativa, "Wi‑Fi isolado" no roteador e se a porta está correta.
6. iPhone/Safari: não há Fullscreen API para páginas no iPhone (a opção "TELA CHEIA" pode não ter efeito); "Adicionar à Tela de Início"/PWA está fora do escopo desta rodada. O jogo roda por HTTP simples na LAN.

Parâmetros úteis de URL (apenas teste): `?touch=1` força controles de toque; `?touch=0` desliga; `?skipIntro=1` pula a abertura.

## 2. Roteiro de validação no aparelho

| # | O que fazer | Esperado |
|---|---|---|
| 1 | Abrir em retrato | Aparece "gire o dispositivo"; jogo não roda |
| 2 | Girar para paisagem | Overlay some; canvas ocupa a tela sem barras estranhas; nada de zoom/rolagem da página |
| 3 | Tocar para pular a intro; PRESS START; INICIAR PARTIDA | Navegação por toque, sem teclado |
| 4 | Campo de identificação | Teclado virtual abre; campo continua visível; digitar não dispara comandos do jogo |
| 5 | Character Select: tocar nos 3 heróis; ATAQUE/ESPECIAL (prévia); CONFIRMAR; CANCELAR; VOLTAR | Todos os alvos respondem; sprites sem deformação |
| 6 | Fase 1 com joystick: andar nas 8 direções; soltar | Herói para ao soltar; sem arrasto |
| 7 | Opções › CONTROLES TOUCH: D-PAD, opacidade, tamanho, zona morta, sensibilidade | Mudanças aplicadas e persistem ao recarregar |
| 8 | Multitouch: andar + CORRER + ATAQUE; andar + PULO; ESPECIAL | Nenhum comando se perde; ao soltar, nada fica "preso" |
| 9 | Eventos João/Renata (Zona 2) com o herói na borda esquerda | Herói **sempre visível**; NPC entra caminhando; fala legível (não sobreposta ao HUD/controles) |
| 10 | Pausa (botão II), trocar de app e voltar, bloquear a tela | Jogo pausa; ao voltar, nenhuma ação presa |
| 11 | Chefe, vitória, Game Over, TENTAR NOVAMENTE | Botões grandes, tocáveis; fase reinicia limpa |
| 12 | Áudio (ver §3) | Som só após o primeiro toque; sem música duplicada |

## 3. Áudio no celular (instruções objetivas; nenhuma afirmação auditiva foi feita pela automação)

- Navegadores bloqueiam áudio até um gesto: o jogo mostra "SOM: ATIVADO APÓS A PRIMEIRA INTERAÇÃO" na abertura e destrava no primeiro toque/tecla.
- Teste: (a) tocar na intro → som deve começar; (b) trocar de app e voltar → som deve retomar após um toque, **sem sobreposição de duas trilhas**; (c) bloquear/desbloquear a tela; (d) ligação/alarme (iOS marca o contexto `interrupted`) → tocar na tela retoma; (e) botão de silêncio/volume do aparelho.
- Se houver música duplicada ou som ausente após voltar de outro app, anotar modelo/SO/navegador e passos.

## 4. O que anotar no relatório de teste

Modelo, SO e versão, navegador, tamanho de tela, orientação, FPS percebido (engasgos em combate com muitos inimigos/chefe), conforto dos botões (alvo pequeno? polegar cobre o herói?), legibilidade de diálogo e HUD, qualquer comando "preso".

## 5. Desempenho esperado (referência de emulação)

Ver `PERFORMANCE_REPORT.md`: 60 FPS em Chrome headless; com CPU 4× mais lenta (proxy) ≈ 57 FPS; com 6× ≈ 41 FPS. Aparelhos reais podem divergir.
