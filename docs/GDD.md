# 🎮 GDD: BUGBUSTERS – A Batalha pela Antecipação (Estilo Cadillacs and Dinosaurs)

## 1. Arquitetura WebApp, Deploy na Vercel & Salas Multiplayer (Até 3 Jogadores)

* **Gênero:** Arcade Beat 'em up 2.5D (estilo *Cadillacs and Dinosaurs* / *Streets of Rage*).
* **Hospedagem & Acesso (Vercel PWA):**
  * Aplicação hospedada na **Vercel**, acessível via URL pública ou QR Code tanto em computadores quanto em celulares (Android/iOS), com suporte a instalação como WebApp (PWA) e orientação horizontal (*Landscape*).
* **Fluxo de Entrada e Lobby de Salas:**
  1. **Identificação do Jogador:** O usuário informa seu **Nome / Apelido** (exibido sobre o personagem e no Ranking).
  2. **Seleção ou Criação de Sala:**
     * **Criar Nova Sala:** O anfitrião define um **Nome para a Sala** (ex.: `Sprint-PLAC-Manhã`, `Time-PRODEB`) e, opcionalmente, uma **Senha de Acesso** (deixando em branco para sala aberta ou preenchendo para restringir apenas ao seu grupo).
     * **Entrar em Sala Existente:** Lista de salas ativas mostrando o nome da sala, quantidade de jogadores (`1/3`, `2/3`), fase atual e ícone de cadeado 🔒 caso exija senha.
  3. **Escolha de Personagem (Lobby de 3 Vagas):** Os até 3 jogadores conectados escolhem entre **Róberio**, **Carlos** e **Mark** (com opção de preencher vagas vazias com **Parceiros Bot IA** ou jogar em 1, 2 ou 3 jogadores reais).
* **Tela Cheia Segura & Controles:**
  * Ao iniciar a partida, o jogo solicita **Tela Cheia (`Fullscreen API`)** automaticamente para máxima imersão no celular/PC.
  * **Botão de Pausa / Sair Sempre Visível:** Um botão discreto no canto superior (`⏸ Menu / Sair`) permite sair da tela cheia, pausar ou abandonar a sala a qualquer momento (além da tecla `ESC`), garantindo que o jogador nunca fique preso.
* **Ranking Persistente:** Placar Top 10 registrando *Nome do Jogador*, *Sala*, *Herói*, *Pontuação*, *Combos Máximos* e *Fase Alcançada*.

## 2. Os 3 Heróis Jogáveis (Estilo Fliperama)

Cada Super-Dev possui atributos próprios, combo de golpes, golpe especial de área e armas coletáveis no cenário:

1. **RÓBERIO (O Tanque Fullstack – Capa Vermelha / Emblema `JS`)**
   * **Atributos:** Força ⭐⭐⭐⭐⭐ | Velocidade ⭐⭐⭐ | Alcance ⭐⭐⭐⭐
   * **Combo Básico:** Soco Direto $\rightarrow$ Cruzado de Código $\rightarrow$ Impacto `JAVA` no chão.
   * **Golpe Especial (*Stack Overflow*):** Gira a capa vermelha criando uma onda de choque que derruba todos os bugs ao redor.
   * **Arma Favorita:** Teclado Mecânico Pesado / Monitor CRT.

2. **CARLOS (O Ágil – Capa Azul / Boina Branca)**
   * **Atributos:** Força ⭐⭐⭐ | Velocidade ⭐⭐⭐⭐⭐ | Alcance ⭐⭐⭐
   * **Combo Básico:** Sequência relâmpago de socos $\rightarrow$ Voadora Dupla `Python`.
   * **Golpe Especial (*Hotfix Relâmpago*):** Avança em alta velocidade atravessando a arena com um rastro elétrico azul.
   * **Arma Favorita:** Notebook `PLAC` (arremesso de alto impacto).

3. **MARK (O Técnico Preciso – Capa Escura / Headphone)**
   * **Atributos:** Força ⭐⭐⭐⭐ | Velocidade ⭐⭐⭐⭐ | Alcance ⭐⭐⭐⭐
   * **Combo Básico:** Golpes precisos de artes marciais $\rightarrow$ Rajada `JSON` à queima-roupa.
   * **Golpe Especial (*Onda Sonora Bass*):** Usa o headphone para disparar uma onda sônica `C++` que atordoa os inimigos.
   * **Arma Favorita:** Pistola de Código `API / REST`.

