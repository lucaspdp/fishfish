// Dados compartilhados entre servidor e cliente: peixes, equipamentos, barcos, progressão.

export const ZONES = {
  lagoa:   { mult: 1, name: 'Lagoa Serena',     color: '#3fa7a0', tip: 'Águas calmas no coração da ilha. Ótima para iniciantes.' },
  rio:     { mult: 1.1, name: 'Rio das Pedras',   color: '#4f9bd1', tip: 'Corre da lagoa até o manguezal. Lar de grandes peixes de couro.' },
  mangue:  { mult: 1.15, name: 'Manguezal',        color: '#6b8f4e', tip: 'Águas rasas e salobras na costa leste.' },
  costa:   { mult: 1.15, name: 'Costa da Vila',    color: '#2f86c4', tip: 'O mar ao redor da ilha, alcançável da praia e dos píeres.' },
  recife:  { mult: 1.7, name: 'Recife de Coral',  color: '#22c3c9', tip: 'Jardim de corais a sudoeste. Precisa de barco a motor.' },
  mar:     { mult: 2.2, name: 'Mar Aberto',       color: '#1b5fa8', tip: 'Alto-mar: território de atuns, marlins e tubarões.' },
  gelo:    { mult: 2.8, name: 'Águas Geladas',    color: '#8fc7e8', tip: 'Extremo norte, entre icebergs. Exige uma traineira.' },
  abissal: { mult: 3.6, name: 'Fossa Abissal',    color: '#231d5c', tip: 'O abismo a sudeste. Só os melhores barcos chegam lá.' },
};

export const RARITIES = {
  C: { name: 'Comum',    color: '#b8c4cc', weight: 100, base: 4,    perKg: 3,  xp: 8 },
  I: { name: 'Incomum',  color: '#5fd068', weight: 40,  base: 14,   perKg: 6,  xp: 22 },
  R: { name: 'Raro',     color: '#4aa8ff', weight: 14,  base: 45,   perKg: 12, xp: 60 },
  E: { name: 'Épico',    color: '#b96bff', weight: 4.5, base: 160,  perKg: 20, xp: 170 },
  L: { name: 'Lendário', color: '#ffb02e', weight: 0.7, base: 650,  perKg: 34, xp: 520 },
  M: { name: 'Mítico',   color: '#ff4d6d', weight: 0.05, base: 2600, perKg: 48, xp: 1600 },
};
export const RARITY_ORDER = ['C', 'I', 'R', 'E', 'L', 'M'];

