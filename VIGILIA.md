# Chronicles · Vigília

Abra o Chronicles.exe desta pasta. Para voltar à v3.3.4, feche a Vigília e abra o executável original. A edição experimental guarda os dados em `%APPDATA%\Chronicles Vigilia` e usa as portas 31371 e 31372. Todos na mesa precisam da mesma edição. Os dados de uma edição não são sincronizados com a outra.

## Primeiros cinco minutos

| Para experimentar | Onde abrir | O que observar |
| --- | --- | --- |
| Animações sem gastar recursos | Ctrl+K → Teatro de golpes | Compare arco, tiro e magia. Arraste a barra para rever o impacto. |
| Conversa no mapa | Menu do token → Falar e reagir | Envie duas frases seguidas e um alerta. O número ao lado do nome mostra a fila. |
| Planejamento do jogador | A → bandeira de uma ação | Marque uma segunda opção e compare o custo total. |
| Investigação | Ctrl+K → Minhas pistas | Guarde uma pista recebida, vincule a uma missão e anote uma hipótese. |
| Continuação de campanha | Ctrl+K → Na última sessão | Depois de encerrar cenas, monte uma recapitulação para os jogadores. |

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
- As edições experimentais 1 a 29 usam a mesma pasta de dados entre si. Faça uma cópia da campanha antes de voltar à edição anterior. A versão principal usa outro perfil.

## Vigília 192 · Condições de fim de turno

O servidor encerra a condição junto com a confirmação do teste. Se a conexão cair antes de o resultado chegar, a condição continua ativa e o mestre pode retomar a rolagem. Se cair depois, o histórico e a ficha recuperam o resultado confirmado.

O teste acompanha a aplicação original da condição. Uma magia nova com outro contador substitui o teste antigo e libera o próximo da fila. O contador é removido no combate do mapa correto, inclusive quando a iniciativa está pausada. Resistência Lendária também confere se o chefe continua sendo o alvo original.

## Vigília 191 · Salvaguardas durante uma desconexão

A mesa resolve o teste de área ou armadilha, o dano e as condições a partir do mesmo resultado. Se a conexão cair antes de o resultado chegar ao servidor, o alvo continua pendente com os mesmos PV. O mestre pode retomar o teste. Se o resultado já chegou, a reconexão recupera o dado e os PV correspondentes.

Uma falha com Inspiração aguarda a decisão. Os resultados de outros alvos continuam na fila e a Crônica registra cada impacto uma vez.

## Vigília 190 · Quedas simultâneas

Trocar ou remover uma miniatura fecha os dados da queda antiga e libera a próxima da fila. O servidor resolve a rolagem e o dano juntos. A mesa mantém o resultado se a conexão cair depois que o pedido chegar ao mestre. Dois cliques na mesma queda geram uma única rolagem.

A regra de Voo continua igual. A expiração natural permite um pouso seguro. Se o herói perder a concentração por dano em pleno ar, a mesa usa a altura original para calcular a queda.

## Vigília 189 · Troca de concentração

Quando uma magia termina ou é substituída, os testes de concentração pendentes daquela magia saem da fila. Um resultado atrasado não derruba a próxima magia. O servidor confirma o resultado, a remoção dos efeitos e o registro na Crônica juntos.

A falha que ainda permite Inspiração mantém a magia até a decisão. Se o herói perder Voo por dano enquanto estiver no ar, a mesa continua pedindo o dano da queda.

## Vigília 188 · Alvos de salvaguardas

Se o mestre remover ou substituir uma miniatura que aguarda uma salvaguarda de área ou armadilha, o dado pendente fecha. A nova miniatura não herda o dano. Quem já rolou mantém o resultado e os demais continuam o teste. Mover a miniatura no mesmo mapa preserva a salvaguarda.

Quando o último alvo pendente sai, a fila libera o próximo teste. A Crônica acompanha os alvos restantes.

## Vigília 187 · Confirmar o impacto

Durante o giro dos dados de dano e depois que eles param, os PV e a Crônica continuam intactos. O mestre ou quem controla o atacante confirma em **Aplicar dano** ou **Aplicar cura**. A Crônica registra o efeito real, incluindo resistências e PV temporários.

Se o jogador reconectar, os dados continuam os mesmos enquanto a mesa estiver aberta. Dois cliques simultâneos aplicam um único resultado. Trocar a miniatura antes do clique cancela o impacto.

## Vigília 186 · Participantes do duelo

O ataque acompanha o mapa e as miniaturas originais. Se o atacante ou o alvo for removido ou substituído antes do dano, o duelo é interrompido. Antes da rolagem isso preserva ação e mana. Depois da rolagem, o custo já pago continua gasto. Uma Contramágica pendente é encerrada sem consumir a reação de quem ainda não respondeu. O painel do duelo consulta os PV no mapa de origem.

## Vigília 185 · Aplicação de dano e histórico de combate

A Crônica só permite aplicar um resultado de dano ou cura que ainda esteja disponível e pertença ao alvo original. Um ataque que errou não oferece aplicação de dano. Se a ficha foi atualizada ao mesmo tempo, o servidor mantém a ordem das rolagens e das mensagens, inclusive as secretas. Limpar o registro preserva acontecimentos que ainda não tinham chegado ao mestre.

## Vigília 184 · Rolagens e efeitos durante a troca de mesa

Ao encerrar a sala ou carregar outra campanha, o jogo cancela impactos, animações de crítico e ações de combate agendadas na mesa anterior. O servidor ignora rolagens enviadas pelo menu, de outra campanha ou com um identificador já presente no histórico. As verificações de queda distinguem tokens de mapas diferentes mesmo quando as miniaturas têm o mesmo identificador.

## Vigília 183 · Convites e troca de mestre

A lista mostra mesas abertas e distingue sessões diferentes da mesma campanha. Ao reabrir a sala, atualize a lista antes de entrar. O painel **Convidar** aceita o código RUNA ou link do mestre e verifica a versão e a sessão antes de sair da mesa atual. Ao trocar como mestre, você entra na outra mesa como jogador.

As perguntas e avisos aparecem em ordem. Sair da mesa cancela as perguntas pendentes.

## Vigília 182 · Confirmação da sessão

Depois de aceitar o convite, o jogo aguarda a identificação pela mesa antes de liberar os comandos. Enquanto aparecer **Entrando na mesa**, use **Cancelar entrada** para voltar ao menu se a conexão parar. Se o mestre encerrar e reabrir a sessão durante a entrada, use o convite atual para entrar novamente. Uma interrupção dentro da mesma sessão mantém a reconexão automática.

## Vigília 181 · Trocar de mesa sem ficar preso no convite anterior

O menu abre localmente mesmo se o último endereço do mestre estiver fora do ar. Em **Jogar**, use o convite atual. Durante a conexão você pode clicar em **Cancelar**, voltar ou escolher outra mesa. A verificação do convite e a leitura inicial da campanha têm um limite conjunto de 20 segundos. Voltar ao menu encerra a conexão remota e preserva o vínculo do jogador com a ficha.

## Vigília 180 · Voltar com o mesmo herói

Com o mesmo perfil, a ficha já vinculada abre ao entrar. Se o perfil mudou, escolha a ficha na lista da mesa. Para uma reserva com o mesmo nome de jogador, use **Retomar com o mestre**. Para outro nome, use **Pedir transferência**. O mestre confirma a troca e o jogo mantém a ficha da mesa, com o mesmo progresso. Não é preciso baixar ou reenviar um JSON. Uma janela no menu não ocupa o herói. Um jogador que ainda está na mesa mantém o controle.

A escolha aguarda a conexão. A aprovação de uma nova ficha libera a anterior. Fichas antigas com o mesmo vínculo ao cofre continuam aparecendo separadamente na lista da campanha.

**Importar cópia (JSON)** preserva a mesa salva quando o identificador coincide e separa as fichas no cofre. **Abrir campanha inicial** cria uma mesa independente. A troca só é anunciada depois de salvar o destino. Se a gravação falhar, a mesa e os pedidos em andamento continuam abertos. A exclusão da campanha ativa prepara a substituta antes de remover o arquivo atual.

## Vigília 179 · Cofre de Heróis

Se a campanha for gravada e a cópia de uma ficha falhar, o mestre vê **Cofre de Heróis pendente**. As outras fichas continuam sendo atualizadas. Mantenha a mesa aberta, verifique o espaço livre ou o arquivo bloqueado e use **Tentar salvar**. A nova tentativa usa a última versão da ficha. O fechamento normal aguarda a confirmação.

Salvar manualmente exige confirmação do destino. Se apenas uma das cópias for salva, o aviso informa qual. Uma exclusão rejeitada mantém a ficha visível. Ao excluir uma cópia do cofre, ela permanece fora da lista nos próximos salvamentos, inclusive após reiniciar. Salvar explicitamente volta a vincular o herói. A exclusão local não remove a ficha da campanha.

Ao jogar em outra mesa, o catálogo do mestre fica separado do cache local. A lista enviada pela rede contém apenas as fichas da campanha ativa.

## Vigília 178 · Abertura do jogo

Se a carga dos dados demorar mais de um minuto, a Vigília oferece continuar esperando no mesmo processo ou cancelar. A abertura distingue falha nos dados, porta ocupada e mesa anterior ainda em uso. A verificação rejeita respostas inválidas e confere a versão e a instância do servidor iniciado.

A troca automática de servidor exige uma Vigília reconhecida e ociosa. Se o servidor parar durante a sessão, o fechamento avisa que a gravação não foi confirmada e permite voltar à janela para consultar o que ainda está na tela.

## Vigília 177 · Encerramento da mesa e pedidos

A saída de uma das janelas do mestre mantém a sessão nas demais. Se a última janela perder a conexão, o mestre tem 20 segundos para voltar ao ataque aberto. Durante esse intervalo, os pedidos de entrada aguardam aprovação. Voltar ao menu de propósito encerra a sala quando o último mestre sai.

Ao encerrar, a mesa limpa os pedidos e as decisões temporárias, preservando o combate já registrado. Um ataque que ainda aguardava a primeira rolagem não consome a ação. Ao voltar a uma sessão ainda aberta, o jogador recupera as decisões pendentes.

O mestre vê os pedidos da mesa e cada jogador vê os próprios. Transferir ou remover um jogador cancela seus pedidos anteriores. Aprovar uma solicitação personalizada não restaura os vitais. Os pedidos de cura e descanso continuam vinculados à ficha que os solicitou.

## Vigília 176 · Correspondência na volta à mesa

Depois do primeiro acesso de cada herói nesta versão, a Vigília compara as quantidades de cartas da mochila ao voltar. Novas cartas e cópias extras geram avisos. Os avisos pendentes sobrevivem ao fechamento do jogo. Ler uma carta retira seu aviso, e guardar os avisos mantém as cartas disponíveis em Ctrl+K → Cartas.

O registro local separa campanha, jogador e herói e guarda apenas identificadores e quantidades. Em outro computador ou após limpar os dados locais, a primeira entrada registra o inventário atual. Trocas que terminam com a mesma quantidade de cópias da mesma carta durante a ausência não geram aviso.

## Vigília 175 · Entregas do mestre

Em **Escudo do Mestre → Enviar pista**, abra **Entregas desta sessão** para conferir a fila de cada jogador. **Aberta** significa que a pista apareceu na tela, sem garantir que a pessoa leu. **Fechada** indica que ela saiu da fila. O mestre também recebe sua própria prévia.

Uma pista privada pode ser enviada ao herói de um jogador desconectado. Ela aguarda o retorno na mesma sessão e mantém a ordem das cartas. Se o herói mudar de dono, a entrega pendente é cancelada e o mestre pode enviar uma nova pista. Para envios públicos, participam os jogadores presentes no momento do envio.

A fila fica em memória durante a sala. Encerrar a sala, trocar a campanha ou reiniciar o servidor limpa as entregas. Para consultar uma pista depois, salve-a no caderno.

## Vigília 174 · Testes em grupo

- A mesa calcula o dado quando o participante confirma. Duas telas tentando o mesmo teste geram um único resultado no painel e no histórico. Se o bônus mudou enquanto o dado estava aberto, confira a nova fórmula antes de rolar. O dado fecha quando o pedido termina ou alguém resolve a mesma participação.
- **Toda a mesa** considera os heróis vinculados aos jogadores quando o pedido é feito. Sem vínculos, usa os heróis presentes no mapa ou, se não houver miniaturas, a lista de heróis. Os destinatários escolhidos continuam valendo mesmo que o mestre mude de mapa.
- **Fora da mesa** indica que o jogador não está conectado com aquele herói. O mestre pode esperar ou usar **Dispensar** e confirmar. O herói sai apenas desse pedido. Uma rolagem concluída não pode ser dispensada.
- O painel mostra a meta de metade do grupo e os sucessos restantes. Nos desafios, **Contar** e **Ignorar** atualizam o mesmo placar do Escudo do Mestre, junto ao retrato. A CD oculta permanece fora do histórico público.

## Vigília 173 · Reações entre mapas

- Cada golpe de oportunidade permanece ligado ao mapa e aos combatentes que o provocaram. Se o mestre abrir outro mapa, **Voltar para** no painel da reação retoma a cena com a mesma regra de visibilidade do atlas. Remover o atacante ou o alvo retira a reação da fila.
- O mestre e quem controla a miniatura podem reagir ou passar. Os demais participantes recebem a espera sem a lista de ataques privados. Ao reconectar, a mesa recalcula quem pode responder.
- Viagem pelo atlas, radar e passagem esperam a queda ou reação de quem vai atravessar. Outros viajantes podem seguir. Enquanto a mesa resolve uma Contramágica ou entrega um efeito de magia já pago, aguarde a resolução para viajar.

## Vigília 172 · O último turno

Se a gravação da campanha falhar, um aviso aparece no computador que hospeda a mesa. Verifique o espaço em disco e o acesso à pasta de dados. Use **Tentar salvar** para gravar as últimas alterações sem sair da sessão. Uma gravação bem-sucedida também remove o aviso automaticamente.

