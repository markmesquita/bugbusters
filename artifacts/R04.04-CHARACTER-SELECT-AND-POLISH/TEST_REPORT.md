# TEST_REPORT — R04.04-CHARACTER-SELECT-AND-POLISH

**Ambiente:** Chrome headless real (shim `google-chrome`) controlado via CDP; Vite dev (`scripts/validate-r04-04.mjs`) e `vite preview` do build (`scripts/validate-r04-arcade.mjs`). Teclado, mouse e toque são **eventos de entrada reais** (`Input.dispatchKeyEvent/MouseEvent/TouchEvent`); gamepad = objeto virtual injetado em `navigator.getGamepads` (única forma em headless).
**Resultado da suíte nova:** 78/78 verificações.
**typecheck:** OK (`typecheck.log`) · **build:** OK (`build.log`).

## Observações de execução (honestidade dos testes)
- A máquina de testes estava sob carga alta de terceiros (load average 25–100) durante parte das rodadas. Isso causou **três falhas espúrias no harness antigo** `validate-r04-arcade.mjs` na primeira passada (T01b, e S5 e S1 por toques consecutivos colapsados em baixa FPS). Foram corrigidas no **harness** (intervalos de 220–260 ms entre toques; nenhuma mudança de produto), as sessões foram reexecutadas e a suíte completa final passou 34/34. Logs das passadas anteriores em `logs/`.
- **Testes instrumentados** (marcados): `F01` (força `facing=-1` em um slot para exercitar o TextSafeFacing; a seleção real exibe os heróis voltados à direita) e a suíte `validate-r03-c3-breakables/text-orientation` (inicia a `Stage01Scene` diretamente com teleporte de herói, como nas rodadas anteriores). **Não** são prova de partida completa.
- **Partidas completas (fluxo 100% real, sem manipular estado):** `validate-r03-c3-regression.mjs` (abertura → Title → Menu → Identificação com nome digitado → Seleção → contagem → Fase 1 → vitória) e a sessão S1 do harness R04.
- Fullscreen real **funcionou** no Chrome headless (Fullscreen API concedida com clique real) — `I03/I03b`.

## 1. Identificação (seção A)
Ver `INPUT_LAYOUT_AUDIT.md`. Todos os 9 viewports, resize ao vivo, tela cheia, digitação, limite 16, vazio → DEV-01, teclado/mouse, 8 ciclos sem DOM residual: PASS.

## 2. CharacterSelect (seções B, B2, B3, B4)
Cobertura: composição, entrada escalonada, IDLE, atlases, pés, 3 heróis × (atributos vs config, textos, destaque), prévias de ataque/especial (retorno ao IDLE) por herói com GIF/MP4, troca durante prévia, mouse (hover, botões, CONFIRMAR/CANCELAR), teclado (ESC na contagem), confirmação dupla → **uma** Fase 1, contagem 3-2-1-GO! (intervalos ≈ 565/634/633 ms), nome no HUD, 10 ciclos menu↔seleção sem resíduo (0 tweens/timers/filhos), gamepad, toque mobile paisagem, movimento reduzido, TextSafeFacing.