// [id, nome, zona, raridade, pesoMin, pesoMax, compMax(cm), forma, corDorso, corVentre, corDetalhe, padrão, dieta, horário, briga, descrição]
const F = [
  // ---------- LAGOA ----------
  [1, 'Lambari', 'lagoa', 'C', 0.02, 0.15, 15, 'padrao', '#9fb4b8', '#e8eef0', '#e0b030', 'faixa', ['massa', 'minhoca'], 'any', 0.5, 'Pequeno, rápido e sempre com fome. A porta de entrada de todo pescador.'],
  [2, 'Tilápia', 'lagoa', 'C', 0.2, 2.5, 45, 'alto', '#6f7f86', '#cfd6d8', '#394a52', 'listras', ['massa', 'minhoca'], 'dia', 0.8, 'Resistente e abundante, adora uma massinha.'],
  [3, 'Carpa', 'lagoa', 'C', 0.5, 12, 90, 'padrao', '#8a6a2f', '#e3c878', '#5d4418', 'liso', ['massa', 'minhoca'], 'any', 1.0, 'Forte e pesada, puxa como um trator.'],
  [4, 'Traíra', 'lagoa', 'I', 0.3, 4, 60, 'padrao', '#4a4a32', '#b0a67a', '#262618', 'pintas', ['minhoca', 'sardinha', 'spinner'], 'noite', 1.3, 'Predadora de emboscada com dentes afiados.'],
  [5, 'Piau', 'lagoa', 'I', 0.2, 2, 40, 'padrao', '#a9a26b', '#ece6c0', '#2a2a2a', 'pintas', ['massa', 'minhoca'], 'dia', 0.9, 'Três pintas escuras e muita esperteza.'],
  [6, 'Black Bass', 'lagoa', 'I', 0.4, 6, 65, 'padrao', '#3f5a34', '#cfd8a8', '#1c2a16', 'faixa', ['spinner', 'plug', 'minhoca', 'popper'], 'any', 1.4, 'O queridinho da pesca esportiva: ataca iscas artificiais com fúria.'],
  [7, 'Tucunaré-Azul', 'lagoa', 'R', 1, 10, 90, 'padrao', '#3e6f8f', '#f2d35a', '#16242e', 'listras', ['plug', 'popper', 'sardinha', 'spinner'], 'dia', 1.7, 'Explosivo na superfície. Um troféu de água doce.'],
  [8, 'Carpa Koi Dourada', 'lagoa', 'R', 1, 14, 95, 'padrao', '#f08a24', '#fff2d8', '#ffffff', 'pintas', ['massa'], 'dia', 1.0, 'Dizem que traz sorte a quem a solta de volta.'],
  [9, 'Pirarucu', 'lagoa', 'E', 20, 180, 300, 'longo2', '#4d5a50', '#a8b0a0', '#c0342c', 'cauda', ['sardinha', 'isca_viva', 'plug'], 'any', 1.6, 'O gigante de escamas vermelhas. Sobe para respirar com estrondo.'],
  [10, 'Velha da Lagoa', 'lagoa', 'L', 12, 38, 120, 'padrao', '#d8dde6', '#ffffff', '#9fb8ff', 'liso', ['massa', 'minhoca'], 'noite', 1.9, 'Uma carpa fantasma centenária. Só aparece sob o luar.'],
  // ---------- RIO ----------
  [11, 'Piaba', 'rio', 'C', 0.02, 0.12, 12, 'padrao', '#b0bcb0', '#f0f4f0', '#d04030', 'cauda', ['massa', 'minhoca'], 'any', 0.4, 'Miúda e prateada, anda em cardumes na correnteza.'],
  [12, 'Pacu', 'rio', 'C', 0.5, 8, 60, 'alto', '#5a5f58', '#d8b060', '#2c2f2a', 'liso', ['massa', 'minhoca'], 'dia', 1.1, 'Redondo como um prato e forte como um touro.'],
  [13, 'Curimbatá', 'rio', 'C', 0.4, 5, 60, 'padrao', '#8f9a9c', '#e4e8e8', '#5c6668', 'liso', ['massa'], 'any', 1.0, 'Saltador nato, famoso pela piracema.'],
  [14, 'Piranha-Vermelha', 'rio', 'I', 0.2, 3, 40, 'alto', '#5c6470', '#e0503a', '#20242a', 'pintas', ['sardinha', 'minhoca', 'camarao'], 'any', 1.2, 'Cuidado com os dedos na hora de tirar o anzol.'],
  [15, 'Piapara', 'rio', 'I', 0.5, 6, 65, 'padrao', '#a0a890', '#eceee0', '#c8a020', 'faixa', ['massa', 'minhoca'], 'dia', 1.2, 'Desconfiada: belisca a isca antes de levar.'],
  [16, 'Matrinxã', 'rio', 'I', 0.5, 5, 60, 'padrao', '#9aa4a0', '#eef0e8', '#e06a20', 'cauda', ['massa', 'mosca', 'spinner'], 'dia', 1.5, 'Acrobata prateada de nadadeiras alaranjadas.'],
  [17, 'Dourado', 'rio', 'R', 2, 25, 110, 'padrao', '#d9a514', '#ffe680', '#7a3a08', 'faixa', ['sardinha', 'plug', 'isca_viva', 'spinner'], 'dia', 2.0, 'O rei do rio. Salta e sacode a cabeça para cuspir o anzol.'],
  [18, 'Pintado', 'rio', 'R', 3, 60, 160, 'bagre', '#8a8f8a', '#f0f0e8', '#1c1c1c', 'pintas', ['sardinha', 'minhoca', 'isca_viva'], 'noite', 1.5, 'Surubim de couro pintado, caçador noturno.'],
  [19, 'Jaú', 'rio', 'E', 10, 110, 180, 'bagre', '#5a4a2e', '#b09a68', '#2e2412', 'pintas', ['sardinha', 'isca_viva'], 'noite', 1.8, 'Bagre colossal que mora nos poços mais fundos.'],
  [20, 'Piraíba', 'rio', 'L', 30, 200, 280, 'bagre', '#6c7884', '#e8ecf0', '#3a4450', 'liso', ['isca_viva', 'sardinha'], 'noite', 2.1, 'O maior peixe de couro das Américas. Uma lenda viva.'],
  // ---------- MANGUE ----------
  [21, 'Parati', 'mangue', 'C', 0.1, 1, 35, 'padrao', '#7f8f98', '#e6ecee', '#50606a', 'faixa', ['massa', 'camarao'], 'any', 0.7, 'Tainha jovem que pula sobre a água rasa.'],
  [22, 'Bagre-do-Mangue', 'mangue', 'C', 0.3, 4, 55, 'bagre', '#5f6458', '#d0d0c0', '#34382e', 'liso', ['camarao', 'minhoca', 'sardinha'], 'noite', 0.9, 'Come de tudo e ronca quando sai da água.'],
  [23, 'Carapeba', 'mangue', 'C', 0.1, 1.5, 35, 'alto', '#aab4b8', '#f2f4f4', '#70808a', 'liso', ['camarao', 'minhoca'], 'dia', 0.8, 'Prateada e achatada, comum entre as raízes.'],
  [24, 'Robalo-Peva', 'mangue', 'I', 0.5, 5, 70, 'padrao', '#8a9488', '#eef0e4', '#1a1a1a', 'linha', ['camarao', 'plug', 'isca_viva'], 'any', 1.5, 'Esperto e desconfiado, mora nas galhadas.'],
  [25, 'Caranha', 'mangue', 'I', 1, 15, 90, 'padrao', '#a8523a', '#e8b8a0', '#5a2418', 'liso', ['camarao', 'sardinha'], 'noite', 1.6, 'Vermelha, dentuça e teimosa.'],
  [26, 'Baiacu', 'mangue', 'I', 0.1, 2, 35, 'baiacu', '#8a8f52', '#f4f2d8', '#3a3c20', 'pintas', ['camarao', 'minhoca'], 'dia', 0.6, 'Infla feito um balão quando se irrita. Não coma!'],
  [27, 'Robalo-Flecha', 'mangue', 'R', 2, 25, 130, 'padrao', '#7c8a8c', '#f4f6f0', '#101010', 'linha', ['camarao', 'isca_viva', 'plug', 'popper'], 'any', 1.9, 'A flecha prateada do mangue. Cobiçado por todos.'],
  [28, 'Pescada-Amarela', 'mangue', 'R', 1, 20, 100, 'padrao', '#b8a868', '#f6ecb0', '#e8c020', 'cauda', ['camarao', 'sardinha'], 'noite', 1.4, 'Nadadeiras douradas e carne valiosa.'],
  [29, 'Camurupim', 'mangue', 'E', 10, 120, 240, 'padrao', '#8f9ea8', '#f4f8fa', '#d8e4ea', 'liso', ['isca_viva', 'sardinha', 'plug'], 'any', 2.3, 'O Rei de Prata. Seus saltos arrebentam equipamento.'],
  [30, 'Mero', 'mangue', 'L', 50, 350, 250, 'gordo', '#6a6240', '#b8ac78', '#2e2a18', 'pintas', ['isca_viva', 'sardinha', 'lula'], 'any', 2.0, 'Gigante gentil das tocas. Solte-o: é uma espécie protegida.'],
  // ---------- COSTA ----------
  [31, 'Sardinha', 'costa', 'C', 0.03, 0.2, 20, 'padrao', '#4a6a8a', '#e8eef2', '#2a3a4a', 'liso', ['massa', 'camarao'], 'any', 0.4, 'Pequena, prateada e base de toda a cadeia do mar.'],
  [32, 'Tainha', 'costa', 'C', 0.3, 5, 70, 'padrao', '#6c7c88', '#e8ecee', '#44525c', 'linha', ['massa', 'camarao'], 'dia', 1.0, 'Chega em cardumes enormes no inverno.'],
  [33, 'Corvina', 'costa', 'C', 0.3, 6, 70, 'padrao', '#a8a48c', '#f0eee0', '#6c6850', 'listras', ['camarao', 'minhoca', 'sardinha'], 'any', 0.9, 'Ronca debaixo d’água. Clássica da pesca de praia.'],
  [34, 'Peixe-Espada', 'costa', 'I', 0.5, 5, 150, 'longo', '#c8d0d8', '#f4f8fc', '#9098a0', 'liso', ['sardinha', 'camarao', 'jig'], 'noite', 1.1, 'Uma fita de prata cheia de dentes.'],
  [35, 'Pampo', 'costa', 'I', 0.5, 8, 70, 'alto', '#9aa8b0', '#f6f2d0', '#e8c030', 'cauda', ['camarao', 'jig'], 'dia', 1.6, 'Briguento da arrebentação.'],
  [36, 'Anchova', 'costa', 'I', 0.5, 10, 100, 'torpedo', '#4f6f7f', '#e4ecec', '#2c4450', 'liso', ['sardinha', 'jig', 'plug'], 'any', 1.7, 'Voraz: ataca tudo o que brilha.'],
  [37, 'Linguado', 'costa', 'R', 0.5, 12, 90, 'chato', '#9a8460', '#c8b48a', '#5c4c30', 'pintas', ['camarao', 'sardinha', 'jig'], 'any', 1.0, 'Mestre da camuflagem, vive colado na areia.'],
  [38, 'Xaréu', 'costa', 'R', 2, 25, 110, 'alto', '#7a8c94', '#f0e8b0', '#e0c020', 'cauda', ['sardinha', 'popper', 'jig', 'isca_viva'], 'dia', 2.1, 'Puxa sem parar. Um teste para qualquer carretilha.'],
  [39, 'Raia-Viola', 'costa', 'E', 5, 60, 200, 'chato', '#8a7a5c', '#e8e0cc', '#4c4230', 'liso', ['camarao', 'lula', 'sardinha'], 'noite', 1.5, 'Metade raia, metade tubarão.'],
  [40, 'Tubarão-Lixa', 'costa', 'L', 30, 150, 300, 'tubarao', '#9a8058', '#d8c8a0', '#5c4a30', 'liso', ['lula', 'sardinha', 'isca_viva'], 'noite', 1.9, 'Dorminhoco de dia, incansável quando fisgado.'],
  // ---------- RECIFE ----------
  [41, 'Peixe-Palhaço', 'recife', 'C', 0.02, 0.15, 11, 'padrao', '#f07818', '#f8a040', '#ffffff', 'listras', ['massa', 'camarao'], 'dia', 0.4, 'Laranja, listrado e famoso no cinema.'],
  [42, 'Sargentinho', 'recife', 'C', 0.05, 0.4, 20, 'alto', '#e8d848', '#f4f4e8', '#1c1c1c', 'listras', ['massa', 'camarao'], 'dia', 0.5, 'Cinco listras negras de sargento.'],
  [43, 'Budião-Azul', 'recife', 'C', 0.3, 6, 60, 'padrao', '#2878c8', '#48c0c8', '#f060a0', 'cauda', ['camarao', 'massa'], 'dia', 1.0, 'Rói o coral com seu bico e faz areia branca.'],
  [44, 'Peixe-Borboleta', 'recife', 'I', 0.05, 0.4, 18, 'alto', '#f8e040', '#fffbe0', '#101010', 'faixa', ['camarao'], 'dia', 0.5, 'Delicado como o nome sugere.'],
  [45, 'Cirurgião-Patela', 'recife', 'I', 0.1, 0.8, 30, 'alto', '#1848d0', '#2868e8', '#f8d820', 'cauda', ['camarao', 'massa'], 'dia', 0.7, 'Azul-royal com cauda amarela. Esquecido, dizem.'],
  [46, 'Garoupa', 'recife', 'I', 1, 25, 100, 'gordo', '#8a4a30', '#d8a078', '#f0e0c0', 'pintas', ['sardinha', 'camarao', 'lula', 'jig'], 'any', 1.5, 'Entoca na pedra assim que sente o anzol.'],
  [47, 'Peixe-Leão', 'recife', 'R', 0.2, 1.5, 38, 'leao', '#a83820', '#f4e8d8', '#ffffff', 'listras', ['camarao', 'sardinha'], 'noite', 0.8, 'Belo e venenoso. Um invasor dos recifes.'],
  [48, 'Moreia-Verde', 'recife', 'R', 2, 25, 220, 'longo', '#5a7a28', '#8aa840', '#34481a', 'liso', ['lula', 'sardinha'], 'noite', 1.6, 'Espreita das fendas com a boca sempre aberta.'],
  [49, 'Barracuda', 'recife', 'E', 3, 40, 180, 'torpedo2', '#6c7c88', '#eef2f4', '#1c2228', 'pintas', ['sardinha', 'plug', 'popper', 'jig'], 'dia', 2.2, 'Um torpedo com dentes. Ataca em um piscar de olhos.'],
  [50, 'Peixe-Napoleão', 'recife', 'L', 20, 180, 220, 'gordo', '#2a8a7a', '#58c8a8', '#2848a0', 'pintas', ['lula', 'camarao', 'jig'], 'dia', 1.9, 'O imperador do recife, com sua testa imponente.'],
  // ---------- MAR ABERTO ----------
  [51, 'Cavalinha', 'mar', 'C', 0.2, 2, 50, 'torpedo', '#2a6a70', '#e4eeee', '#14383c', 'listras', ['sardinha', 'jig', 'camarao'], 'any', 1.0, 'Pequeno foguete listrado do alto-mar.'],
  [52, 'Bonito', 'mar', 'C', 1, 10, 80, 'torpedo', '#2c4c78', '#e8eef4', '#182c48', 'faixa', ['sardinha', 'jig', 'plug'], 'dia', 1.6, 'Primo menor do atum, nunca para de nadar.'],
  [53, 'Peixe-Voador', 'mar', 'C', 0.1, 0.6, 35, 'voador', '#2858a8', '#e8f0f8', '#88b8e8', 'liso', ['camarao', 'massa'], 'dia', 0.6, 'Plana sobre as ondas com asas de vidro.'],
  [54, 'Dourado-do-Mar', 'mar', 'I', 2, 30, 180, 'mahi', '#28a870', '#f0d828', '#2868c8', 'pintas', ['sardinha', 'lula', 'popper', 'plug'], 'dia', 2.0, 'Verde, azul e ouro: o peixe mais colorido do oceano.'],
  [55, 'Wahoo', 'mar', 'I', 5, 60, 200, 'torpedo2', '#28487a', '#dfe8f0', '#182a48', 'listras', ['sardinha', 'plug', 'jig'], 'dia', 2.3, 'Um dos peixes mais velozes do mundo.'],
  [56, 'Atum-Amarelo', 'mar', 'R', 10, 150, 220, 'torpedo', '#1c3458', '#e8ecf0', '#f0c818', 'cauda', ['sardinha', 'lula', 'jig', 'isca_viva'], 'any', 2.4, 'Músculo puro. Mergulha fundo e não desiste.'],
  [57, 'Agulhão-Vela', 'mar', 'R', 20, 90, 300, 'vela', '#24408a', '#dfe6f0', '#3858c8', 'liso', ['sardinha', 'lula', 'isca_viva', 'plug'], 'dia', 2.5, 'Abre a vela e dança sobre a água.'],
  [58, 'Espadarte', 'mar', 'E', 40, 450, 400, 'bico', '#4a4468', '#d8d8e4', '#2a2640', 'liso', ['lula', 'isca_viva', 'jig'], 'noite', 2.5, 'O gladiador das profundezas, armado de espada.'],
  [59, 'Marlim-Azul', 'mar', 'L', 80, 700, 450, 'vela2', '#1c3c9a', '#e4eaf4', '#4878e0', 'listras', ['isca_viva', 'lula', 'plug'], 'dia', 2.8, 'O sonho de todo pescador oceânico.'],
  [60, 'Tubarão-Branco', 'mar', 'M', 300, 1500, 600, 'tubarao', '#6a7480', '#f4f6f8', '#3a424c', 'liso', ['isca_viva', 'lula', 'sardinha'], 'any', 3.0, 'O predador supremo. Você vai precisar de um barco maior.'],
  // ---------- GELO ----------
  [61, 'Arenque', 'gelo', 'C', 0.1, 0.7, 40, 'padrao', '#5878a0', '#e8f0f4', '#34506c', 'liso', ['camarao', 'massa', 'jig'], 'any', 0.5, 'Prata do norte, em cardumes sem fim.'],
  [62, 'Bacalhau', 'gelo', 'C', 1, 40, 150, 'padrao', '#7a7a58', '#e4e0c8', '#4a4a30', 'pintas', ['sardinha', 'lula', 'jig', 'camarao'], 'any', 1.2, 'Sim, ele existe fresco — e tem cabeça!'],
  [63, 'Capelim', 'gelo', 'C', 0.02, 0.06, 20, 'padrao', '#6a8a78', '#eef4f0', '#3c5848', 'liso', ['massa', 'camarao'], 'any', 0.3, 'Minúsculo, mas alimenta baleias.'],
  [64, 'Salmão', 'gelo', 'I', 2, 30, 140, 'padrao', '#6a7c8c', '#f0e4e0', '#e86a58', 'pintas', ['mosca', 'spinner', 'camarao', 'sardinha'], 'dia', 1.9, 'Sobe cachoeiras. Na linha, luta como poucos.'],
  [65, 'Truta-Ártica', 'gelo', 'I', 0.5, 12, 100, 'padrao', '#4a6a58', '#f07848', '#f4f0e0', 'pintas', ['mosca', 'spinner', 'minhoca'], 'dia', 1.5, 'Barriga cor de fogo em águas de gelo.'],
  [66, 'Peixe-Lobo', 'gelo', 'R', 2, 20, 150, 'longo2', '#5c6c78', '#a8b4bc', '#2c3840', 'listras', ['camarao', 'lula', 'jig'], 'any', 1.6, 'Cara de poucos amigos e dentes de quebrar concha.'],
  [67, 'Halibute', 'gelo', 'R', 10, 250, 300, 'chato', '#5a5a48', '#f0f0e8', '#34342a', 'pintas', ['lula', 'sardinha', 'jig'], 'any', 2.0, 'Um linguado do tamanho de uma porta.'],
  [68, 'Salmão-Rei', 'gelo', 'E', 8, 55, 150, 'padrao', '#4c6074', '#e8d8d0', '#c83848', 'cauda', ['mosca', 'isca_viva', 'spinner', 'plug'], 'dia', 2.4, 'O maior dos salmões, coroado de vermelho.'],
  [69, 'Esturjão-Beluga', 'gelo', 'L', 50, 1000, 500, 'esturjao', '#4c5460', '#e0e4e8', '#8c98a8', 'linha', ['isca_viva', 'lula', 'minhoca'], 'noite', 2.2, 'Fóssil vivo de armadura óssea. Vive mais de cem anos.'],
  [70, 'Tubarão-da-Groenlândia', 'gelo', 'M', 200, 1000, 640, 'tubarao', '#5a5850', '#8c8a80', '#34322c', 'pintas', ['lula', 'isca_viva'], 'noite', 2.6, 'Pode ter 400 anos. Nada devagar, puxa para sempre.'],
  // ---------- ABISSAL ----------
  [71, 'Peixe-Lanterna', 'abissal', 'C', 0.01, 0.08, 15, 'padrao', '#28304c', '#5868a0', '#78f0ff', 'luz', ['camarao', 'jig'], 'any', 0.4, 'Pontinhos de luz na escuridão eterna.'],
  [72, 'Peixe-Machado', 'abissal', 'C', 0.01, 0.05, 10, 'alto', '#a8b4c4', '#e8f0f8', '#58d8ff', 'luz', ['camarao', 'jig'], 'any', 0.3, 'Fino como uma lâmina e espelhado.'],
  [73, 'Granadeiro', 'abissal', 'C', 0.5, 8, 100, 'longo2', '#5c5868', '#9c98a8', '#34303c', 'liso', ['lula', 'camarao', 'jig'], 'any', 0.9, 'Cabeçudo de cauda de rato.'],
  [74, 'Peixe-Víbora', 'abissal', 'I', 0.02, 0.3, 35, 'longo', '#1c1c34', '#3c3c68', '#58ffd8', 'luz', ['camarao', 'jig', 'lula'], 'any', 0.8, 'Presas tão longas que não cabem na boca.'],
  [75, 'Peixe-Pescador', 'abissal', 'I', 1, 30, 120, 'lanterna', '#3c2c2c', '#5c4444', '#fff088', 'luz', ['lula', 'jig', 'sardinha'], 'any', 1.3, 'Um pescador pescado: carrega a própria isca luminosa.'],
  [76, 'Peixe-Ogro', 'abissal', 'R', 0.05, 0.4, 18, 'gordo', '#2c1c1c', '#4c3030', '#c84848', 'liso', ['camarao', 'jig'], 'any', 0.9, 'Os maiores dentes do oceano, proporcionalmente.'],
  [77, 'Tubarão-Duende', 'abissal', 'R', 50, 210, 380, 'duende', '#c89ca8', '#f0d8dc', '#a86c7c', 'liso', ['lula', 'isca_viva', 'jig'], 'any', 1.8, 'Rosado, narigudo e com mandíbula de alienígena.'],
  [78, 'Regaleco', 'abissal', 'E', 50, 270, 800, 'longo', '#c8d4e0', '#f4f8fc', '#e83848', 'crista', ['lula', 'camarao', 'jig'], 'any', 1.7, 'O rei dos arenques: a origem das serpentes marinhas.'],
  [79, 'Celacanto', 'abissal', 'L', 30, 95, 200, 'gordo', '#28407c', '#5878b8', '#e8f0ff', 'pintas', ['lula', 'jig', 'isca_viva'], 'noite', 2.0, 'Dado como extinto há 66 milhões de anos. Surpresa!'],
  [80, 'Tubarão-Boca-Grande', 'abissal', 'M', 400, 1200, 550, 'tubarao', '#3c3c4c', '#c8c8d4', '#1c1c28', 'liso', ['lula', 'jig', 'isca_viva'], 'noite', 2.4, 'Menos de cem foram vistos na história. Você será o próximo?'],
];

