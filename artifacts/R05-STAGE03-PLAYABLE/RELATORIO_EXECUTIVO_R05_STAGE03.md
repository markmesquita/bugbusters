# R05-STAGE03-PLAYABLE

A Fase 3, O Corredor da SEFAZ-BA / Autorização Fiscal, está jogável na branch `r05-stage03-playable`. Não houve merge na `main` e a Fase 4 não foi iniciada.

## O que entrou

- Recepção e Catracas, Sala de Certificação e Gabinete Fiscal em um corredor contínuo de 6400×720.
- Luciano negocia a RDM a pé. O blindado não aparece, porque o corredor não tem percurso veicular.
- Zé da Infra fecha a RTM. A porta só abre quando o arquivo fiscal é destruído.
- Glosas 401 usam a folha oficial `enemy_http_401_sheet.png`.
- Dona Fisco usa a folha oficial e dispara ondas de carimbos. Robério, Carlos e Mark a derrotaram no autoplay, sem mudança de atributo dos heróis.
- O Stage Clear da Fase 2 abre a Fase 3 com herói, nome e pontuação. O fim da Fase 3 volta ao menu, porque a Fase 4 não tem cena.
- `?devStage=3` entra direto e não cria linha no menu.

## O que ficou de fora de propósito

- A dívida visual do fundo e do parallax da Fase 2 continua aberta. Esta rodada não abre acabamento visual.
- `stage03_parallax_far.png` é uma colunata externa. Não foi usada como fundo do interior.
- `stage03_foreground_sheet.png` chegou como uma placa opaca, sem módulos recortáveis.
- `stage03_reference_panorama.png` permanece só como referência.
- Não existe folha de Auditor Corrompido. O combate usa o sprite oficial do HTTP 400, com o nome Auditor Corrompido. Isso não é a arte definitiva do auditor.

## Validação

- Robério e Mark concluíram a fase na primeira execução. Carlos morreu na Sala de Certificação contra quatro Glosas; a leva passou a três e, na repetição, ele derrotou a Dona Fisco com 60 HP.
- Fase 2 ainda abre, anda e entrega a Fase 3 com a mesma pontuação.
- Fase 1 ainda abre pelo menu.
- Multitouch emulado em 844×390: andar e atacar ao mesmo tempo, e soltar sem comando preso.
- NPCs observados até x 3370, antes da arena (4300). Nenhum blindado.
- Stage Clear da Fase 3 anuncia Dona Fisco, não aponta cena da Fase 4 e devolve ao menu com a campanha gravada.
- `pnpm typecheck` e `pnpm build` fazem parte do fecho desta rodada.

## Pendências preservadas

Validação em aparelho móvel físico, áudio definitivo, botões pequenos, falas sugeridas do Luciano na Fase 1, avaliação humana do Carlos contra chefes e a validação de gameplay da Fase 2 pelo PO. A fala da Fase 3 do Luciano não anuncia blindado; a fala antiga da Fase 1, que anuncia o veículo, não é exibida neste corredor.