## 3. Todas as verificações
| ID | Resultado | Verificação | Detalhe medido |
|---|---|---|---|
| I01_1280x720 | PASS | Input alinhado ao painel/botões e dentro da viewport (1280x720) | input=[717,1203] painel=[717,1203] |
| I01_1920x1080 | PASS | Input alinhado ao painel/botões e dentro da viewport (1920x1080) | input=[1076,1805] painel=[1076,1805] |
| I01_1366x768 | PASS | Input alinhado ao painel/botões e dentro da viewport (1366x768) | input=[765,1283] painel=[765,1283] |
| I01_1000x800 | PASS | Input alinhado ao painel/botões e dentro da viewport (1000x800) | input=[560,940] painel=[560,940] |
| I01_1600x700 | PASS | Input alinhado ao painel/botões e dentro da viewport (1600x700) | input=[874,1347] painel=[874,1347] |
| I01_2560x1080 | PASS | Input alinhado ao painel/botões e dentro da viewport (2560x1080) | input=[1396,2125] painel=[1396,2125] |
| I01_dpr2_1280x720 | PASS | Input alinhado ao painel/botões e dentro da viewport (dpr2_1280x720) | input=[717,1203] painel=[717,1203] |
| I01_mobile_844x390 | PASS | Input alinhado ao painel/botões e dentro da viewport (mobile_844x390, mobile paisagem) | input=[463,727] painel=[463,727] |
| I01_mobile_932x430 | PASS | Input alinhado ao painel/botões e dentro da viewport (mobile_932x430, mobile paisagem) | input=[511,801] painel=[511,801] |
| I02 | PASS | Redimensionar a janela com a identificação aberta mantém o input alinhado em todos os passos | 1280x720:ok 1600x700:ok 900x900:ok 1920x1080:ok 700x400:ok 1280x720:ok |
| I03 | PASS | Tela cheia real (Fullscreen API): input alinhado e dentro da tela | ok fsEl=DIV |
| I03b | PASS | Saída da tela cheia: input realinhado | ok |
| I04 | PASS | Campo recebe foco automático e cursor de edição (caret) funciona |  |
| I05 | PASS | WASD/Z/X/J/K/L/Espaço são digitados no campo sem acionar a navegação do menu | valor="wasd zxjkl" page=start |
| I06 | PASS | Limite de 16 caracteres respeitado | valor="ABCDEFGHIJKLMNOP" (16) |
| I07 | PASS | Nome vazio mantém o nome padrão DEV-01 (sessão e chip da seleção) | session=DEV-01 chip=DEV-01 |
| I08 | PASS | Confirmação por mouse (clique em CONFIRMAR) persiste o nome e abre a seleção | session=Mouse OK |
| I09 | PASS | Confirmação por teclado (Enter) persiste o nome e abre a seleção | session=Teclado |
| I10 | PASS | Entrar/sair da identificação 8× não deixa <input>/nós DOM residuais (1 dentro, 0 fora) | {"i":7,"inside":{"inputs":1,"dom":1},"outside":{"inputs":0,"dom":0}} |
| I11 | PASS | Ao sair da identificação para a seleção não restam <input> nem nós no container DOM | {"inputs":0,"dom":0} |
| S01 | PASS | Composição inicial: Carlos, Robério (centro), Mark; sem herói imposto (usa a sessão = Robério) | ordem=carlos,roberio,mark x=300,640,980 sel=roberio |
| S02 | PASS | Entrada escalonada: no início os sprites ainda estão em alpha < 1 e ao final todos visíveis | inicio=0.00,0.00,0.00 fim=1,1,1 |
| S03 | PASS | Nome do jogador visível no chip da seleção | chip=TESTE R04 |
| S04 | PASS | Atlas oficiais e animação IDLE real (3 heróis simultâneos) | tex=hero_carlos_r03_atlas,hero_roberio_r03_atlas,hero_mark_r03_atlas anims=carlos:idle,roberio:idle,mark:idle |
| S05 | PASS | IDLE animando (quadros mudam ao longo do tempo) nos 3 heróis | idle_05,idle_01,idle_03 → idle_02,idle_04,idle_06 |
| S06 | PASS | Heróis voltados à direita usam o atlas base sem flip (TextSafeFacing coerente) | flip=false,false,false |
| S07 | PASS | Pés estáveis na linha de base dos 3 heróis (feet y idênticos) | feetY=432,432,432 |
| S08_carlos | PASS | carlos: atributos exibidos = configuração real (HP/Força/Velocidade/Alcance/Especial) | hp=110(110 HP) fill=0.7857 strength=61(61 dano) fill=0.7439 speed=325(325 px/s) fill=1 reach=94(94 px) fill=0.7705 special=35(35 dano) fill=0.7955 |
| S09_carlos | PASS | carlos: nome, título, especial e descrição = heroesConfig | CARLOS / Hotfix Relâmpago |
| S10_carlos | PASS | carlos: destaque do selecionado (sem tint) e dimming moderado dos demais; sessão atualizada | tints=ffffff,93a1bf,93a1bf session=carlos |
| S08_roberio | PASS | roberio: atributos exibidos = configuração real (HP/Força/Velocidade/Alcance/Especial) | hp=140(140 HP) fill=1 strength=82(82 dano) fill=1 speed=235(235 px/s) fill=0.7231 reach=112(112 px) fill=0.918 special=44(44 dano) fill=1 |
| S09_roberio | PASS | roberio: nome, título, especial e descrição = heroesConfig | RÓBERIO / Stack Overflow |
| S10_roberio | PASS | roberio: destaque do selecionado (sem tint) e dimming moderado dos demais; sessão atualizada | tints=93a1bf,ffffff,93a1bf session=roberio |
| S08_mark | PASS | mark: atributos exibidos = configuração real (HP/Força/Velocidade/Alcance/Especial) | hp=125(125 HP) fill=0.8929 strength=70(70 dano) fill=0.8537 speed=285(285 px/s) fill=0.8769 reach=122(122 px) fill=1 special=38(38 dano) fill=0.8636 |
| S09_mark | PASS | mark: nome, título, especial e descrição = heroesConfig | MARK / Onda Sonora Bass |
| S10_mark | PASS | mark: destaque do selecionado (sem tint) e dimming moderado dos demais; sessão atualizada | tints=93a1bf,93a1bf,ffffff session=mark |
| S08_roberio | PASS | roberio: atributos exibidos = configuração real (HP/Força/Velocidade/Alcance/Especial) | hp=140(140 HP) fill=1 strength=82(82 dano) fill=1 speed=235(235 px/s) fill=0.7231 reach=112(112 px) fill=0.918 special=44(44 dano) fill=1 |
| S09_roberio | PASS | roberio: nome, título, especial e descrição = heroesConfig | RÓBERIO / Stack Overflow |
| S10_roberio | PASS | roberio: destaque do selecionado (sem tint) e dimming moderado dos demais; sessão atualizada | tints=93a1bf,ffffff,93a1bf session=roberio |
| S11 | PASS | Resistência não é atributo independente: HP exibido como "HP / RESISTÊNCIA"; sem barra de resistência separada | HP / RESISTÊNCIA / FORÇA (COMBO) / VELOCIDADE / ALCANCE / ESPECIAL |
| S12 | PASS | HP do Mark = 125 (código atual) | 125 HP |
| P01_carlos | PASS | carlos: prévia de ataque encadeia ATTACK_1→2→3 e retorna ao IDLE (somente visual) | seq=carlos:attack_1>carlos:attack_2>carlos:attack_3>carlos:idle cenas=CharacterSelectScene |
| P02_carlos | PASS | carlos: prévia do especial (Hotfix Relâmpago) reproduz SPECIAL e retorna ao IDLE (sem iniciar combate) | seq=carlos:special>carlos:idle fase=SELECT |
| P01_roberio | PASS | roberio: prévia de ataque encadeia ATTACK_1→2→3 e retorna ao IDLE (somente visual) | seq=roberio:attack_1>roberio:attack_2>roberio:attack_3>roberio:idle cenas=CharacterSelectScene |
| P02_roberio | PASS | roberio: prévia do especial (Stack Overflow) reproduz SPECIAL e retorna ao IDLE (sem iniciar combate) | seq=roberio:special>roberio:idle fase=SELECT |
| P01_mark | PASS | mark: prévia de ataque encadeia ATTACK_1→2→3 e retorna ao IDLE (somente visual) | seq=mark:attack_1>mark:attack_2>mark:attack_3>mark:idle cenas=CharacterSelectScene |
| P02_mark | PASS | mark: prévia do especial (Onda Sonora Bass) reproduz SPECIAL e retorna ao IDLE (sem iniciar combate) | seq=mark:special>mark:idle fase=SELECT |
| P03 | PASS | Trocar de herói durante a prévia cancela a prévia e todos voltam ao IDLE | anims=carlos:idle,roberio:idle,mark:idle prev=idle |
| M01 | PASS | Mouse: hover sobre o herói o seleciona | sel=carlos |
| M02 | PASS | Mouse: botão PRÉVIA: ATAQUE aciona a prévia | prev=attack anim=carlos:attack_1 |
| M03 | PASS | Mouse: botão PRÉVIA: ESPECIAL aciona a prévia | prev=special |
| M04 | PASS | Mouse: botão CONFIRMAR inicia a confirmação (VICTORY + contagem) e troca por CANCELAR | fase=CONFIRMING anim=mark:victory countdown=3 |
| M05 | PASS | Mouse: botão CANCELAR volta à seleção antes da confirmação definitiva | fase=SELECT countdown=null |
| M05b | PASS | Após cancelar, a fase NÃO inicia sozinha (contagem realmente cancelada) |  |
| K01 | PASS | Teclado: ESC durante a contagem cancela e retorna ao estado de seleção | CONFIRMING(2) → SELECT |
| K01b | PASS | Após ESC na contagem a Fase 1 não inicia (3 s observados) |  |
| C01 | PASS | Confirmação: VICTORY do herói + contagem regressiva 3 → 2 → 1 → GO! | contagem=[{"v":"3","t":2,"anim":"mark:victory"},{"v":"2","t":560,"anim":"mark:victory"},{"v":"1","t":1188,"anim":"mark:victory"},{"v":"GO!","t":182… |
| C02 | PASS | Contagem usa a duração configurada (≈620 ms por passo, ±200 ms) | intervalos=558,628,632 |
| C03 | PASS | Fase 1 inicia de verdade (Stage01Scene, herói escolhido em jogo) | hero=mark hp=125/125 prog=ZONE1_EXPLORE |
| C04 | PASS | Confirmação dupla (Enter ×2) inicia a fase uma única vez | ops=Stage01Scene |
| C05 | PASS | Nome do jogador preservado no gameplay (label do HUD/herói) | labels=["🪙 Moeda Alada (+500 pts)","🪙 Moeda Alada (+500 pts)","TESTE R04","","","☕ Café Expresso (+35% HP)"] |
| C06 | PASS | Abertura institucional não reiniciou durante o fluxo | ops=Stage01Scene |
| L01 | PASS | Retorno CharacterSelect → Menu (ESC) em 10 ciclos sem reiniciar a abertura e sem iniciar a fase | ops=CharacterSelectScene,MainMenuScene contagem(select)=10 |
| L02 | PASS | Sem resíduos: cena inativa, 0 tweens, 0 timers e 0 filhos após sair (todos os ciclos) | [[false,0,0,0],[false,0,0,0],[false,0,0,0],[false,0,0,0],[false,0,0,0],[false,0,0,0],[false,0,0,0],[false,0,0,0],[false,0,0,0],[false,0,0,0]] |
| L03 | PASS | Navegação repetida (10 ciclos): menu estável (filhos/tweens), listeners ≤ +10, nós ≤ +10, heap < +25 MB | filhos=34→34 tweens=17→16 listeners=305→150 nós=193→115 heap=22.3→19.8MB |
| G01 | PASS | Gamepad: D-pad troca de herói | carlos → mark |
| G02 | PASS | Gamepad: botão X aciona a prévia de ataque | prev=attack hint=gamepad |
| G03 | PASS | Gamepad: botão Y aciona a prévia do especial e a dica de rodapé é do gamepad | prev=special hint=◀ ▶ ESCOLHER  ·  X ATAQUE  ·  Y ESPECIAL  ·  A CONFIRMAR  ·  B VOLTAR |
| G04 | PASS | Gamepad: A confirma (contagem) e B cancela sem sair da seleção | CONFIRMING → SELECT |
| G05 | PASS | Gamepad: B na seleção volta ao menu |  |
| T01 | PASS | Toque (mobile paisagem 844×390): tocar no herói seleciona; botões de prévia respondem; dica é de toque | sel=carlos ataque=attack especial=special hint=touch |
| T02 | PASS (limitação) | Toque: alvos dos botões no mobile paisagem medidos (informativo; todos acionáveis por toque em T01/T03) | menor botão=21.7px CSS (altura lógica 40, escala 0.54) — LIMITAÇÃO: abaixo de 24 px CSS no menor viewport testado |
| T03 | PASS | Toque: seta lateral troca o herói; CONFIRMAR inicia a contagem e CANCELAR a interrompe | roberio CONFIRMING→SELECT |
| T04 | PASS | Toque: confirmar por toque leva à Fase 1 |  |
| R01 | PASS | prefers-reduced-motion: seleção sem entrada animada, sem faíscas e sem tweens de ambiente | tweens=0 alpha=1,1,1 |
| R02 | PASS | prefers-reduced-motion: fluxo de confirmação → contagem → Fase 1 permanece funcional | contagem=3,2,1,GO! |
| F01 | PASS | TextSafeFacing na seleção [instrumentado]: virado à esquerda usa atlas __left sem flipX; à direita, o base | {"left":{"tex":"hero_mark_r03_atlas__left","flip":false},"right":{"tex":"hero_mark_r03_atlas","flip":false}} |
| E01 | PASS | Console sem erros/exceções e sem requisições falhas em todas as sessões | nenhum erro |

## 4. Limitações registradas
- **T02** (limitação): o menor botão da seleção mede ≈ 21,7 px CSS no menor viewport testado (844×390, escala 0,66×), abaixo do ideal de 24 px CSS (WCAG 2.5.8); todos os botões foram acionados por toque com sucesso (T01/T03/T04).
- Áudio: SFX/música são procedurais e **não audíveis em headless** — validação auditiva pendente do PO.
- Gamepad físico e dispositivo móvel físico **não** testados (virtual/emulado).
- Mark: `<JSON>` validado em pixels (atlas e em jogo), ver `MARK_JSON_VFX_FIX.md`.