export const FISH = F.map((r) => ({
  id: r[0], name: r[1], zone: r[2], rarity: r[3], minW: r[4], maxW: r[5], maxLen: r[6],
  shape: r[7], colors: [r[8], r[9], r[10]], pattern: r[11], diet: r[12], time: r[13], fight: r[14], desc: r[15],
}));
export const FISH_BY_ID = Object.fromEntries(FISH.map((f) => [f.id, f]));

// ---------- EQUIPAMENTOS ----------
// Vara: power = peso (kg) que ela aguenta, cast = distância máxima de arremesso (m), control = suaviza a tensão
export const RODS = [
  { id: 'bambu',      name: 'Vara de Bambu',        power: 3,   cast: 18, control: 1.00, level: 1,  price: 0,      color: '#b89a4a', desc: 'Simples e honesta. Todo mundo começa por ela.' },
  { id: 'telescopica',name: 'Vara Telescópica',     power: 6,   cast: 24, control: 1.05, level: 2,  price: 250,    color: '#3a7a4a', desc: 'Cabe na mochila e arremessa mais longe.' },
  { id: 'fibra',      name: 'Vara de Fibra',        power: 10,  cast: 30, control: 1.10, level: 4,  price: 800,    color: '#c8c8c8', desc: 'Fibra de vidro flexível e resistente.' },
  { id: 'lagoapro',   name: 'Vara Lagoa Pro',       power: 16,  cast: 36, control: 1.18, level: 6,  price: 2000,   color: '#2a6ab8', desc: 'Sensível na ponta, firme no cabo.' },
  { id: 'grafite',    name: 'Vara de Grafite',      power: 25,  cast: 42, control: 1.25, level: 9,  price: 4500,   color: '#2a2a2a', desc: 'Leve e rápida, para pesca esportiva.' },
  { id: 'costeira',   name: 'Vara Costeira',        power: 40,  cast: 50, control: 1.30, level: 12, price: 9000,   color: '#c84a2a', desc: 'Feita para água salgada.' },
  { id: 'carbono',    name: 'Vara de Carbono',      power: 65,  cast: 56, control: 1.40, level: 16, price: 18000,  color: '#1a1a2a', desc: 'Carbono de alto módulo. Potência com precisão.' },
  { id: 'surf',       name: 'Vara Surfcasting',     power: 90,  cast: 72, control: 1.42, level: 20, price: 32000,  color: '#e8a020', desc: 'Quatro metros de vara para arremessos absurdos.' },
  { id: 'oceanica',   name: 'Vara Oceânica',        power: 150, cast: 60, control: 1.55, level: 25, price: 60000,  color: '#e8e8f0', desc: 'Passadores de roldana para briga pesada.' },
  { id: 'titanio',    name: 'Vara de Titânio',      power: 260, cast: 66, control: 1.70, level: 30, price: 120000, color: '#8aa0b8', desc: 'Liga aeroespacial. Dobra, mas não quebra.' },
  { id: 'abissal',    name: 'Vara Abissal',         power: 450, cast: 70, control: 1.85, level: 36, price: 250000, color: '#5a2a9a', desc: 'Forjada para monstros das profundezas.' },
  { id: 'poseidon',   name: 'Tridente de Poseidon', power: 900, cast: 82, control: 2.10, level: 42, price: 600000, color: '#f0c840', desc: 'Dizem que foi do próprio deus dos mares.' },
];