Ao fechar, a Vigília aguarda a confirmação do servidor local. Se ela falhar, você pode tentar de novo, voltar à mesa ou sair sem confirmação. A última opção pode descartar alterações. Quando a gravação falha, o servidor mantém o túnel aberto para sua mesa continuar. Uma atualização também deixa de encerrar à força um servidor anterior que não confirmou a gravação.

A confirmação cobre os dados da campanha recebidos pelo servidor. Ela não recupera comandos ainda sem conexão, campos em edição ou alterações perdidas por uma queda de energia.

## Vigília 171 · Recuperação da mesa e do caderno

- A biblioteca sinaliza campanhas restauradas na abertura. Confira o último turno antes de reabrir a sala. O servidor preserva o arquivo ilegível com sufixo .damaged e usa a revisão .previous da mesma campanha. Excluir uma campanha também remove a revisão.
- Se o Windows bloquear o arquivo, a mesa tenta salvar novamente antes de trocar de campanha. Uma falha persistente impede a troca.
- Cada caderno mantém uma cópia local quando há espaço. Se o texto salvo ficar ilegível, use **Restaurar cópia local**. A restauração guarda o original danificado no mesmo perfil. A cópia acompanha as edições e exclusões, sem histórico de versões.
- A proteção começa com novas gravações. Mantenha exportações externas para migrar entre computadores ou perfis.

## Vigília 170 · Heróis na defesa e retomada de rolagens

A mesa online revela o acerto pelo servidor. Desconectar após a rolagem não prende a próxima etapa em “rolando”. Uma segunda tentativa de abrir um ataque com rolagem preserva o confronto atual.

No Compêndio, Mostrar e Ocultar exibem a quantidade de entradas que serão alteradas. Com uma busca ou filtro ativo, só os resultados da lista mudam. Limpe os filtros para aplicar à seção toda. Controles e textos da lista foram ajustados para janelas menores.

Quando um golpe tem um único alvo visível com modelo escolhido, o herói também aparece do lado direito da cutscene. A escolha fica no replay. A névoa, a escuridão e as restrições de visibilidade preservam o adversário genérico. Áreas com mais de um alvo continuam com um único filme neutro.

No Teatro de golpes, escolha Adversário → Heróis para ensaiar as combinações sem alterar fichas ou iniciar combate.

## Vigília 169 · O grupo nas cutscenes

Em Ficha → Retrato e história → Atacante da cutscene, escolha Azar, Aurora, Cezar, Prowler ou Nikita. Os seis trajes anteriores continuam disponíveis. Cada herói guarda seu próprio modelo e a opção Por ataque restaura o visual automático.

Azar abre a prévia com uma investida de espada, Aurora com luz, Cezar com gás, Prowler com um tiro e Nikita com um soco. Troque o golpe na prévia para comparar poses. A animação real depende da habilidade e da cutscene configurada. A aparência não muda o alcance, o elemento ou o dano. A gravação da Crônica preserva a aparência do momento do ataque.

Em Compêndio → Poderes e Magias → Som e animação, use as setas para testar efeitos em uma arena privada. Use o botão Usar para aplicar a amostra ou Voltar ao salvo para descartá-la. O seletor principal salva diretamente. Em uma habilidade com teste de acerto, compare acerto, bloqueio e erro. O ensaio permite pausar, ir ao impacto, repetir e reduzir a velocidade. A área é demonstrada em um único alvo.

## Vigília 168 · Seis sinais de magia

No mapa, acompanhe as folhas da cura, as asas douradas da bênção, as bolhas do veneno e o cristal da magia arcana. O olho da maldição se abre acima da vítima. Na magia necrótica, sombras em forma de meia-lua se fecham ao redor do retrato. Os seis efeitos têm trajetórias retas e desenhos diferentes em voo e no impacto.

A escolha automática de animação agora reconhece Loucura e Maldição. Nomes como Sombra Escura deixam de acionar cura por conterem a sequência de letras “cura”. Efeitos definidos manualmente continuam tendo prioridade.

## Vigília 167 · Disparos no mapa

A ponta da flecha para no aro do retrato e a haste vibra por um instante. Virotes, lanças, adagas arremessadas e tiros têm silhuetas, rastros e impactos próprios. O rastro se desfaz ao tocar o alvo. Em ataques imbuídos de fogo, gelo e raio, a explosão elemental continua centrada no alvo.

No bloqueio, o disparo desvia no escudo e as faíscas voltam na direção de onde veio. Na esquiva, a trajetória reta passa ao largo mesmo contra criaturas grandes em casas vizinhas. São efeitos visuais. Alcance, acerto e dano continuam iguais.

## Vigília 166 · Sete formas de atacar

Na mesa, o martelo comprime o impacto em anéis e a adaga faz uma estocada curta em verde-jade. Uma fita vermelha acompanha a lança, o cajado solta fragmentos violetas e a espada deixa faíscas de bronze. Junto com o machado e o punho, cada golpe tem seu próprio tempo de preparação, contato e recuo. O traçado continua reto.

Em mapas grandes, o jogo desenha os efeitos perto dos golpes e reúne os que acontecem próximos. Até quatro regiões podem ser desenhadas separadamente. Trajetórias muito longas ou muitos golpes espalhados podem reduzir a resolução dos efeitos para limitar o uso de memória. Quando o último efeito termina, o desenho para.

## Vigília 165 · Machado e punho

- No mapa, o machado ganha cabo inclinado, gume de prata, reflexo em movimento e um impacto que solta fagulhas. O punho usa uma manopla articulada, com arrancada curta, compressão e duas ondas de ar.
- Os golpes acertam perto do aro do alvo e recuam após o contato. O bloqueio devolve o golpe e o erro passa ao lado. Os efeitos elementais continuam no acerto.
- Para rever em câmera lenta, abra **Ctrl+K → Teatro de golpes**, escolha o ensaio no mapa e arraste a barra do tempo.

## Vigília 164 · Empurrar

- Passe o mouse sobre um alvo adjacente para ver a direção e o destino. Clique para fixar, confira o terreno e use **Rolar Atletismo**. Esc cancela sem custo.
- O destino precisa comportar o token inteiro. Paredes, portas fechadas, bordas e outros tokens na mesma altura podem bloquear o empurrão antes de gastar a ação bônus.
- Os dois d20 aparecem juntos na tela de quem rola. O mestre e os jogadores veem a reação no mapa. A Crônica registra o desfecho e o deslocamento de uma casa na escala da mesa.
- A mesa confere novamente a posição e o turno e aceita uma única resposta. Um empurrão válido gasta uma ação bônus mesmo quando o alvo resiste.

## Vigília 163 · Ajudar

- No combate, escolha **Ajudar** na barra ou nas manobras do token. Clique no retrato de um aliado próximo ou na miniatura com aro verde. Esc, botão direito ou × cancelam a escolha sem gasto.
- A ação só é descontada quando a mesa aceita o alvo. A lista considera altura, paredes e visibilidade. Quem já tem ajuda aparece marcado e não pode receber outra até usar o benefício.
- Duas setas no token e um aviso na barra do aliado indicam a vantagem. O primeiro ataque aberto com a ajuda gasta o benefício ao rolar, mesmo se errar. Cancelar antes da rolagem mantém a ajuda. Uma desvantagem pode anular a vantagem normalmente.

## Vigília 162 · Olhar do vigia

- No menu do token, abra **Luz e furtividade**. Como mestre, passe o mouse no retrato de um observador para destacá-lo no mapa. O olho riscado indica que ele não percebeu o furtivo. Uma parede interrompe o traço. Clique na linha para centralizar apenas a sua câmera.
- **Revelar** e ataques que encerram a furtividade mostram um aviso breve no token para o mestre e o dono do herói. Cancelar antes da rolagem preserva a emboscada.
- Uma atualização antiga da ficha já não restaura a furtividade depois da revelação. Duas respostas simultâneas ao teste exibem o resultado confirmado.

## Vigília 161 · Olhos na sombra

- Durante o combate, abra **Luz e furtividade** no menu do token. Confira a sombra, a cobertura e o custo antes de se esconder. Ladinos de nível 2 em diante usam a ação bônus.
- O mestre vê os retratos e a Percepção Passiva dos observadores. Empate favorece o observador. Uma parede no caminho tem indicação própria. O jogador acompanha o resultado no mapa e pode usar **Revelar**.
- Uma tocha pode iluminar o esconderijo. Visão no escuro pessoal não ilumina a casa. A mesa verifica a posição e a iluminação de novo ao rolar e descarta a segunda resposta se mestre e jogador rolarem juntos.

## Vigília 160 · Luz do herói

- Na barra do mapa, ao lado de **Meu herói**, abra a lanterna. O atalho aparece quando há uma fonte, visão extra ou escuridão. O mestre também pode abrir **Luz e furtividade** no menu da miniatura.
- O anel dourado indica o alcance do grupo. O azul indica a visão pessoal. A chuva reduz a luz compartilhada pela metade e a bruma limita ambos os alcances a 6 m. Paredes e portas fechadas recortam o brilho das fontes carregadas.
- O jogador escolhe entre as fontes da ficha. O mestre também pode atribuir tocha, lanterna e visão no escuro. **Desligar fonte** mantém benefícios passivos e de condições. A troca é um controle de iluminação e não conjura a habilidade.
- Alterações no compêndio passam a valer para a fonte acesa. Perder um item ou habilidade interrompe o efeito. A edição simultânea de outra parte da ficha preserva a escolha e o terreno revelado.

## Vigília 159 · Luz da cena

- Abra um ponto de luz no mapa ou em **Marcas do mapa**. Em **Só esta fonte**, o círculo tracejado representa o raio nominal. A área colorida considera chuva, bruma, portas, paredes e névoa de exploração. Uma luz oculta só ilumina para quem recebeu acesso.
- Troque a prévia para um herói presente. A área verde indica as casas visíveis no recorte, considerando as fontes acessíveis e os sentidos dele. O ponto central localiza a lanterna para o mestre. O contador se refere ao recorte exibido.
- Escolha uma das seis cores ou misture uma cor personalizada. Ajuste o raio e escolha **Fixa**, **Chama** ou **Pulso**. **Aplicar luz** envia o conjunto à mesa. **Desfazer** descarta a prévia. O botão de acender ou apagar atua imediatamente.
- **Ocultar ícone dos jogadores** remove o desenho e a entrada em Descobertas, mantendo o efeito de iluminação para quem tem acesso. Para uma luz de cenário pública, também use **Revelar aos jogadores**.

## Vigília 158 · Descobertas

- Na barra do mapa, use o ícone de mapa com alfinete. **Descobertas** lista as marcas que seu herói consegue ver, com direção e distância em linha de grade. Procure por nome, tipo ou descrição. O contador indica novidades privadas desde que você abriu o mapa.
- Escolha uma entrada para aproximar a câmera da marca e abrir o painel. **Voltar à vista anterior** restaura o enquadramento original. O movimento da câmera é local.
- **Marcas do mapa** permite ao mestre procurar também segredos, inclusive sob névoa. Os retratos indicam quem mantém acesso quando a marca está oculta. Clique num retrato para conceder ou retirar acesso.
- **Testar Percepção** na marca oculta mostra os resultados ao mestre. O teste considera quem está neste mapa, tem visão da casa e ainda não percebeu a marca. A rolagem individual usa as mesmas restrições de visão. A busca dispensa acentos.

## Vigília 157 · Armadilhas no caminho

- **Mestre** — abra a armadilha e marque **Permitir desarme** se quiser oferecer o teste de Ladinagem. A CD do desarme é independente da salvaguarda. Escreva uma pista no campo de descrição da armadilha ou passagem. Quem descobrir a marca poderá lê-la.
- **Jogador** — ao lado de uma armadilha descoberta, clique no mecanismo para conferir bônus, chance e custo. Em combate, tentar desarmar exige uma ação no seu turno. A falha dispara a armadilha e pede a salvaguarda. O sucesso torna a casa segura. A Crônica registra a tentativa.
- **Movimento** — o servidor verifica as casas percorridas pelos heróis ao soltar a miniatura, inclusive sobre marcas ocultas. Voo evita as placas de chão e saltos testam a aterrissagem. Múltiplos disparos entram na fila em ordem de percurso. Reposicionar com Shift continua livre de contatos.
- **Rearmar e ocultar** volta a esconder a marca, inclusive para quem já havia descoberto o mecanismo. Armadilhas antigas continuam com o desarme opcional desligado.

## Vigília 156 · Passagens secretas

- No mapa, abra a passagem e escolha **Preparar travessia**. A prévia começa na saída vinculada. Marque quem vai, ajuste a formação e confira as casas numeradas. Só aparecem heróis do mapa de origem.
- O jogador pode reabrir **Examinar passagem** e usar **Atravessar** no chão, na entrada ou a uma casa dela. A saída oculta continua anônima. O servidor valida a posição e o dono do herói e procura espaço livre na chegada.
- O mestre pode revelar a entrada, mover uma miniatura individualmente ou organizar o grupo. Termine ataques e salvaguardas pendentes antes da viagem.

## Vigília 155 · Saque no mapa

Abra um baú e clique no ouro ou em um item para escolher a quantidade. **Pegar tudo** recolhe o conteúdo restante. A balança compara equipamentos antes da retirada. O baú permanece no mapa até o último saque. Se dois heróis tentarem retirar a mesma pilha, o segundo confere a nova quantidade antes de tentar de novo. Pilhas diferentes podem ser recolhidas ao mesmo tempo. O mestre pode buscar itens por nome ou categoria, inserir lotes e ajustar o estoque. O recibo de tesouro reservado fica no histórico do mestre e o jogador recebe sua própria confirmação.

## Vigília 154 · Portas da masmorra

Clique na porta para ver o estado, a distância e, se trancada, o bônus, a chance de sucesso e o custo da Ladinagem. Em combate, arrombar consome uma ação mesmo na falha. Abrir e fechar uma porta destrancada continua livre no seu turno. O mestre controla o estado e a CD. Libere o vão antes de fechar, inclusive se houver uma criatura grande. Abrir uma porta oculta revela a passagem. A Percepção de um herói revela para ele os marcadores que atingem a CD no seu mapa. Os painéis de marcadores se posicionam ao lado do alvo e mantêm tamanho de leitura ao mudar o zoom.

