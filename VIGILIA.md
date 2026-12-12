# Chronicles · Vigília

Abra o Chronicles.exe desta pasta. Para voltar à v3.3.4, feche a Vigília e abra o executável original. A edição experimental guarda os dados em `%APPDATA%\Chronicles Vigilia` e usa as portas 31371 e 31372. Todos na mesa precisam da mesma edição. Os dados de uma edição não são sincronizados com a outra.

## Uma cena para experimentar

1. Entre como mestre, abra uma mesa e convide os jogadores. Pressione **Ctrl+K** ou clique em **Vigília**.
2. Busque **chuva** para ambientar o mapa. Se as regras de clima estiverem ligadas, o clima também afeta a partida.
3. Abra **Relógio de tensão** e escreva “A guarda chega ao portão”. Escolha quatro etapas. Avance ou recue manualmente pelos botões no mapa. Ao encher, você decide a consequência.
4. Em **Direção de cena**, apresente “O último sino”. Cada jogador pode trocar seu voto enquanto a votação estiver aberta. O botão **Mapa** recolhe a cena sem sair da votação.
5. Revele os votos e encerre a cena. Consulte o resultado na **Crônica**. Para uma cena só de narração, deixe as opções vazias.

## Durante a partida

- Em **Ctrl+K**, digite o nome de uma habilidade, condição, perícia, item ou missão ativa. Use as setas e Enter para abrir. Esc retorna.
- Digite uma fórmula como `2d6+3` para abrir a rolagem rápida.
- Fora do combate, use **Contemplar o mapa** para esconder os painéis. Esc restaura a interface.
- Pesquise na Crônica ou filtre os equipamentos na mochila da ficha.

Os rascunhos do diretor ficam no computador do mestre. Para jogar com material da versão principal, importe uma cópia da campanha na edição de teste.

## Imagem e trilha de cada cena

Em **Direção de cena**, escolha uma arte ou envie um PNG, JPG, WebP ou GIF. Prefira imagens horizontais com o assunto no centro. A imagem preenche a moldura e pode ter as bordas recortadas.

Escolha uma das três trilhas incluídas, uma música enviada à biblioteca ou **Importar** para usar um MP3, OGG, WAV ou M4A. O limite é 120 MB por arquivo. O botão de reprodução permite ouvir a prévia só no computador do mestre. Salve a cena para reutilizar a seleção.

Durante a apresentação, cada participante ouve a faixa em loop no seu volume local. Recolher a cena mantém a trilha. Encerrar a cena devolve o som à música da mesa, que continua avançando em segundo plano. Os arquivos enviados ficam no servidor da Vigília. Os rascunhos locais guardam referências a eles.

## Preparar a sessão

1. Salve cada destino em **Direção de cena**. Ao editar a cena de partida, abra **Bastidores** e indique um destino por escolha. Há também um destino para cenas sem votação. O título identifica a cena no acervo. Mudar o título e salvar cria outra entrada.
2. Escreva notas privadas. As notas e os destinos futuros ficam no computador do mestre. Guarde suas mudanças em **Atualizar cena**. Ao fechar a janela, o editor lembra o último rascunho neste computador.
3. Use **Marcar cena salva no mapa** e clique no centro da área desejada. Um lembrete aparece para o mestre quando há um herói visível com PV positivos nessa área. Use **Ctrl+K → Lembretes de cena** para mostrar as marcas, mover, retirar ou reativar. A distância é contada em casas, incluindo diagonais.
4. Durante a apresentação abra **Bastidores**. Revele os votos para escolher um caminho. A opção selecionada é uma decisão do mestre, mesmo em caso de empate. Confira o destino antes de usar **Avançar**. Uma cena encerrada sem revelar os votos fica no diário sem a contagem.

**Diário da jornada** em Ctrl+K reúne as últimas 100 cenas públicas, resultados, caminhos seguidos e missões ativas. Os marcadores de leitura são locais. A limpeza da Crônica de combate não apaga o diário.

## Na mesa

- **Pedir Teste** permite filtrar heróis online, usar a seleção do mapa, escolher destinatários pelos retratos ou repetir as quatro últimas configurações. A repetição preserva os destinatários atuais. Confira o número no botão antes de enviar.
- Use o alfinete na barra esquerda e clique no mapa. Escolha **Perigo**, **Investigar**, **Reagrupar** ou **Por aqui** com o mouse ou teclas de 1 a 4. Shift + clique mantém o sinal breve. Clique na seta de um sinal distante para centralizar sua própria câmera.
- As edições experimentais 1 e 2 usam a mesma pasta de dados entre si. Faça uma cópia da campanha antes de voltar à edição anterior. A versão principal usa outro perfil.

## Verificação local

Após os builds do cliente e do servidor, execute `node_modules\.bin\electron.cmd tests/vigilia.cjs` para simular o fluxo de cena, mapa, testes e diário com dados temporários. O teste com três clientes está em `tests/multiplayerCombat.cjs`.
