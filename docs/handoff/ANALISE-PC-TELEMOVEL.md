# Começar no PC e continuar no telemóvel: análise

**Origem:** casos práticos e testes em fábrica. A MB52 é exportada do SAP no PC, mas a contagem faz-se no armazém, de telemóvel ou tablet na mão.
**Estado:** fase 1 implementada (StockEdge 3.3). A secção 7 diz o que mudou em relação a esta proposta.
**Base:** `main` em `e07b742`.

---

## 1. Como funciona hoje

| Facto | Onde se vê |
|---|---|
| Não há servidor, API nem base de dados. Tudo fica no `localStorage` do navegador. | `guardar()` / `carregar()`, chave `se-v3-proto` |
| Os dados estão repartidos por várias chaves: `se-v3-proto` (linhas, MB52, mês, último ficheiro de acertos, tema, idioma, depósito), `se-cc` (centros de custo), `se-v3-un` (unidades de contagem), `se-nome`, `se-email` | `docs/audit/README.md` §3.4 |
| A app só pode estar aberta num separador de cada vez (Web Locks). Funciona dentro de um aparelho, não entre aparelhos. | `trancar()` |
| O **ficheiro de contagens** (.xlsx) só sai da app. Não há forma de o voltar a carregar. | `baixarContagens`. Só existem entradas para a MB52 e para o Excel de unidades. |
| A própria app já diz ao utilizador que passe a MB52 para o telemóvel "por e-mail, OneDrive ou Teams". | Passos da importação |
| Cada linha guarda quem contou (`por`) e quando (`em`). O campo `pend` (sincronização pendente) existe mas não é usado. O mesmo acontece com o ramo `semRede`, que está desativado. | `novaLinha()`, auditoria SE-23 |

**Consequência:** hoje, para "passar para o telemóvel", só há uma maneira: enviar a MB52 e importá-la outra vez no telemóvel. Perde-se tudo o que foi feito no PC (centros de custo, contagens, aprovações, unidades atualizadas). Se alguém continuar a trabalhar nos dois aparelhos, ficam duas versões diferentes e não há forma de as juntar.

## 2. O que "continuar noutro aparelho" tem de garantir

1. **Passa tudo:** linhas, contagens, aprovações, exportações já feitas, centros de custo, unidades, mês e depósito atual.
2. **Funciona sem rede no armazém.** A app tem de continuar a funcionar offline.
3. **Nada se perde nem fica em duplicado:** não podem ficar dois aparelhos a contar a mesma coisa sem ninguém saber. O ponto mais grave é exportar acertos duas vezes.
4. **Usa canais que a fábrica já tem:** e-mail, OneDrive, Teams, cabo USB.
5. **Funciona nos dois sentidos:** PC → telemóvel para contar, telemóvel → PC para aprovar e exportar.

## 3. Opções

### A. Ficheiro de passagem ("Passar para outro aparelho")
O PC cria um ficheiro `StockEdge_<mês>_<data>.stockedge` (JSON comprimido) com todo o estado. O ficheiro segue pelo canal habitual (Teams, OneDrive, e-mail, partilha do telemóvel). No outro aparelho, toca-se em "Continuar de outro aparelho" e escolhe-se o ficheiro.

- **A favor:** não precisa de infraestrutura, funciona offline, segue o fluxo que a app já ensina e encaixa na arquitetura atual (mais uma entrada ao lado da MB52). Implementação pequena.
- **Contra:** é preciso um gesto manual em cada passagem. Sem regras, ficam duas cópias vivas (ver §4).
- **Tamanho estimado (não medido):** cerca de 300 bytes por linha em JSON. Uma MB52 de 3 000 linhas dá ~1 MB, e ~100 KB comprimido. Passa sem problemas por qualquer destes canais.

### B. Código QR
O PC mostra um QR e o telemóvel lê-o com a câmara.

- **Todo o estado num QR: não é viável.** Um QR leva no máximo ~2,9 KB e o estado comprimido tem ~100 KB, o que daria dezenas de códigos animados. É frágil num armazém.
- **QR com um link:** só funciona se houver servidor (opção D).
- **Uso útil:** o QR pode abrir a app no telemóvel (URL do GitHub Pages) para a instalar. Isto complementa A, não a substitui.

### C. Ligação direta PC ↔ telemóvel (WebRTC / rede local)
- Precisa de um servidor de sinalização e de PC e telemóvel na mesma rede. A rede da fábrica e as políticas de TI tornam isto incerto. É muita complexidade para pouco ganho em relação a A. **Não recomendado.**