## 3. NPCs de Suporte, Imprevistos & Itens no Cenário

Quebrando **Racks de Servidores, Pilhas de Processos e Caixas de Homologação** espalhados pelas fases, ou durante eventos de zona, surgem:

* **Renata (Agile Master) – Suporte Kanban:** Surge trazendo o quadro Kanban e solta **Cafés Expressos** (+35% HP) e **Lanches da Madrugada** (+80% HP) para o time.
* **Luciano (Product Owner) – Chamada RDM (Equivalente ao Cadillac!):** Ao coletar o **Rádio / Telefone RDM**, Luciano atravessa a tela dirigindo o **Carro Blindado da PLAC**, atropelando todos os bugs da pista e acalmando o cliente!
* **Zé da Infra (Time de Infraestrutura) – Bloqueio de RTM:** Aparece nas zonas críticas erguendo **Barreiras de Firewall / Manutenção de RTM** no meio da pista e exigindo que os devs quebrem o bloqueio ou liberem o ticket antes de avançar, atrasando a entrega!
* **João (Client) – Tempestade de Novos Pedidos:** Entra em cena pedindo mudanças de última hora (*"Só mais um botãozinho!"*, *"Muda a regra hoje!"*), gerando **Balões de Escopo** que atordoam os devs e invocam *Bugs de Mudança* extras na arena!
* **Itens Especiais:** **Moeda Alada** (+500 pts) e **Chave de Consentimento** (invencibilidade + dano dobrado por 8s).

## 4. Roteiro Detalhado das 6 Fases (Ritmo Arcade: ~3 a 5 min por Fase)

Cada fase é dividida em **3 Zonas de Combate** (com progressão de tela estilo *GO! ➔*), eventos de cenário e um **Chefão Final**:

### FASE 1: A Rua do Escritório & A Paz do Lado de Fora (~3–4 min)
* **Identidade Institucional Oficial (R03-C2):** **PRODEB** é a instituição (sede/fachada principal na Zona 3); **PLAC** é o sistema protegido (também presente no *Carro Blindado da PLAC* e *Notebook PLAC*); **CSOL-4** é a coordenação.
* **Cenário:** Rua comercial e calçadão contínuos rumo à **Sede Oficial da PRODEB**, passando pela cafeteria *Café & Código*, estacionamento delimitado com vagas `78/79/80` e doca de serviços, portaria/guarita única com cancela e esplanada da sede.
* **Zona 1 (Rua Comercial & Calçadão):** Pequenos *Bugs de Sintaxe* e *Erros 400* emergem dos bueiros de fibra óptica junto aos hidrantes quebráveis.
* **Zona 2 (Estacionamento & Doca de Serviços):** Primeira aparição do **João (Client)** pedindo alterações de última hora enquanto *Spammers de Requisição* cercam os devs. **Renata (AM)** entrega cafés e **Luciano (PO)** pode ser acionado com o *Carro Blindado da PLAC*.
* **Zona 3 (Portaria Principal & Sede PRODEB):** Em frente à fachada única da **PRODEB**, surge o chefão **CAPITÃO TIMEOUT** com ampulhetas nos braços tentando congelar o relógio da sprint.

### FASE 2: Invasão na Sala de Justiça – Time PLAC (~3,5 min)
* **Cenário:** Interior do escritório, baias com monitores piscando `BUG / ERRO`, estantes de livros e quadros Kanban.
* **Zona 1 (Estações de Trabalho):** Os 3 heróis entram na Sala de Justiça cercados por *Vírus de Memória* e *Null Pointers*.
* **Zona 2 (Corredor dos Quadros Ágeis):** **João (Client)** retorna trazendo uma pilha de demandas novas; os jogadores podem pegar teclados e notebooks como armas.
* **Zona 3 (Sala de Guerra):** O chefão **GOLEM DO ESCOPO INCHADO** bloqueia a saída arremessando requisitos não planejados.