## Vigília 153 · Retomar a trilha

Quem entra ou volta à sala acompanha a música em andamento. A posição é estimada pelo tempo de reprodução da sala, sem reenviar anúncios de herói ou sons avulsos. Uma pausa local é preservada se a mesma faixa continua tocando. Na Mesa de Som, **Retomar trilha** (jogador) ou **Ressincronizar** (mestre) recarrega apenas a sua reprodução. A barra mostra a posição local. Ajustes individuais de velocidade e posição não são compartilhados. Domínios mantêm a trilha original em segundo plano. Ao sair ou fechar uma cena, volta a camada musical que estava em andamento.

## Vigília 152 · Passagens musicais

Abra **Mesa de Som → Trilhas**. Escolha corte, transição suave (1,5 s) ou lenta (4 s). O modo fica salvo no dispositivo do mestre. A trilha anterior continua enquanto a próxima carrega em cada computador. A troca acompanha os ambientes ilustrados, arquivos, links e temas disparados nessa janela. Cada participante mantém o próprio volume. **Encerrar** reduz o som gradualmente para todos, **Parar** interrompe de imediato. É possível iniciar outra música enquanto a anterior está saindo.

## Vigília 151 · Efeitos na ponta dos dedos

Na Mesa de Som, marque de um a seis efeitos com a estrela. Os favoritos ficam neste computador, separados por campanha. Alterne de **Mesa inteira** para **Só eu** para experimentar efeitos em privado. As músicas e ambientes continuam compartilhados. **Fixar no mapa** mantém o modo escolhido e abre os atalhos só para o mestre. Mova a faixa pela alça ou com as setas, alterne a transmissão pelo ícone de fones ou rádio e use os controles para reabrir a biblioteca. O X guarda a faixa sem apagar os favoritos. A porta ganhou um rangido depois do trinco.

## Vigília 150 · Queda Suave

A janela de queda mostra quem pode amparar a criatura, a distância, os usos e o saldo previsto da reação. O mestre também vê os bloqueios e as próximas três quedas na fila. Os jogadores recebem apenas o total da fila e a queda atual. A rolagem de dano continua disponível para o mestre e para quem está caindo.

## Vigília 149 · Controle de elevação

Abra o menu de uma miniatura e expanda **Elevação**. Os passos de 1,5 m continuam disponíveis. Para definir a altura exata, digite um valor entre 0 e 120 m com até uma casa decimal e pressione Enter ou clique na marca de confirmação. O mestre pode alterar qualquer altura. Jogadores controlam as próprias criaturas e só podem subir com voo.

**Pousar** leva a criatura ao solo. **Derrubar** exige confirmação do mestre e mostra a quantidade de dados de queda. O painel indica fogo ou ácido visível no solo e o dano base previsto para o início do turno.

## Vigília 148 · Pouso e terreno

As asas sob a miniatura indicam que ela está elevada. Os anéis se dissipam quando ela toca o chão. Se a última condição de voo terminar no início do turno, o pouso natural continua sem queda e sem a condição Caído. Fogo e ácido no local do pouso aplicam seu próprio dano uma vez. Se outra fonte de voo mantiver a criatura no ar, ela segue protegida do terreno.

A prévia de turno separa o pouso do contato com o chão. Terreno encoberto pela névoa ou escuridão não aparece na prévia do jogador.

## Vigília 147 · Antes de passar o turno

Um número sobre **Passar Turno** ou **Próximo** indica os eventos previstos. Passe o mouse ou use o foco do teclado para ver os efeitos de fim de turno e as salvaguardas. O mestre também vê o início do próximo turno, incluindo condições que terminam, terreno e chuva. Jogadores só recebem a prévia das criaturas que controlam.

A prévia mostra fórmulas e valores base. Resistências, PV temporários e o limite de cura entram no cálculo durante a resolução. Espaço continua passando o turno diretamente.

## Vigília 146 · Condições na iniciativa

Na iniciativa expandida, clique no efeito para consultar as condições daquele combatente. A ampulheta continua abrindo a lista da mesa. Busque pelo nome da criatura ou do efeito e use **Última rodada** para localizar o que termina no próximo turno de cada alvo.

O mestre pode ajustar as rodadas, retirar a contagem ou escolher **Encerrar** e confirmar. Se duas contagens mantêm a mesma condição, encerrar uma preserva a outra.

## Vigília 145 · Efeitos no mapa

Passe o mouse sobre uma criatura para consultar duração, concentração, elevação e efeitos de início e fim de turno. A prévia mostra até três condições, priorizando as de menor duração. O tamanho do texto permanece estável ao alterar o zoom.

Pressione **I** para inspecionar a lista completa. A contagem das rodadas avança no início do turno. Os valores dos efeitos periódicos e as dificuldades de resistência aparecem para o mestre, para quem controla a criatura e nas condições públicas.

## Vigília 144 · Mensagens não lidas

A Crônica registra as mensagens recebidas ao vivo que ainda não ficaram em vista. **Ver primeira** leva até a mais antiga e limpa a busca ou o filtro se necessário. O destinatário do rascunho permanece o mesmo. Em **Sussurros**, a lista de conversas mostra quantas mensagens novas há em cada uma.

O contador é local à sessão e acompanha as últimas 150 mensagens disponíveis. O histórico carregado ao abrir uma campanha começa como lido.

## Vigília 143 · Conversas privadas

Em **Chat → Sussurros**, escolha uma conversa para ler as duas direções da troca e pesquisar dentro dela. Suas mensagens aparecem à direita. Ao abrir uma conversa sua, o destinatário e o rascunho são recuperados. Remover o filtro mantém o destinatário selecionado.

O mestre pode acompanhar a conversa entre dois jogadores em **Somente leitura**. A seta sai dessa leitura e prepara uma mensagem privada ao autor. O número junto ao título conta as mensagens da conversa no histórico disponível.

## Vigília 142 · Rascunhos do chat

Ao trocar o destinatário na lista ou responder pela seta de uma mensagem, o texto, a imagem e a voz do mestre ficam no rascunho anterior. Clique no nome em **Rascunhos** para retomar. A mesa usa dourado e os sussurros usam violeta. O cadeado marca a conversa privada e a paisagem indica uma imagem.

Os rascunhos ficam na memória desta sessão e são descartados ao sair ou trocar de campanha. O atalho /w continua funcionando no campo em que foi digitado. O mestre também recebe os sussurros entre jogadores.

## Vigília 141 · Reaproveitar uma rolagem

Em **Dados → Histórico**, abra os dados e escolha **Usar na bandeja**. A bandeja recebe a fórmula compatível e a CD exibida. Revise os valores e o modo de rolagem antes de preparar. Os números fixos permanecem iguais e as variáveis usam a ficha selecionada. A cópia não repete o ataque nem aplica dano.

**Desfazer** recupera o rascunho anterior. Copiar uma rolagem secreta ativa **Só mestre**. Para voltar a rolar em público, altere a visibilidade manualmente.

## Vigília 140 · Histórico de dados

Em **Dados → Histórico**, procure uma rolagem pelo nome, alvo, fórmula, tipo de dano ou horário. A busca aceita palavras sem acento. Filtre por testes, ataques, dano e cura ou críticos. Só o mestre vê o filtro de rolagens secretas.

Abra a linha dos dados para conferir os valores individuais e os descartados, com a aparência escolhida na rolagem. A consulta não lança os dados de novo. Volte à bandeja para continuar a fórmula que estava preparando.

## Vigília 139 · Probabilidades na bandeja

Em Crônica → Dados, clique no gráfico junto à pena. Compare os modos sem mudar o modo da rolagem. As colunas verdes atingem a CD, as cobreadas ficam abaixo e uma coluna dourada agrupa resultados dos dois lados. Ajuste a régua ou clique numa coluna e confirme em Usar CD. A prévia é local e ignora a CA dos alvos.

Na lista de fórmulas salvas, use o alfinete para deixar até três atalhos na bandeja. Um clique carrega a fórmula sem lançar dados. Fórmulas secretas ativam o sigilo e fórmulas públicas preservam a escolha atual.

## Vigília 138 · Segunda chance no ataque

Depois de um erro, o atacante vê o custo da Inspiração e pode repetir o teste. A mesa preserva o gasto inicial e a defesa modificada pelo Escudo Arcano. O total anterior aparece ao lado da fórmula e no registro de dano da Crônica. A confirmação de cada tentativa é compartilhada entre o mestre e o jogador.

## Vigília 137 · Inspiração nas salvaguardas

O painel mostra o custo de repetir, o que acontece ao aceitar a falha e os totais das tentativas anteriores. A Crônica preserva a sequência. A mesa valida o ponto e a tentativa em conjunto e decide entre aceitar ou repetir uma única vez por alvo e tentativa.

## Vigília 136 · Resistência Lendária

Abra a coroa depois de uma falha para conferir a previsão de PV, proteção e condições. Voltar preserva a carga. Se o resultado mudar enquanto o painel estiver aberto, a previsão precisa ser revista. O servidor confere os dados novamente e usa o registro corrigido do dano. A Crônica identifica sucessos lendários e preserva o total do dado.

## Vigília 135 · Salvaguardas por alvo

A barra da salvaguarda mostra quantos testes foram concluídos. Cada resultado distingue a perda de PV da absorção por PV temporários. Clique em Passou ou Falhou para conferir o cálculo daquele alvo, incluindo danos mistos. A conta só abre quando há um registro visível. Enquanto aguarda uma decisão, o painel identifica o valor como base.

## Vigília 134 · Dano por tipo

Golpes com vários tipos de dano mostram, na rolagem e na Crônica, a parcela de cada tipo antes e depois da defesa. A barra fina marca a parcela inicial e a colorida marca a efetiva. Passe o mouse para ler a conta. A soma vem antes da absorção por PV temporários.

A correção da Crônica utiliza as proporções e as defesas registradas no momento do golpe. Registros antigos sem o nome dos elementos usam “Parte 1”, “Parte 2” e assim por diante. As parcelas ficam ocultas junto com os PV.

## Vigília 133 · Resultado do ataque

O resultado compara ataque e CA e explica empates, margem, críticos e intervenções do Escudo Arcano. Os filetes se abrem e o símbolo muda quando a reação decide o golpe. A faixa respeita a preferência por movimento reduzido. Em telas baixas, o dado ocupa menos espaço desde a preparação.

Com a CA oculta, o jogador vê o resultado sem a margem. A Crônica prioriza o token atingido mesmo que ele tenha o nome de um herói. Se o token de um registro identificado saiu do mapa, a Crônica reserva a CA para o mestre.

## Vigília 132 · Antes da rolagem

Na preparação do ataque, o mestre e quem controla o atacante veem a ação usada e a previsão de saldo. A faixa acompanha alterações da mesa, identifica o objeto escolhido e sinaliza quando a última carga consome uma unidade. Ela desaparece em ataques já pagos ou bloqueados. Os espectadores não veem a faixa.

## Vigília 131 · Relíquias

A ficha e a barra de ações mostram a origem de cada técnica de item, as cargas da peça e o motivo de um bloqueio. Busque pela peça, pela técnica ou pela descrição na ficha. Os losangos acendem conforme a reserva. A ficha indica como recarregar e avisa quando a última carga consome a peça.

Cada cópia preserva sua reserva. Cancelar a mira mantém a ação e as cargas. Remover o limite de cargas no compêndio libera também peças antes esgotadas.

## Vigília 130 · Bancada de alquimia

No compêndio do mestre, em **Itens & Armas → Editar entrada → Identidade**, escolha o efeito de um consumível. A prévia calcula a faixa para a ficha escolhida sem fazer uma rolagem ou alterar o inventário. A edição do item vale para todas as cópias.

**Automático** mantém as regras anteriores. Os demais modos permitem curar PV, restaurar o recurso da mesa, causar dano próprio, rolar sem alterar os recursos ou apenas consumir. A fórmula pode vir da descrição quando o campo está vazio. **Só consumir** ignora os dados e preserva a fórmula para uso futuro. Uma fórmula inválida em modo explícito bloqueia o uso.

## Vigília 129 · Consumíveis

Ações → Itens e a mochila mostram a faixa da rolagem, o custo e quanto falta para encher os PV ou a mana quando a rolagem puder exceder o limite. Frascos com cruz, gota e marca de perigo distinguem cura, recurso e dano próprio. Imagens do mestre continuam prioritárias.

Alterar a fórmula durante uma rolagem exige selecionar novamente a poção. A Crônica informa o ganho efetivo de mana e identifica o total rolado para cura.

## Vigília 128 · Cartas recebidas

O jogador recebe um envelope acima das ações quando uma nova carta chega à mochila. Clique em **Ler** para abrir a primeira. O X dispensa todos os avisos pendentes e mantém as cartas na mochila. Durante cenas, pistas e rolagens, as entregas aguardam.

Use **Ctrl+K** e procure por **cartas** ou pelo título para reabrir ou favoritar uma carta. A busca mostra apenas cartas em posse do herói atual. O aviso e a fila são locais e duram até sair da mesa ou trocar de herói.

## Vigília 127 · Escrita de cartas

No compêndio do mestre, vá a **Itens & Armas → Editar entrada → Identidade** em uma carta. Por padrão, editar o texto atualiza todas as cópias. Use **Criar rascunho** antes de escrever para testar outro texto localmente. O rascunho sobrevive à troca de abas, mas é perdido ao fechar a janela do jogo.

**Ver como jogador** abre a leitura com o texto em edição e a ilustração do item. A prévia não entrega a carta. **Aplicar a todas as cópias** atualiza o texto na campanha. Se o texto já tiver mudado, revise a versão atual ou descarte o rascunho. Os demais campos do item continuam em edição direta.

## Vigília 126 · Correspondência

Em **Ficha → Inventário → Cartas**, use **Ler carta**. A leitura é local. Você pode ajustar o tamanho da letra, alternar entre pergaminho e leitura noturna e abrir a ilustração na lupa.

