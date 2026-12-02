# Registro Honesto de Limitações de Assets (`ASSET_GAPS.md`) — `BUGBUSTERS R03-C2`

Em atendimento à diretriz da Seção 16 (*"Quando houver limitação artística nos assets disponíveis, documentar precisamente o recurso necessário em ASSET_GAPS.md. Não improvisar recursos arquitetônicos incompatíveis apenas para declarar a entrega concluída"*), listam-se abaixo os pontos estruturais que dependem de nova produção artística dedicada caso o PO deseje enriquecimento visual adicional em ciclos futuros:

---

## 1. Limitações Identificadas nos Assets Originais Disponíveis

1. **Sprites de Portões e Cancelas em Perspectiva Frontal 2D (`art-r03-c2` / `v02`):**
   - **O que havia disponível:** os frames originais de portão e cancela eram vistas **frontais** (eixo X largo, inadequado para corredores **transversais** que cruzam a rua no eixo Y em câmera side-scrolling 2.5D).
   - **Solução técnica adotada em `R03-C2`:** separação geométrica limpa em peças modulares (`boom_pedestal_base`, `boom_arm_bar`, `boom_receiver_post`, `gate_pillar_post`, `gate_sliding_leaf_transversal`, `gate_south_receiver`) no `stage01_c2_gates_atlas.png` para manter 100% de coerência física e visual nas aberturas sem girar sprites frontais de maneira artificial.
   - **Recurso artístico recomendado:** sprites dedicados em **perspectiva 2.5D de perfil lateral/três-quartos** para o conjunto motorizado da cancela e portão industrial de correr sobre trilho no solo.

2. **Variação de Fachadas Comerciais na Zona 1 (`wall_commercial_window`, `wall_blank`, `wall_service_door_401`):**
   - **O que havia disponível:** além da Cafeteria (*Café & Código*) e do prédio da Sede, o pacote original trazia um conjunto reduzido de módulos de parede (`window`, `blank`, `service_door_401`), sendo que `wall_service_door_401` original possuía um **cone e um cavalete pré-pintados na base da imagem**, exigindo limpeza/corte na calçada ou posicionamento contextualizado na Zona 1/Doca.
   - **Recurso artístico recomendado:** 2 a 3 novas fachadas comerciais autônomas (ex.: banca de tecnologia, farmácia/livraria de bairro e loja com vitrine) sem elementos de chão pré-pintados dentro do módulo de parede.

3. **Guarita Completa em Vista 2.5D com Janela Lateral Integrada à Cancela:**
   - **O que havia disponível:** a guarita original tinha orientação frontal padrão; foi unificada como **Guarita Única (`x=4385`)** colada ao pedestal da cancela `x=4480` após remover a segunda guarita duplicada da `R03-C1`.
   - **Recurso artístico recomendado:** guarita em três-quartos voltada para a pista (leste/oeste) com vidro lateral alinhado ao ponto de giro do braço da cancela.

4. **Folhagem/Arbusto Dedicado sem Muroacoplado:**
   - **O que havia disponível:** os assets `tree_lush` (copa isolada sem vaso/tronco compatível na escala de chão) e `planter_hedge_long` (que embutia um gradil e pedaço de floreira na própria textura) geravam impressão de objetos flutuando. Foram substituídos pelos frames limpos `planter_tall` e `planter_square`.
   - **Recurso artístico recomendado:** conjunto modular de árvores urbanas com **canteiro/grade de raiz no piso** e arbustos de esplanada sem grade acoplada.

5. **Logo Institucional PRODEB em Alta Resolução:**
   - **Situação atual:** foi utilizado o logotipo oficial encaminhado pelo PO (`/home/markmesquita/Pictures/logo_prodeb.png`), composto sobre o painel arquitetônico limpo da `facade_prodeb_main` com placa institucional legível (`PRODEB • CSOL-4`). Nenhuma marca substituta foi inventada.