### D. Sincronização na nuvem Microsoft 365 (SharePoint / OneDrive via Graph)
Login Microsoft (MSAL), estado guardado numa lista SharePoint ou num ficheiro no OneDrive. Qualquer aparelho com a mesma conta abre o mesmo inventário.

- **A favor:** é automático, permite várias pessoas a contar depósitos diferentes ao mesmo tempo e dá identidade real (resolve também o SE-04: quem conta não aprova, hoje baseado num nome escrito à mão).
- **Contra:** precisa de registo de aplicação no Azure AD, aprovação de TI, gestão de conflitos e uma fila offline (o `pend` que já existe). É um projeto, não uma funcionalidade.
- **Nota:** o código diz várias vezes que esta app espelha uma **Power App** com SharePoint (`SE_Unidades`, fluxo `SE-SincronizarUnidades`). Uma Power App já resolve isto de origem, porque os dados vivem no SharePoint e não no aparelho. A decisão em aberto da auditoria ("o alvo é a PWA, a Power App ou ambas?", `docs/audit/README.md` §8 pergunta 1) decide se D vale a pena na PWA.

### E. Servidor próprio (Azure Functions, Supabase, …)
- Mesmo ganho que D, mas com dados da empresa fora do M365, mais autenticação e alojamento por aprovar (a auditoria já assinala o alojamento público, D-12). **Não recomendado.**

### Comparação

| | Sem infra | Offline | Esforço | Várias pessoas ao mesmo tempo | Risco de duplicar |
|---|---|---|---|---|---|
| A. Ficheiro | ✔ | ✔ | Baixo | ✘ (um aparelho de cada vez) | Controlado pela regra de §4 |
| B. QR (só estado) | ✔ | ✔ | Médio | ✘ | Igual a A, mas não cabe |
| C. Direto | ✘ | Parcial | Alto | ✘ | Igual a A |
| D. M365 | ✘ (TI) | Com fila | Alto | ✔ | Precisa de gestão de conflitos |
| E. Servidor próprio | ✘ | Com fila | Alto | ✔ | Igual a D |

## 4. Recomendação

**Fase 1, já: opção A, com uma regra de "dono".** Resolve o caso que surgiu na fábrica (preparar no PC, contar no telemóvel, voltar ao PC para aprovar e exportar) sem pedir nada a TI.

**Fase 2, só se for preciso:** opção D, se os testes mostrarem que várias pessoas precisam de contar ao mesmo tempo em aparelhos diferentes, ou se a decisão for ficar com a PWA em vez da Power App.

### 4.1 Regra de dono: só um aparelho trabalha de cada vez
Esta regra é o que torna a opção A segura:

1. No PC, **Passar para outro aparelho** cria o ficheiro e põe o PC em **só leitura** ("Este inventário passou para outro aparelho às 10:42"). O PC deixa de contar, aprovar e exportar.
2. No telemóvel, **Continuar de outro aparelho** carrega o ficheiro e o telemóvel passa a ser o dono.
3. Para voltar, faz-se o mesmo no sentido inverso. O PC carrega o ficheiro, volta a ser dono e sai do modo só leitura.
4. Se o ficheiro não chegar, o PC pode **retomar aqui** com uma confirmação explícita ("O que foi feito no outro aparelho perde-se").

Cada passagem leva um `idPassagem` e um número de versão que sobe a cada passagem. Assim:
- carregar um ficheiro **mais antigo** do que o estado atual é recusado ("Este ficheiro é anterior ao que já tem");
- carregar o **mesmo ficheiro duas vezes** não faz nada;
- ficheiros de **outro mês ou de outra MB52** seguem o diálogo de mês que já existe (SE-01).

### 4.2 Conteúdo do ficheiro
```json
{
  "app": "StockEdge", "formato": 1, "versaoApp": "3.0",
  "idPassagem": "…uuid…", "versao": 4, "criadoEm": 1765965720000,
  "de": { "nome": "…", "aparelho": "PC" },
  "dados": { "se-v3-proto": { "…": "…" }, "se-cc": { "…": "…" }, "se-v3-un": { "…": "…" } },
  "soma": "sha-256 de dados"
}
```
- **Ficam de fora:** `se-nome` e `se-email`, porque quem conta no telemóvel pode ser outra pessoa. Também ficam de fora o tema e o idioma, que são preferências de cada aparelho.
- **Formato:** JSON comprimido com `CompressionStream('gzip')` quando o navegador o suporta, e JSON simples quando não suporta. A soma de verificação apanha ficheiros cortados pelo e-mail.
- **Envio:** com `navigator.share({files})` no telemóvel, que já é o que a app usa para os Excel (`salvarXlsx`), e com descarga no PC.

