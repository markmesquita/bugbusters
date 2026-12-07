# Roadmap Técnico — BUGBUSTERS

## R01 — Fundação Técnica e Organização de Assets *(Concluída)*
- Inicialização do projeto com **Phaser 3**, **TypeScript** e **Vite** via `pnpm`.
- Preservação integral dos 26 assets originais em `assets/originals/` e cópia do GDD em `docs/GDD.md`.
- Implementação das 5 cenas base e do `InputAdapter` desacoplado (Teclado, Gamepad, Touch).

## R02 & R02-CORRECTION — Pipeline de Texture Atlas e Cenário Modular Inicial *(Concluídas)*
- Extração não destrutiva de canal alfa e geração de atlas Phaser 3 (`.json`) para os 3 heróis e props iniciais da Fase 1.
- Sistema de mapas JSON (`stage01_map.json`) com colisão baseada nos pés (`HERO_FOOT_BOX`) e ordenação `Y-sort`.

## R03-STAGE01-PLAYABLE — Vertical Slice Jogável da Fase 1 *(Concluída)*
- Auditoria dos 43 novos PNGs do Art Studio (`assets/originals/art-r03/`) e pipeline determinístico (`scripts/process-assets-r03.py`).
- Novos atlas RGBA de 52 frames para **Róberio**, **Carlos** e **Mark** (incluindo `IDLE`, `WALK`, `RUN`, `ATTACK_1`, `ATTACK_2`, `ATTACK_3`, `SPECIAL`, `JUMP`, `HURT`, `KNOCKDOWN`, `VICTORY`).
- Reconstrução modular completa das 3 zonas da Fase 1 (*Calçadão da PLAC*, *Estacionamento & Serviços*, *Portaria Principal & Arena*) com portões dinâmicos e hidrantes animados com gêiser de água.
- Sistema de combate 2.5D completo contra **Bugs de Sintaxe**, **Erros 400** e **Spammers de Requisição `<REQ>`**.
- Eventos obrigatórios da Fase 1: **João (Client)** com Balões de Escopo atordoantes, **Renata (AM)** com Kanban e Cafés Expressos (`+35% HP`), e **Luciano (PO)** acionado via Rádio RDM com o **Carro Blindado da PLAC**.
- Confronto completo e conclusão da Fase 1 contra o chefão **Capitão Timeout** com mecânica funcional de congelamento do relógio da Sprint.

## R03-C2-STAGE01-LEVEL-DESIGN — Level Design, Escala e Salto da Fase 1 *(Concluída)*
- Planta arquitetônica contínua `6720 × 720`, portões/cancelas compostos, salto recalibrado e Capitão Timeout rebalanceado (ADR-010..ADR-012).

## R04.03-V3-ARCADE-EXPERIENCE — Abertura, Title, Menu e Identificação *(Concluída)*
- Abertura institucional CSOL-4 → PLAC → Design by Mark Mesquita → PRODEB, Title Screen com `splash`, Menu V3 com IDLE real dos 3 heróis, identificação, opções persistentes, créditos oficiais, áudio procedural provisório (ADR-013..ADR-016).
- Pendências para rodadas futuras: trilha/identidade musical definitiva, Attract Mode, migração/aposentadoria dos scripts E2E R03-C2 ao novo fluxo, validação em gamepad e dispositivos móveis físicos.

## R04.04-CHARACTER-SELECT-AND-POLISH — Identificação, Seleção de Herói e Correção do `<JSON>` *(Concluída, validação do PO pendente)*
- Correção estrutural do alinhamento do `<input>` (ADR-019), seleção de herói V3 com atributos do config, prévias visuais e contagem até a Fase 1 (ADR-020), restauração do efeito `<JSON>` do Mark (ADR-021).

## R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE — Câmera/Softlock, NPCs, Diálogos e Mobile *(Entregue, validação do PO pendente)*
- Softlock da câmera corrigido na raiz (ADR-023), ciclo de vida/tempo de diálogo de NPCs (ADR-024), camada mobile por toque na mesma engine (ADR-025/026), diagnóstico de Carlos e higiene Git. Pendências: validação em **aparelho real** (`MOBILE_DEVICE_VALIDATION_PENDING`), decisões do PO (saída antecipada de NPCs, falas sugeridas do Luciano, possível balanceamento do chefe), merge em `main` concluído na consolidação STAGE01-BASELINE.

