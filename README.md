<div align="center">
  <img src="build/icon.png" alt="" width="88" />
  <h1>Chronicles</h1>
  <p>Mesa virtual de RPG em português · v4.0.0 · Windows x64</p>
  <p><a href="https://github.com/despicciani/chronicles/releases">Downloads</a> · <a href="#primeira-sessão">Primeira sessão</a> · <a href="#estatísticas-da-campanha">Estatísticas</a> · <a href="#desenvolvimento">Desenvolvimento</a></p>
</div>

O Chronicles reúne mapa tático, fichas, dados e narração em uma mesa que o mestre hospeda no próprio computador. O sistema usa d20 e tem inspiração em D&D e Baldur’s Gate 3. Cada campanha tem seu próprio compêndio de regras, classes, itens e habilidades.

Na **v4.0.0**, as ferramentas da Vigília passam a fazer parte do aplicativo principal. O mestre pode dirigir cenas com imagens, música e votação. Os jogadores podem organizar pistas e planejar ações. Com o consentimento do grupo, todos podem guardar uma cópia da sessão e acompanhar a evolução dos personagens.

## Primeira sessão

Baixe o arquivo `Chronicles.exe` em [Releases](https://github.com/despicciani/chronicles/releases) e abra-o no Windows. O portátil dispensa instalação. Para jogar pelo aplicativo, usem todos o mesmo executável. A mesa bloqueia versões diferentes, e compilações com o mesmo número podem ter recursos distintos.

### Para o mestre

1. Escolha **Mestrar** e crie uma campanha ou abra uma já salva.
2. Na barra superior, abra **Convidar Jogadores / Link da Sala**.
3. Escolha a conexão adequada na tabela abaixo e envie o convite ao grupo.
4. Confira os pedidos de entrada e os personagens de cada jogador. Mantenha o Chronicles aberto durante a partida.

| Onde está o grupo | Como convidar |
| --- | --- |
| Na mesma rede local ou VPN | Em **Códigos Locais / VPN**, copie o código da rede que todos usam. |
| Em redes diferentes | Clique em **Gerar Link Público da Mesa**. Aguarde a ativação do túnel da Cloudflare e compartilhe o endereço apenas com o grupo. Use **Encerrar Link** ao terminar. |

### Para os jogadores

1. Escolha **Jogar**, cole o convite em **Link ou código da mesa** e clique em **Entrar na mesa**. Quem recebeu o link público também pode abri-lo no navegador.
2. Para retomar uma campanha, selecione o herói que já está na mesa. Para uma aventura nova, crie um personagem ou use o cofre de heróis.
3. Abra a ficha para revisar seus atributos e equipamentos. Usar uma arma sem proficiência impõe desvantagem no ataque. Confira o aviso no inventário antes de equipá-la.

## Durante a partida

| O que você quer fazer | Onde encontrar |
| --- | --- |
| Localizar uma ferramenta | Pressione **Ctrl+K** para abrir a busca da **Vigília**. Experimente procurar por *chuva*, *Minhas pistas* ou *Teatro de golpes*. |
| Preparar uma cena | Em **Direção de cena**, escolha a arte e a música. Acrescente opções para abrir uma votação ou deixe o campo vazio para narrar. |
| Pedir um teste ao grupo | No **Escudo do Mestre**, escolha os participantes e os testes. Cada jogador faz sua própria rolagem. |
| Explorar o mapa | Use iluminação, portas, passagens e terreno difícil. O mestre pode posicionar sons no mapa e revelar pistas durante a exploração. |
| Planejar um turno | Abra **Ações** com **A**, consulte custos e alcance e marque as opções que pretende usar. **Espaço** passa o turno. |
| Conferir o deslocamento | Arraste o token para ver o caminho e os inimigos que podem reagir. Solte para confirmar ou volte à origem para cancelar. |
| Revisar um combate | Expanda um acontecimento na **Crônica** para conferir salvaguardas, dano e concentração. O mestre pode corrigir dano ou cura e consultar o ajuste no histórico. |
| Adaptar as regras | No **Compêndio**, edite classes, proficiências, condições, itens e habilidades. Escolha ícones e cenas de ataque para as técnicas. |

Para experimentar a direção de cena, abra o **Relógio de tensão** e crie *A guarda chega ao portão* com quatro etapas. Apresente ao grupo as opções de distrair a patrulha, escalar o muro ou negociar. Revele os votos, peça os testes e avance o relógio conforme as consequências. O resultado fica na Crônica.

Mais exemplos no [guia da Vigília](VIGILIA.md).

## Estatísticas da campanha

A gravação começa desligada. Em **Configurações → Registro e análise → Sessão**, qualquer participante pode propor o registro. A coleta só começa quando todos aceitam. A entrada de outra pessoa pausa a gravação até o novo aceite. Qualquer participante pode encerrá-la.

Abra **Minhas cópias** como jogador ou **Arquivo da campanha** como mestre. Escolha um registro e clique em **Estatísticas**. Use **Comparar com** para confrontar duas sessões ou **Campanha inteira** para reunir os registros disponíveis.

| Painel | O que dá para comparar |
| --- | --- |
| **Personagens** | Dano causado e sofrido, cura, absorção, acertos, críticos, salvaguardas e saldos de XP e ouro. |
| **Evolução** | Vários personagens no mesmo gráfico. Selecione um indicador e percorra as sessões com o mouse ou as setas. |
| **Habilidades → Evolução das habilidades** | Dano total, média por uso e quantidade de usos por técnica e autor. Um ataque que erra entra na média. Uma magia de área conta uma vez, mesmo com vários alvos. |
| **Dados → Sorte por personagem** | Média do d20, resultados naturais de 1 e 20, frequência e quantidade de dados válidos. Bônus e dados descartados ficam de fora. |

Cada jogador recebe a perspectiva visível para ele. Valores ocultos, períodos desconectados e registros antigos sem identificação do herói podem explicar diferenças entre os painéis. Trechos de reconexão da mesma sessão aparecem juntos na visão da campanha.

O registro pode ser exportado em **JSONL** para análise ou preparação de dados para futuros modelos de IA. O caderno, os sussurros e as rolagens secretas ficam de fora. Textos de cenas e do chat público são opcionais e podem identificar participantes. Combinem o uso dos dados antes de compartilhar os arquivos.

Consulte o [guia de registro e análise](REGISTRO.md) para entender o formato, as permissões, as lacunas e a exclusão de cópias.

## Atualização e cópias de segurança

O executável é portátil. Os dados ficam no perfil de quem usa o aplicativo.

- **Antes de atualizar ou trocar de computador**, feche o Chronicles e guarde uma cópia da pasta `%APPDATA%\Chronicles`. No Windows, pressione **Win+R** e cole esse caminho. As campanhas do mestre ficam em `data\campaigns`.
- **Da v3.3.4 para a v4.0.0**, o aplicativo principal usa a mesma biblioteca. Para trazer uma mesa da edição experimental, abra **Mestrar → Trazer da Vigília**. O mestre cria uma cópia e preserva o original.
- **Anotações** são locais. No caderno, abra **Anotações antigas** para consultar outras sessões ou recuperar notas da Vigília. Exporte as suas antes de mudar de perfil.
- **No navegador**, guarde os registros que quiser manter antes de limpar os dados do site. Um novo endereço de túnel pode abrir outro armazenamento local.

Se uma mesa não aparecer, confira em qual computador e perfil o mestre a criou. Se o convite falhar, confirme a versão de todos e peça o link da sessão atual. Para investigar uma falha de abertura no Windows, consulte `%APPDATA%\Chronicles\chronicles-server.log`.

## Desenvolvimento

O cliente usa React, TypeScript e Vite. O servidor usa Express e Socket.IO. O Electron empacota o cliente, o servidor e o túnel para Windows x64. O arquivo de estatísticas do mestre usa SQLite por meio de `node:sqlite`.

Use Git, Node.js 24 ou 26 e npm. Para iniciar o servidor e o cliente em modo de desenvolvimento, execute os comandos abaixo.

```sh
git clone https://github.com/despicciani/chronicles.git
cd chronicles
npm ci
npm run dev
```

Abra `http://localhost:5173`. O Vite encaminha a API, os arquivos enviados e o Socket.IO para a porta `3001`. Por padrão, o servidor de desenvolvimento grava em `server/data`. Defina `CHRONICLES_DATA_DIR` para usar uma pasta de testes separada. Encerre o servidor de desenvolvimento antes de iniciar o aplicativo na mesma porta.

| Comando | Finalidade |
| --- | --- |
| `npm run typecheck` | Verificar os tipos do aplicativo e dos testes. |
| `npm test` | Executar os testes unitários e as verificações de interface em React e Electron. |
| `npm run build:server` | Gerar `dist-server/server.cjs`, usado pelos testes multiplayer. |
| `npx electron tests/multiplayerCombat.cjs --record-copy` | Testar o registro com mestre e jogadores, reconexão, visibilidade e estatísticas. Execute depois de gerar o servidor. |
| `npm run desktop` | Compilar o cliente e abrir o aplicativo no Electron. |
| `npm run build:exe` | Gerar o portátil do Windows em `release/Chronicles.exe`. |

### Organização do código

- [src/shared](src/shared/) contém regras de jogo, tipos e cálculos de estatísticas compartilhados.
- [src/context/campaign](src/context/campaign/) reúne contratos, assinaturas de estado e fluxos da mesa. Use `useCampaignFields` para assinar apenas os campos necessários em cada componente.
- [src/components](src/components/) contém a interface, as camadas do mapa e os painéis de análise.
- [src/services](src/services/) concentra integrações do cliente, incluindo cofre e cópias locais.
- [server](server/) gerencia conexões, campanhas, resolução de ações e persistência dos registros.
- [electron](electron/) cuida da janela, do servidor local e da recuperação de bibliotecas anteriores.
- [tests](tests/) reúne cenários de regras, interface, persistência e multiplayer.
