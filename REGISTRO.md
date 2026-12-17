# Registro e análise · Chronicles v4.0.0

## Na mesa

1. Todos devem usar a compilação que contém **Registro e análise**. Edições anteriores com o mesmo número podem entrar na sala, mas não têm o botão de aceite.
2. O mestre ou qualquer jogador abre **Configurações → Registro e análise → Sessão**. O registro vem desligado. Texto de cenas e texto do chat público são opcionais e começam desmarcados.
3. Selecione **Aceitar e solicitar ao grupo**. Confira as opções com o grupo. Todo participante presente precisa aceitar. Recusar cancela o pedido para todos. Fechar a janela deixa a decisão pendente.
4. Um indicador no mapa abre o painel novamente. O contador de eventos é o do arquivo do mestre. Um jogador novo pausa o registro enquanto decide. Entrar depois não dá acesso aos eventos anteriores. Cada retomada começa com o estado atual.
5. Qualquer participante pode encerrar. Para garantir o último registro, use **Encerrar registro** e aguarde a confirmação antes de fechar o jogo. Se a conexão de um jogador cair, o trecho local fica marcado como interrompido. Ao reconectar, ele precisa aceitar de novo. A saída do mestre encerra a gravação.

## Estatísticas da sessão

Em **Minhas cópias** ou **Arquivo da campanha**, escolha **Estatísticas** no registro. Atualize para ler eventos novos. **Comparar com** mostra a diferença entre a sessão aberta e a referência. A comparação individual usa os códigos da mesma campanha. Cada trecho de reconexão permanece separado.

- **Personagens** mostra ataques, PV, salvaguardas e saldo de XP e ouro. Clique nos títulos para ordenar. O total inclui fontes sem autor identificado, como armadilhas.
- **Habilidades** separa os usos por autor. Um duelo resolvido ou uma magia com salvaguardas resolvidas conta uma vez. Efeitos sem vínculo com o ataque entram apenas nos totais e na ficha do alvo, quando disponível.
- **Dados** mostra as faces naturais informadas nas rolagens públicas. O total de rolagens pode incluir outros dados.
- Nomes dos heróis e das técnicas ficam em um índice local separado do JSONL e são apagados junto com o registro. Em arquivos antigos, o mestre pode ver os nomes atuais quando os códigos coincidem. Nas cópias sem nomes aparecem códigos. Informações ocultas e trechos ausentes podem explicar diferenças entre painéis.

### Campanha inteira

Em **Estatísticas**, escolha **Campanha inteira**. As abas mostram os totais das sessões gravadas. Em **Evolução**, escolha o herói e o indicador principal. Cada ponto representa uma sessão. O saldo de XP e ouro soma as variações observadas nos trechos gravados. Sessões sem a ficha aparecem como lacunas.

Em **Campanha inteira → Habilidades → Evolução das habilidades**, marque as técnicas para sobrepor os gráficos por sessão. A busca e o filtro de autor preservam as seleções. O acumulado divide o dano total pelos usos totais. Uma sessão completa com ficha do autor e sem uso registrado mostra zero em dano e usos, sem média.

Em **Campanha inteira → Dados → Sorte por personagem**, compare a média dos d20, as faces 20 e 1 e o tamanho da amostra. Cada d20 mantido na bandeja conta uma vez. A média acumulada considera os dados individuais, sem bônus. Eventos de duelo ou salvaguarda não duplicam os recibos das rolagens. Rolagens antigas sem vínculo explícito com um herói ficam apenas na distribuição geral.

As cópias do jogador reúnem trechos da mesma gravação após reconexão. As novas gravações usam um código de campanha. Cópias anteriores dependem da correspondência dos códigos de mapa ou heróis do primeiro estado salvo. Cópias sem vínculo ficam disponíveis separadamente.

## Onde ficam as cópias

- **Jogador** · O jogo recebe os eventos automaticamente e os grava no armazenamento local do aplicativo, em IndexedDB. Abra **Minhas cópias** no menu inicial ou em **Configurações → Registro e análise**. Use **Baixar JSONL** para guardar um arquivo independente. Os trechos podem ser apagados individualmente. Exporte antes de trocar de máquina, perfil ou limpar dados locais.
- **Mestre** · Abra **Arquivo da campanha** na mesma mesa, encerre o registro e use **Exportar JSONL** ou **Exportar tudo**. O painel apresenta o caminho do arquivo no computador do mestre. No aplicativo para Windows o banco fica em `%APPDATA%\Chronicles\data\datasets\<código da campanha>\dataset.sqlite`. A gravação do banco e a exportação rodam em um processo de trabalho separado da lógica da mesa.
- **Exclusão** · Cada pessoa controla sua cópia. Parar a gravação preserva o que já foi coletado. Excluir uma sessão no banco do mestre não apaga os arquivos exportados nem as cópias dos participantes. Não há envio automático a serviços de IA.