Use **Ctrl+F** para buscar dentro da carta, **Enter** e **Shift+Enter** para percorrer as ocorrências. **Esc** sai da lupa, limpa a busca ou guarda a carta, conforme a tela aberta. A janela lembra a posição em cada carta até o jogo ser fechado.

## Vigília 125 · Mochila

Em **Ficha → Inventário**, selecione uma categoria pelos ícones. Os números contam entradas da mochila, com as pilhas agrupadas. Combine a busca por nome, efeito, técnica ou anotação com **Equipados**, **Mágicos** e **Com cargas**. A seta circular limpa a busca e os filtros.

Cada cópia de uma peça com cargas mostra a própria reserva e a regra de recarga. **Comparar** continua disponível logo abaixo do peso e do valor da peça.

## Vigília 124 · Na forja

Na ficha, abra **Inventário → Comparar**. Use as setas ou a lista para testar outras peças do mesmo espaço. Os filtros da mochila se aplicam às alternativas. A peça equipada permanece como referência, mesmo quando o filtro a oculta.

Selecione **Guardar** na lista para ver o efeito de deixar o espaço vazio. Só o botão de confirmação altera a ficha. Em baús e ofertas, a comparação continua privada e sem opção de equipar.

## Vigília 123 · Avanço de nível

O aviso individual mostra a evolução da ficha, técnicas com custos, pontos disponíveis e a experiência para o próximo nível. Em combate começa recolhido. Ao receber avanços seguidos, use **Ver nível** para consultar o próximo. O aviso aguarda o encerramento de uma cena, pista ou rolagem aberta.

Na ficha, use **Progressão da classe** ao lado da experiência. A lista em Retrato e história mostra as etapas em ordem e permite expandir as técnicas vinculadas.

## Vigília 122 · Entrega das missões

Antes de confirmar, o mestre vê os destinatários, as mudanças de nível previstas e os objetivos que serão encerrados. Se o grupo ou a recompensa mudar, confira novamente a prévia. Quem está caído e vivo recebe normalmente. Sem heróis vivos, a entrega com recompensa continua pendente.

Cada jogador presente que recebeu XP ou ouro vê seu aviso. O quadro guarda um comprovante para as novas entregas. Reabrir e concluir a mesma missão não paga outra vez.

## Vigília 121 · Missões no mapa

Em **Quadro de Missões** ou no diário, escolha **Acompanhar no mapa**. Cada pessoa pode escolher uma etapa pendente. A faixa ilustrada mostra o avanço e abre as pistas do seu caderno relacionadas à missão. Durante o combate o acompanhamento fica oculto.

Ao concluir a etapa escolhida, o painel passa à primeira pendência. Desfazer a conclusão recupera a preferência. O mestre pode editar e reordenar objetivos sem apagar o progresso. Excluir exige confirmação. Cumprir as etapas não entrega a recompensa automaticamente.

## Vigília 120 · Lupa das pistas

Clique na ilustração para examinar. Use a roda ou + e − para ampliar, arraste para mover e pressione 0 para ajustar. Esc sai da edição antes de fechar a lupa.

Em **Minhas pistas**, clique em **Marcar**, escolha um ponto e salve uma dedução. Passe o mouse sobre o selo para ler, clique para editar ou escolha uma marca na lista para centralizá-la. As marcas ficam no caderno local e entram na cópia exportada. Ao importar, a opção de acrescentar marcações preserva as atuais e só junta marcas da mesma imagem. A busca também encontra deduções e marcas.

## Vigília 119 · Índices da jornada

No Diário da jornada, abra **Personagens** ou **Lugares** para consultar a galeria das últimas 100 cenas. Escolha um retrato ou uma paisagem e use as setas para folhear as aparições em ordem. O índice usa os nomes públicos das cenas. Apelidos iguais ficam juntos.

**Escolhas** reúne as cenas com opções. A barra mostra a proporção dos votos publicados. A marca de seleção indica o caminho que o mestre seguiu. A pesquisa e os favoritos podem ser combinados com os índices.

## Vigília 118 · Vozes em cena

O retrato recolhido avisa quando há fala nova. Expanda e use **Falas anteriores** para rever até seis falas já recebidas do personagem, da mais recente à mais antiga. O histórico é local, temporário e sai com o personagem. Não inclui rascunhos. O tom Sussurro continua público.

Os cinco tons têm movimentos próprios e os retratos ausentes usam um personagem encapuzado. O retrato compacto continua visível em janelas estreitas.

## Vigília 117 · Radar do mestre

No radar, expanda **Visão do mapa** e clique onde quiser olhar. A moldura clara mostra sua câmera e **Voltar à vista anterior** desfaz a visita. Os pontos acompanham os filtros. Passe o mouse ou use Tab na lista para destacar um herói. Losangos indicam até metade dos PV. A miniatura do mestre mostra o fundo completo, inclusive sob a névoa.

Os sinais ganharam uma linha de tempo e um pulso de perigo. O pedido rápido de testes e o radar receberam cabeçalhos ilustrados.

## Vigília 116 · Janelas ilustradas

As janelas da Vigília ganharam gravuras, cantos de latão e iluminação própria. A fogueira e o acampamento mudam entre descanso curto e longo. A forja acompanha as trocas de equipamento, o astrolábio marca o tempo e o diário abre sobre uma escrivaninha à luz de vela.

Os retratos identificam quem descansa ou recebe o saque. As barras de recuperação separam os valores atuais, mínimos e máximos. O ensaio anima cada nova rolagem e mostra a variação de PV. As novas animações respeitam a preferência de redução de movimento do sistema.

## Vigília 115 · Descanso do grupo

Abra **Descanso** na barra do mestre e escolha quem participa. Alterne entre curto e longo para conferir a faixa de PV, a energia, as cargas recuperadas e os efeitos que terminam. A ficha e o pedido do jogador também mostram a prévia. O dado só gira quando o descanso é concedido.

O servidor confere o grupo antes de aplicar o descanso coletivo. Pedidos cobertos pelo descanso são retirados da fila. Cada participante recebe os próprios valores no aviso, e a Crônica registra os resultados. O descanso longo agora encerra os efeitos sustentados pelos participantes antes de recalcular os máximos.

## Vigília 114 · Dividir o saque

No **Baú de Saque**, o mestre pode usar **Distribuir** em cada lote. Ajuste a quantidade por herói, use a balança para comparar com a ficha e confirme. **Dividir igualmente** usa todos os heróis na ordem exibida e distribui as unidades que sobram começando pelo alto da lista. A seleção da divisão de ouro continua independente.

O que não foi entregue fica disponível como um novo lote. Se alguém já recolheu o original, a distribuição é descartada inteira. Cada jogador vê seu total de itens e moedas ao reabrir o baú. A Crônica registra a divisão mesmo depois de fechar o baú.

## Vigília 113 · Comparar antes de pegar

Use a balança no tesouro do mapa, no espólio ou no baú do grupo. No espólio, o mestre também pode escolher a ficha usada na comparação. A prévia é privada, mostra cargas e recarga e termina se outro jogador recolher a peça. A consulta funciona mesmo com o baú do grupo restrito ao mestre.

Cada cópia recarregável coletada no mapa agora tem suas próprias cargas, como no espólio. Consumíveis continuam em pilhas. Lotes recarregáveis com mais de 10.000 unidades devem ser divididos. Se faltar uma definição ou houver quantidade inválida, o tesouro permanece no mapa para revisão.

## Vigília 112 · Comparar equipamentos

Em **Ficha → Inventário**, use **Comparar** na peça que deseja equipar ou guardar. Abaixo da mochila, veja o que entra e sai, as mudanças líquidas nos atributos, os testes afetados e os ataques vinculados. A comparação é privada e acompanha edições do mestre. Só o botão de equipar ou guardar altera o herói. Os números são os da ficha, antes de condições situacionais do alvo.

## Vigília 111 · O terreno depois da magia

Em **Editar entrada → Rolagens → Ensaiar habilidade → Posicionar área no mapa**, alterne entre **Antes** e **Depois**. O anel azul indica quem entra na reação da superfície. “Só terreno” identifica quem escapou do impacto inicial, mas está em contato com a reação, inclusive o conjurador. O ensaio informa a fórmula do efeito secundário e eventuais riscos de fogo ou ácido no início do turno. Os PV simulados consideram apenas o impacto direto.

## Vigília 110 · Teleporte no ensaio privado

Em Ensaiar habilidade → Escolher aterrissagem, clique no minimapa ou use as setas para conferir o destino de um teleporte. A prévia considera o tamanho da miniatura, ocupação, alcance, exigência de visão e névoa. “Validar como mestre” considera ocupantes ocultos e permite casas na névoa. O painel também avisa sobre superfícies já presentes no destino.

Nas magias combinadas, a área aparece na partida ou na chegada conforme o cadastro. Os alvos são verificados após projetar o conjurador no destino, sem movimentar a miniatura real. Teleportes simples não exigem rolagem.

## Vigília 109 · Ensaio de áreas no mapa

Em Ensaiar habilidade, use “Posicionar área no mapa” com o conjurador presente. Clique no minimapa ou mova a mira em meio quadrado com as setas. Shift e as setas movem um quadrado. Q e E giram linhas e cones em 15°. “Mapa inteiro” permite mirar mais longe e “Ver de perto” enquadra o ponto escolhido.

O ensaio usa os mesmos centros de miniaturas, filtros e paredes da conjuração. “Posição livre do mestre” permite apontar fora do alcance ou além de uma parede, mantendo a proteção entre a origem da área e cada alvo. A lista mostra fogo amigo e exclusões. A simulação cobre o impacto inicial de áreas sem teleporte. Não aplica condições, reações ou superfícies.

## Vigília 108 · Linhas de visão no ensaio

Ao ensaiar uma habilidade de alvo direto com o atacante e os alvos no mapa, ative “Usar posições do mapa”. Um minimapa privado mostra distância em quadrados, desnível, cobertura e bloqueios. As linhas tracejadas indicam alvos excluídos. O teste contra CA inclui a defesa extra de cobertura. A vantagem é manual e o ensaio não resolve reações nem flanqueamento. Desative a opção para voltar à comparação livre. Áreas, teleporte e habilidades pessoais seguem sem esse modo.

## Vigília 107 · Comparação de alvos no ensaio

Em Ensaiar habilidade, selecione até seis miniaturas do mapa que está vendo. O ensaio compara uma mesma jogada de ataque com as CAs das miniaturas. Nas salvaguardas, cada alvo rola seu próprio teste contra a mesma CD. O dano é rolado uma vez e a prévia calcula as reduções, vulnerabilidades, imunidades, PV temporários e a vida restante. Cura comum respeita a vida máxima e a morte definitiva de heróis. A comparação é privada e ignora cobertura, posição e reações.

Salvaguardas novas no compêndio usam o atributo cadastrado para encontrar o bônus de NPCs e monstros. Na falta de um valor explícito, vale o modificador do atributo. A regra é compartilhada pelo ensaio e pela mesa.

## Vigília 106 · Ensaio de habilidades

No Compêndio, abra Poderes & Magias → Editar entrada → Rolagens → Ensaiar habilidade. Escolha um herói ou uma criatura do mapa. Defina a CA ou o bônus de salvaguarda de um alvo fictício e role em privado. A simulação usa os atributos da ficha e, em criaturas, os valores do ataque vinculado quando disponível. Mostra o dano antes de resistências, sem efeitos do mapa, bônus adicionais de combate, consumo de recursos ou registro na Crônica. As edições da habilidade continuam valendo para a mesa normalmente.

A validação de fórmulas segue os limites da bandeja de dados. Cada fórmula aceita até 512 caracteres, 100 dados e 10.000 faces por dado.

## Vigília 105 · Confirmação da rolagem de ataque

A mesa mostra quando alguém já pediu a rolagem. Se a confirmação inicial se perder, após 4,5 segundos o botão volta a ficar disponível e a tela explica como tentar de novo. A reserva pertence à tentativa, evitando que uma mensagem atrasada cancele a próxima. Depois de uma interrupção, “Retomar ataque” identifica custos já pagos.

## Vigília 104 · Cópia do caderno

Em Minhas pistas → Cópia do caderno, baixe o JSON particular e abra no outro computador na mesma campanha, com o mesmo personagem e papel. Confira as pistas antes de importar. Deduções diferentes só são acrescentadas se você marcar a opção. A missão acompanhada no destino tem prioridade. A cópia inclui as referências às imagens da mesa, que dependem do servidor do mestre. Links externos são ignorados na importação. O arquivo contém texto sem criptografia.

## Vigília 103 · Falas no caderno de pistas

Em Falas recentes, clique no marcador ao lado de uma frase para guardá-la. Clique de novo para abrir Minhas pistas, anotar uma dedução ou associar a fala a uma missão. Busque por nome, lugar ou trecho da fala. A cópia preserva a identidade exibida e fica neste computador para a campanha e o personagem atuais, mesmo se você limpar as falas recentes.

## Vigília 102 · Falas recentes

Depois da primeira fala no mapa, use o ícone de balões junto da câmera. Busque por nome ou trecho da frase, mesmo sem acentos. O marcador ao lado da fala leva sua câmera ao personagem. Use **Voltar à vista anterior** para retornar.

A lista guarda até 30 falas exibidas nesta visita. Quem está oculto fica fora da consulta e nomes mascarados continuam protegidos. Reações e rascunhos não entram na lista. Limpar afeta somente a sua tela. Sair do mapa encerra o histórico local.

## Vigília 101 · Vozes na chegada

Em **Ctrl+K → Reforços e emboscadas**, abra **Fala de entrada**, escolha a criatura e prepare até 140 caracteres. A frase fica neste computador com a formação. Ao revelar a criatura, escolha **Falar no mapa** para exibir o balão. Fechar o aviso adia a fala. Para retomá-la, abra **Reforços e emboscadas** neste mapa.

Uma criatura oculta não pode dizer a frase de entrada. A prévia permite trocar quem fala. Se retirar a criatura escolhida, indique outra ou limpe o texto. A fala sai da lista quando o servidor confirma o envio.