### FASE 3: O Corredor da SEFAZ-BA – Autorização Fiscal (~4 min)
* **Cenário:** Prédio institucional clássico com colunas, catracas biométricas e terminais de certificado digital.
* **Zona 1 (Recepção & Catracas):** *Auditores Corrompidos* tentam bloquear a passagem enquanto Luciano negocia a RDM.
* **Zona 2 (Sala de Certificação):** **Zé da Infra** aparece fechando uma porta de rede por falta de liberação de porta; os devs precisam quebrar o bloqueio enquanto enfrentam *Glosas 401*.
* **Zona 3 (Gabinete Fiscal):** A chefona **DONA FISCO (Modo Auditoria Suprema)** desafia o esquadrão com ondas de carimbos fiscais.

### FASE 4: Data Center & Infraestrutura da PRODEB (~4 min)
* **Cenário:** Corredores refrigerados com racks de servidores luminosos, cabos de fibra óptica no piso e geradores.
* **Zona 1 (Corredor Frio):** *Drones de Erro 500* e *Trojans* avançam pelo corredor.
* **Zona 2 (Sala dos Geradores):** **Zé da Infra** trava a execução da RTM gerando barreiras elétricas! **Luciano (PO)** pode ser acionado para atravessar o corredor com o Carro Blindado da PLAC.
* **Zona 3 (Subestação Principal):** O chefão **MECHA-MAINFRAME SOBRECARREGADO** dispara feixes elétricos pela arena.

### FASE 5: O Portal das Registradoras – Núclea, CERC e B3 (~4,5 min)
* **Cenário:** Dimensão cibernética com o portal dourado/azul do cartaz, engrenagens flutuantes, cofres blindados e moedas aladas.
* **Zona 1 (Ponte de Dados):** Plataforma suspensa sobre um fluxo digital onde *Parasitas de Duplicidade* tentam clonar duplicatas.
* **Zona 2 (Câmara dos Cofres):** **João (Client)** e **Zé da Infra** surgem juntos criando caos de escopo e rede, mas o **Banco Parceiro** solta escudos de consentimento.
* **Zona 3 (O Núcleo do Portal):** O chefão **O GÊNIO CORROMPIDO (Possuído pelo Vírus Legacy)** flutua lançando pergaminhos do livro `DOCS - B3/CERC`.

### FASE 6: A Alavanca do Deploy & O Crédito na Conta (~5 min)
* **Cenário:** O núcleo central de produção com a grande Alavanca Vermelha ao fundo, painéis de contagem regressiva e tempestade de dados.
* **Zona 1 (Acesso à Alavanca):** Horda intensa de bugs de elite tentando impedir o time de alcançar o painel.
* **Zona 2 (Último Bloqueio de RTM):** **Zé da Infra** tenta segurar a janela de deploy pela última vez ao lado de sub-chefes cibernéticos.
* **Zona 3 (Batalha Final – RDM Atendida!):** O chefão supremo **APOCALIPSE ZERO-DAY** tenta derrubar a produção. Ao vencê-lo, os heróis puxam juntos a **Alavanca Vermelha**, a **Moeda Alada** voa até o celular do cliente e o crédito cai na conta!


---

## 7. Experiência de Inicialização Arcade (R04.03-V3)

**Fluxo obrigatório:** Boot → Preload → **Abertura institucional** → **Title Screen** → **Menu Principal** → **Identificação do Jogador** → Seleção de Herói → Fase 1. A abertura ocorre somente na inicialização (não reinicia ao voltar de menus, seleção ou fase) e pode ser repetida apenas por opção explícita (*Opções → Repetir abertura*).