## Conteúdo e privacidade

O arquivo do mestre contém os valores táticos do servidor, inclusive tokens ocultos, terreno, visibilidade por jogador, turnos, fichas em jogo, inventário, efeitos, dados, resultados, alterações de PV, testes e intervenções do grupo. Ele permite estudar o estado real de um encontro. Guarde-o com o mestre enquanto houver segredos de campanha.

Cada jogador recebe uma perspectiva própria, com tokens que pode enxergar, posições, marcadores acessíveis, mecânicas dos heróis participantes visíveis, ações, resultados autorizados e eventos públicos. A pasta de campanhas e o arquivo SQLite do mestre não são enviados aos jogadores. Os arquivos têm cobertura diferente.

Os identificadores de campanha usados nos eventos são substituídos por códigos derivados de uma chave local. A mesma entidade pode ser relacionada entre sessões do mesmo banco. Os registros são pseudonimizados. Textos públicos opcionais e padrões de jogo podem identificar pessoas. O filtro de texto remove alguns endereços, links e e-mails, mas não garante anonimização. Revise os arquivos antes de compartilhar ou treinar modelos.

O coletor não copia o salvamento, o caderno pessoal, as anotações do mestre, sussurros, arquivos de mídia ou o conteúdo de rolagens secretas. As consequências mecânicas de ações secretas podem aparecer no estado do mestre e os efeitos públicos podem aparecer para jogadores.

## Como ler o JSONL

Cada linha é um objeto JSON em UTF-8. A versão inicial do formato usa `schema = 1`.

| Campo | Uso |
| --- | --- |
| `session` | Identifica a gravação coletiva e relaciona as perspectivas. |
| `stream` | Identifica o trecho local de um jogador. Muda na reconexão. |
| `scope` | Valor `player` na cópia individual. Ausente no arquivo do mestre. |
| `seq` | Ordem dentro daquele arquivo ou trecho, começando em 1. |
| `at` | Instante do servidor em milissegundos desde a época Unix. |
| `version` | Versão do Chronicles. |
| `kind` e `data` | Tipo de registro e campos específicos. |

### Reconstrução do estado

- `start`, `pause`, `resume` e `end` delimitam a coleta. Não invente decisões para intervalos sem dados.
- `snapshot` substitui o estado inteiro daquela perspectiva. `delta` substitui cada chave de primeiro nível presente no objeto. Um valor nulo remove a chave. Trate listas como substituições completas.
- Na cópia de jogador, `view` contém sua visão do mapa. As chaves `hero/…` descrevem fichas e `actor/…` vinculam tokens a heróis e recursos de turno. No arquivo do mestre, procure `map/…`, `view/…` e `hero/…`.
- `duel` acompanha as etapas do ataque. `duel.close` encerra o confronto. Um mesmo duelo gera várias linhas. `roll` contém resultados de dados. `save` contém alvos de salvaguarda. `outcome` corresponde ao histórico, incluindo revisões. Campos ausentes não significam zero.
- Em `outcome`, o valor de PV varia com sinal. A cópia do jogador usa `hpChange`. A do mestre usa `impact.hpChange`. Há valores separados para a proteção temporária. Dano bruto, rolagem e perda real são métricas diferentes.
- O campo `affordable` indica se há recursos, usos e cargas. Alcance, linha de visão, bloqueios, turno e disponibilidade do alvo ainda podem impedir uma habilidade. A lista não garante que todas as ações seriam legais naquela posição.

### Antes de usar em IA

1. Valide a sequência de cada trecho e procure lacunas. Na ausência de um estado inicial, aguarde o próximo `snapshot`.
2. Use uma única perspectiva para contar acontecimentos. Para analisar o grupo inteiro, prefira o arquivo do mestre. Para estudar um jogador, use o trecho dele. Juntar todos os arquivos diretamente multiplica os mesmos ataques pelo número de observadores.
3. Relacione os duelos por `session` e `data.id`. Relacione o resultado pelo campo `data.event` quando presente. Uma atualização do mesmo identificador de resultado substitui a revisão anterior. Uma linha com `correction` registra um ajuste e não é um segundo ataque.
4. Para prever decisões, use apenas o estado observado antes da escolha. Separe resultados futuros e informações ocultas. Divida treino e avaliação por sessão ou encontro para evitar que uma perspectiva do mesmo golpe apareça nos dois conjuntos.
5. O arquivo descreve acontecimentos, não intenções. Um duelo aberto pode ser cancelado, um turno pode ser revisto e uma habilidade pode mudar. O histórico não é uma reprodução completa de todos os cliques nem um modelo treinado.