## Vigília 100 · Reforços da cena

Crie um relógio no mapa e abra **Ctrl+K → Reforços e emboscadas**. Prepare as criaturas, escolha o relógio em **Lembrete privado** e clique em **Guardar para depois**. A formação e o vínculo ficam neste computador. O título e o progresso do relógio são públicos.

Quando a última etapa se completar, só o mestre verá o lembrete. Abra a prévia para conferir as casas e a visibilidade antes de confirmar a entrada. Se vários grupos estiverem prontos, use a lista para escolher. Dispensar um aviso mantém a formação salva. Recuar o relógio e completá-lo novamente reativa o lembrete. Se o relógio for removido, a formação permanece disponível para outro vínculo.

## Vigília 99 · Ritmo de combate

Em **Ctrl+K → Relógio de tensão**, marque **Avançar uma etapa a cada nova rodada neste mapa**. Para mudar um relógio existente, abra a pena e use as setas circulares. O indicador **Rodada** mostra quais são automáticos. O padrão continua manual.

O primeiro avanço ocorre na passagem para a próxima rodada. Retornar a um turno visitado, trocar de mapa e abrir o combate preservam as etapas. Mesmo com o avanço automático, o mestre pode ajustar o progresso usando + e −.

## Vigília 98 · Relógios da cena

Use **Ctrl+K → Relógio de tensão** para marcar até três acontecimentos no mesmo mapa. A ampulheta de cobre acompanha uma ameaça e a bandeira verde acompanha um objetivo. Cada marcador tem 4, 6, 8 ou 12 etapas. O mestre controla o avanço manualmente. Ao faltar uma etapa ou completar o relógio, a indicação muda para todos que estejam vendo o mapa.

Clique em **Nesta cena** para recolher o painel só na sua tela. A pena abre o controle do mestre para criar outro relógio, reiniciar ou retirar um marcador. O progresso de cada relógio permanece independente.

## Vigília 97 · Formações salvas

No Atlas, abra **Viagem do grupo → Formações**. Salvar registra todas as posições da prévia em relação à entrada. O modelo fica neste computador e pode ser usado em outros mapas da mesma campanha. Ao aplicar, só os viajantes presentes no modelo ganham posições fixas. Os demais continuam no automático.

Use **Girar 90°** para girar as reservas no sentido horário. **Mover com a entrada** transporta as posições fixas ao escolher outro ponto. Se a formação não couber, ajuste o ponto ou use **Reagrupar**. Excluir um modelo preserva a disposição da viagem em andamento.

## Vigília 96 · Formação de chegada

Na **Viagem do grupo**, escolha um herói em **Posicionar**. Clique na casa desejada ou use as setas e Enter no mapa. As miniaturas azuis têm posição fixa. As douradas procuram espaço ao redor do ponto de entrada. Para uma miniatura grande, marque a casa superior esquerda.

**Soltar posição** devolve só o herói escolhido à distribuição automática. **Reagrupar todos** remove todas as reservas. Se a posição reservada deixar de estar livre, a viagem é recusada por inteiro.

## Vigília 95 · Chegada pelo radar

Ao usar **Enviar**, **Trazer** ou **Colocar** no radar, marque a casa de chegada no mapa tático ou escolha uma entrada salva. Confira a posição dourada antes de confirmar. Fogo, gelo e ácido são evitados por padrão. A janela avisa se houver cópias antigas que serão reunidas. Fechar cancela o envio.

O mestre continua no mapa atual. Cada jogador acompanha sua miniatura. Para levar o mestre junto ou mover vários heróis, use a viagem do Atlas.

## Vigília 94 · Enquadrar o grupo

No **Radar** do mestre, combine a busca com **Online** e **Até 50% de PV**. Use **Enquadrar grupo** para ver juntos os heróis listados no mapa atual. Os PV vêm da ficha. A câmera dos jogadores, o alvo selecionado e a posição dos tokens ficam como estavam.

**Voltar à vista anterior** restaura o zoom e a posição da câmera. Arrastar o mapa ou alterar o zoom manualmente encerra a visita. Em mapas muito grandes, um aviso indica quando o grupo ultrapassa a tela no zoom mínimo.

## Vigília 93 · Distâncias nas trilhas

Ao traçar uma rota, clique em uma parada para removê-la ou use **Inverter** para trocar ida e volta. O mapa mostra as distâncias que cabem entre as paradas. A diagonal vale uma casa e o terreno não altera a medida.

Durante os 12 segundos de exibição, abra a lista de paradas à esquerda para ver cada trecho e o total acumulado. Clique para visitar uma parada e use o retorno da câmera para voltar. Isso só muda sua visão. A trilha só aparece para quem vê o caminho inteiro.

## Vigília 92 · Sinais do grupo

Clique em Entendi na marca de Perigo, Investigar, Reagrupar ou Por aqui. O autor recebe as confirmações no próprio mapa. A resposta é opcional, não muda a câmera nem aparece no chat. A marca fica no ponto indicado até o aviso sumir. Shift + clique continua como sinal breve.

## Vigília 91 · Prévia das correções

Em Corrigir valor, o mestre vê o alvo, o mapa de origem e o impacto previsto nos PV atuais e temporários. A prévia considera as resistências do golpe original e os limites de cura. Ela avisa quando o alvo chegará a zero ou voltará a ter PV.

Se outro golpe alterar os PV durante a edição, a janela pede uma revisão. O servidor também confere os valores antes de registrar a diferença na Crônica.

## Vigília 90 · Impactos por mapa

Dano, cura, duração e correções da Crônica acompanham o mapa de origem da criatura, inclusive quando o encontro fica pausado. O mesmo herói continua compartilhando os PV da ficha entre mapas. Se um registro antigo tiver mais de um alvo possível, a Crônica avisa em vez de alterar as duas cópias.

## Vigília 89 · Arquivo de combates

Na Crônica, o troféu abre uma lista pesquisável por título ou participante. O mestre pode nomear e fixar combates para o grupo. A lista conserva os oito mais recentes, todos os fixados e os que aguardam XP. O filtro de pendências e as opções de entrega são exclusivos do mestre.

Marcar sem XP retira a pendência sem alterar as fichas. A entrega pode ser reaberta enquanto o registro existir. Fixe um combate antigo antes de encerrar outro encontro para mantê-lo após resolver o XP.

## Vigília 88 · Experiência do combate

O mestre pode conferir o XP e o nível de cada herói antes da entrega. Todos os heróis vivos são selecionados inicialmente, inclusive com 0 PV. Há atalhos para os participantes da iniciativa e para limpar a seleção.

Uma entrega por encontro. O recibo permanece no placar e o mestre pode retomar entregas pendentes nos oito últimos resumos da Crônica. Os placares anteriores à Vigília 88 continuam disponíveis apenas para consulta.

## Vigília 87 · Memória dos combates

O troféu da Crônica abre os oito últimos placares em modo de leitura. Cada registro é uma fotografia do encerramento. Na mesa conectada, o servidor credita os resultados confirmados de ataques, curas e magias aos participantes identificados. O dano inclui PV temporários e a cura respeita o máximo. Correções durante o encontro atualizam o placar.

Ações manuais sem origem identificada e alvos ocultos ficam fora do placar público. Combates em andamento antes desta versão só pontuam a partir da atualização.

## Vigília 86 · Fim do combate

Ao encerrar, o mestre escolhe quais condições temporárias terminam. As demais ficam sem prazo. O fim natural do voo permite pousar sem queda. Se a lista mudar durante a revisão, o mestre pode conferir os novos valores antes de confirmar.

Rerrolar a iniciativa preserva os prazos e as estatísticas do encontro. A barra de iniciativa consulta o mapa atual para exibir os participantes e resolver seus efeitos.

## Vigília 85 · Condições por criatura

Na ficha aberta pelo mapa, o mestre pode buscar condições, aplicar por rodadas, estender ou encurtar a duração, tirar o prazo com ∞ ou encerrar o efeito. O relógio usa o início do turno da criatura. Fora da iniciativa, as condições ficam sem prazo.

A sincronização da iniciativa consulta o mapa ativo para que uma cópia em outro mapa não apague o prazo do efeito.

## Vigília 84 · PV e defesa por token

- Ao abrir a ficha pelo mapa, ajuste os PV máximos e a CA de uma cópia. Dano e cura usam a Crônica e o fluxo normal do combate. A ficha geral continua alterando todas as cópias.
- PV máximos e CA são aplicados ao sair do campo ou pressionar Enter. Escape descarta a digitação. Se a redução tirar PV atuais, confira quantas criaturas serão afetadas e confirme o corte.
- Os ajustes acompanham a iniciativa, os encontros pausados e a barra do chefe. A mana segue compartilhada por ficha de NPC.

## Vigília 83 · Ações pela ficha da criatura

- Ao abrir a ficha pelo token, use Mirar ou Posicionar em Ataques & Poderes para jogar no mapa. A rolagem avulsa continua disponível e usa os dados de cura ou dano direto quando não há teste de ataque.
- Condições alteradas pela ficha aberta pelo token afetam apenas aquela cópia. A ficha geral do bestiário continua permitindo aplicar condições em grupo.
- O bônus da criatura é preservado ao alternar entre salvaguarda e ataque. Dano e CD usam os atributos da criatura. Confira a faixa e a fórmula no repertório.
- Ações sem teste de acerto deixam de aparecer como ataques de oportunidade.

## Vigília 82 · Prévia das rolagens no compêndio

- Em Poderes & Magias, abra Editar entrada → Rolagens. A prévia do herói mostra acerto, salvaguarda, dano, cura e condição conforme a configuração. Se acerto e salvaguarda competirem, o mestre pode remover um dos dois.
- O mestre pode escolher metade ou nenhum dano ao passar na salvaguarda. A leitura mostra essa regra também.
- Fórmulas de ataque como 1 d 20 funcionam nos atalhos. Tipos de dano antigos continuam visíveis nos seletores mesmo fora do catálogo.

## Vigília 81 · Rolagem do mestre

- O painel de acerto mostra o motivo do bloqueio. Corrigir o impedimento libera uma nova tentativa. A conferência de turno considera o mapa do ataque.
- O servidor libera a rolagem se o débito do NPC falhar. Se a confirmação se perder depois da cobrança, o registro no duelo evita gastar os mesmos PM duas vezes.
- Ataques vinculados usam a habilidade selecionada no compêndio mesmo quando o nome é repetido. Ataques antigos de criaturas sem bônus numérico passam a usar +0.

## Vigília 80 · Alvos em área e histórico de golpes

- A mira indica quem fica de fora. A ficha, os atalhos e os itens usam a habilidade escolhida mesmo quando há nomes repetidos. O mestre pode alterar o filtro antes de confirmar a área.
- O centro do token decide o acerto, incluindo a borda. O cone mantém a mesma abertura depois de lançado. Áreas menores que uma casa preservam a medida configurada.
- Abra o golpe na Crônica para conferir acerto, motivo do crítico, dados, absorções e alterações de PV. O cálculo original fica registrado após uma correção.

## Vigília 79 · Edições após o dano

Assim que a ficha exibir o resultado de dano, cura ou condição, já é possível editar os PV e o estado do herói. A mesa verifica qual resultado cada cliente recebeu antes de editar. Uma atualização atrasada não desfaz o golpe e ainda pode trazer as mudanças do histórico do personagem. A proteção também acompanha correções da Crônica, socorro e testes contra a morte.

## Vigília 78 · Crítico no compêndio

Em **Itens & Armas**, edite a arma e abra **Equipamento**. O mestre pode escolher o menor resultado natural que gera crítico (15 a 20) e o multiplicador dos dados (×2 a ×4). O painel compara o dano normal e crítico e mostra as chances no d20, com vantagem e com desvantagem. **Usar 20 e ×2** aplica esses dois valores à arma selecionada.

Um duelo aberto conserva a regra com que começou. A tela do atacante mostra a chance de crítico no d20 ou indica quando basta acertar. A chance exibida representa apenas o crítico, sem calcular a probabilidade de superar a defesa.

## Vigília 77 · Dados do crítico

A ficha e as ações mostram o crítico da arma. O Machado de Guerra padrão passa a ter crítico ×2 nas mesas novas e antigas. O dano de 1d12 + FOR vira 2d12 + FOR. A paralisia de um alvo adjacente torna o acerto crítico. O multiplicador vem da arma. O botão de rolar e o resultado mostram os dados já multiplicados.

Em **Ações**, confira o alcance e a área. Passe o mouse para ver o saldo após o custo. As habilidades pessoais mostram o recurso certo e as concedidas por condições respeitam o limite de usos na barra.

## Vigília 76 · Resumos da jornada

Abra uma cena no **Diário da jornada → Preparar resumo → Montar resumo**. Escolha o personagem, o lugar, a sequência, as decisões, as cenas marcadas ou as mais recentes. Uma busca no arquivo também vira seleção. A prévia é privada. **Usar no rascunho** preserva a trilha e as legendas das cenas em comum. **Restaurar rascunho anterior** recupera a última montagem neste computador.

O resumo comporta até 12 cenas, em ordem de apresentação. Em histórias mais longas, a seleção preserva a cena de partida ao reunir uma sequência, personagem ou lugar. Decisões aparecem como narração. O mestre pode ocultar ou exibir o personagem em cada página sem alterar o diário.

## Vigília 75 · Caminhos no diário

Em **Diário da jornada**, use **Outras cenas** para rever aparições do mesmo nome público ou voltar a um lugar. A busca ignora acentos e só compara campos do mesmo tipo. **Voltar a** recupera a cena de origem e os filtros.

**Anterior** e **A seguir** ligam as cenas que o mestre encadeou durante a apresentação. Duas cenas podem ter o mesmo título. Cenas antigas sem vínculo continuam com a indicação em texto. O diário conserva as últimas 100 cenas da mesa.

## Vigília 74 · Lugar e personagem

Em **Ctrl+K → Direção de cena**, abra **Lugar e personagem**. Escreva o lugar ou copie o nome do mapa com o alfinete. Escolha alguém da campanha, reutilize uma aparição do diário ou envie um retrato. Para um NPC oculto, digite um apelido. Confira a prévia antes de apresentar. A imagem também fica pública.