### 4.3 Onde fica na interface
- **Definições → Ficheiros:** botão "Passar para outro aparelho", ao lado de "Descarregar contagens".
- **Passo 2 (Importar):** ao lado de "Escolher ficheiro MB52", uma segunda opção "Continuar de outro aparelho (.stockedge)". Assim, no telemóvel, o primeiro ecrã já resolve o caso.
- **Avisos:** enquanto o aparelho estiver em só leitura, aparece uma tarefa "Este inventário está noutro aparelho", com as ações *Carregar ficheiro de volta* e *Retomar aqui*.

### 4.4 Alternativa mais simples, sem modo de dono, que não recomendamos
Juntar as duas cópias linha a linha pelo `em` mais recente. Parece cómodo, mas as aprovações e as exportações não se juntam com segurança: um acerto exportado no PC e outro no telemóvel saíam duas vezes para o SAP. Por isso a regra de §4.1 é preferível.

## 5. Plano de implementação (fase 1)

1. `exportarPassagem()`: junta as chaves, calcula a soma, comprime, guarda `{idPassagem, versao, entregue:true}` em `se-passagem` e partilha ou descarrega o ficheiro.
2. `lerPassagem(file)`: valida a app, o formato, a soma e a versão, mostra um resumo ("MB52 de 15/12, 1 240 linhas, 312 contadas, de Ana no PC às 10:42"), aplica com `grava()` e trata falhas de espaço como já se faz hoje (SE-02).
3. Modo só leitura a partir de `se-passagem.entregue`, reaproveitando o caminho de `S.bloqueada` que já existe para o segundo separador.
4. Textos PT/EN no dicionário.
5. Testes Playwright em `docs/audit/tools/`: ida e volta PC→telemóvel→PC (viewport 1280 e 390), ficheiro antigo recusado, ficheiro corrompido recusado, ficheiro de outro mês, e garantia de que o PC em só leitura não exporta.

**Estimativa:** pequena a média. Toca só em `index.html` e nos testes. Não muda o modelo das linhas.

## 6. Perguntas para a fábrica e para o dono do produto

1. Qual é o fluxo real observado: só PC→telemóvel (preparar e contar), ou também telemóvel→PC (aprovar e exportar no PC)?
2. Há **várias pessoas** a contar depósitos diferentes ao mesmo tempo? Se sim, a fase 1 não chega e convém avançar para D (ou para a Power App).
3. Que canal funciona melhor no chão de fábrica: Teams, OneDrive, e-mail ou cabo?
4. Os telemóveis são geridos por MDM (Intune)? Isto afeta o login M365 na opção D.
5. Decisão de fundo pendente desde a auditoria: **o alvo é a PWA, a Power App ou as duas?**

## 7. O que foi implementado (fase 1)

A fase 1 está na app (StockEdge 3.3). Mudou o seguinte em relação ao que §4 e §5 propunham:

| Proposta | Implementado | Porquê |
|---|---|---|
| Ficheiro `.stockedge` | `StockEdge_passagem_<mês>_<data>_<hora>.json`. Por fora é JSON. Por dentro, os dados vão comprimidos em gzip e base64. | Os telemóveis só partilham e abrem ficheiros de tipos que conhecem. Uma extensão própria aparecia desativada no seletor de ficheiros do iPhone. |
| Soma SHA-256 | Soma FNV-1a de 32 bits mais o tamanho | O `crypto.subtle` só existe em https. A soma serve para apanhar ficheiros cortados ou alterados, não para segurança. |
| PC em "só leitura" mais uma tarefa nos Avisos | Ecrã próprio: **"Este inventário passou para outro aparelho"**, com *Carregar ficheiro de volta*, *Enviar o ficheiro outra vez*, *Descarregar contagens* e *Retomar aqui* | É mais simples e mais seguro: não há nenhum botão de contar, aprovar ou exportar que possa escapar. O `guardar()` também recusa gravar. |
| Retomar aqui e perder o que foi feito no outro aparelho | Ao retomar, o inventário passa a ter outro id. Se o ficheiro do outro aparelho chegar depois, aparece como outro inventário, com aviso de que substitui o que está no aparelho. | Sem isto, o ficheiro atrasado entrava por cima sem aviso. |

**Onde está na app**
- **Importar, passo 2 (aparelho sem dados):** botão *Continuar de outro aparelho*.
- **Importar, com MB52:** cartão *Continuar noutro aparelho*, com os botões *Passar para outro aparelho* e *Continuar de outro aparelho*.
- **Acertos, cartão Ficheiros:** botão *Passar para outro aparelho*.