// Molinete: fácil de usar (tensão sobe mais devagar), sem cabeleira.
// Carretilha: mais freio e velocidade pelo preço, +12% de arremesso, mas dá cabeleira se passar do ponto.
export const REELS = [
  { id: 'm_simples', kind: 'molinete',   name: 'Molinete Simples',        drag: 3,   speed: 1.6, level: 1,  price: 0,      desc: 'Plástico e esperança.' },
  { id: 'm_2000',    kind: 'molinete',   name: 'Molinete 2000',           drag: 8,   speed: 2.0, level: 3,  price: 400,    desc: 'Rolamentos de verdade.' },
  { id: 'm_4000',    kind: 'molinete',   name: 'Molinete 4000',           drag: 16,  speed: 2.4, level: 7,  price: 2200,   desc: 'O coringa da água doce.' },
  { id: 'm_6000',    kind: 'molinete',   name: 'Molinete 6000 Salgado',   drag: 36,  speed: 2.8, level: 12, price: 8000,   desc: 'Blindado contra a maresia.' },
  { id: 'm_10000',   kind: 'molinete',   name: 'Molinete 10000 Pesado',   drag: 80,  speed: 3.2, level: 19, price: 28000,  desc: 'Para quando o peixe é maior que você.' },
  { id: 'm_20000',   kind: 'molinete',   name: 'Molinete Tempestade',     drag: 200, speed: 3.8, level: 28, price: 95000,  desc: 'O maior molinete já fabricado.' },
  { id: 'c_baixo',   kind: 'carretilha', name: 'Carretilha Perfil Baixo', drag: 6,   speed: 2.3, level: 4,  price: 600,    desc: 'Precisão para iscas artificiais.' },
  { id: 'c_bass',    kind: 'carretilha', name: 'Carretilha Bass Master',  drag: 14,  speed: 2.9, level: 8,  price: 2600,   desc: 'Recolhimento veloz para predadores.' },
  { id: 'c_redonda', kind: 'carretilha', name: 'Carretilha Redonda',      drag: 33,  speed: 3.1, level: 13, price: 9500,   desc: 'Clássica, robusta, muita linha.' },
  { id: 'c_big',     kind: 'carretilha', name: 'Carretilha Big Game',     drag: 95,  speed: 3.6, level: 21, price: 36000,  desc: 'Freio de alavanca para peixes de bico.' },
  { id: 'c_eletrica',kind: 'carretilha', name: 'Carretilha Elétrica',     drag: 250, speed: 4.6, level: 30, price: 130000, desc: 'Motor embutido para pesca de fundo.' },
  { id: 'c_kraken',  kind: 'carretilha', name: 'Carretilha Kraken',       drag: 700, speed: 5.2, level: 40, price: 420000, desc: 'Freio capaz de parar um submarino.' },
];