O diário e os resumos conservam a identidade usada na cena. Busque pelo lugar ou pelo apelido com **Ctrl+K**, mesmo sem acentos.

## Vigília 73 · Efeitos por turno

O número que flutua no mapa identifica a condição que causou o dano ou a cura. Na Crônica, procure pelo nome da condição e abra o cálculo para conferir resistência, absorção e cura excedente. Há um registro corrigível por aplicação, identificado pela rodada e pelo início ou fim do turno.

## Vigília 72 · Resistir no fim do turno

Cada condição com salvaguarda pede seu próprio teste. A faixa no painel mostra a sequência, as dificuldades e os resultados. A fila aguarda a decisão de Inspiração ou de Resistência Lendária antes de continuar. Se o mestre dispensar uma rolagem, a condição permanece e a Crônica registra a dispensa.

## Vigília 71 · Duração dos efeitos

Clique na ampulheta da iniciativa, inclusive em modo compacto. O número conta os efeitos visíveis com uma rodada restante. Os efeitos mais próximos do fim aparecem primeiro. O jogador pode filtrar por “Só os meus”. O mestre pode digitar a duração ou usar os botões de ajuste e confirmar. O relógio riscado retira a contagem sem encerrar a condição. Duas durações da mesma condição preservam o efeito até a última terminar.

## Vigília 70 · Troca de magia

Ao conjurar outra magia de concentração, confira as condições que vão terminar, o tipo de ação, o custo e o saldo previsto. Cancelar mantém a magia anterior. Se o turno mudar, a mira ficar desatualizada ou o conjurador perder recursos, a janela explica o motivo e pede uma nova escolha. Movimentos fora da área de efeito não interrompem a troca.

## Vigília 69 · Concentração

Na barra ou na ficha, clique na magia para ver quais condições terminam e quais continuam por outra fonte. Manter fecha sem alterar a mesa. A troca manual do mestre também revisa os efeitos anteriores, inclusive em combates pausados. Se houver um teste de concentração pendente, resolva-o primeiro. As habilidades do compêndio avisam na dica quando substituem uma magia.

## Vigília 68 · Ondas elementais

A eletricidade se ramifica pela água, o gelo cresce em cristais, o fogo se espalha e o vapor sobe das casas atingidas. Cada participante vê a onda a partir dos pontos de contato visíveis. A névoa interrompe o trajeto visual. A reação mantém o dano e o histórico e deixa de disparar um crítico fictício.

## Vigília 67 · Reações do terreno

Ao apontar uma magia de área ou um ataque elemental, o traçado mostra por onde a reação pode se espalhar. A mira separa os alvos diretos dos que estão no chão conectado e avisa sobre aliados em risco, mesmo quando a magia poupa aliados. A previsão usa só casas visíveis e para na névoa. O resultado considera o terreno e as posições no momento da reação.

Na Crônica, abra a reação para conferir o dano de cada criatura. O mestre pode corrigir os valores individuais.

## Vigília 66 · Terreno elemental

- Fogo, gelo, ácido e água têm padrões próprios. As casas contíguas do mesmo elemento compartilham o contorno.
- Ao arrastar uma miniatura, o custo e o efeito do terreno visível aparecem juntos. Voltar ao início cancela a prévia. O salto considera só a chegada. No teletransporte, fogo e ácido indicam o risco no início do turno.
- A Crônica registra uma única perda de PV por contato com fogo ou ácido, descontando resistências e PV temporários. No início do turno, a verificação abrange todas as casas da criatura e aplica no máximo um dano de superfície.

## Vigília 65 · Salto e teletransporte

- A mira de salto mostra a trajetória, o retrato no destino e os inimigos visíveis que podem reagir. Se não der para saltar, o painel explica o impedimento.
- No teletransporte, a Crônica usa a mesma distância da prévia, inclusive na diagonal. A área de uma magia combinada aparece na saída ou na chegada e considera o conjurador já na nova posição.
- Quando o destino coincide com a descrição da magia, o texto sobe para deixar a casa livre.

## Vigília 64 · Câmera durante a mira

- Arraste com o botão do meio, inclusive sobre uma miniatura, para mover a câmera com a ação ainda preparada. Fora de combate, também funciona com Espaço e o botão esquerdo.
- O botão direito cancela a mira sem trocar o alvo. Sem uma ação preparada, ele marca ou desmarca o alvo.
- O molde aparece quando o ponteiro entra no mapa e sai junto com ele. Saltos, teletransportes e magias de área usam a posição apontada mesmo ao clicar sobre uma miniatura grande.

## Vigília 63 · Mira de precisão

- Aponte um cone ou linha e segure **Shift** enquanto gira a roda do mouse para ajustar de 15° em 15°. **R** gira 45° e **Shift + R** volta 45°. O painel mostra a direção atual.
- Para o mestre, a roda sobre um molde direcional já colocado gira apenas o molde. A câmera permanece no mesmo zoom.
- A mira reserva espaço para os controles do mapa, a barra de ações e a Crônica. Em janelas estreitas com a Crônica aberta, o mapa e o atalho do herói usam só os ícones durante a mira.

## Vigília 62 · Fogo amigo

Ao mirar uma magia de dano em área, procure o escudo de alerta sobre cada aliado exposto. O aviso inclui o próprio conjurador. A contagem de alvos visíveis fica ao lado do custo, sem cobrir o mapa. Jogadores também veem se o ponto está fora do alcance ou atrás de uma parede antes de clicar. O mestre mantém a liberdade de posicionar a área.

## Vigília 61 · Leitura da mira

Passe o mouse sobre uma miniatura durante a mira para ver distância, elevação, cobertura e dados do teste. Os motivos de vantagem e desvantagem aparecem juntos quando se anulam. O painel acompanha a câmera, preserva nomes ocultos nos avisos de adjacência e mostra quantas casas faltam para chegar ao alcance.

## Vigília 60 · Ataques à distância

O campo **Alcance** define o golpe na mira, no duelo e no mapa. A cutscene manual continua independente. **Ranged** e **Distância** sem metragem usam 18 m. Para golpes mistos, a uma casa vale corpo a corpo e além dela vale distância. O golpe de oportunidade continua corpo a corpo.

Em Regras, confira o alcance da arma ou habilidade. NPCs e monstros usam o alcance atualizado da fonte vinculada. Ataques próprios têm seletor de alcance na ficha.

## Vigília 59 · Caderno de viagem

Em **Notas**, Ctrl + F procura em todas as abas da ficha atual, mesmo sem acentos. **Pista** insere o horário. Você pode recuperar a última aba excluída enquanto a mesa estiver aberta. Ao trocar de ficha e voltar, o caderno lembra a aba selecionada nesta sessão.

**Antigas** permite copiar uma anotação de outro caderno deste perfil para a ficha atual. **Exportar** baixa as abas atuais em JSON legível. Guarde o arquivo em local privado. **Importar** mostra uma prévia antes de adicionar as abas novas e ignora repetições com o mesmo título e texto. Versões diferentes continuam separadas.

Se faltar espaço, exporte antes de sair. Um caderno ilegível fica protegido contra gravações e permite obter o arquivo original para recuperação. A cópia local não é enviada à mesa.

## Vigília 58 · Rascunhos e improviso

A pena e o livro recuperam separadamente o texto e o tom de cada personagem neste computador. O ponto dourado indica texto na pena ou falas pendentes no livro. Se a mesa não confirmar uma resposta, confira o retrato antes de repetir. A lixeira descarta o rascunho e **Desfazer** o recupera antes de começar outro.

No livro, **Guardar a fala em cena** copia a fala atual e o tom para a lista de falas ditas sem repetir o envio. A opção aparece se houver espaço para uma fala diferente ou avisa quando o caderno estiver cheio.

## Vigília 57 · Falas preparadas

Abra o livro ao lado da pena no retrato em cena. Cole uma fala por linha, escolha o tom e clique em **Guardar** ou use Ctrl + Enter. Cada personagem comporta 32 falas de até 500 caracteres. O caderno é local, separado por campanha, perfil e personagem. Use Guardar para incluir o texto na lista de falas.

**Falar** e **Repetir** enviam só aquele trecho para a mesa. Sussurro é um tom público. A marca de fala dita depende da confirmação do servidor. Dá para ocultar as já ditas, mudar a ordem na lista completa, editar e desfazer a última remoção.

## Vigília 56 · Chamados fora de vista

Os sinais distantes aparecem nas laterais com nome, intenção e direção. Perigo vem primeiro. Clique para visitar o ponto ou uma das pontas da trilha. **Voltar à vista anterior** recupera o enquadramento inicial mesmo depois que o sinal some. Mover a câmera manualmente ou mudar o zoom encerra a visita. A câmera dos outros participantes fica onde está.

## Vigília 55 · Trilhas do mestre

Em **Marcar**, clique na primeira casa e escolha **Traçar rota** (5). Marque até 12 pontos distintos. Backspace desfaz o último ponto, Esc cancela e Enter mostra o caminho por 12 segundos. Só recebe quem vê todo o percurso no mesmo mapa. O mestre escolhe os trechos à mão. A trilha não calcula obstáculos, não desloca peças e não consome movimento.

## Vigília 54 · Referências no mapa

- No Ctrl+K, abra uma regra e escolha **Manter no mapa**. O painel é local e arrastável. Abra mais de uma referência para alternar entre elas pelas abas. O X fecha somente a aba atual.
- Na lista de ações do jogador, o livro consulta a habilidade pessoal ou a entrada pública do compêndio sem usá-la. Os favoritos pessoais ficam vinculados ao herói.
- Clique no título para recolher ou expandir. Ao começar a mirar, o painel se recolhe. Durante duelos, salvaguardas e cenas ele sai de vista. Regras retiradas pelo mestre deixam o painel.
- As abas duram enquanto a mesa estiver aberta. Use a estrela para reencontrar uma referência no Ctrl+K depois.

## Vigília 53 · Consulta de regras

- No Ctrl+K, abra uma habilidade, item, condição ou perícia. A referência usa a ficha atual do jogador para estimar a CD e a faixa de dano base. O mestre vê as fórmulas. Consultar não faz rolagens nem consome recursos.
- Siga os vínculos de condições, habilidades e salvaguardas. Esc retorna à página anterior e depois à busca.
- Habilidades, itens e condições privados ficam fora da busca dos jogadores, inclusive quando já estavam nos favoritos. A consulta se atualiza se o mestre editar ou ocultar uma entrada.

## Vigília 52 · Favoritos da mesa

- Abra Ctrl+K e clique na estrela ou use Ctrl+D na linha selecionada. Ferramentas, missões e referências fixadas aparecem primeiro. Para remover, repita o gesto.
- A busca aceita termos em outra ordem (“fogo bola”), apelidos (“música”, “pedir teste”) e pequenos erros de digitação. Fórmulas como 2d6+3 continuam abrindo os dados.
- Os favoritos ficam neste dispositivo, separados por campanha, jogador e papel. Cada entrada usa a versão atual do compêndio. Referências removidas deixam de aparecer.

## Vigília 51 · Janelas da mesa

- Arraste o puxador para reposicionar a ficha rápida, o elenco, as salvaguardas ou a fila de pedidos. Esc durante o arrasto cancela o movimento.
- Com o puxador em foco, use as setas para ajustes finos ou Shift + seta para passos maiores. Duplo clique ou Home restaura a posição daquele painel.
- Ao reduzir a janela, os painéis voltam para a área visível. A posição preferida reaparece quando houver espaço. Use Ctrl+K e procure “Restaurar posições dos painéis” para limpar as posições locais, inclusive as dos painéis fechados.

## Vigília 50 · Salvaguardas em grupo

- O próprio herói vem primeiro. Recolha um teste pendente para consultar o mapa e use Retomar teste para voltar. Para concentração, a confirmação de abandono continua valendo.
- Filtre os alvos por pendências, sucessos e falhas. Quem ainda pode gastar Inspiração continua nas pendências.
- O mestre vê quem está na mesa. Rolar ausentes resolve os testes sem jogador presente, inclusive fichas sem dono. O servidor confere a presença antes de reservar as rolagens.
- O mestre pode continuar rolando todos os pendentes. Encerrar com testes pendentes pede confirmação.

## Vigília 49 · Quem ainda pode reagir

- Na Contramágica, o mestre vê quem controla cada herói, inclusive se o jogador saiu. A lista acompanha a reconexão.
- Use Passar ao lado de um herói para dispensar só a resposta dele. Uma rolagem ainda em preparação é fechada, sem gastar a reação ou a mana. As demais opções seguem abertas.
- Passar todas as reações deixa a magia prosseguir. Cada jogador pode dispensar apenas a própria resposta.

## Vigília 48 · Magias em espera

- Ao conjurar, o jogador vê o nome da magia enquanto a mesa decide sobre a Contramágica, inclusive em magias sem teste de acerto.
- Se a magia de acerto automático passar, o servidor abre o duelo já pago mesmo que a janela do conjurador feche. A retomada preserva a reação de Escudo.

## Vigília 47 · Controles do mapa e escolha do herói

- Mapa, zoom e Meu herói acompanham o centro da barra de ações. Quando falta espaço, os controles sobem para uma linha própria. Passe o mouse sobre o nome abreviado para ler o nome completo.
- A seleção distingue fichas livres, reservadas e em uso. Se o antigo jogador estiver offline, o mestre pode autorizar a transferência. A volta dele antes da confirmação impede a troca.
- Ao importar uma cópia de uma ficha já presente, o jogador é orientado a usar a versão da mesa para preservar o progresso.

## Vigília 46 · Trazer do Chronicles

