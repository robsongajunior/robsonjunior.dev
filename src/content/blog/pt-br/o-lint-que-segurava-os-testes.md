---
title: 'O lint que segurava os testes: esperas no CI'
meta_robots: 'index, follow'
meta_description: 'Os testes esperavam o lint por até 6 min e o último job instalava 153 MB à toa. Como reorganizei o caminho crítico do GitHub Actions sem mexer em nenhum teste.'
categories: ['ci', 'github-actions', 'performance', 'devex']

date: 'Dec 07 2026'
dateUpdate: ''

heroImage: '/static/uploads/blog/pt-br/o-lint-que-segurava-os-testes/cover.webp'
heroAltImage: 'Gráfico de linha do tempo do CI em preto e branco: a barra do checks é longa e os jobs de teste têm um trecho listrado, parados em Wait for the checks, antes de rodar'
---

Dez jobs de teste do CI do Azion Console Kit ficavam parados por até 6 minutos, esperando um lint terminar. Nenhum teste estava lento: o problema era **o que esperava o quê**.

O Azion Console Kit é o código por trás do [console web da Azion](https://console.azion.com/), mantido em um repositório privado: uma SPA em Vue 3 com alguns milhares de suítes de teste. Todo pull request passa por um workflow chamado `Pre-merge`. Ele começa com o `release-scope`, um job rápido que olha o que o PR mudou e decide quais suítes rodar (se não consegue decidir, cai para a suíte completa). Depois vêm lint, build e três baterias de teste divididas em shards: unitários (3 shards), de browser (4 shards) e blackbox com Playwright (3 shards). Os jobs rodam num pool próprio de runners; só o job de cancelamento, que aparece mais abaixo, roda em runner hospedado pelo GitHub.

Um run verde levava uma mediana de 9,4 minutos. Mas, do último push até o PR ficar verde, a mediana era de 17,9 minutos, porque 26 dos 37 PRs que analisei precisaram de pelo menos uma re-execução. A cada novo push, a espera pelo lint se repetia.

O resultado, já com as ressalvas: a mediana de um run verde caiu de 9,4 para 5,9 minutos. Eu só consigo atribuir cerca de 1 minuto disso a esta mudança, o gate sem install. A espera de até 6 minutos pesa nos runs lentos, e é onde o efeito aparece.

Este post conta o que mudou em um único PR nesse workflow (o #4336, no repositório privado, por isso sem link). Nenhum teste foi apagado, pulado ou acelerado.

## O ponto de partida: olhar o caminho crítico, não o job mais lento

A primeira reação quando um CI demora é olhar o job mais lento e tentar deixá-lo mais rápido. Mas o tempo total de um workflow não é a soma dos jobs, nem o job mais lento. É o **caminho crítico**: a maior cadeia de dependências do início ao fim.

Peguei os timings de seis runs recentes, job a job e step a step, e montei a linha do tempo de cada um. Um padrão apareceu logo no run mais lento, que é o que os diagramas a seguir representam:

- o job `checks` (Prettier, ESLint, lint de arquitetura e afins) levou **437 s**, por causa de uma instalação de dependências sem cache, direto no runner (uns 200 s), e de lint sem cache;
- enquanto isso, os **dez jobs de teste já tinham instalado tudo e estavam parados**, num step chamado `Wait for the checks`, de **300 a 370 s**;
- no fim, o `pre-merge-gate`, que só confere o resultado dos outros jobs, levava mais **57 a 74 s** instalando dependências que nunca usava.

## Como era

```mermaid
flowchart LR
    RS[release-scope] --> C[checks<br/>lint, prettier, arquitetura<br/>+ relatório de conformidade]
    RS --> B[build-integrity]
    RS --> U[unit-tests ×3]
    RS --> BR[browser-tests ×4]
    RS --> BB[blackbox ×3]

    C -. "Wait for the checks<br/>(polling)" .-> U
    C -. "Wait for the checks" .-> BR
    C -. "Wait for the checks" .-> BB

    U --> G
    BR --> G
    BB --> G
    C --> G
    B --> G
    G[pre-merge-gate<br/>install-deps completo<br/>153 MB de node_modules]

    style C fill:#3d2a0c,stroke:#e0a040
    style G fill:#3d2a0c,stroke:#e0a040
```

As setas pontilhadas são o detalhe que importa. No YAML, os jobs de teste dependiam só de `release-scope`, então o GitHub os iniciava cedo. Mas o primeiro step de cada um era um script que fazia polling na API de jobs e só seguia quando `checks` terminasse **com sucesso**. Na prática, o lint estava no caminho crítico de todos os testes.

A ideia fazia sentido: se o lint falhou, não vale gastar runner rodando dez shards de teste. O custo é que, quando o lint demorava, tudo demorava junto.

A linha do tempo abaixo é um esquema (blocos de teste e do gate arredondados) e fecha em cerca de 812 s, uns 13,5 minutos:

```mermaid
gantt
    title Run mais lento, antes (esquema: ~812 s)
    dateFormat X
    axisFormat %M:%S
    section checks
    install frio + lint sem cache (407 s)   :crit, c1, 0, 407
    relatório de conformidade (30 s)        :c2, after c1, 30s
    section testes (10 jobs)
    install                                 :t0, 0, 70
    parados esperando checks                :crit, t1, after t0, 367s
    testes                                  :t2, after t1, 300s
    section gate
    install-deps (~65 s)                    :crit, g1, after t2, 65s
    resumo                                  :g2, after g1, 10s
```

## O que mudou

### 1. Os testes param de esperar o lint

O step `Wait for the checks` saiu dos três jobs de teste. Os shards começam a rodar assim que terminam de instalar.

O `pre-merge-gate` continua exigindo `checks`, então um lint quebrado **continua bloqueando o merge**. O que muda é só quando os testes começam.

Isso tira a espera do caminho crítico. O `checks` passa a rodar em paralelo com os testes. Em um run normal, o lint é mais curto que os testes e deixa de ditar o tempo total. Neste run lento, com instalação fria, ele ainda termina por último (407 s contra uns 370 s dos testes), mas o tempo deixa de somar. No esquema, o run cai de ~812 s para ~427 s, uns 6 minutos a menos, contando os ~30 s do relatório que saem de `checks` (veja os extras).

### 2. Um job só para cancelar quando o lint falha

Sem a espera, um lint quebrado deixaria os dez shards rodando até o fim, 3 a 5 minutos cada, num pool de runners compartilhado, para chegar a um resultado já decidido: o gate reprova de qualquer jeito.

A primeira versão resolvia isso com um step no final de `checks` que cancelava o run. Funcionava, mas dava `actions: write` ao job inteiro, e `checks` executa código do PR: a action local de instalação e os scripts do `package.json`. Qualquer um deles poderia usar esse token para disparar outro workflow, como um deploy, ou cancelar e reexecutar outros runs.

A versão final virou um job próprio:

```mermaid
flowchart LR
    C[checks<br/>contents: read<br/>roda código do PR] -->|result == failure<br/>e pull_request| X[cancel-on-failed-checks<br/>actions: write<br/>sem checkout<br/>runner hospedado pelo GitHub]
    X -->|POST /cancel| R((run inteiro<br/>cancelado))
```

- é o **único** job com `actions: write`;
- **não faz checkout**, então nenhum código do PR roda com esse token;
- roda num runner hospedado pelo GitHub, fora do pool compartilhado onde os outros jobs executam código de PR. É uma camada a mais: o isolamento principal vem de ser outro job, sem checkout;
- só dispara em `pull_request`. Em `main`, o run nunca é cancelado e todas as suítes sempre reportam.

O modelo de ameaça aqui é código que roda dentro do job: uma dependência comprometida, um script de ciclo de vida, um erro meu. Não é um autor de PR com acesso de escrita, que poderia editar o próprio workflow; contra isso, a proteção é a revisão de mudanças em `.github/workflows/`, não o runner. Pelo mesmo motivo o gatilho é `pull_request` e não `pull_request_target`. Em PR de fork ou do Dependabot o token é somente leitura, então o cancelamento não funciona e o run segue até o fim.

Um detalhe me pegou aqui. A primeira condição foi `if: failure()`. Só que, no nível do job, `failure()` considera **as dependências das dependências**. Quando `release-scope` falhava (o que deveria só cair para a suíte completa), o job cancelava o run com o `checks` verde. A condição certa compara o resultado direto:

```yaml
if: ${{ !cancelled() && needs.checks.result == 'failure' && github.event_name == 'pull_request' }}
```

Para provar que funcionava, subi um commit temporário com um erro de lint de propósito. Nos dois runs, o `cancel-on-failed-checks` cancelou todas as suítes uns 80 s depois de elas começarem. Depois tirei o commit.

O cancelamento tem limites. Ele só economiza se o lint falhar antes de os testes terminarem: num run com lint lento, como o do esquema, os testes acabariam antes de o cancelamento chegar e a economia seria zero. E, como o gatilho é o resultado `failure` do `checks`, uma falha transitória dele, como um timeout, também cancela os dez shards.

### 3. O gate deixa de instalar o que não usa

O `pre-merge-gate` é o último job do run e só executa `scripts/ci/gate-summary.mjs`, que importa apenas módulos nativos do Node. Mesmo assim ele rodava o `install-deps` completo: `apt-get` para a `libatomic`, Node 26 e a restauração de 153 MB de `node_modules`. Eram 57 a 74 s **no fim do run, onde nada se sobrepõe a ele**. Cada segundo ali ia direto para o tempo total.

Agora ele só configura o Node 24, que sobe direto no runner sem precisar da `libatomic`, e não instala dependência nenhuma.

## Como ficou

```mermaid
flowchart LR
    RS[release-scope] --> C[checks<br/>lint, prettier,<br/>arquitetura dos arquivos alterados]
    RS --> B[build-integrity]
    RS --> U[unit-tests ×3]
    RS --> BR[browser-tests ×4]
    RS --> BB[blackbox ×3]

    C -->|falhou em PR| X[cancel-on-failed-checks]
    X -. cancela .-> U
    X -. cancela .-> BR
    X -. cancela .-> BB

    C --> G
    B --> G
    U --> G
    BR --> G
    BB --> G
    G[pre-merge-gate<br/>só Node 24, sem deps]

    style G fill:#12301a,stroke:#4caf62
    style X fill:#14283f,stroke:#5b9bd5
```

```mermaid
gantt
    title Run mais lento, depois (esquema: ~427 s)
    dateFormat X
    axisFormat %M:%S
    section checks
    install frio + lint (407 s)                   :crit, c1, 0, 407
    section testes (10 jobs)
    install                                       :t0, 0, 70
    testes                                        :t2, after t0, 300s
    section gate
    setup do Node                                 :crit, g1, after c1, 10s
    resumo                                        :g2, after g1, 10s
```

O lint lento ainda existe e, neste run, ainda termina por último. A diferença é que agora corre em paralelo com os testes em vez de segurá-los, e o gate fecha o run logo depois dele.

## Extras menores

Duas mudanças que não mexem no argumento principal, mas valem o registro.

### O relatório de conformidade roda só em `main`

Dentro de `checks`, um relatório lintava o `src/` inteiro para dar uma nota de arquitetura a cada módulo: 22 a 33 s. Ele nunca bloqueava, e num PR repetia a nota de `main`, porque ela só muda quando alguém corrige ou cria uma violação de nível warning.

Agora roda a cada push em `main`, onde a nota é acompanhada, e continua disponível localmente com `yarn architecture:report`. O lint de arquitetura que **bloqueia**, sobre os arquivos alterados, continua rodando em todo PR.

O custo é que a nota de arquitetura de um PR só aparece depois do merge. No run lento do esquema, em que o `checks` termina por último, esses ~30 s saem direto do caminho crítico. Em um run normal, em que o lint é mais curto que os testes, a mudança só libera o runner mais cedo.

### O script de espera fica mais robusto

O script `wait-for-jobs.mjs` ainda é usado pelo job que junta a cobertura dos shards. A revisão do PR achou dois problemas nele:

- o `fetch` não tinha timeout. Uma resposta travada da API do GitHub segurava a requisição pelo padrão do Node, uns cinco minutos, e podia empurrar a espera para além do timeout do job. Agora cada requisição aborta em 30 s, ou no prazo final se ele vier antes, e o abort passa pelo retry que já existia;
- o retry cobria a requisição só até os headers. Se a conexão caísse no meio do body, o parse do JSON falhava fora do bloco de retry e o job quebrava **com todos os shards verdes**. Agora o body é lido dentro do mesmo bloco.

Testei os dois casos contra a API real e contra dois servidores locais com defeito: um que trava e outro que derruba a conexão depois dos headers.

## Resultados

Medi antes e depois com os runs reais: 37 PRs antes da mudança, e 6 PRs (14 execuções) depois.

### Por execução

|                                      | Antes (37 PRs) | Depois (6 PRs, 14 execuções) |
| ------------------------------------ | -------------- | ---------------------------- |
| Run completo verde (mediana)         | **9,4 min**    | **5,9 min**                  |
| Re-execução só dos jobs que falharam | 6,3 min        | 4,8 min                      |

São uns 3,5 min a menos por execução na mediana. Dessa diferença, eu atribuo à mudança cerca de 1 min: o gate sem install, que sozinho custava de 57 a 74 s. Os outros ~2,5 min eu não consigo atribuir a ela. Nenhum teste foi alterado, e o mesmo shard varia de 2 a 2,5× de duração entre runs, então parte do ganho pode ser variação do pool de runners. O efeito da espera pesa mais na cauda: nos runs lentos, é a espera de até 6 min do esquema. Os runs novos são de 3 e 4 de dezembro, e o padrão se repete nos dois dias.

### Por PR (do último push até ficar verde)

A tabela mostra 4 dos 6 PRs medidos, com os números do repositório privado.

| PR    | Pushes | Re-execuções | Último push até verde |
| ----- | ------ | ------------ | --------------------- |
| #4344 | 1      | 0            | 5,5 min               |
| #4345 | 1      | 0            | 6,0 min               |
| #4343 | 3      | 1            | 7,6 min               |
| #4347 | 2      | 1            | 16,2 min              |

Nos 37 PRs de antes, essa mesma medida tinha mediana de **17,9 min**, e 26 deles precisaram de pelo menos uma re-execução.

A amostra de depois ainda é pequena, e vou atualizar estes números quando tiver mais algumas semanas de runs.

## O que ficou de fora

Dá para ir mais longe, mas não dentro do workflow. Nos runs analisados, a maior parte do tempo que sobra vem da infraestrutura dos runners:

- **contenção de CPU** nos nodes: load de 83 em 16 cores, com o mesmo shard variando de 2 a 2,5× de duração entre runs;
- a imagem do Playwright baixada de novo por cada pod;
- fila de espera por runner.

Isso pede mudanças no setup do pool de runners, e fica para outro post.

## Lições

1. **Meça o caminho crítico, não o job mais lento.** Os 6 minutos de espera dos runs lentos não estavam em nenhum teste: estavam num step que nem parecia trabalho.
2. **Desconfie do último job.** Tudo que roda no fim, sem nada em paralelo, soma integralmente ao tempo total. Instalar 153 MB para rodar um script sem dependências era o desperdício mais barato de cortar.
3. **Esperar é diferente de bloquear.** O gate já garantia que lint quebrado não entra. A espera existia para economizar runner quando o lint falha. Dá para economizar o mesmo cancelando o run quando o lint falha, sem atrasar os testes quando ele passa.
4. **Permissão de escrita vai para um job isolado.** Um token com `actions: write` não deve conviver com código do PR. Job próprio, sem checkout, em runner separado.
5. **`failure()` no nível do job é transitivo.** Se você quer reagir ao resultado de um job específico, compare `needs.<job>.result`.

## Para levar ao seu CI

Se o seu CI tem um step de espera, abra a linha do tempo dos jobs de um run lento e procure o trecho parado. Depois olhe o último job: se ele instala o que não usa, esse tempo vai direto para o total. Se você achar algo parecido, [me conta](/pt-br/contato/).