* **Abertura (~12 s, 4 × 3000 ms, pulável por teclado/mouse/toque/gamepad → Title):** CSOL-4 (materialização digital) → PLAC (formação por pixels) → "Design by Mark Mesquita" (revelação progressiva dourada) → PRODEB (fade + passagem de luz). Logotipos oficiais íntegros sobre placa de contraste.
* **Seleção de Herói (R04.04):** "SELECIONE SEU HERÓI" com Carlos, Róberio (centro) e Mark simultâneos em IDLE; painel com HP/Resistência, Força (combo), Velocidade, Alcance e Especial (valores reais de `heroesConfig.ts`, barras normalizadas pelo maior valor do elenco), habilidade especial oficial (*Stack Overflow*, *Hotfix Relâmpago*, *Onda Sonora Bass*), prévias visuais de ataque/especial (sem efeito em jogo) e confirmação com VICTORY + contagem 3-2-1-GO! até a Fase 1.
* **Title Screen:** arte oficial `splash` (composição única 16:9), "PRESS START" pulsante, partículas discretas, brilho no logotipo e leve movimento de câmera. Enter / Espaço / Start / toque abrem o menu.
* **Menu Principal:** logotipo BUGBUSTERS + "A Batalha pela Antecipação", os 3 heróis em IDLE (Róberio ao centro e maior) e menu vertical: **Iniciar Partida, Jogar Fase 1 (rápido), Multiplayer, Ranking, Opções, Créditos, Voltar ao Título**. Multiplayer e Ranking exibem o status **"Ainda não implementado"** (previstos na R06); não há dados falsos.
* **Identificação:** nome/apelido de até 16 caracteres (em branco = `DEV-01`), armazenado no `SessionStateSystem` e salvo localmente.
* **Opções:** volume geral, música, efeitos, mudo, tela cheia, CRT/scanlines, movimento reduzido (respeita `prefers-reduced-motion`) e visualização de controles; persistência local sem coleta externa.
* **Créditos (texto oficial):** "BUGBUSTERS — A Batalha pela Antecipação", "Design by Mark Mesquita", "CSOL-4 — Coordenação de Soluções 4", "PLAC — Sistema", "PRODEB — Tecnologia, Informação e Segurança".
* **Identidade:** PRODEB = instituição; CSOL-4 = Coordenação de Soluções 4; PLAC = sistema; BUGBUSTERS = o jogo.
* **Áudio:** efeitos e música provisória sintetizados em runtime (sem arquivos comerciais); a identidade musical definitiva ainda não foi decidida.

## 8. Política de NPCs de Evento e Diálogos (R03-C4)
- NPCs de evento (João, Renata, Luciano e os de fases futuras) **entram caminhando**, apresentam-se, interagem, **despedem-se e saem caminhando**; nunca surgem/somem abruptamente nem bloqueiam o herói. A posição de fala fica na zona do evento. Ao se aproximar da arena de chefão, o NPC encerra o ciclo, acena e volta pelo corredor. Não atravessa a arena e não é apagado enquanto ainda está visível. As mecânicas (balões, café, blindado) continuam as mesmas.
- **Tempo de leitura:** mínimo 5 s por mensagem; 12 caracteres/s + 1 s de margem; teto 12 s (mensagens longas são segmentadas sem perder conteúdo); intervalo de 0,8 s; nova mensagem nunca apaga a anterior antes do tempo. Permanência mínima: Renata 20 s, João 25 s, Luciano 20 s e ≥ 5 s após a última fala (a entrada não conta).
- **Renata:** recompensa única (Café Expresso, +35% HP) + suporte do Agile Master, sem deslocar a câmera. **João:** brincadeiras de mudança de escopo, Balões de Escopo (atordoam), ondas extras (duração narrativa separada da mecânica; sem mudança de balanceamento). **Luciano:** entra → contexto → autorização RDM → Rádio RDM → Blindado PLAC → suporte → conclusão → saída; sem duplicação e sem bloquear progressão.
- Falas novas dependem de aprovação do PO; propostas ficam registradas e desativadas.

## 9. Experiência Mobile (R03-C4)
- O jogo roda no navegador do celular em **paisagem** com a mesma engine e regras; controles virtuais: joystick (8 direções) ou D-pad clássico à esquerda + CORRER; ATAQUE, PULO e ESPECIAL à direita; PAUSA no topo. Multitouch obrigatório (mover + correr + atacar/pular/especial). Em retrato, o jogo pausa e pede para girar o aparelho.
- Todas as telas (abertura, Title, menu, identificação com teclado virtual, seleção de herói, Opções, Créditos, jogo, pausa, vitória, Game Over) são jogáveis sem teclado. Opções touch: tipo de movimento, opacidade, tamanho, zona morta, sensibilidade, exibição.
- Validação em aparelho físico: **pendente** (`MOBILE_DEVICE_VALIDATION_PENDING`).