// Linha: kg = resistência; stealth = bônus de fisgada (linha invisível atrai mais)
export const LINES = [
  { id: 'mono20',  name: 'Monofilamento 0.20', kg: 3,    stealth: 1.00, level: 1,  price: 0,      color: '#e8f4ff', desc: 'Linha de náilon básica.' },
  { id: 'mono30',  name: 'Monofilamento 0.30', kg: 6,    stealth: 1.00, level: 2,  price: 150,    color: '#e8f4ff', desc: 'Um pouco mais grossa, um pouco mais segura.' },
  { id: 'fluor35', name: 'Fluorocarbono 0.35', kg: 10,   stealth: 1.20, level: 5,  price: 900,    color: '#c8e8ff', desc: 'Invisível na água: mais fisgadas.' },
  { id: 'mono45',  name: 'Monofilamento 0.45', kg: 14,   stealth: 0.95, level: 6,  price: 700,    color: '#f8f0a0', desc: 'Elástica, perdoa erros.' },
  { id: 'multi25', name: 'Multifilamento 0.25',kg: 25,   stealth: 0.92, level: 9,  price: 2800,   color: '#58e058', desc: 'Trançada: fina e muito forte.' },
  { id: 'fluor60', name: 'Fluorocarbono Pro',  kg: 40,   stealth: 1.25, level: 13, price: 7500,   color: '#c8e8ff', desc: 'Invisível e resistente à abrasão.' },
  { id: 'multi40', name: 'Multifilamento 0.40',kg: 60,   stealth: 0.92, level: 16, price: 12000,  color: '#f0e040', desc: 'Oito fios trançados.' },
  { id: 'multi60', name: 'Multifilamento 0.60',kg: 130,  stealth: 0.90, level: 22, price: 30000,  color: '#f07030', desc: 'Para peixes que rebocam barcos.' },
  { id: 'oceano',  name: 'Linha Oceânica',     kg: 280,  stealth: 0.95, level: 28, price: 70000,  color: '#4080f0', desc: 'Núcleo oco de alta tenacidade.' },
  { id: 'dyneema', name: 'Dyneema Abissal',    kg: 520,  stealth: 1.05, level: 35, price: 160000, color: '#a050f0', desc: 'Mais forte que aço, quilômetros de fundura.' },
  { id: 'netuno',  name: 'Fio de Netuno',      kg: 1100, stealth: 1.30, level: 42, price: 450000, color: '#f8d860', desc: 'Tecido com cabelos de sereia, garantem.' },
];