**O que passa e o que fica em cada aparelho**
- **Passa:** linhas, contagens, aprovações, exportações, último ficheiro de acertos, mês, depósito atual, centros de custo e unidades de contagem.
- **Não passa:** o nome, o e-mail, o tema e o idioma. São de cada aparelho.

**Regras ao carregar um ficheiro**
- Antes de aplicar, mostra sempre um resumo: quem passou e quando, mês, MB52, linhas, contadas, aprovadas e exportadas.
- Se o aparelho tem outro inventário, o resumo avisa que este vai ser substituído e oferece primeiro o ficheiro de contagens.
- São recusados, com o motivo: o mesmo ficheiro duas vezes, um ficheiro anterior, o ficheiro que o próprio aparelho criou, um ficheiro cortado ou alterado, um formato mais recente e qualquer outro tipo de ficheiro.

**QR para abrir a app no telemóvel (StockEdge 3.4):** no PC, o botão *Abrir a app no telemóvel* está no cartão *Continuar noutro aparelho* e no ecrã de parado. Mostra um QR com o endereço da app, *Copiar endereço* e os três passos (câmara, adicionar ao ecrã principal, *Continuar de outro aparelho*). O QR leva só o endereço; os dados continuam no ficheiro de passagem. O botão não aparece em ecrãs de toque. Se a app estiver aberta num endereço local (`localhost`, `file://` ou rede interna), aparece um aviso: o telemóvel não o consegue abrir. A biblioteca é a qrcode-generator 2.0.4 (MIT, 20 KB minificada) e está dentro da app, por isso funciona sem rede.

**Testes:** `docs/audit/tools/handoff-tests.js` corre com dois contextos de browser, que funcionam como dois aparelhos com dados separados: um PC a 1280 px e um telemóvel a 390 px com toque. São 21 verificações, todas PASS (resultados em `handoff-results.json`, capturas em `docs/handoff/screens/`). Também correram as verificações da auditoria (`fix-verification.js`), sem nenhum FAIL.

**Ainda não testado:** iPhone e Android reais. Falta ver a folha de partilha com um ficheiro `.json`, abrir o ficheiro a partir do Teams, OneDrive ou e-mail, e o tamanho com uma MB52 real. Em Chromium sem partilha nativa, o ficheiro é descarregado.

## 8. Revisão (versão 3.5): juntar contagens

**Porquê.** Na fábrica o fluxo real é telemóvel (conta) → PC (aprova e exporta), porque `proprio` impede aprovar as próprias contagens (SE-04). A passagem do inventário inteiro, com o aparelho de origem parado, não serve com vários contadores e dá pouco no sentido PC → telemóvel (o telemóvel precisa da MB52 de qualquer modo).

**O que mudou.**
- **Enviar contagens** (cabeçalho do Contar e cartão dos Acertos): ficheiro `StockEdge_contagens_…_<Nome>.json` com todas as linhas contadas do aparelho. É acumulativo, por isso perder um ficheiro não perde contagens. O aparelho não fica parado e mostra "N contagens por enviar".
- **Receber contagens** (Acertos, no PC): resumo (novas, atualizadas, sem alteração, bloqueadas, conflitos) e só depois junta.
- Chave da linha: `(naoPrev?'N':nl)|dep|mat|lote`. Ganha a contagem mais recente. Linhas aprovadas ou exportadas nunca mudam. Quantidades finais diferentes nos dois aparelhos ficam nos Avisos (assinatura simétrica guardada em `se-conf`, para não repetir o aviso). Linhas não previstas são criadas. Aprovações e exportações não viajam.
- Recusa o ficheiro inteiro se o mês for outro ou se alguma linha não existir ou tiver outro stock SAP (outra MB52).
- A passagem do inventário inteiro passou para Definições ("Mudar de aparelho"). Saíram o cartão do Importar e o botão do passo 2.
- O menu Definições passou a ter scroll (ficou mais alto do que um ecrã de 800 px).

**Testes.** `docs/audit/tools/handoff-tests.js`: junção com um PC e dois telemóveis, conflito, reenvio idempotente, linha aprovada protegida, recusas, ida e volta do inventário inteiro, QR e inglês. Todos passam. `fix-verification.js` sem falhas. axe-core (WCAG 2.2 AA) sem violações novas nos ecrãs novos (a regra `label-content-name-mismatch` nos botões de unidade do detalhe já existia).

**Por validar em fábrica.** Leitura do QR por câmara a partir do ecrã do PC; folha de partilha com `.json`; abrir o ficheiro vindo do Teams, OneDrive ou e-mail; uma MB52 real grande.