## STAGE01-BASELINE — Consolidação da Fase 1 em `main` *(Concluída; tag `v0.2.0-stage01-baseline`)*
- `main` consolidada como baseline de desenvolvimento (R03-C2 + R03-C3 + R04.04 + R03-C4), por fast-forward, sem reescrita de histórico. **Não** representa homologação mobile definitiva.
- **Pendências preservadas (não encerradas):**
  - Validação em **aparelho móvel físico** (`MOBILE_DEVICE_VALIDATION_PENDING`).
  - **Áudio** (trilha/identidade musical definitiva e efeitos).
  - **Botões pequenos** (Opções 23–26 px; menu principal 37–43 px; confirmar do Character Select 46 px).
  - **NPCs**: saída antecipada (`earlyExit`), falas sugeridas do Luciano, Luciano com Renata ativa.
  - **Avaliação humana do Carlos** (mortes contra o chefe; sem problema de balanceamento comprovado; nenhuma alteração de balanceamento nesta etapa).
- **Política de artefatos:** nas próximas rodadas, evitar versionar vídeos/screenshots grandes no Git; usar armazenamento externo e manter apenas manifestos (caminho, tamanho, hash) no repositório. Os artefatos já publicados permanecem.

## STAGE02-BASELINE — Consolidação da Fase 2 em `main` *(tag `v0.3.0-stage02-baseline` em `9e7466a`)*
- `main` avançou por fast-forward até `9e7466a`, sem force e sem reescrita de histórico.
- **Dívida visual em aberto:** o fundo e o parallax da Fase 2 não têm homologação visual definitiva. O PO autorizou o merge com essa ressalva. O refinamento fica para uma rodada transversal, depois das seis fases jogáveis.
- **Pendências preservadas:** validação em aparelho móvel físico, áudio definitivo, botões pequenos, falas sugeridas do Luciano, avaliação humana do Carlos contra chefes, e a validação de gameplay da Fase 2 pelo PO. Nenhuma delas se encerra nesta tag.

## R05-STAGE02-PLAYABLE — Fase 2 jogável *(Entregue; validação do PO pendente)*
- Fase 2 **Invasão na Sala de Justiça / Time PLAC** em mapa modular contínuo `6400×720` (estações, corredor dos quadros, sala de guerra). O panorama não é o cenário.
- Inimigos de gameplay Vírus de Memória e Null Pointer, João com demandas novas, teclados e notebooks como armas arremessáveis, chefão **Golem do Escopo Inchado** (soco, slam com salto, requisito não planejado).
- Stage Clear da Fase 1 preserva herói, nome e pontuação e abre a Fase 2. Acesso de desenvolvimento `?devStage=2` (tecla `2` ou `autostart=1`) sem linha nova no menu. O Stage Clear da Fase 2 passa a abrir a Fase 3.
- Configuração reutilizável em `src/game/stages/campaignStageConfig.ts` (slots 3–6 sem cena). Balanceamento dos heróis inalterado.
- **Assets essenciais ausentes (substitutos oficiais, sem redesenho):** `enemy_NullPointer_hound_sheet.png` e uma folha nomeada de Vírus de Memória. Usados `enemy_digital_serpent_sheet.png` e `enemy_digital_specter_sheet.png`. Ver `artifacts/R05-STAGE02-PLAYABLE/MISSING_ASSETS.json`.

## R05-STAGE02-C1-NPC-GAMEPLAY — João, Luciano e blindado *(Entregue; validação do PO pendente)*
- A despedida do João não segura câmera nem a onda seguinte. Mecânica, combate e narrativa seguem relógios separados nas Fases 1 e 2.
- Luciano continua no Rádio RDM e ganha uma emergência provisória (HP ≤ 25%, 3 inimigos, 3 s, uma vez, fora de chefão).
- O blindado da PLAC usa a faixa da rua (`laneY` 656). A Fase 2 não tem percurso veicular.
- Folhas oficiais do Null Pointer, do Vírus de Memória e do parallax complementar continuam pendentes. A integração é troca de arquivo ou nova camada, sem reconstruir o mapa.

## R05-STAGE02-C2-ART-INTEGRATION — folhas oficiais e camadas *(Entregue; validação do PO pendente)*
- Null Pointer e Vírus de Memória usam as folhas novas. Serpent e Specter saem desses papéis.
- Horizonte distante em scroll 0,28, sem repetir. Janelas, luminárias e vasos no scroll do mapa, atrás do herói.
- Mapa, atributos e as correções de João, Luciano e blindado permanecem. A Fase 3 não começa.

## R05-STAGE02-C5-ARCHITECTURE-NPC-LIFECYCLE — parede e saída dos NPCs *(Entregue; validação do PO pendente)*
- Parede contínua por zona e vidro sem skyline. Portas no vão, não sobre o módulo.
- João, Renata e Luciano se retiram antes da arena do chefão e saem caminhando. Sem Fase 3.