// Anzol: hold = tolerância (janela de fisgada e folga na linha), big = tendência a peixes maiores
export const HOOKS = [
  { id: 'simples',  name: 'Anzol Simples',     hold: 1.00, big: 0.00, level: 1,  price: 0,      desc: 'Um anzol. Funciona.' },
  { id: 'reforcado',name: 'Anzol Reforçado',   hold: 1.15, big: 0.05, level: 3,  price: 300,    desc: 'Aço carbono, não abre fácil.' },
  { id: 'circular', name: 'Anzol Circular',    hold: 1.40, big: 0.05, level: 7,  price: 1800,   desc: 'Fisga no canto da boca e não solta.' },
  { id: 'garateia', name: 'Garateia Tripla',   hold: 1.30, big: 0.14, level: 12, price: 6000,   desc: 'Três pontas para predadores grandes.' },
  { id: 'titanio',  name: 'Anzol de Titânio',  hold: 1.60, big: 0.20, level: 22, price: 30000,  desc: 'Afiado a laser, inquebrável.' },
  { id: 'lendario', name: 'Anzol do Velho Lobo', hold: 1.90, big: 0.30, level: 34, price: 150000, desc: 'Pertenceu ao maior pescador que já existiu.' },
];

// Isca: tags = o que representa (cruza com a dieta do peixe); lure = artificial (não gasta, só se perde ao arrebentar)
// luck = multiplicador de raridade; speed = multiplicador de tempo de espera (menor = mais rápido)
export const BAITS = [
  { id: 'pao',      name: 'Massa de Pão',       tags: ['massa'],            lure: false, luck: 1.0, speed: 1.00, level: 1,  price: 0,     desc: 'Gratuita e infinita. Miolo de pão amassado.' },
  { id: 'minhoca',  name: 'Minhoca',            tags: ['minhoca'],          lure: false, luck: 1.1, speed: 0.85, level: 1,  price: 3,     desc: 'O clássico absoluto da água doce.' },
  { id: 'massaesp', name: 'Massa Especial',     tags: ['massa'],            lure: false, luck: 1.3, speed: 0.75, level: 3,  price: 6,     desc: 'Receita secreta com queijo e essência.' },
  { id: 'camarao',  name: 'Camarão',            tags: ['camarao'],          lure: false, luck: 1.2, speed: 0.85, level: 4,  price: 9,     desc: 'Irresistível na água salgada.' },
  { id: 'sardinha', name: 'Sardinha em Filé',   tags: ['sardinha'],         lure: false, luck: 1.3, speed: 0.90, level: 6,  price: 16,    desc: 'Oleosa e cheirosa: chama predadores.' },
  { id: 'lula',     name: 'Lula',               tags: ['lula'],             lure: false, luck: 1.5, speed: 0.95, level: 10, price: 30,    desc: 'Firme no anzol, favorita dos gigantes.' },
  { id: 'viva',     name: 'Isca Viva',          tags: ['isca_viva', 'sardinha'], lure: false, luck: 1.9, speed: 1.00, level: 12, price: 55, desc: 'Um peixinho vivo. Peixe grande come peixe pequeno.' },
  { id: 'spinner',  name: 'Spinner',            tags: ['spinner'],          lure: true,  luck: 1.2, speed: 0.85, level: 3,  price: 180,   desc: 'Colher giratória que brilha na água.' },
  { id: 'mosca',    name: 'Mosca Artificial',   tags: ['mosca'],            lure: true,  luck: 1.4, speed: 0.90, level: 6,  price: 350,   desc: 'Penas e linha imitando um inseto.' },
  { id: 'plug',     name: 'Plug de Meia-Água',  tags: ['plug'],             lure: true,  luck: 1.4, speed: 0.85, level: 8,  price: 700,   desc: 'Nada como um peixinho ferido.' },
  { id: 'popper',   name: 'Popper de Superfície', tags: ['popper'],         lure: true,  luck: 1.6, speed: 0.90, level: 11, price: 1200,  desc: 'Faz “pop!” na superfície. Ataques explosivos.' },
  { id: 'jig',      name: 'Jig Metálico',       tags: ['jig'],              lure: true,  luck: 1.5, speed: 0.85, level: 14, price: 2000,  desc: 'Chumbo esculpido para pescar no fundo.' },
  { id: 'jigluz',   name: 'Jig Luminoso',       tags: ['jig', 'lula'],      lure: true,  luck: 2.0, speed: 0.80, level: 24, price: 9000,  desc: 'Brilha no escuro. Essencial na fossa abissal.' },
  { id: 'dourada',  name: 'Isca Dourada',       tags: ['massa', 'minhoca', 'camarao', 'sardinha', 'lula', 'isca_viva', 'spinner', 'mosca', 'plug', 'popper', 'jig'], lure: true, luck: 2.8, speed: 0.70, level: 32, price: 80000, desc: 'Nenhum peixe resiste. Nenhum.' },
];

