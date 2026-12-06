# BUGBUSTERS — ART-R05-STAGE05

**Status:** SOURCE_ASSETS_PARTIAL_VISUAL_VALIDATION_PENDING. Pacote de originais e recortes, não atlas runtime homologados. Extrair na raiz do repositório.

## Cenário
- Z1 Ponte de Dados; Z2 Câmara dos Cofres; Z3 Núcleo do Portal. `stage05_reference_panorama.png` contém três faixas de referência, não mapa único.
- Paredes e pisos separados por zona; recortes em `modules/` são auxiliares e não certificados seamless. Escala de referência Robério 172 px = 1 U; viewport 1280×720. Calibrar profundidade caminhável, não esticar a perspectiva; criar variações de caminho, obstáculos contornáveis e arena livre.
- `stage05_parallax_far_z1.png` e `...z3.png` são recortes de fundo distante do abismo digital (z3 espelhado, sem texto); não repetir como mosaico. Z2 é fechada, sem fundo distante obrigatório. Scroll inicial 0.20–0.35. `stage05_parallax_mid.png` é referência opaca alternativa, não camada alfa independente; não sobrepor ao far sem recorte adicional.
- `stage05_background_architecture_z1_masked_candidate.png` e `stage05_openings_mask_z1.png`: proposta conservadora de aberturas retangulares, exige revisão visual para remover descontinuidades; use original opaco se inadequada. Z3 possui fundo incorporado: separar aberturas e portal antes de aplicar parallax real. Paredes, pisos, railings, colisores e portal físico: scrollFactor 1.0.
- Folhas de props, arquitetura, pisos, foreground e VFX possuem quadriculado RGB incorporado. Extrair individualmente e limpar fundo/halo antes de gerar atlas RGBA. Não confundir quadriculado com alfa. Os sprites não constituem sequências animadas validadas.
- Cofres e portal aparecem na arquitetura de referência; para uso interativo, substituir por módulos independentes. Não criar barreira invisível nem colisão em fundo distante. Barreira RTM deve corresponder ao VFX, com liberação sincronizada.

## Personagens
- Reutilizar heróis e João dos atlas oficiais. Zé da Infra original incluído, sem redesign.
- Gênio Corrompido: usar `assets/originals/genio_sheet.jpeg` do Git; Banco Parceiro: `assets/originals/banco_parceiro_sheet.jpeg`; ambos referenciados, não incluídos nesta entrega. Preservar livro DOCS — B3/CERC, identidade e animações reais. Banco Parceiro é suporte de consentimento, não chefão.
- Parasitas de Duplicidade: folha específica não produzida/validada nesta entrega. Conferir originais agrupados antes de gerar complemento. Não usar placeholder silencioso.
- Estados destrutíveis e ataques animados específicos ainda exigem complementação conforme lacunas verificadas; folhas de props são referências estáticas.

## Aceite
Validar visualmente as três zonas, escala, colisões nos pés, profundidade, máscaras de parallax, transparência de atlas, portões, escudo, NPCs e boss. Não declarar fase jogável sem integração, build/typecheck e playtest. Não substituir assets homologados.