- No aplicativo do computador que hospeda a mesa, abra **Mestrar → Trazer do Chronicles**. Escolha a campanha, confira os arquivos e confirme a cópia. Use **Abrir cópia** quando quiser começar.
- Cada campanha recebe uma nova identidade e fichas próprias no cofre. Os jogadores escolhem seus heróis novamente. A biblioteca principal permanece intacta.
- Somente as mídias locais referenciadas pela campanha são copiadas. Se alguma faltar, restaure os arquivos na edição principal e clique em Atualizar ou escolha copiar mesmo assim. As notas privadas e os heróis avulsos do cofre antigo ficam na edição de origem.
- Repetir a importação do mesmo arquivo oferece a cópia já existente. Se o arquivo original mudar, a próxima importação gera uma nova cópia independente.

## Vigília 45 · Abertura do combate

- A abertura mostra o d20, o modificador, o total e o desempate pelo dado. “Ver ordem” pula a animação. “Meu lugar” centraliza o seu herói na lista visível.
- O mestre vê a ordem completa. Cada jogador vê quem descobriu. Quando o primeiro combatente está oculto, a coroa não passa para outro personagem.
- Fechar com Esc ou “Ir para o mapa” só fecha na própria tela. A abertura acompanha o combate e sai ao mudar de mapa ou encerrar a batalha.

## Vigília 44 · Seguir a iniciativa

- Passe o mouse no cartão de iniciativa para iluminar a miniatura correspondente. Passar sobre a miniatura realça o cartão. A seleção do alvo é independente.
- O marcador ao lado da rodada leva a câmera local até quem está agindo. Use a seta para voltar ao ponto anterior.
- Um turno secreto aparece como “Combatente oculto” para quem não descobriu a miniatura. O herói anterior deixa de aparecer como ativo. Espaço respeita a ordem e o começo da rodada sem adiantar os efeitos do herói seguinte.

## Vigília 43 · Impactos em grupo

- Quando vários alvos recebem dano ou cura juntos, os resultados procuram espaço livre entre os nomes e as miniaturas. O cálculo considera a trajetória dos números, a iniciativa e a barra de ações.
- Em fileiras apertadas, um resultado pode aparecer ao lado com um fio dourado até a miniatura. O ajuste é local e segue o zoom da mesa.

## Vigília 42 · Encontrar um aliado

- No painel Socorro, o marcador ao lado do retrato centraliza o mapa em um aliado visível, mesmo fora do alcance de Medicina. Voltar restaura o enquadramento inicial. A câmera é local e o botão não gasta ação.
- Mover a câmera ou mudar o zoom encerra a visita. Se o aliado sair de vista ou deixar de precisar de ajuda, o mapa volta ao ponto anterior.
- Em golpes consecutivos, os números abrem espaço de acordo com a altura do resultado, inclusive com escudo e texto em várias linhas.

## Vigília 41 · Socorro

A barra prioriza aliados com mais falhas contra a morte. A ficha, o grupo e o menu do token também abrem o teste de Medicina. Confira a chance de sucesso e o custo antes de rolar. Cancelar não gasta ação. O sucesso recupera 1 PV, e a falha concede vantagem no próximo teste contra a morte. Uma mudança de alcance, turno ou condição pode cancelar a prévia. A primeira confirmação válida resolve a tentativa na mesa inteira.

## Vigília 40 · Testes contra a morte

A barra, a ficha e os dados consultam a mesma regra de turno. O teste mostra o efeito de cada faixa do d20 considerando as marcas atuais e o que o mestre configurou para o terceiro sucesso. A vantagem de socorro vale para um teste. A janela fecha se o herói for curado ou a situação mudar. O mestre ainda pode rolar fora da vez do personagem. A mesa registra uma única rolagem aceita junto com a atualização do herói.

## Vigília 39 · Resultado do golpe

A tela de dano separa o valor rolado, a Esquiva, as afinidades, a proteção temporária e a perda efetiva de PV. A informação vem do acontecimento na Crônica. Um golpe posterior não altera o resultado anterior. Alvos com PV ocultos mostram só a rolagem. Na cura direta, o lançador vê quanto recuperou e quanto excedeu o limite. Os outros participantes recebem o valor efetivo no aviso de canto quando os PV são públicos.

## Vigília 38 · Defesa durante o ataque

O mestre e o defensor veem a nova CA, o custo e o saldo do Escudo Arcano. A prévia indica se o golpe vai passar, mesmo com o bônus personalizado. A Esquiva mostra a faixa de dano antes e depois de reduzir à metade, antes de resistências e PV temporários. A primeira decisão válida resolve a reação para a mesa inteira. Deixar passar conserva a reação.

## Vigília 37 · Nomes no mapa

As placas de turno e alvo dividem o espaço com os vizinhos. Ao aproximar o cursor, o personagem ganha prioridade. Perto do topo, os números de dano e cura passam para baixo da miniatura quando não há espaço acima. A distribuição é local e respeita a visibilidade de cada jogador.

## Vigília 36 · Queda Suave

O painel mostra a altura, a faixa de dano antes de reduções e quantas quedas ainda aguardam resolução. O mestre vê as opções de resgate e pode conceder **Pouso seguro**. Cada jogador pode gastar a própria reação. Se um aliado amparar a queda enquanto o dado está aberto, a rolagem pendente é cancelada. O limite de 18 m é medido até a posição no ar. O próprio herói pode reagir mesmo em quedas mais altas.

## Vigília 35 · Contramágica

Quando uma magia pode ser anulada, o confronto dá lugar à reação. O painel mostra o círculo estimado, a dificuldade ou anulação automática, o custo e o saldo. Se houver vários candidatos, passar como jogador só dispensa o seu personagem. O mestre pode deixar a magia passar para todos. Uma decisão já resolvida fecha o dado pendente. O resultado pode ser fechado individualmente.

## Vigília 34 · Golpe de oportunidade

O painel identifica quem reage e quem saiu de alcance. O mestre ou o jogador responsável escolhe um golpe ou **Passar reação**. A faixa de dano, o tipo e a desvantagem por falta de proficiência aparecem na escolha. Passe o mouse para consultar a fórmula. Os demais veem apenas a espera. Uma reação independente não descarta este golpe. Se mestre e jogador escolherem ao mesmo tempo, vale o primeiro confronto aceito pelo servidor.

## Vigília 33 · Passagem de turno

**Espaço** passa a vez. Se houver uma decisão pendente na iniciativa, resolva-a antes de avançar ou voltar. **Esc** cancela a mira. Ao arrastar uma miniatura, solte o mouse antes de passar a vez. Reações de oportunidade só saem da fila quando resolvidas ou dispensadas explicitamente. Se o alvo ou o combatente saiu do mapa, o mestre pode descartar a reação.

## Vigília 32 · Plano no mapa

No seu turno, feche **Ações** para ver as opções marcadas junto à barra. Clique em uma para usá-la, na bandeira para editar ou na seta para recolher. A bandeira ao lado de **Ações** restaura a faixa. A mira esconde os atalhos até você terminar ou cancelar. Os números de 1 a 9 continuam associados aos favoritos.

## Vigília 31 · Planejar o turno

Abra **A** e marque as opções com a bandeira. Durante seu turno, a previsão destaca onde faltaria uma ação, reação, movimento ou recurso. Mova uma opção para antes com a seta. A previsão considera ataques extras e Surto de Ação. Um passo marcado não consome nada na simulação dos seguintes. O rodapé soma todas as opções para comparação. Você pode usar qualquer opção disponível separadamente.

## Vigília 30 · Golpes em sequência

Quando vários golpes ou curas chegam juntos, os números sobem um de cada vez sobre cada personagem. Alvos diferentes continuam reagindo em paralelo. Os PV e o registro na Crônica são atualizados imediatamente. Trocar de mapa ou voltar ao menu limpa as animações pendentes.

Na resolução local, quedas e salvaguardas já mostram o dano sem esperar que se feche um duelo.

## Vigília 29 · Números de combate

- Os valores sobem suavemente e desaparecem acima do nome. O dano aparece em cobre, a cura em verde e a proteção em azul.
- Em golpes rápidos, o valor anterior sobe para abrir espaço. O escudo acompanha o golpe que consumiu os PV temporários.

## Vigília 28 · Resultado de magias

- Depois dos testes, o escudo indica sucesso ou falha. O losango mostra a concentração mantida ou perdida. Passe o cursor sobre o token para ler o resultado.
- Na Crônica, abra Resultados por alvo → Rever no mapa. Os indicadores reaparecem por sete segundos, só na sua tela, nas posições atuais dos tokens.
- Coração e escudo separam a perda de PV da absorção por PV temporários. As correções do mestre atualizam essa conta sem somar o ajuste duas vezes. PV ocultos permanecem sem números nos indicadores.

## Vigília 27 · Ensaio de combate

- Em Ctrl+K → Teatro de golpes → Mapa, experimente acertos, bloqueios e erros. O botão de repetir funciona tanto no mapa de treino quanto nas cenas.
- As silhuetas no mapa seguem a família da arma. O mestre ainda pode escolher uma cutscene diferente no compêndio. O ensaio usa peças fictícias e fica só na sua tela.

- Se mestre e jogador fecharem o ataque juntos, a mesa recebe uma única animação. Fechar um ataque antigo não encerra o próximo.

## Vigília 26 · Impactos no mapa

- Cortes, flechas e arremessos seguem em linha reta no mapa e nas cenas. No bloqueio, a lâmina recua e as faíscas voltam na direção do atacante.
- Fogo, gelo e raio têm rastros e impactos próprios. As mudanças são visuais e preservam o momento de aplicação do dano.

## Vigília 25 · Replays na Crônica

Em **Crônica → Combate**, use **Cenas** para filtrar os acontecimentos com animação. Busque o golpe, o alvo ou a animação e clique em **Rever golpe**. Pause, arraste a barra ou use a câmera lenta. O valor do replay é a rolagem original. As correções de dano continuam no histórico.

Cada participante guarda até 120 cenas recebidas nesta sessão. A reprodução é privada e não reaplica efeitos. Ao voltar ao lobby ou trocar de campanha, a lista local é descartada. Golpes simultâneos entram em fila. Se estiver lendo um registro antigo, **Ir ao mais recente** volta ao fim da Crônica.

## Vigília 24 · Escolas de magia

Em **Ctrl+K → Teatro de golpes**, alterne entre **Corpo a corpo**, **À distância** e **Magia**. Enquanto o Teatro estiver aberto, cada grupo lembra o último movimento escolhido. O histórico mostra a animação que acompanhou cada golpe.

Em **Compêndio → Poderes & Magias → Som e animação**, há seis novas cenas de magia. Veneno deixa bolhas, Necromancia evoca uma caveira, Luz radiante abre um halo, Maldição marca o alvo com um olho, Trovão gera ondas e Sangue desenha uma espiral. Todos esses efeitos são visuais.

## Vigília 23 · Golpes corpo a corpo

Machado, martelo, lança, adaga, cajado e punho ganharam movimentos próprios. A escolha automática considera a família da arma vinculada ao golpe. Uma lança ou adaga arremessada mantém a animação à distância.

Em **Teatro de golpes → Corpo a corpo**, escolha o movimento e experimente fogo, gelo ou raio. Clique outra vez no elemento para removê-lo. A escolha do elemento é visual e não muda o dano. Para fixar a combinação na habilidade, use **Compêndio → Som e animação → Cutscene de bom golpe**.

## Vigília 22 · Trajes dos heróis

Em **Ficha → Retrato e história → Traje na cutscene**, escolha entre seis trajes e teste espada, arco e raio. Os detalhes acompanham a moldura do token. **Por ataque** preserva os visuais originais.

O traje aparece para a mesa quando o atacante está visível. O Teatro de golpes permite experimentar outros trajes em particular. Selecione um golpe no histórico para restaurar o visual original.

## Vigília 21 · Adversários na cutscene

Em **Bestiário → Criatura**, escolha o adversário e confira a prévia. O modo automático reconhece o nome do token. Em **Ctrl+K → Teatro de golpes**, combine as nove aparências com qualquer golpe sem mudar a campanha.

O Guardião representa heróis, criaturas ocultas, áreas com vários alvos e mapas com escuridão ativa. Os replays guardam a aparência usada no golpe.

## Vigília 20 · Lugares de combate

Os 14 cenários têm fundos em pixel art para os bons golpes. Em Cena → Atmosfera & Clima → Fundo das cutscenes, o mestre pode usar o cenário do mapa ou selecionar outro só para os filmes. Clique na miniatura para assistir em privado. No Teatro de golpes dá para experimentar lugares sem alterar a mesa. A reprodução de um ataque mantém o cenário, a luz e o clima da hora do golpe.

## Vigília 19 · Cutscene por habilidade

No Grimório, abra Regras & Compêndio → Poderes & Magias → Editar entrada → Som e animação. Escolha uma das 13 cenas e confira a prévia privada. Automática mantém o comportamento antigo. Sem cutscene desliga apenas a cena de bom golpe dessa habilidade. A animação no mapa é independente.

A escolha vale para os próximos ataques. Para magias de área ou com salvaguarda, selecione uma cena específica para ativar a exibição. A mesa vê uma cena por conjuração se o dano rolado superar metade do máximo e houver alvo atingido. Críticos continuam com Black Flash.

## Vigília 18 · Tempo de impacto

Os bons golpes duram 2,26 segundos na mesa e no Teatro de golpes. A arrancada mantém a velocidade, com mais tempo para ler a preparação e a recuperação. O efeito de gelo viaja como uma lasca e o raio se ramifica. O tempo do combate continua independente do filme.

O baú usa o ouro do Tesouro do Grupo no Diário. Abra pela mochila ou por Ctrl+K. Todos podem guardar e ver os itens, incluindo as notas. Inicialmente o mestre distribui e ajusta o saldo. Se ele liberar as retiradas, cada jogador pode levar recursos para a própria ficha. Confira as transações recentes na Crônica.

## Vigília 17 · Combate no mapa

O piso volta a ficar livre no centro. Golpes corpo a corpo cortam sobre o alvo, com o elemento reservado ao impacto. A cena de um golpe forte aparece maior, abaixo do botão da Crônica ou ao lado do painel aberto.

## Vigília 16 · Entregas entre heróis