// Barcos: zones = águas que aguenta navegar
export const BOATS = [
  { id: 'canoa',     name: 'Canoa de Madeira',    speed: 9,  turn: 1.6, zones: ['lagoa', 'rio', 'mangue', 'costa'], cooler: 4,  level: 3,  price: 900,    len: 4.2, wid: 1.1, color: '#8a5a2a', style: 'canoa',  desc: 'Remo e paciência. Embarcado você alcança os cardumes: mais fisgadas e mais sorte.' },
  { id: 'bote',      name: 'Bote a Motor',        speed: 15, turn: 1.8, zones: ['lagoa', 'rio', 'mangue', 'costa', 'recife'], cooler: 12, level: 8, price: 8000, len: 4.6, wid: 1.7, color: '#d8d8d0', style: 'bote', desc: 'Motor de popa. Leva você até o recife.' },
  { id: 'lancha',    name: 'Lancha Esportiva',    speed: 25, turn: 1.7, zones: ['lagoa', 'rio', 'mangue', 'costa', 'recife', 'mar'], cooler: 35, level: 14, price: 30000, len: 6.5, wid: 2.2, color: '#f0f0f0', style: 'lancha', desc: 'Rápida e segura para o mar aberto.' },
  { id: 'traineira', name: 'Traineira',           speed: 19, turn: 1.1, zones: ['mangue', 'costa', 'recife', 'mar', 'gelo'], cooler: 220, level: 20, price: 80000, len: 9.5, wid: 3.2, color: '#2a6a9a', style: 'traineira', desc: 'Casco de aço para as águas geladas. Porão enorme.' },
  { id: 'catamara',  name: 'Catamarã de Expedição', speed: 29, turn: 1.4, zones: ['mangue', 'costa', 'recife', 'mar', 'gelo', 'abissal'], cooler: 160, level: 28, price: 190000, len: 10, wid: 5, color: '#f4f4f8', style: 'catamara', desc: 'Dois cascos, autonomia total. Alcança a fossa abissal.' },
  { id: 'iate',      name: 'Iate Oceânico',       speed: 36, turn: 1.2, zones: ['mangue', 'costa', 'recife', 'mar', 'gelo', 'abissal'], cooler: 450, level: 36, price: 520000, len: 15, wid: 4.4, color: '#fafafa', style: 'iate', desc: 'O topo do mundo da pesca. Luxo e potência.' },
];

// Caixa de peixes: capacidade em QUILOS. Enquanto houver espaço livre, o próximo peixe cabe (mesmo que passe do limite); depois disso, cheia.
export const COOLERS = [
  { level: 0, kg: 6,   price: 0,     name: 'Balde' },
  { level: 1, kg: 15,  price: 500,   name: 'Caixa de Isopor' },
  { level: 2, kg: 40,  price: 3000,  name: 'Caixa Térmica' },
  { level: 3, kg: 100, price: 12000, name: 'Cooler Profissional' },
  { level: 4, kg: 250, price: 45000, name: 'Câmara Fria Portátil' },
];

export const SHIRT_COLORS = ['#d8493a', '#e89a2a', '#e8d23a', '#4fb85a', '#2fa8a0', '#3a7fd8', '#7a55d8', '#d85aa8', '#f0f0f0', '#3a3a44'];
export const HAT_STYLES = ['palha', 'bone', 'gorro', 'nenhum'];
export const SKIN_TONES = ['#f6d3b3', '#e8b48a', '#c98f62', '#9a6238', '#6a4024'];

// zonas alcançáveis da margem; as demais exigem um barco que navegue nelas
export const SHORE_ZONES = ['lagoa', 'rio', 'mangue', 'costa'];
export const CATALOG = { rod: RODS, reel: REELS, line: LINES, hook: HOOKS, bait: BAITS, boat: BOATS };
export const BY_ID = Object.fromEntries(Object.entries(CATALOG).map(([k, list]) => [k, Object.fromEntries(list.map((i) => [i.id, i]))]));

