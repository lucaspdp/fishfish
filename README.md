# 🎣 Fish Fish

Jogo de pesca multiplayer 3D em mundo aberto, direto no navegador. Feito com **three.js** e **socket.io**, sem etapa de build.

> Projeto experimental: o jogo foi feito com o auxílio do [Claude](https://claude.com/claude-code) (Anthropic), para testar os limites do que um assistente de IA consegue construir — do servidor aos modelos 3D, tudo gerado por código, sem nenhum asset externo.

Explore uma ilha com lagoa, rio, manguezal, recife, mar aberto, águas geladas e uma fossa abissal; pesque 80 espécies, evolua o equipamento, compre barcos e dispute torneios com outros jogadores em tempo real.

## Recursos

- **80 espécies** em 8 regiões, com 6 raridades (de Comum a Mítico), peso e comprimento variáveis, dieta, horário e clima preferidos.
- **Briga em 3D**: barra de tensão, fôlego do peixe, desgaste da linha, corridas e saltos com aviso. Uma câmera extra mostra o peixe de perto durante a luta.
- **Equipamento**: 12 varas, 6 molinetes, 6 carretilhas, 11 linhas, 6 anzóis e 14 iscas. A capacidade do conjunto é o elo mais fraco entre linha, vara e freio.
- **6 barcos**, da canoa ao iate de pesca oceânica, cada um liberando novas regiões.
- **Contas e progresso salvo**: nível (até 50), moedas, Fishpédia com recordes, conquistas, missões diárias e posição no mapa ao relogar.
- **Multiplayer**: jogadores visíveis em tempo real (inclusive a briga e os saltos do peixe), chat com balões de fala, ranking e torneio a cada 15 minutos.
- **Inventário e hotbar**: caixa de peixes com capacidade em quilos; teclas `1`–`0` alternam entre a vara e peixes que você segura na mão, em tamanho real, com nome, peso e raridade à vista de todos.
- **Mundo vivo**: ciclo de dia e noite de 20 minutos, clima (sol, chuva, tempestade, neve), água e céu em shader próprio.
- **Câmera** em terceira pessoa com zoom; aproximar além do máximo entra em primeira pessoa.
- **Áudio** totalmente sintetizado com WebAudio (sem arquivos de som).

## Como rodar

Requer Node.js 20 ou superior.

```bash
npm install
npm start        # http://localhost:3000
```

Para desenvolvimento, com reinício automático do servidor:

```bash
npm run dev
```

Outros jogadores na mesma rede entram por `http://SEU_IP:3000`.

### Variáveis de ambiente

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `3000` | Porta do servidor |
| `DB_FILE` | `data/db.json` | Arquivo onde contas e progresso são salvos |
| `DEV_CHEATS` | — | `1` desliga o anti-teleporte. Só para testes automatizados |

## Controles

| Tecla | Ação |
|---|---|
| `W` `A` `S` `D` | Andar ou pilotar o barco (`Shift` corre) |
| Clique / `Espaço` | Segurar para arremessar, fisgar, recolher |
| `A` / `D` na briga | Inclinar a vara contra o peixe |
| Botão direito + arrastar | Girar a câmera |
| Roda do mouse | Zoom (além do máximo: primeira pessoa) |
| `1` | Pegar / guardar a vara |
| `2`–`9`, `0` | Segurar um peixe da hotbar |
| `E` | Falar com lojistas |
| `B` | Embarcar / desembarcar |
| `H` | Voltar para a vila |
| `I` `F` `J` `R` `M` | Mochila, Fishpédia, Missões, Ranking, Mapa |
| `Enter` | Chat |
| `F1` | Ajuda |

## Estrutura

```
server/   servidor express + socket.io (contas, sorteio de peixes, economia, torneios)
shared/   código usado por cliente e servidor: dados do jogo, mapa e física da briga
public/   cliente three.js (cena, modelos, interface, áudio)
tools/    scripts de teste e simulação
data/     banco JSON criado em tempo de execução (fora do git)
```

O servidor é a autoridade sobre contas, sorteio dos peixes, dinheiro e progresso. As senhas são guardadas com scrypt e o banco é um arquivo JSON gravado de forma atômica.

## Ferramentas

```bash
node tools/fightsim.mjs                           # simula a briga com vários perfis de jogador
URL=http://localhost:3000 node tools/attack.mjs   # regressão de pacotes malformados contra o servidor
URL=http://localhost:3000 node tools/smoke.mjs     # teste no Chrome headless (requer /usr/bin/google-chrome)
```

## Desenvolvimento contínuo

O Fish Fish está em desenvolvimento contínuo: novas funcionalidades, melhorias de jogabilidade, gráficos e balanceamento, além de correções, chegam aos poucos. Sugestões e relatos de problemas são bem-vindos nas *issues* do repositório.

## Limitações conhecidas

- A briga é simulada no cliente; o servidor só valida tempo mínimo e força do conjunto, então um cliente modificado ainda consegue automatizar a pesca.
- O banco é um único arquivo JSON, adequado para grupos pequenos e não para muitos jogadores simultâneos.
- Não há trilha musical nem troca de itens entre jogadores.

## Licença

MIT