- Abra **Ficha → Inventário → Entregar itens e ouro** ou procure **Entregar** no **Ctrl+K**. O botão **Transferir** na mochila já marca uma unidade. O mestre pode escolher de qual ficha retirar os itens.
- Escolha o destinatário e ajuste as quantidades. Pode incluir ouro ou enviar apenas moedas. A conferência mostra peso, saldo, avisos de equipamento e proficiência. Nada sai da ficha antes de **Confirmar entrega**. A entrega é direta, sem etapa de aceite, como na transferência anterior.
- O item chega guardado. As anotações acompanham o item. Ao dividir uma pilha de consumíveis com cargas, a unidade aberta fica com quem envia. Se enviar tudo, a unidade aberta também vai.
- Em **Histórico**, veja entradas e saídas recentes da ficha. Os dados vêm dos últimos 120 eventos da Crônica. O comprovante da mesa inclui os itens e o ouro. As anotações ficam fora do comprovante.
- A entrega exige conexão. Se o item ou o saldo mudar durante a conferência, volte em **Editar** para revisar. Se faltar a confirmação do servidor, confira o histórico antes de tentar de novo.

## Vigília 15 · Viagem do grupo

1. No **Atlas**, escolha **Viajar** em um mapa tático. Também dá para abrir **Ctrl+K → Viagem do grupo** ou usar **Trazer Tokens** no destino. Uma cena ilustrada continua disponível para exibição pelo Atlas.
2. Selecione quem vai. Confira o número de cada herói na prévia. Clique no ponto de chegada ou use as setas com o mapa em foco. **Guardar entrada** salva um ponto nomeado neste computador, por campanha e mapa. As marcas do mestre também podem servir de referência.
3. A prévia evita fogo, gelo e ácido por padrão. Para enviar alguém ao perigo, desmarque a opção e confira os avisos de superfície. A transferência não rola dano de percurso.
4. Com **Mostrar o destino a todos**, o grupo inteiro acompanha a câmera do mestre. Com a opção desmarcada, cada jogador segue o mapa do próprio token. O mestre abre o destino nos dois casos.
5. Confira a origem se houver cópias antigas de uma ficha. Ao confirmar, a miniatura indicada substitui as cópias do viajante nos demais mapas. Quem fica mantém as próprias miniaturas. O servidor confere o grupo e as posições de novo antes de aplicar a viagem inteira. Durante um ataque ou uma salvaguarda, conclua a rolagem primeiro.

## Vigília 14 · De volta à mesa

- Se a conexão cair durante a partida, a Vigília tenta voltar sozinha. O farol mostra o tempo e as tentativas. Você pode sair pelo botão **Voltar ao menu**. O servidor continua rodando os turnos dos demais.
- Ao voltar, confira o mapa, a rodada de combate, a diferença de PV e mana do seu herói e a contagem de novas rolagens visíveis no histórico. Clique em **Abrir Crônica** no resumo para conferir os acontecimentos. Os valores mostram o saldo entre os dois momentos e só comparam o mesmo personagem.
- O último estado confirmado pela mesa tem prioridade. Um arrasto interrompido não substitui a posição atual do token. Se a sessão foi encerrada ou substituída durante a queda, entre novamente pelo menu. A tolerância do servidor para a queda do mestre continua em 20 segundos.
- **Mestre** — abra a contagem de conectados na barra superior. A seção **Fora da mesa** registra as 12 últimas ausências observadas nesta campanha enquanto o painel está ativo. O aviso some no retorno da pessoa. O × dispensa o aviso e mantém o vínculo da ficha. A ausência pode indicar uma saída voluntária ou uma queda de rede.

## Vigília 13 · Reforços e emboscadas

**Ctrl+K → Reforços e emboscadas** abre o painel do mestre. Também dá para digitar o nome de uma criatura ou de um encontro no Ctrl+K e escolher **Posicionar**. No Bestiário, escolha **Posicionar no mapa** em uma criatura ou encontro salvo. As opções de invocar no centro continuam disponíveis.

1. Escolha bloco, linha, cunha ou círculo. Gire em passos de 90° ou use **Espaçar** para separar as fileiras. Ajuste a composição antes de personalizar posições. Trocar a formação, girar e adicionar criaturas refaz a distribuição.
2. Clique no mapa para fixar a prévia. Selecione um número na lista ou uma criatura na prévia e clique no destino para mover só aquela. Um clique em uma casa vazia sem seleção desloca a formação inteira. Use as setas no cabeçalho para mudar o painel de lado.
3. Vermelho indica conflito. **Ajustar posições bloqueadas** procura casas livres. Revise os destinos antes de confirmar. A mesa recebe o grupo inteiro de uma vez. Se algum lugar ficou ocupado, o servidor pede nova revisão.
4. Para preparar reforços, dê um nome, preencha a rodada se quiser um lembrete e use **Guardar para depois**. A formação fica neste computador, por campanha e mapa. Ela não cria tokens nem entra na iniciativa. O aviso é privado e o mestre decide a hora de entrar.
5. **Visíveis** ou **Ocultos** define a chegada. Um grupo oculto já ocupa espaço e participa do combate. Para revelar todos juntos, volte ao painel e confirme em **Grupos ocultos**. Para manter o grupo fora da iniciativa até a rodada certa, prefira guardar a formação.
6. Quando já existe combate, só os reforços rolam iniciativa. O turno em andamento, suas ações e o movimento restante são preservados. Depois de entrar, a preparação local é consumida. O modelo do Bestiário continua disponível.

## Vigília 12 · Em cena

Na barra do herói, abra **Cena → Em Cena**. Escolha o lado, o tom e uma fala inicial de até 500 caracteres. Pelo menu do token, o mestre também pode colocar NPCs em cena. O ponto ao lado de uma posição indica que ela está ocupada. Se dois personagens entrarem juntos pelo mesmo lado, o segundo usa a outra posição livre. O mestre pode substituir um retrato. Um jogador só pode alterar o próprio herói.

- A **pena** abre a próxima fala. Enter envia e Shift+Enter pula linha. O texto permanece até ser substituído ou até o personagem sair de cena.
- **Sussurro** dá um tom à fala pública. Para uma conversa particular, escolha o destinatário no chat.
- Use **Falar e reagir** no mapa ou **/falar** no chat para uma intervenção breve. Depois que os balões terminam, volta a fala que estava no retrato.
- A seta recolhe o retrato só para você. O X tira aquele personagem da cena de todos. Se o token estiver oculto, o retrato só aparece para o mestre e quem puder ver esse token.

## Vigília 11 · Vozes no mapa

Abra o menu de um token e escolha **Falar e reagir**. Como mestre, clique duas vezes no mesmo token para abrir o menu. Como jogador, clique no seu herói. Enter envia, Shift+Enter pula uma linha. A fala de até 140 caracteres aparece apenas no mapa. Para registrar a frase também no chat, use **/falar**.

Cada personagem pode manter uma fala e um gesto ao mesmo tempo. O número ao lado do nome indica quantas frases estão na fila. O balão mantém a fala atual e até cinco frases seguintes, dando preferência às mais recentes. A leitura de frases longas ganha tempo extra. Um novo gesto substitui o anterior. O mestre pode falar por qualquer token. Os jogadores só podem falar pelos próprios heróis.

## Vigília 10 · Conversas da mesa

Em **Crônica → Chat**, use a seta ao lado de uma mensagem para responder em sussurro. Confira o destinatário acima da caixa de texto. **O mestre também recebe os sussurros entre jogadores**. Para voltar ao público, selecione **Todos na mesa**. A lupa busca texto e nomes. O filtro de sussurros muda somente a leitura. Ao ler mensagens antigas, use **Novas mensagens** para voltar ao fim.

O comando `/w "Azar Voss" texto` aceita nomes com espaços. Em caso de nomes iguais, selecione a pessoa na lista. Um sussurro efetuado pelo seletor fica vinculado à pessoa, inclusive se ela trocar de herói. Mensagens antigas sem identificador de destinatário continuam acessíveis ao mestre e ao remetente identificado. A versão evita mostrar esses registros a um jogador apenas por ter o mesmo nome. O histórico da mesa guarda as últimas 150 mensagens.

**Balão no mapa** mostra a fala pública sobre o token do jogador. Sussurros nunca geram balão. O comando `/falar` continua disponível.

## Vigília 9 · Bandeja de dados

Abra **Crônica → Dados**. Escolha uma ficha no seletor do mestre para usar os atributos dela. Cada jogador usa a própria ficha. A bandeja mostra os limites e a média da fórmula. Preencha a CD para ver a chance de sucesso. A previsão considera a vantagem ou desvantagem do primeiro d20 individual e não consulta a defesa do alvo. Para combinações muito grandes, só os limites e a média são exibidos.

Use a pena para nomear até 16 fórmulas por campanha neste computador. **Salvas** recupera a fórmula e sua CD. A vantagem segue o modo atual. Carregar uma fórmula oculta liga o sigilo do mestre. Carregar uma pública mantém a visibilidade que já estava selecionada. Confira essa indicação antes de rolar. A janela de confirmação conserva os bônus exibidos mesmo se outra pessoa editar a ficha nesse intervalo.

## Vigília 8 · Na última sessão

O mestre pode abrir **Ctrl+K → Na última sessão** ou escolher **Preparar resumo** no Diário da jornada. A primeira montagem começa com as três cenas mais recentes. Escolha até 12 cenas no arquivo, retire as que não quiser, mude a ordem e ajuste a legenda de cada uma. Use **Decisão** para recuperar a escolha do grupo ou **Narração** para restaurar o texto original. O rascunho fica neste computador e usa as cenas que ainda estão no diário.

Selecione uma trilha para todo o resumo e clique em **Apresentar a todos**. O mestre conduz as páginas. Quem chegar depois verá a página atual. O botão **Mapa** recolhe a apresentação na tela de quem clicou. Encerrar o resumo restaura a trilha da mesa. Nenhuma cena é duplicada, nenhum voto é reaberto e as legendas editadas ficam separadas da narração original.

## Vigília 7 · À distância

Abra **Ctrl+K → Teatro de golpes** para ver as dez cenas. Arco, besta, tiro, adaga e lança têm movimentos próprios. Ataques personalizados usam a família da arma vinculada e o nome para escolher a cena. O clima acompanha o mapa. A mesa inteira vê o golpe depois que o duelo fecha.

No mapa, vermelho indica PV perdidos, verde indica cura efetiva e o escudo azul soma a proteção gasta nos últimos 2,1 segundos. Se receber dois golpes seguidos, cada impacto gera seu próprio teste de concentração enquanto a magia durar. Fechar um teste de herói sem rolar pede confirmação.

## Vigília 6 · Impactos no mapa

O escudo azul indica PV temporários. No impacto, o token separa os PV gastos da parte absorvida pelo escudo. O pulso verde marca a cura efetiva. Uma cura de 10 num herói com apenas 2 PV faltando aparece como +2 PV no mapa e na Crônica. O valor rolado continua na rolagem.

Em duelos, a alteração de PV é imediata e o aviso no mapa acompanha o impacto após fechar a janela. O aviso de um token oculto é reservado ao mestre. Ao ocultar os PV, os demais veem apenas “Impacto” ou “Cura” nesse aviso.

## Vigília 5 · Teatro de golpes

O céu, a luz e o clima da animação acompanham o mapa do alvo no momento de concluir o golpe. Cada pessoa pode abrir **Ctrl+K → Teatro de golpes** para rever até oito bons golpes desta sessão. Use a barra para escolher um instante. Clique em **1×** para alternar a velocidade. O histórico fica na memória e é limpo ao sair da mesa.

As opções de efeito, clima e luz servem para experimentar a animação só na sua tela. Para explorar exemplos no navegador, abra **release/previews/teatro.html**.

## Vigília 4 · Bom golpe

Ao concluir um ataque comum, a mesa inteira vê uma pequena animação de pixel art por 2,26 s sobre o mapa se o dano superar metade do máximo. O cavaleiro avança nos golpes de perto. À distância, o conjurador reúne energia e dispara. A animação não captura cliques nem exige confirmação. Em 2d4 ela aparece com 5, 6, 7 ou 8. Entram os bônus da fórmula. A comparação usa o dano exibido no duelo, antes de resistências e do limite de PV do alvo. Críticos mantêm só o Black Flash. Cura e ataques que erram não ativam a cena.

Abra **release/previews/bom-golpe.html** no navegador para rever a animação. Para gerar a prévia após compilar, execute **node tests/previewDuel.cjs**.

## Vigília 3 · Durante o turno

- **A** abre as ações do herói. Use a bandeira para preparar até três opções enquanto a mesa joga. A soma dos recursos ajuda a comparar custos. Escolher uma opção do plano inicia o uso normal da habilidade. O plano é privado, temporário e não reserva recursos.
- Use **Home** ou **Meu herói** para voltar à sua miniatura no mapa atual. **Espaço** continua passando o turno.
- Quando receber várias pistas, avance de uma em uma. Antes de fechar cada uma, use **Guardar nas minhas pistas** se quiser reler. Em **Ctrl+K → Minhas pistas**, vincule uma pista a uma missão e anote deduções. Este arquivo pertence ao perfil local, campanha e herói. As imagens dependem dos arquivos originais no servidor.
- No diário ou na lista de missões, escolha **Acompanhar no mapa**. Clique no objetivo para abrir a missão correspondente. O lembrete fica oculto durante o combate.

## Verificação local

Para testar entregas com o aplicativo completo, use `tests/vigilia.cjs --delivery` no Electron. O cenário de três clientes fica em `tests/playerDesk.cjs --parcel`. Teste o Atlas com `node_modules\.bin\electron.cmd tests/vigilia.cjs --travel`. Após os builds do cliente e do servidor, execute `node_modules\.bin\electron.cmd tests/vigilia.cjs` para simular o fluxo de cena, mapa, testes e diário com dados temporários. O teste com três clientes está em `tests/multiplayerCombat.cjs`. O fluxo de jogador, plano pessoal, pistas e missões está em `tests/playerDesk.cjs`. Execute `node_modules\.bin\electron.cmd tests/playerDesk.cjs --reconnect` para interromper a rede de um jogador, conferir o retorno e testar o encerramento e a reabertura da sala durante uma queda.