## R05-STAGE02-C4-VISUAL-POLISH — apresentação da Fase 2 *(Entregue; validação do PO pendente)*
- Portas na parede, janelas sem skyline repetido e quebra com caixa de arquivo.
- Pausa, game over e Stage Clear no mesmo painel do menu. Sem mudança de campanha e sem Fase 3.

## R05-STAGE02-C3-STAGE-CLEAR — Stage Clear compartilhado *(Entregue; validação do PO pendente)*
- Um overlay só, nas Fases 1 e 2, com a tipografia do menu e a ficha das Fases 3 a 6 pronta. A Fase 6 encerra a campanha.
- Dados da sessão real, vitória do herói, contagem de 10 s e um único avanço. Sem fase nova, a campanha fica salva e o menu abre.

## R04.05 *(proposta)* — HUD mobile redesenhado e Opções paginadas
- HUD completo para telas pequenas; paginação das Opções (alvos < 44 px hoje em celular); possível redução do painel do Character Select para alvos 48–64 px.

## R05-STAGE03-PLAYABLE — Fase 3 jogável *(Entregue; validação do PO pendente; sem merge)*
- Corredor da SEFAZ-BA em `Stage03Scene`: Recepção e Catracas, Sala de Certificação e Gabinete Fiscal. Mapa modular `6400×720`. O panorama não é o cenário.
- Luciano negocia a RDM a pé. Não há blindado. Zé da Infra mantém a RTM fechada até o arquivo fiscal quebrar. Dona Fisco usa ondas de carimbos.
- Stage Clear da Fase 2 abre a Fase 3 com herói, nome e pontuação. A partir de `R05-STAGE04-PLAYABLE`, o fim da Fase 3 abre a Fase 4. `?devStage=3` não adiciona linha ao menu.
- **Asset ausente:** folha de Auditor Corrompido. O sprite provisório é o HTTP 400 oficial, sem ser tratado como arte definitiva. A colunata de `stage03_parallax_far.png` não entra no interior. A folha de foreground chegou opaca e não foi usada.
- A dívida visual do fundo e do parallax da Fase 2 continua aberta. Nenhuma rodada de acabamento visual foi aberta aqui. Atributos dos heróis inalterados.

## R05-STAGE04-PLAYABLE — Fase 4 jogável *(Entregue; validação do PO pendente; sem merge)*
- Data Center PRODEB em `Stage04Scene`: Corredor Frio, Sala dos Geradores e Subestação Principal. Mapa modular `6400×720`. O panorama não é o cenário.
- Zé da Infra trava a RDM; a caixa de homologação libera a barreira. Luciano e o blindado PLAC usam a faixa de serviço. Mecha-Mainframe usa a folha oficial.
- Stage Clear da Fase 3 abre a Fase 4. A partir da rodada seguinte, o fim da Fase 4 abre a Fase 5. `?devStage=4` não adiciona linha ao menu.
- A dívida visual do fundo e do parallax da Fase 2 continua aberta. Atributos dos heróis inalterados.

## R05-STAGE05-PLAYABLE — Fase 5 jogável *(Entregue; validação do PO pendente; sem merge)*
- Portal das Registradoras em `Stage05Scene`: Ponte de Dados, Câmara dos Cofres e Núcleo do Portal, em mapa modular `6400×720`.
- Parasitas de Duplicidade clonam com teto global; a arte provisória reutiliza o Vírus de Memória e não é declarada definitiva.
- João amplia o escopo; Zé bloqueia a RDM; Banco Parceiro entrega o escudo de consentimento e sai antes da arena.
- O Gênio Corrompido usa as nove poses oficiais disponíveis e ataques esquiváveis. O fim da Fase 5 volta ao menu porque a Fase 6 não existe.
- Stage Clear da Fase 4 abre a Fase 5. `?devStage=5` não adiciona linha ao menu. Atributos dos heróis inalterados.

## Fase 6 + Chefão Final Apocalipse Zero-Day *(depois da Fase 5)*
- Implementação da Fase 6 (*A Alavanca do Deploy* / **Apocalipse Zero-Day**).
- Efeitos sonoros arcade, trilha sintética e sequência final da Alavanca Vermelha.

## R06 — Salas Cooperativas (Até 3 Jogadores), Ranking Top 10 Persistente e PWA Vercel
- Multiplayer cooperativo completo, lobby de salas com senha opcional e Parceiros Bot IA.
- Persistência de Ranking Top 10 e publicação PWA.