export const HOTBAR_FISH = 9; // teclas 2..9 e 0 (a tecla 1 é sempre a vara)
export const coolerWeight = (cooler) => cooler.reduce((t, e) => t + e.w, 0);
// comprimento real do peixe em metros (para o modelo 3D na mão, na briga etc.)
export function fishMeters(f, w) { return Math.max(0.1, Math.min(4.8, (f.maxLen * Math.pow(w / f.maxW, 1 / 3)) / 100)); }
export const MAX_LEVEL = 50;
export function xpToNext(level) { return Math.round(60 * Math.pow(level, 1.5)); }

export function fishLength(f, w) { return Math.max(3, Math.round(f.maxLen * Math.pow(w / f.maxW, 1 / 3) * 10) / 10); }
export function fishSizeFrac(f, w) { return Math.max(0, Math.min(1, (w - f.minW) / (f.maxW - f.minW))); }
export function fishStars(f, w) { const s = fishSizeFrac(f, w); return s > 0.9 ? 5 : s > 0.7 ? 4 : s > 0.45 ? 3 : s > 0.2 ? 2 : 1; }
export function fishValue(f, w) {
  const r = RARITIES[f.rarity];
  return Math.max(1, Math.round((r.base + r.perKg * Math.pow(w, 0.85)) * (0.8 + 0.6 * fishSizeFrac(f, w)) * ZONES[f.zone].mult));
}
export function fishXp(f, w) { return Math.round(RARITIES[f.rarity].xp * (0.7 + 0.8 * fishSizeFrac(f, w)) * Math.sqrt(ZONES[f.zone].mult)); }
// Força de briga do peixe em "kg equivalentes"
export function fishForce(f, w) { return Math.pow(w, 0.75) * f.fight; }
// Capacidade do conjunto: o elo mais fraco manda
export function gearCapacity(rod, reel, line) { return Math.min(line.kg, rod.power, reel.drag); }
export function castDistance(rod, reel) { return rod.cast * (reel.kind === 'carretilha' ? 1.12 : 1); }
export function fmtWeight(w) { return w < 1 ? `${Math.round(w * 1000)} g` : `${w.toFixed(w < 10 ? 2 : 1)} kg`; }
export function fmtLen(cm) { return cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${Math.round(cm)} cm`; }
export function fmtMoney(n) { return Math.round(n).toLocaleString('pt-BR'); }

export const ACHIEVEMENTS = [
  { id: 'first',   name: 'Primeira Fisgada',      desc: 'Pesque seu primeiro peixe.',            reward: 50,     test: (p) => p.stats.caught >= 1 },
  { id: 'c50',     name: 'Pegando o Jeito',       desc: 'Pesque 50 peixes.',                     reward: 500,    test: (p) => p.stats.caught >= 50 },
  { id: 'c250',    name: 'Pescador Dedicado',     desc: 'Pesque 250 peixes.',                    reward: 3000,   test: (p) => p.stats.caught >= 250 },
  { id: 'c1000',   name: 'Lobo do Mar',           desc: 'Pesque 1000 peixes.',                   reward: 20000,  test: (p) => p.stats.caught >= 1000 },
  { id: 's10',     name: 'Colecionador',          desc: 'Descubra 10 espécies.',                 reward: 400,    test: (p) => Object.keys(p.dex).length >= 10 },
  { id: 's25',     name: 'Naturalista',           desc: 'Descubra 25 espécies.',                 reward: 2500,   test: (p) => Object.keys(p.dex).length >= 25 },
  { id: 's50',     name: 'Ictiólogo',             desc: 'Descubra 50 espécies.',                 reward: 15000,  test: (p) => Object.keys(p.dex).length >= 50 },
  { id: 's80',     name: 'Fishpédia Completa',    desc: 'Descubra todas as 80 espécies.',        reward: 250000, test: (p) => Object.keys(p.dex).length >= 80 },
  { id: 'w10',     name: 'Peixe de Respeito',     desc: 'Pesque um peixe de 10 kg ou mais.',     reward: 300,    test: (p) => p.stats.biggest >= 10 },
  { id: 'w100',    name: 'Peso Pesado',           desc: 'Pesque um peixe de 100 kg ou mais.',    reward: 8000,   test: (p) => p.stats.biggest >= 100 },
  { id: 'w500',    name: 'Monstro Marinho',       desc: 'Pesque um peixe de 500 kg ou mais.',    reward: 60000,  test: (p) => p.stats.biggest >= 500 },
  { id: 'raro',    name: 'Olho Clínico',          desc: 'Pesque um peixe Raro.',                 reward: 300,    test: (p) => (p.stats.byRarity?.R || 0) >= 1 },
  { id: 'epico',   name: 'História de Pescador',  desc: 'Pesque um peixe Épico.',                reward: 1500,   test: (p) => (p.stats.byRarity?.E || 0) >= 1 },
  { id: 'lenda',   name: 'Lenda Viva',            desc: 'Pesque um peixe Lendário.',             reward: 10000,  test: (p) => (p.stats.byRarity?.L || 0) >= 1 },
  { id: 'mito',    name: 'Caçador de Mitos',      desc: 'Pesque um peixe Mítico.',               reward: 60000,  test: (p) => (p.stats.byRarity?.M || 0) >= 1 },
  { id: 'solta',   name: 'Pesque e Solte',        desc: 'Solte 25 peixes de volta à água.',      reward: 800,    test: (p) => (p.stats.released || 0) >= 25 },
  { id: 'barco',   name: 'Capitão',               desc: 'Compre seu primeiro barco.',            reward: 500,    test: (p) => p.owned.boat.length >= 1 },
  { id: 'rico',    name: 'Magnata do Pescado',    desc: 'Ganhe 100.000 moedas vendendo peixes.', reward: 10000,  test: (p) => p.stats.earned >= 100000 },
  { id: 'torneio', name: 'Campeão',               desc: 'Vença um torneio.',                     reward: 5000,   test: (p) => (p.stats.tourneyWins || 0) >= 1 },
  { id: 'lvl10',   name: 'Nível 10',              desc: 'Alcance o nível 10.',                   reward: 1000,   test: (p) => p.level >= 10 },
  { id: 'lvl25',   name: 'Nível 25',              desc: 'Alcance o nível 25.',                   reward: 10000,  test: (p) => p.level >= 25 },
  { id: 'lvl50',   name: 'Mestre Pescador',       desc: 'Alcance o nível 50.',                   reward: 200000, test: (p) => p.level >= 50 },
];
