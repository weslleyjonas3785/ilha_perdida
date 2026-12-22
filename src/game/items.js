import { cropItems } from './farm.js';
import { BENCHES, BENCH_COST, NEW_ITEMS, DECO, BENCH_RECIPES } from './benches.js';
// Itens, receitas de fabricação/construção e inventário com capacidade limitada.
// radiação de cada item em % (1–100). Salvamentos antigos tinham só 'true'/1: vira 30%.
export const RADV = (r) => (r === true ? 30 : Math.max(0, Math.min(100, +r || 0)));
export const ITEMS = {
  wood: { img: 'wood', name: 'Madeira', icon: '🪵', stack: 40, type: 'resource', desc: 'Obtida derrubando árvores.' },
  sand: { img: 'sand', name: 'Areia', icon: '🟫', stack: 60, type: 'resource', kg: 0.3, desc: 'Coletada com a pá (segure E + scroll para o modo Coletar areia; praia e deserto rendem mais) ou cavando o chão. No forno, 3 areias viram 1 garrafa de vidro.' },
  stone: { img: 'stone', name: 'Pedra', icon: '🪨', stack: 40, type: 'resource', desc: 'Coletada no chão ou minerando rochas.' },
  stick: { img: 'stick', name: 'Galho', icon: '🥢', stack: 40, type: 'resource', desc: 'Galhos secos encontrados na floresta.' },
  leaf: { img: 'leaf', name: 'Folhas', icon: '🍃', stack: 50, type: 'resource', desc: 'Folhagem de arbustos e árvores.' },
  fiber: { img: 'fiber', name: 'Fibra vegetal', icon: '🌾', stack: 50, type: 'resource', desc: 'Usada para amarrar e costurar.' },
  scrap: { img: 'scrap', name: 'Sucata', icon: '🔩', stack: 30, type: 'resource', desc: 'Metal recuperado das ruínas.' },
  cloth: { img: 'cloth', name: 'Pano', icon: '🧵', stack: 30, type: 'resource', desc: 'Tecido velho das ruínas.' },
  circuit: { img: 'circuit', name: 'Circuito', icon: '🔌', stack: 30, type: 'resource', desc: 'Placa recuperada de androides destruídos.' },
  core: { img: 'core', name: 'Núcleo de energia', icon: '🔋', stack: 10, type: 'resource', desc: 'Fonte de energia dos androides grandes.' },
  crystal: { img: 'crystal', name: 'Cristal', icon: '💎', stack: 20, type: 'resource', desc: 'Cristal luminoso das cavernas.' },
  canteirokit: { img: 'canteiro', name: 'Canteiro de plantio', icon: '🌱', stack: 6, type: 'machine', kg: 8, place: 'planter', desc: 'Feito na bancada de carpintaria. Coloque no chão (botão direito → Posicionar) e plante sementes nele (tomate, alface, abóbora, melancia, uva, morango, cenoura, milho, batata).' },
  berry: { img: 'berry', name: 'Frutas', icon: '🫐', stack: 20, type: 'food', food: 12, water: 4, desc: 'Frutas silvestres. +12 fome, +4 sede.' },
  mushroom: { img: 'mushroom', name: 'Cogumelo', icon: '🍄', stack: 20, type: 'food', food: 8, desc: 'Comestível cru. Melhor assado.' },
  meat: { img: 'meat_cow', name: 'Carne crua', icon: '🥩', stack: 10, type: 'food', food: 14, risk: 0.45, desc: 'Comer crua pode intoxicar. Asse na fogueira.' },
  meat_cow: { name: 'Carne de vaca', icon: '🥩', img: 'meat_cow', stack: 10, type: 'food', food: 16, risk: 0.45, desc: 'Bife cru de vaca. Comer cru pode intoxicar — asse na fogueira.' },
  meat_boar: { name: 'Carne de ovelha', icon: '🥩', img: 'meat_boar', stack: 10, type: 'food', food: 14, risk: 0.5, desc: 'Carne crua de ovelha. Asse na fogueira.' },
  meat_duck: { name: 'Coxas de pato cruas', icon: '🍗', img: 'meat_duck', stack: 10, type: 'food', food: 11, risk: 0.55, desc: 'Coxas de pato sem penas, cruas. Asse na fogueira: ficam douradas.' },
  meat_chicken: { name: 'Carne de galinha', icon: '🍗', img: 'meat_chicken', stack: 10, type: 'food', food: 9, risk: 0.6, desc: 'Peito de galinha cru — alto risco de intoxicação. Asse na fogueira.' },
  meat_deer: { name: 'Carne de cervo', icon: '🥩', img: 'meat_deer', stack: 10, type: 'food', food: 14, risk: 0.4, desc: 'Carne magra de cervo, crua. Asse na fogueira.' },
  meat_human: { name: 'Carne humana', icon: '🥩', img: 'meat_human', stack: 10, type: 'food', human: true, food: 14, desc: 'Retirada de um corpo picotado. Não envenena, mas comer carne humana tem consequências…' },
  cooked_cow: { name: 'Bife de vaca assado', icon: '🍖', img: 'cooked_cow', stack: 10, type: 'food', food: 42, heal: 6, desc: 'Bife assado na fogueira. +42 fome.' },
  cooked_boar: { name: 'Ovelha assada', icon: '🍖', img: 'cooked_boar', stack: 10, type: 'food', food: 40, heal: 6, desc: 'Carne de ovelha assada. +40 fome.' },
  cooked_duck: { name: 'Coxas de pato assadas', icon: '🍗', img: 'cooked_duck', stack: 10, type: 'food', food: 30, heal: 5, desc: 'Coxas de pato douradas. +30 fome.' },
  cooked_chicken: { name: 'Galinha assada', icon: '🍗', img: 'cooked_chicken', stack: 10, type: 'food', food: 26, heal: 4, desc: 'Peito de galinha assado. +26 fome.' },
  cooked_deer: { name: 'Cervo assado', icon: '🍖', img: 'cooked_deer', stack: 10, type: 'food', food: 38, heal: 8, desc: 'Carne de cervo assada. +38 fome, cura 8.' },
  cooked_human: { name: 'Carne humana assada', icon: '🍖', img: 'cooked_human', stack: 10, type: 'food', human: true, food: 30, desc: 'Mata a fome. Não envenena, mas comer carne humana tem consequências…' },
  bone: { img: 'bone', name: 'Osso', icon: '🦴', stack: 30, type: 'resource', kg: 0.25, desc: 'Osso de um corpo picotado.' },
  burnt_cow: { name: 'Bife de vaca queimado', icon: '🥩', img: 'burnt_cow', stack: 10, type: 'food', food: 12, burnt: true, desc: 'Passou do ponto na fogueira. Comer pode fazer mal depois de uns minutos.' },
  burnt_boar: { name: 'Ovelha queimada', icon: '🥩', img: 'burnt_boar', stack: 10, type: 'food', food: 12, burnt: true, desc: 'Passou do ponto na fogueira. Comer pode fazer mal depois de uns minutos.' },
  burnt_duck: { name: 'Pato queimado', icon: '🍗', img: 'burnt_duck', stack: 10, type: 'food', food: 8, burnt: true, desc: 'Passou do ponto: meio preto. Comer pode fazer mal depois de uns minutos.' },
  burnt_chicken: { name: 'Galinha queimada', icon: '🍗', img: 'burnt_chicken', stack: 10, type: 'food', food: 8, burnt: true, desc: 'Passou do ponto na fogueira. Comer pode fazer mal depois de uns minutos.' },
  burnt_deer: { name: 'Cervo queimado', icon: '🥩', img: 'burnt_deer', stack: 10, type: 'food', food: 11, burnt: true, desc: 'Passou do ponto na fogueira. Comer pode fazer mal depois de uns minutos.' },
  burnt_human: { name: 'Carne humana queimada', icon: '🥩', img: 'burnt_human', stack: 10, type: 'food', food: 10, burnt: true, human: true, desc: 'Passou do ponto na fogueira. Comer pode fazer mal — e é carne humana.' },
  burnt_meat: { name: 'Carne queimada', icon: '🥩', img: 'burnt_cow', stack: 10, type: 'food', food: 10, burnt: true, desc: 'Passou do ponto na fogueira. Comer pode fazer mal depois de uns minutos.' },
  charcoal: { img: 'charcoal', name: 'Carvão', icon: '⚫', stack: 30, type: 'resource', kg: 0.2, desc: 'Sobra da lenha queimada na fogueira. É um combustível que dura mais que a madeira (e vira cinza).' },
  ash: { img: 'ash', name: 'Cinza', icon: '🩶', stack: 50, type: 'resource', kg: 0.1, desc: 'Sobra do carvão queimado na fogueira.' },
  cookedmeat: { img: 'cooked_cow', name: 'Carne assada', icon: '🍖', stack: 10, type: 'food', food: 38, heal: 6, desc: 'Muito nutritiva. +38 fome.' },
  cookedmush: { img: 'cookedmush', name: 'Cogumelo assado', icon: '🍢', stack: 20, type: 'food', food: 16, heal: 2, desc: '+16 fome.' },
  honey: { img: 'honey', name: 'Mel', icon: '🍯', stack: 10, type: 'food', food: 20, water: 6, heal: 5, desc: 'Mel das colmeias robóticas. +20 fome, cura 5.' },
  canned: { img: 'canned', name: 'Comida enlatada', icon: '🥫', stack: 10, type: 'food', food: 30, water: 5, desc: 'Encontrada nas ruínas.' },
  tire: { name: 'Pneu de carro (universal)', icon: '🛞', img: 'tire_sedan', stack: 4, type: 'part', kg: 9, desc: 'Pneu com roda que serve em qualquer carro (picape, sedã, hatch, SUV). Abra o menu do veículo (E) e arraste para a roda.' },
  tire_suv: { name: 'Pneu de SUV', icon: '🛞', img: 'tire_suv', stack: 4, type: 'part', kg: 11, desc: 'Pneu de uso misto com roda de liga, para o SUV. Abra o menu do veículo (E) e arraste para a roda.' },
  tire_sedan: { name: 'Pneu de sedã', icon: '🛞', img: 'tire_sedan', stack: 4, type: 'part', kg: 9, desc: 'Pneu de asfalto com roda de liga, para o sedã. Abra o menu do veículo (E) e arraste para a roda.' },
  tire_hatch: { name: 'Pneu de hatch', icon: '🛞', img: 'tire_hatch', stack: 4, type: 'part', kg: 8, desc: 'Pneu menor com roda de liga, para o hatch. Abra o menu do veículo (E) e arraste para a roda.' },
  tire_pickup: { name: 'Pneu de picape', icon: '🛞', img: 'tire_pickup', stack: 4, type: 'part', kg: 13, desc: 'Pneu off-road grande com roda de aço, para a picape. Abra o menu do veículo (E) e arraste para a roda.' },
  mototire: { img: 'mototire', name: 'Pneu de moto', icon: '🛞', stack: 2, type: 'part', kg: 5, desc: 'Pneu com roda para a moto.' },
  engine: { img: 'engine', name: 'Motor de carro', icon: '⚙️', stack: 1, type: 'part', kg: 32, desc: 'Motor para carros. Pesado! Leve até o carro e instale pelo menu do veículo (E).' },
  motoengine: { img: 'motoengine', name: 'Motor de moto', icon: '⚙️', stack: 1, type: 'part', kg: 14, desc: 'Motor para a moto. Instale pelo menu do veículo (E).' },
  gearbox: { img: 'gearbox', name: 'Câmbio (engrenagens)', icon: '🔩', stack: 1, type: 'part', kg: 8, desc: 'Caixa de engrenagens: a moto precisa de uma (os carros já vêm com câmbio).' },
  jack: { img: 'jack', name: 'Macaco', icon: '🔧', stack: 1, type: 'tool', tool: 'jack', kg: 3.2, desc: 'Macaco sanfona com manivela. Na mão, perto de um carro para montar (o que solta fumacinha): E coloca o macaco e levanta o carro — só assim dá para trocar as peças. Quando terminar: TAB → Próximo → botão direito no macaco → Finalizar serviço.' },
  jerrycan: { img: 'jerrycan', name: 'Galão de combustível', icon: '⛽', stack: 1, type: 'tool', tool: 'jerry', kg: 1.5, desc: 'Leva até 20 L. Na mão, perto de um veículo: E abastece, F retira combustível. Nas bombas dos postos: E enche o galão.' },
  soro: { img: 'soro', name: 'Soro de reidratação', icon: '🧃', stack: 5, type: 'drink', water: 60, heal: 10, desc: 'Água com mel e cinzas: +60 sede e +10 de vida. Bom contra a desidratação do deserto.' },
  water: { img: 'water', name: 'Água potável', icon: '💧', stack: 10, type: 'drink', water: 35, desc: 'Garrafa de água potável (fervida, da chuva ou lacrada). +35 sede.' },
  dirtywater: { img: 'dirtywater', name: 'Água suja', icon: '🫗', stack: 10, type: 'drink', water: 30, risk: 0.55, riskMsg: '🤢 A água estava contaminada — infecção intestinal! Ferva a água na fogueira.', desc: 'Toda água de rio, lago, riacho ou mar é contaminada. Ferva na fogueira para virar água potável. Beber assim pode causar infecção.' },
  dirt: { img: 'dirt', name: 'Terra', icon: '🟤', stack: 60, type: 'resource', kg: 0.35, desc: 'Cavada do chão com a picareta (fora do deserto). Vai na composteira e nos canteiros.' },
  adubo: { img: 'adubo', name: 'Adubo', icon: '🌿', stack: 20, type: 'resource', kg: 0.4, desc: 'Composto pronto da composteira. Use num canteiro (E) para as frutas crescerem no dobro da velocidade e renderem mais.' },
  bandage: { img: 'bandage', name: 'Bandagem', icon: '🩹', stack: 10, type: 'medical', heal: 25, cure: ['bleed'], desc: 'Estanca sangramento e recupera 25 de vida.' },
  medkit: { img: 'medkit', name: 'Kit médico', icon: '💊', stack: 5, type: 'medical', heal: 60, cure: ['bleed', 'poison'], desc: 'Cura sangramento e veneno, recupera 60 de vida.' },
  blueprint: { img: 'blueprint', name: 'Projeto', icon: '📜', stack: 1, type: 'tool', tool: 'blueprint', kg: 0.1, desc: 'Na mão: segure o botão direito, solte numa categoria (Fundações, Paredes, Telhados, Muros, Escadas) e clique na peça (fundação, parede, telhado…) e clique para construir. Só dentro da área da sua Bandeira de território.' },
  hammer: { name: 'Martelo de madeira', icon: '🔨', stack: 1, type: 'tool', tool: 'hammer', kg: 0.6, desc: 'Na mão, olhando para a construção: botão esquerdo repara; segure o direito para Upar (galhos → madeira → pedra → metal), Mudar posição ou Demolir (devolve metade).' },
  axe: { gather: 1, name: 'Machado de pedra', icon: '🪓', stack: 1, type: 'tool', tool: 'axe', dmg: 15, chop: 1, reach: 2.0, desc: 'Corta árvores: 1 madeira por pancada. Dano 15.' },
  scrapaxe: { gather: 2, gatherM: 1, name: 'Machado de sucata', icon: '⚒️', stack: 1, type: 'tool', tool: 'axe', dmg: 24, chop: 2, mine: 1, reach: 2.1, desc: '2 madeiras por pancada e minera um pouco (1 por pancada). Dano 24.' },
  axe_iron: { gather: 2, name: 'Machado de ferro', icon: '🪓', stack: 1, type: 'tool', tool: 'axe', dmg: 30, chop: 3, yield: 3, reach: 2.1, kg: 1.8, desc: 'Lâmina de ferro forjada na bancada do ferreiro: 2 madeiras por pancada (o de pedra dá 1). Dano 30.' },
  pickaxe_iron: { gatherM: 2, name: 'Picareta de ferro', icon: '⛏️', stack: 1, type: 'tool', tool: 'pickaxe', dmg: 20, mine: 3, yield: 3, reach: 2.1, kg: 2.0, desc: 'Ponta de ferro: 2 pedras (ou minérios) por pancada — a de pedra dá 1. Dano 20.' },
  knife_iron: { name: 'Faca de ferro', icon: '🔪', stack: 1, type: 'tool', tool: 'knife', dmg: 26, reach: 1.7, kg: 0.4, desc: 'Faca forjada: corta bem, esfola e destrincha. Dano 26. Botão direito defende golpes.' },
  machete: { name: 'Facão de ferro', icon: '🗡️', stack: 1, type: 'tool', tool: 'knife', dmg: 32, reach: 1.95, kg: 0.9, desc: 'Facão longo de ferro: limpa mato e corta fundo. Dano 32. Botão direito defende golpes.' },
  axe_titan: { img: 'axe_titan', gather: 3, name: 'Machado de titânio', icon: '🪓', stack: 1, type: 'tool', tool: 'axe', dmg: 45, chop: 1, reach: 2.2, kg: 1.4, desc: 'Lâmina de titânio do satélite: 3 madeiras por pancada e muito forte em combate. Dano 45.' },
  pickaxe_titan: { img: 'pickaxe_titan', gatherM: 3, name: 'Picareta de titânio', icon: '⛏️', stack: 1, type: 'tool', tool: 'pickaxe', dmg: 32, mine: 1, reach: 2.2, kg: 1.6, desc: 'Ponta de titânio: 3 pedras (ou minérios) por pancada. Dano 32.' },
  armor_titan: { img: 'armor_titan', name: 'Armadura de titânio', icon: '🛡️', stack: 1, type: 'clothing', slot: 'vest', armor: 0.65, warm: 1, dur: 6000, kg: 4, desc: 'Placas de titânio do satélite: reduz 65% do dano e quase não gasta.' },
  pickaxe: { gatherM: 1, name: 'Picareta de pedra', icon: '⛏️', stack: 1, type: 'tool', tool: 'pickaxe', dmg: 12, mine: 1, reach: 2.0, desc: 'Minera rochas: 1 pedra (ou minério) por pancada. Dano 12.' },
  knife: { name: 'Faca de pedra', icon: '🔪', stack: 1, type: 'tool', tool: 'knife', dmg: 13, reach: 1.6, desc: 'Arma branca rápida. Dano 13. Botão direito defende golpes.' },
  scrapknife: { name: 'Faca de sucata', icon: '🔪', stack: 1, type: 'tool', tool: 'knife', dmg: 22, reach: 1.7, desc: 'Lâmina de metal afiada. Dano 22. Botão direito defende golpes.' },
  spear: { name: 'Lança', icon: '🔱', stack: 1, type: 'tool', tool: 'spear', dmg: 22, reach: 2.8, desc: 'Longo alcance. Dano 22.' },
  scrapspear: { name: 'Lança reforçada', icon: '🗡️', stack: 1, type: 'tool', tool: 'spear', dmg: 34, reach: 3.0, desc: 'Ponta de metal. Dano 34.' },
  torch: { name: 'Tocha', icon: '🔥', stack: 1, type: 'tool', tool: 'torch', dmg: 8, reach: 1.8, desc: 'Ilumina a noite e cavernas.' },
  shockspear: { name: 'Lança de choque', icon: '⚡', stack: 1, type: 'tool', tool: 'spear', dmg: 50, reach: 3.0, desc: 'Ponta energizada: dano 50, ideal contra androides.' },
  // armas de fogo (munição separada; o carregador de cada arma é guardado em game.guns.mags)
  pistol35: { name: 'Pistola .35', icon: '🔫', stack: 1, type: 'tool', tool: 'gun', dmg: 5, reach: 1.5, desc: 'Compacta, 15 tiros, pouco recuo. Munição .35. Não aceita luneta. Botão direito: mirar.' },
  pistol: { name: 'Pistola .42', icon: '🔫', stack: 1, type: 'tool', tool: 'gun', dmg: 6, reach: 1.5, desc: 'Semiautomática, 12 tiros. Munição .42. Não aceita luneta. Botão direito: mirar.' },
  pistol65: { name: 'Pistola .65 Magnum', icon: '🔫', stack: 1, type: 'tool', tool: 'gun', dmg: 7, reach: 1.5, desc: '7 tiros pesados, recuo forte, dano alto. Munição .65. Não aceita luneta.' },
  shotgun: { name: 'Escopeta', icon: '💥', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, desc: '6 cartuchos, 9 balins por tiro. Devastadora a curta distância. Não aceita luneta.' },
  rifle540: { name: 'Fuzil de assalto 5.40', icon: '🎯', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, desc: 'Automático, 30 tiros, rápido e controlável. Munição 5.40. Aceita luneta 4x.' },
  rifle: { name: 'Fuzil de assalto 5.55', icon: '🎯', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, desc: 'Automático, 30 tiros. Munição 5.55. Aceita luneta 4x.' },
  rifle577: { name: 'Fuzil de assalto 5.77', icon: '🎯', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, desc: 'Automático, 25 tiros, o mais forte dos fuzis de assalto. Munição 5.77. Aceita luneta 4x.' },
  sniper745: { name: 'Fuzil de precisão 7.45', icon: '🔭', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, desc: 'Ferrolho, 5 tiros. Munição 7.45. Aceita lunetas 4x e 8x.' },
  sniper: { name: 'Fuzil de precisão 7.69', icon: '🔭', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, desc: 'Ferrolho, 5 tiros. Munição 7.69. Aceita lunetas 4x e 8x.' },
  barrett: { img: 'gun_barrett', name: 'Barrett .50', icon: '🎯', stack: 1, type: 'tool', tool: 'gun', dmg: 10, reach: 1.7, rare: true, desc: 'A arma mais rara do jogo: só pode ser encontrada. Semiautomática, 5 tiros, luneta própria, tiro muito alto e dano devastador. Munição .50 (raríssima).' },
  sniper790: { name: 'Fuzil de precisão 7.90', icon: '🔭', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, desc: 'Ferrolho, 4 tiros, o mais potente. Munição 7.90. Aceita lunetas 4x e 8x.' },
  scope4: { name: 'Luneta 4x', icon: '🔍', stack: 1, type: 'attachment', att: 'scope', img: 'att_scope4', desc: 'Mira para fuzis de assalto e de precisão. Botão direito na arma → Verificar → arraste/clique para encaixar. Roda do mouse: 3x–5x.' },
  scope8: { name: 'Luneta 8x', icon: '🔎', stack: 1, type: 'attachment', att: 'scope', img: 'att_scope8', desc: 'Mira só para fuzis de precisão. Botão direito na arma → Verificar. Roda do mouse: 6x–10x.' },
  mag_pistol: { name: 'Pente de pistola', icon: '▮', stack: 1, type: 'attachment', att: 'mag', img: 'att_mag_pistol', desc: 'Carregador das pistolas (.35, .42 e .65). Sem pente a arma não recarrega.' },
  mag_fa1: { name: 'Pente FA 5.40', icon: '▮', stack: 1, type: 'attachment', att: 'mag', img: 'att_mag_fa1', desc: 'Pente curvo do fuzil de assalto 5.40.' },
  mag_fa2: { name: 'Pente FA 5.55', icon: '▮', stack: 1, type: 'attachment', att: 'mag', img: 'att_mag_fa2', desc: 'Pente curvo do fuzil de assalto 5.55.' },
  mag_fa3: { name: 'Pente FA 5.77', icon: '▮', stack: 1, type: 'attachment', att: 'mag', img: 'att_mag_fa3', desc: 'Pente curvo longo do fuzil de assalto 5.77.' },
  mag_fp1: { name: 'Pente FP 7.45', icon: '▮', stack: 1, type: 'attachment', att: 'mag', img: 'att_mag_fp1', desc: 'Pente de caixa do fuzil de precisão 7.45.' },
  mag_fp2: { name: 'Pente FP 7.69', icon: '▮', stack: 1, type: 'attachment', att: 'mag', img: 'att_mag_fp2', desc: 'Pente de caixa do fuzil de precisão 7.69.' },
  mag_fp3: { name: 'Pente FP 7.90', icon: '▮', stack: 1, type: 'attachment', att: 'mag', img: 'att_mag_fp3', desc: 'Pente de caixa grande do fuzil de precisão 7.90.' },
  sil_pistol: { name: 'Silenciador de pistola', icon: '▬', stack: 1, type: 'attachment', att: 'sil', img: 'att_sil_pistol', desc: 'Rosqueia no cano das pistolas: tiro abafado, os inimigos ouvem bem mais perto e sem clarão forte.' },
  sil_rifle: { name: 'Silenciador de fuzil (médio)', icon: '▬', stack: 1, type: 'attachment', att: 'sil', img: 'att_sil_rifle', desc: 'Para fuzis de assalto: tiro abafado, o barulho alcança cerca de 1/4 da distância.' },
  sil_rifle_long: { name: 'Silenciador de fuzil (longo)', icon: '▬', stack: 1, type: 'attachment', att: 'sil', img: 'att_sil_rifle_long', desc: 'Para fuzis de assalto: mais comprido, abafa mais (o barulho alcança cerca de 1/6).' },
  sil_sniper: { name: 'Silenciador de precisão (grande)', icon: '▬', stack: 1, type: 'attachment', att: 'sil', img: 'att_sil_sniper', desc: 'Para fuzis de precisão: abafa o estrondo do tiro (o barulho alcança cerca de 1/3).' },
  sil_sniper_max: { name: 'Silenciador de precisão (máximo)', icon: '▬', stack: 1, type: 'attachment', att: 'sil', img: 'att_sil_sniper_max', desc: 'Para fuzis de precisão: o maior de todos, abafa ao máximo (o barulho alcança cerca de 1/5).' },
  ammo35: { img: 'ammo35', name: 'Munição .35', icon: '•', stack: 50, type: 'ammo', desc: 'Para a pistola .35.' },
  ammo42: { img: 'ammo42', name: 'Munição .42', icon: '•', stack: 50, type: 'ammo', desc: 'Para a pistola .42.' },
  ammo65: { img: 'ammo65', name: 'Munição .65', icon: '•', stack: 50, type: 'ammo', desc: 'Para a pistola .65 Magnum.' },
  ammo540: { img: 'ammo540', name: 'Munição 5.40', icon: '⁍', stack: 50, type: 'ammo', desc: 'Para o fuzil de assalto 5.40.' },
  ammo555: { img: 'ammo555', name: 'Munição 5.55', icon: '⁍', stack: 50, type: 'ammo', desc: 'Para o fuzil de assalto 5.55.' },
  ammo577: { img: 'ammo577', name: 'Munição 5.77', icon: '⁍', stack: 50, type: 'ammo', desc: 'Para o fuzil de assalto 5.77.' },
  ammo745: { img: 'ammo745', name: 'Munição 7.45', icon: '⁌', stack: 50, type: 'ammo', desc: 'Para o fuzil de precisão 7.45.' },
  ammo769: { img: 'ammo769', name: 'Munição 7.69', icon: '⁌', stack: 50, type: 'ammo', desc: 'Para o fuzil de precisão 7.69.' },
  ammo50: { img: 'ammo50', name: 'Munição .50 BMG', icon: '⁌', stack: 20, type: 'ammo', rare: true, desc: 'Cartucho .50 do Barrett. Muito difícil de achar — não dá para fabricar.' },
  ammo790: { img: 'ammo790', name: 'Munição 7.90', icon: '⁌', stack: 50, type: 'ammo', desc: 'Para o fuzil de precisão 7.90.' },
  solarlamp: { img: 'solarlamp', name: 'Lanterna solar', icon: '🔦', stack: 1, type: 'tool', tool: 'torch', light: true, dmg: 4, reach: 1.4, desc: 'Ilumina como a tocha, mas não apaga com chuva nem se gasta: recarrega com a placa solar.' },
  iron: { img: 'iron', name: 'Lingote de ferro', icon: '🧱', stack: 20, type: 'resource', desc: 'Derreta minério de ferro no forno (ou 3 sucatas no forno). Também aparece em carros, galpões e bases.' },
  ingot_copper: { img: 'ingot_copper', name: 'Lingote de cobre', icon: '🟫', stack: 20, type: 'resource', kg: 1.4, desc: 'Minério de cobre derretido no forno. Vai em fios, motores, circuitos e cápsulas de munição.' },
  ingot_silver: { img: 'ingot_silver', name: 'Lingote de prata', icon: '⬜', stack: 20, type: 'resource', kg: 1.6, desc: 'Minério de prata derretido no forno. Usado em circuitos e peças finas de armas.' },
  ingot_gold: { img: 'ingot_gold', name: 'Lingote de ouro', icon: '🟨', stack: 20, type: 'resource', kg: 2.0, desc: 'Minério de ouro derretido no forno. Raro: tranca de ouro, lunetas e eletrônica.' },
  ore_iron: { img: 'ore_iron', name: 'Minério de ferro', icon: '⚫', stack: 30, type: 'resource', kg: 1.2, desc: 'Sai das rochas cinza com manchas de ferrugem (picareta). Derreta no forno: vira lingote de ferro.' },
  ore_copper: { img: 'ore_copper', name: 'Minério de cobre', icon: '🟤', stack: 30, type: 'resource', kg: 1.2, desc: 'Sai das rochas avermelhadas com manchas verdes (picareta). Derreta no forno: vira lingote de cobre.' },
  ore_silver: { img: 'ore_silver', name: 'Minério de prata', icon: '⚪', stack: 30, type: 'resource', kg: 1.2, desc: 'Sai dos cristais prateados (picareta). Derreta no forno: vira lingote de prata.' },
  ore_lead: { img: 'ore_lead', name: 'Minério de chumbo', icon: '⚫', stack: 30, type: 'resource', kg: 1.5, desc: 'Sai das rochas com veios cinza-azulados (picareta) e dos veios de chumbo (máquina de mineração). Derreta no forno: vira lingote de chumbo, que faz pontas de bala.' },
  titanium: { img: 'titanium', name: 'Sucata de titânio', icon: '🔩', stack: 30, type: 'resource', kg: 0.8, desc: 'Só existe no SATÉLITE caído (desmontando as peças com o maçarico). Derreta no forno: vira lingote de titânio.' },
  ingot_titanium: { img: 'ingot_titanium', name: 'Lingote de titânio', icon: '⬜', stack: 20, type: 'resource', kg: 1.0, desc: 'O metal mais resistente do jogo. Faz machado, picareta e armadura de titânio, e no martelo sobe paredes, pisos e portas para o nível TITÂNIO (aguenta 12 C4 e quase não sente tiro).' },
  ingot_lead: { img: 'ingot_lead', name: 'Lingote de chumbo', icon: '⬛', stack: 20, type: 'resource', kg: 2.0, desc: 'Minério de chumbo derretido no forno. Na bancada de armas vira 20 pontas de bala.' },
  ore_gold: { img: 'ore_gold', name: 'Minério de ouro', icon: '🟡', stack: 30, type: 'resource', kg: 1.3, desc: 'Sai dos cristais dourados, mais comuns nas montanhas (picareta). Derreta no forno: vira lingote de ouro.' },
  kit_costura: { name: 'Kit de costura', icon: '🪡', stack: 5, type: 'misc', kg: 0.2, desc: 'Agulha, linha e retalhos. Usar: costura as roupas, colete e mochila que você está vestindo (só o que não foi destruído). Também dá para consertar na bancada têxtil.' },
  repairkit: { name: 'Kit de conserto', icon: '🧰', stack: 5, type: 'misc', kg: 0.8, desc: 'Fita, cola, linha e parafusos. Usar: conserta as roupas, coletes e armaduras que você está vestindo (volta a durabilidade toda).' },
  motobag: { name: 'Bolsa de moto', icon: '👜', stack: 1, type: 'part', kg: 2.5, desc: 'Alforje de couro para a moto. Instale no menu da moto (no macaco): sem a bolsa a moto não leva nada; com ela tem 150 de espaço.' },
  filament: { name: 'Filamento', img: 'filament', icon: '🧵', stack: 10, type: 'resource', desc: 'Carretel de filamento plástico para a impressora 3D. Achado em casas, indústrias e laboratórios.' },
  gunparts: { img: 'gunparts', name: 'Peças de armas', icon: '⚙️', stack: 10, type: 'resource', desc: 'Molas, gatilhos e mecanismos impressos na impressora 3D. Usadas no arpão e em lunetas.' },
  copperwire: { img: 'copperwire', name: 'Fio de cobre', icon: '〰️', stack: 40, type: 'tool', tool: 'wire', dmg: 1, desc: 'Liga aparelhos elétricos. Cada fio cobre 10 m (2 fios = 20 m…). NA MÃO: olhe para um aparelho (fonte, bateria, interruptor, bomba…) — fica verde e o fio prende sozinho; leve até o outro aparelho e ele encaixa sozinho quando ficar verde.' },
  harpoon: { name: 'Gancho', img: 'harpoon', icon: '🪝', stack: 1, type: 'tool', tool: 'gun', dmg: 6, reach: 1.5, desc: 'Pistola de corda (só fabricada na impressora 3D). Dispara um gancho de garras: ele crava e puxa você deitado pelo ar. Em beirada de prédio, casa, muro ou montanha você se agarra e fica pendurado — E sobe, Espaço solta. Mira verde = alcança, vermelha = longe demais (40 m). Fica sempre no atalho 3.' },
  nvg: { name: 'Óculos de visão noturna', icon: '🥽', img: 'nvg', stack: 1, type: 'clothing', slot: 'hat', dur: 99999, nvg: true, kg: 0.6, desc: 'Vista no lugar do chapéu. Arraste uma bateria (comum, média ou grande) sobre ele para anexar; liga/desliga com N. Clique direito nele para tirar a bateria. Encontrado só em áreas militares.' },
  nvcell: { name: 'Bateria comum', icon: '🔋', img: 'nvcell', stack: 6, type: 'misc', kg: 0.05, batt: 900, desc: 'Bateria pequena para aparelhos: óculos de visão noturna, lanterna… Dura ~15 min ligada. Clique nela para colocar num aparelho.' },
  bat_m: { name: 'Bateria média', icon: '🔋', img: 'bat_m', stack: 6, type: 'misc', kg: 0.08, batt: 1800, desc: 'Bateria média: dura o dobro da comum (~30 min ligada). Serve em qualquer aparelho pequeno (óculos de visão noturna, lanterna…).' },
  bat_l: { name: 'Bateria grande', icon: '🔋', img: 'bat_l', stack: 4, type: 'misc', kg: 0.12, batt: 3600, desc: 'A melhor bateria: dura muito mais (~1 h ligada). Serve em qualquer aparelho pequeno (óculos de visão noturna, lanterna…).' },
  bkcard0: { name: 'Cartão Vermelho — Bunker Alfa', icon: '💳', img: 'bkcard0', stack: 1, type: 'resource', kg: 0.02, bunker: 0, desc: 'Cartão de acesso vermelho do Bunker Alfa (a porta de entrada dele é vermelho). Passe no leitor na parede ao lado da porta para abrir. Com ele no inventário, o bunker aparece no mapa (M) dentro de um círculo vermelho.' },
  bkcard1: { name: 'Cartão Azul — Bunker Bravo', icon: '💳', img: 'bkcard1', stack: 1, type: 'resource', kg: 0.02, bunker: 1, desc: 'Cartão de acesso azul do Bunker Bravo (a porta de entrada dele é azul). Passe no leitor na parede ao lado da porta para abrir. Com ele no inventário, o bunker aparece no mapa (M) dentro de um círculo vermelho.' },
  bkcard2: { name: 'Cartão Verde — Bunker Charlie', icon: '💳', img: 'bkcard2', stack: 1, type: 'resource', kg: 0.02, bunker: 2, desc: 'Cartão de acesso verde do Bunker Charlie (a porta de entrada dele é verde). Passe no leitor na parede ao lado da porta para abrir. Com ele no inventário, o bunker aparece no mapa (M) dentro de um círculo vermelho.' },
  bkcard3: { name: 'Cartão Amarelo — Bunker Delta', icon: '💳', img: 'bkcard3', stack: 1, type: 'resource', kg: 0.02, bunker: 3, desc: 'Cartão de acesso amarelo do Bunker Delta (a porta de entrada dele é amarelo). Passe no leitor na parede ao lado da porta para abrir. Com ele no inventário, o bunker aparece no mapa (M) dentro de um círculo vermelho.' },
  labcard: { name: 'Cartão do Laboratório', icon: '💳', img: 'labcard', stack: 5, type: 'resource', kg: 0.02, desc: 'Cartão de acesso dos laboratórios. Passe no leitor ao lado da porta da frente para entrar (o cartão não some). Os soldados e o carregador dos comboios levam esses cartões. Para sair do laboratório, aperte o botão vermelho do lado de dentro da porta.' },
  bkcard_off: { name: 'Cartão inativo', icon: '💳', img: 'bkcard', stack: 1, type: 'resource', kg: 0.02, legacy: true, desc: 'Cartão inativo, você demorou demais para usar.' },
  bkcard4: { name: 'Cartão velho (Bunker Eco)', icon: '💳', img: 'bkcard', stack: 1, type: 'resource', kg: 0.02, legacy: true, desc: 'Cartão de um bunker que foi lacrado — não abre mais nada.' },
  bkcard5: { name: 'Cartão velho (Bunker Fox)', icon: '💳', img: 'bkcard', stack: 1, type: 'resource', kg: 0.02, legacy: true, desc: 'Cartão de um bunker que foi lacrado — não abre mais nada.' },
  gascyl: { name: 'Cilindro de gás', icon: '🧯', img: 'gascyl', stack: 1, type: 'resource', kg: 2.5, desc: 'Cilindro de gás comprimido. Com o bico de maçarico vira um maçarico; também serve de refil (R com o maçarico na mão).' },
  torchtip: { name: 'Bico de maçarico', icon: '🔩', img: 'torchtip', stack: 5, type: 'resource', kg: 0.3, desc: 'Bico de latão com válvula. Junte com um cilindro de gás na bancada mecânica para fazer um maçarico.' },
  blowtorch: { name: 'Maçarico', icon: '🔥', img: 'blowtorch', stack: 1, type: 'tool', tool: 'blowtorch', dmg: 4, reach: 1.2, kg: 2.8, desc: 'Segure o botão esquerdo para a chama: corta portões e grades de ferro (passe a chama em volta — quando o contorno fecha, o pedaço cai) e a trava dos contêineres (E na porta). A barra no topo mostra o gás; R troca o cilindro.' },
  flashlight: { name: 'Lanterna', icon: '🔦', img: 'flashlight', stack: 1, type: 'tool', tool: 'flashlight', dmg: 3, reach: 1.3, kg: 0.3, desc: 'Lanterna a pilha: ilumina forte na frente enquanto está na mão. Precisa de bateria (comum, média ou grande) — clique numa bateria e escolha a lanterna.' },
  nvcell_dead: { name: 'Bateria descarregada', icon: '🪫', img: 'nvcell_dead', stack: 8, type: 'misc', kg: 0.05, desc: 'Bateria sem carga. Não serve mais para os aparelhos.' },
  hg_frag: { name: 'Granada de fragmentação', icon: '💣', img: 'hg_frag', stack: 5, type: 'tool', tool: 'grenade', kg: 0.4, desc: 'F puxa o pino (na mão explode em 5 s); segure o botão esquerdo para escolher a força e solte para jogar. Explode 3 s depois de jogada: bola de fogo com clarão forte, abre uma cratera no chão e fere todos num raio de 9 m (mata de perto).' },
  bottle: { name: 'Garrafa de vidro vazia', icon: '🍾', img: 'bottle', stack: 10, type: 'tool', tool: 'bottle', kg: 0.3, desc: 'Achada nas casas ou feita no forno com areia (3 areias = 1 garrafa). Com ela na mão: encha de água na beira do rio/lago (segure E), ou de combustível numa bomba de posto (E) ou do galão (clique). Garrafa com combustível + pano = Molotov.' },
  bottle_fuel: { name: 'Garrafa com combustível', icon: '🧪', stack: 5, type: 'resource', kg: 0.9, desc: 'Garrafa de vidro cheia de gasolina. Junte com 1 pano (fabricar na mão) para fazer um Molotov.' },
  molotov: { name: 'Molotov', icon: '🔥', stack: 5, type: 'tool', tool: 'grenade', kg: 0.9, desc: 'F acende o pano; segure o botão esquerdo para a força e solte para jogar. Quebra no impacto e espalha fogo por uns 4 m durante 7 s (não passa parede). Quem é atingido pelas chamas pega fogo por 4 s tomando dano (a água apaga). Cuidado: um tiro na garrafa na sua mão faz ela estourar em você.' },
  hg_shock: { name: 'Granada de choque', icon: '⚡', stack: 5, type: 'tool', tool: 'grenade', kg: 0.4, desc: 'Feita com Núcleo de energia. F puxa o pino; segure e solte o botão esquerdo para jogar. 3 s depois descarrega: arcos elétricos pulam para tudo em volta (7 m) — paralisa jogadores e faz dano massivo em robôs. Não atravessa paredes.' },
  hg_flash: { name: 'Granada de luz (flash)', icon: '💥', img: 'hg_flash', stack: 5, type: 'tool', tool: 'grenade', kg: 0.3, desc: 'F puxa o pino; segure e solte o botão esquerdo para jogar. Ativa 3 s depois de jogada: quem estiver perto e olhando fica com a tela branca por 4 s e zumbido no ouvido, e depois a visão volta embaçada aos poucos. NPCs cobrem o rosto e robôs perdem o alvo.' },
  hg_smoke: { name: 'Granada de fumaça', icon: '🌫️', img: 'hg_smoke', stack: 5, type: 'tool', tool: 'grenade', kg: 0.35, desc: 'F puxa o pino; segure e solte o botão esquerdo para jogar. Ativa 3 s depois de jogada: uma nuvem densa e baixa que cobre a área onde caiu (uns 8 m) e esconde tudo o que está dentro, por 15 s. Robôs não te veem lá dentro; os NPCs ficam em alerta e só atiram se te virem.' },
  hg_horn: { name: 'Granada barulhenta', icon: '📯', img: 'hg_horn', stack: 5, type: 'tool', tool: 'grenade', kg: 0.35, desc: 'F puxa o pino; segure e solte o botão esquerdo para jogar: 3 s depois toca uma sirene por 7 s, que vai abaixando até parar. Robôs correm até ela atirando e as sentinelas jogam bombas; NPCs que ouvem vão procurar no barulho (dos que já tinham te visto, só alguns vão; os outros continuam atrás de você).' },
  c4: { name: 'C4', icon: '🧨', stack: 5, type: 'tool', tool: 'c4', kg: 1.0, dmg: 4, reach: 1.2, desc: 'Explosivo com CONTROLE REMOTO. Na mão mostra onde vai ficar: verde = dá para colocar (até 3,5 m, em chão, parede, objeto ou inimigo). Clique: o personagem coloca o C4 e fica com o controle na mão — afaste-se e aperte F para explodir. A explosão mais forte do jogo: raio de 20 m, derruba árvores, quebra rochas e destrói construções.' },
  c4_remote: { name: 'Controle do C4', icon: '📟', stack: 10, type: 'tool', tool: 'remote', kg: 0.2, desc: 'Cada C4 implantado vem com o seu controle. Com ele na mão, F explode o C4 dele (o mais antigo primeiro, até 400 m). Pode ser preso numa armadilha de fio (o C4 a até 5 m dela): quem passar no fio explode o C4.' },
  lockpick: { name: 'Lockpick', icon: '🗝️', stack: 10, type: 'tool', kg: 0.05, desc: 'Gazua para arrombar trancas: com ele no inventário, aperte E numa porta, baú ou armário trancado e fique parado alguns segundos. Madeira é fácil, ouro é difícil; se falhar, ele quebra.' },
  lock_wood: { name: 'Tranca de madeira', icon: '🔒', img: 'tk_lock_wood', stack: 5, type: 'tool', tool: 'lock', kg: 0.3, desc: 'Na mão, mire numa porta, baú ou armário e clique: ela encaixa e tranca (com senha para amigos, ou só você). Fraca: alguns tiros arrombam.' },
  lock_iron: { name: 'Tranca de ferro', icon: '🔒', img: 'tk_lock_iron', stack: 5, type: 'tool', tool: 'lock', kg: 0.5, desc: 'Tranca de ferro para portas, baús e armários: aguenta 3 vezes mais tiros que a de madeira.' },
  lock_gold: { name: 'Tranca de ouro', icon: '🔒', img: 'tk_lock_gold', stack: 5, type: 'tool', tool: 'lock', kg: 0.6, desc: 'A tranca mais resistente: precisa de muita munição (ou explosivo) para arrombar.' },
  fishing_rod: { name: 'Vara de pesca', icon: '🎣', img: 'fishing_rod', stack: 1, type: 'tool', tool: 'rod', dmg: 2, reach: 1.2, kg: 0.8, desc: 'Na mão, mire na água (até 22 m) e clique para lançar. Quando a boia afundar, clique rápido para fisgar e segure o botão para puxar — sem deixar a linha esticar demais (barra de tensão). R troca a isca. Precisa de minhoca ou isca artificial.' },
  bait_worm: { name: 'Minhoca', icon: '🪱', img: 'bait_worm', stack: 20, type: 'resource', kg: 0.01, desc: 'Isca viva: os peixes mordem mais rápido. Gasta uma a cada peixe (ou se escapar). Tire da terra com a faca na mão olhando para o chão (não tem na areia da praia); às vezes também aparece ao colher fibras.' },
  bait_lure: { name: 'Isca artificial', icon: '🐟', img: 'bait_lure', stack: 5, type: 'resource', kg: 0.05, desc: 'Isca de metal pintada: reaproveitável e atrai peixes maiores (mais robalos), mas eles demoram mais para morder. Só se perde se a linha arrebentar.' },
  fish_bass: { name: 'Robalo', icon: '🐟', img: 'fish_bass', stack: 5, type: 'resource', kg: 1.6, fish: 3, desc: 'Peixe grande e brigador. Clique nele com uma faca (ou machado) para tirar 3 filés.' },
  fish_koi: { name: 'Carpa', icon: '🐟', img: 'fish_koi', stack: 5, type: 'resource', kg: 1.0, fish: 2, desc: 'Carpa colorida de água doce (lagos e rios). Clique nela com uma faca (ou machado) para tirar 2 filés.' },
  fish_angel: { name: 'Acará-bandeira', icon: '🐠', img: 'fish_angel', stack: 5, type: 'resource', kg: 0.4, fish: 1, desc: 'Peixe pequeno e listrado. Clique nele com uma faca (ou machado) para tirar 1 filé.' },
  fish_fillet: { name: 'Filé de peixe cru', icon: '🍣', img: 'fish_fillet', stack: 10, type: 'food', food: 10, risk: 0.3, desc: 'Filé cru: comer assim pode intoxicar. Asse na fogueira.' },
  cooked_fillet: { name: 'Filé de peixe assado', icon: '🍣', img: 'cooked_fillet', stack: 10, type: 'food', food: 30, heal: 5, desc: 'Filé assado na fogueira: leve e nutritivo. +30 fome.' },
  burnt_fillet: { name: 'Filé de peixe queimado', icon: '🍣', img: 'burnt_fillet', stack: 10, type: 'food', food: 8, burnt: true, desc: 'Passou do ponto na fogueira. Comer pode fazer mal depois de uns minutos.' },
  geiger: { name: 'Contador Geiger', img: 'geiger', icon: '📟', stack: 1, type: 'tool', tool: 'geiger', dmg: 2, reach: 1.2, desc: 'Na mão, aponte para as coisas: a barra mostra quanta radiação vem daquela direção (zona tóxica, itens e caixas contaminados). Botão direito: apontar com precisão. Achado em laboratórios e bases militares, ou impresso na impressora 3D.' },
  harpoonammo: { name: 'Munição do gancho', img: 'harpoonammo', icon: '🪝', stack: 3, type: 'ammo', desc: 'Gancho de garras de ferro com corda. O gancho leva 3 por vez: depois dos 3 disparos ele recarrega.' },
  printer3d: { name: 'Impressora 3D', img: 'printer3d', icon: '🖨️', stack: 1, type: 'machine', place: 'printer', desc: 'Imprime peças de armas, o arpão e lunetas usando filamento e energia. Posicione no chão e ligue a um painel com fio de cobre.' },
  epanel: { img: 'epanel', name: 'Painel elétrico', icon: '🎛️', stack: 2, type: 'machine', place: 'panel', desc: 'Centro da rede elétrica: ligue aparelhos, fontes de energia e baterias nele.' },
  windkit: { img: 'windkit', name: 'Turbina eólica (kit)', icon: '🌬️', stack: 1, type: 'machine', place: 'wind', desc: 'Gera energia com o vento (mais no alto e com tempestade).' },
  wheelkit: { img: 'wheelkit', name: 'Roda d’água (kit)', icon: '🛞', stack: 1, type: 'machine', place: 'waterwheel', desc: 'Gera energia constante. Precisa ficar na beira de um rio ou lago de água doce.' },
  battery: { img: 'battery', name: 'Bateria de energia', icon: '🔋', stack: 4, type: 'machine', place: 'battery', desc: 'Guarda a energia das fontes (placa solar, roda d’água, turbina eólica, para-raios). Polo vermelho = ENTRADA (fontes), polo verde = SAÍDA (painel ou aparelho).' },
  carbat: { name: 'Bateria de carro', icon: '🔋', img: 'carbat', stack: 1, type: 'part', kg: 14, desc: 'Bateria de 12 V: carros e motos só dão a partida com ela instalada e carregada. Carregue no carregador de baterias.' },
  carbat_dead: { name: 'Bateria de carro descarregada', icon: '🪫', img: 'carbat_dead', stack: 1, type: 'part', kg: 14, desc: 'Sem carga: coloque no carregador de baterias ligado na energia.' },
  chargerkit: { name: 'Carregador de baterias', icon: '🔌', img: 'chargerkit', stack: 1, type: 'machine', place: 'charger', desc: 'Aparelho: carrega a bateria de carro e as baterias pequenas descarregadas. Ligue na saída de uma bateria de energia (ou num painel elétrico).' },
  elampkit: { name: 'Lâmpada elétrica', icon: '💡', img: 'elampkit', stack: 4, type: 'machine', place: 'elamp', desc: 'Aparelho: poste com lâmpada que acende com energia (gasta pouco).' },
  solarpanel: { name: 'Placa solar', img: 'solarpanel', icon: '🔷', stack: 10, type: 'resource', place: 'solar', desc: 'Painel em forma de asa, retirado de uma borboleta solar. Usado em lanternas ou posicionado como fonte de energia solar (requer 2 sucatas).' },
  leather: { img: 'leather', name: 'Couro', icon: '🟫', stack: 20, type: 'resource', desc: 'Pele de cervo ou javali. Usada em roupas e mochilas.' },
  cord: { img: 'cord', name: 'Corda de fibra', icon: '🪢', stack: 20, type: 'resource', desc: 'Fibras trançadas. Usada no arco e em amarrações.' },
  bow: { name: 'Arco', icon: '🏹', stack: 1, type: 'tool', tool: 'gun', dmg: 5, reach: 1.5, desc: 'Arma silenciosa de longo alcance. Botão direito mira; a flecha cai com a distância.' },
  arrow: { img: 'arrow', name: 'Flecha', icon: '➶', stack: 50, type: 'ammo', desc: 'Ponta de pedra. Pode ser recolhida depois do disparo.' },
  arrow_shock: { img: 'arrow', name: 'Flecha de choque', icon: '⚡', stack: 30, type: 'ammo', kg: 0.06, desc: 'Ponta com célula do Núcleo de energia: no impacto solta arcos elétricos nos alvos perto (até 7 m). Paralisa jogadores por uns segundos e faz dano enorme em robôs. No arco/besta, segure R para escolher a flecha.' },
  arrow_exp: { img: 'arrow', name: 'Flecha explosiva', icon: '💥', stack: 30, type: 'ammo', kg: 0.08, desc: 'Carga de pólvora na ponta: explode no impacto. Explosão menor que a da granada de fragmentação (raio ~4 m), mas com muito dano em quem for atingido. Segure R no arco/besta para escolher.' },
  gl: { name: 'Lança-granadas improvisado', icon: '💣', img: 'gl', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, kg: 4.5, desc: 'Feito de sucata, vergalhão e trapos — só dá para fabricar. Tiro único em arco. T troca a munição: amarela (fragmentação), verde (gás tóxico), cinza (fumaça). 14 granadas derrubam um mecha.' },
  rpg: { name: 'Lança-foguetes', icon: '🚀', img: 'rpg', stack: 1, type: 'tool', tool: 'gun', dmg: 8, reach: 1.6, kg: 6.5, desc: 'Arma antitanque: 2 foguetes derrubam um mecha. Só é achado na área militar da zona tóxica.' },
  rocket: { name: 'Foguete', icon: '🚀', img: 'rocket', stack: 4, type: 'ammo', kg: 2.2, desc: 'Munição do lança-foguetes. Só cai de robôs dentro da zona tóxica (raramente).' },
  gren_he: { name: 'Granada de fragmentação (amarela)', icon: '🟡', img: 'gren_he', stack: 8, type: 'ammo', kg: 0.25, desc: 'Explode no impacto espalhando estilhaços. Achada só em bases militares.' },
  gren_gas: { name: 'Granada de gás tóxico (verde)', icon: '🟢', img: 'gren_gas', stack: 8, type: 'ammo', kg: 0.25, desc: 'Solta uma nuvem de gás que envenena por alguns segundos. Achada só em bases militares.' },
  gren_smoke: { name: 'Granada de fumaça (cinza)', icon: '⚪', img: 'gren_smoke', stack: 8, type: 'ammo', kg: 0.25, desc: 'Cortina de fumaça: inimigos não enxergam através dela. Achada só em bases militares.' },
  shells: { img: 'shells', name: 'Cartuchos de escopeta', icon: '▮', stack: 50, type: 'ammo', desc: 'Para a escopeta.' },
  barkarmor: { img: 'barkarmor', name: 'Armadura de casca', icon: '🦺', stack: 1, type: 'clothing', slot: 'vest', armor: 0.2, warm: 2.5, dur: 300, desc: 'Colete de casca: reduz 20% do dano e protege do frio.' },
  scraparmor: { img: 'scraparmor', name: 'Armadura de sucata', icon: '🛡️', stack: 1, type: 'clothing', slot: 'vest', armor: 0.4, warm: 1, dur: 500, desc: 'Colete de sucata: reduz 40% do dano recebido.' },
  vest: { img: 'vest', name: 'Colete tático militar', icon: '🥋', stack: 1, type: 'clothing', slot: 'vest', mil: true, armor: 0.5, warm: 1.5, pockets: [4, 3], dur: 1500, desc: 'Placas militares: reduz 50% do dano e tem 12 bolsos. Encontrado em bases militares.' },
  parka: { img: 'parka', name: 'Jaqueta acolchoada', icon: '🧥', stack: 1, type: 'clothing', slot: 'shirt', armor: 0.08, warm: 7, pockets: [3, 2], dur: 900, desc: 'Mantém o corpo aquecido à noite e na chuva. 6 bolsos.' },
  sunga: { name: 'Short de banho', icon: '🩳', stack: 1, type: 'clothing', slot: 'pants', warm: 0.1, dur: 20000, life: 20000, desc: 'O short com que você acordou na praia. Não esquenta nada — ache ou faça roupas de verdade.' },
  top_f: { name: 'Top esportivo', icon: '👙', stack: 1, type: 'clothing', slot: 'shirt', warm: 0.1, dur: 20000, life: 20000, desc: 'O top com que você acordou. Não esquenta nada — ache ou faça roupas de verdade.' },
  short_f: { name: 'Short curto', icon: '🩳', stack: 1, type: 'clothing', slot: 'pants', warm: 0.1, dur: 20000, life: 20000, desc: 'O short com que você acordou. Não esquenta nada — ache ou faça roupas de verdade.' },
  rags_shirt: { img: 'rags_shirt', name: 'Camiseta velha', icon: '👕', stack: 1, type: 'clothing', slot: 'shirt', warm: 0.5, dur: 5400, life: 5400, desc: 'A roupa com que você acordou. Sem bolsos e vai se desgastando com o tempo — faça roupas novas.' },
  rags_pants: { img: 'rags_pants', name: 'Calça velha', icon: '👖', stack: 1, type: 'clothing', slot: 'pants', warm: 0.5, dur: 5400, life: 5400, desc: 'A calça com que você acordou. Sem bolsos e vai se desgastando com o tempo — faça roupas novas.' },
  // roupas do personagem (encontradas no mapa: guarda-roupas)
  camiseta: { name: 'Camiseta', icon: '👕', stack: 1, type: 'clothing', slot: 'shirt', warm: 0.6, pockets: [2, 1], dur: 900, desc: 'A camiseta com que você acordou (a cor é a que você escolheu).' },
  camisa_botao: { name: 'Camisa de botão', icon: '👔', stack: 1, type: 'clothing', slot: 'shirt', warm: 1.2, pockets: [3, 1], dur: 1200, desc: 'Camisa de manga comprida: 3 bolsos.' },
  camisa_social: { name: 'Camisa social', icon: '👔', stack: 1, type: 'clothing', slot: 'shirt', warm: 1.1, pockets: [3, 1], dur: 1100, desc: 'Camisa social: 3 bolsos.' },
  camisa_xadrez: { name: 'Camisa xadrez', icon: '👔', stack: 1, type: 'clothing', slot: 'shirt', warm: 1.6, pockets: [4, 1], dur: 1400, desc: 'Flanela quentinha: 4 bolsos.' },
  camisa_estampada: { name: 'Camisa estampada', icon: '👕', stack: 1, type: 'clothing', slot: 'shirt', warm: 0.8, pockets: [3, 1], dur: 1000, desc: 'Camisa florida: 3 bolsos.' },
  jaqueta: { name: 'Jaqueta', icon: '🧥', stack: 1, type: 'clothing', slot: 'shirt', warm: 3, pockets: [4, 2], dur: 2600, desc: 'Jaqueta com camiseta por baixo: quente e com 8 bolsos.' },
  blazer: { name: 'Blazer', icon: '🧥', stack: 1, type: 'clothing', slot: 'shirt', warm: 2.4, pockets: [4, 2], dur: 2000, desc: 'Paletó com camisa: 8 bolsos.' },
  bermuda_clara: { name: 'Bermuda clara', icon: '🩳', stack: 1, type: 'clothing', slot: 'pants', warm: 0.3, pockets: [4, 1], dur: 700, desc: 'Bermuda leve: 4 bolsos.' },
  calca_jeans: { name: 'Calça jeans', icon: '👖', stack: 1, type: 'clothing', slot: 'pants', warm: 1.4, pockets: [5, 1], dur: 2200, desc: 'Jeans com cinto: resistente, 5 bolsos.' },
  calca_social: { name: 'Calça social', icon: '👖', stack: 1, type: 'clothing', slot: 'pants', warm: 1.1, pockets: [4, 1], dur: 1400, desc: 'Calça social com cinto: 4 bolsos.' },
  calca_cargo: { name: 'Calça cargo', icon: '👖', stack: 1, type: 'clothing', slot: 'pants', warm: 1.5, pockets: [4, 2], dur: 2400, desc: 'Calça cheia de bolsos: 8 bolsos.' },
  calca_sarja: { name: 'Calça de sarja', icon: '👖', stack: 1, type: 'clothing', slot: 'pants', warm: 1.2, pockets: [5, 1], dur: 1800, desc: 'Calça de sarja com cinto: 5 bolsos.' },
  sapato: { name: 'Bota vermelha', icon: '🥾', stack: 1, type: 'clothing', slot: 'shoes', warm: 0.6, dur: 20000, desc: 'Bota de couro de cano alto.' },
  sapato_marrom: { name: 'Bota marrom', icon: '🥾', stack: 1, type: 'clothing', slot: 'shoes', warm: 0.6, dur: 20000, desc: 'Bota de trabalho marrom.' },
  bota: { name: 'Tênis preto', icon: '👟', stack: 1, type: 'clothing', slot: 'shoes', warm: 0.25, dur: 16000, desc: 'Tênis escuro, firme.' },
  tenis_esportivo: { name: 'Tênis esportivo', icon: '👟', stack: 1, type: 'clothing', slot: 'shoes', warm: 0.2, dur: 16000, desc: 'Tênis de corrida.' },
  shirt: { img: 'shirt', name: 'Blusa de pano', icon: '👕', stack: 1, type: 'clothing', slot: 'shirt', warm: 1.5, pockets: [5, 1], dur: 700, desc: 'Costurada à mão: 5 bolsos.' },
  pants: { img: 'pants', name: 'Calça de pano', icon: '👖', stack: 1, type: 'clothing', slot: 'pants', warm: 1, pockets: [5, 1], dur: 700, desc: 'Costurada à mão: 5 bolsos.' },
  clothvest: { img: 'clothvest', name: 'Colete de pano', icon: '🦺', stack: 1, type: 'clothing', slot: 'vest', armor: 0.06, warm: 1, pockets: [5, 1], dur: 600, desc: 'Colete simples: 5 bolsos.' },
  hat: { img: 'hat', name: 'Chapéu de palha', icon: '👒', stack: 1, type: 'clothing', slot: 'hat', warm: 0.5, sun: true, dur: 800, desc: 'Protege do sol forte (menos sede no deserto).' },
  fibergloves: { img: 'fibergloves', name: 'Luvas de fibra', icon: '🧤', stack: 1, type: 'clothing', slot: 'gloves', dur: 120, desc: 'Protegem as mãos ao cortar, minerar e socar. Desgastam com o uso (120 golpes).' },
  tenis: { img: 'tenis', name: 'Tênis', icon: '👟', stack: 1, type: 'clothing', slot: 'shoes', dur: 15000, warm: 0.2, desc: 'O tênis com que você acordou. Confortável e firme; desgasta andando (≈15 km). Depois faça sapatos de fibra ou botas de couro.' },
  rags_shoes: { img: 'rags_shoes', name: 'Sapatos velhos', icon: '👞', stack: 1, type: 'clothing', slot: 'shoes', dur: 6000, desc: 'Os sapatos com que você acordou. Desgastam andando (≈6 km) — depois faça sapatos de fibra ou botas de couro.' },
  fibershoes: { img: 'fibershoes', name: 'Sapatos de fibra', icon: '🥿', stack: 1, type: 'clothing', slot: 'shoes', dur: 1500, desc: 'Protegem os pés. Desgastam andando (≈1,5 km).' },
  leathergloves: { img: 'leathergloves', name: 'Luvas de couro', icon: '🧤', stack: 1, type: 'clothing', slot: 'gloves', warm: 0.5, dur: 450, desc: 'Resistentes: 450 golpes.' },
  leatherboots: { img: 'leatherboots', name: 'Botas de couro', icon: '👢', stack: 1, type: 'clothing', slot: 'shoes', warm: 0.5, dur: 8000, desc: 'Resistentes: ≈8 km.' },
  milshirt: { img: 'milshirt', name: 'Camisa militar', icon: '🪖', stack: 1, type: 'clothing', slot: 'shirt', mil: true, armor: 0.05, warm: 2, pockets: [4, 2], dur: 3000, desc: 'Camuflada e resistente: 8 bolsos.' },
  milpants: { img: 'milpants', name: 'Calça militar', icon: '👖', stack: 1, type: 'clothing', slot: 'pants', mil: true, armor: 0.05, warm: 1.5, pockets: [4, 2], dur: 3000, desc: 'Camuflada e resistente: 8 bolsos.' },
  milhelmet: { img: 'milhelmet', name: 'Capacete militar', icon: '⛑️', stack: 1, type: 'clothing', slot: 'hat', mil: true, armor: 0.1, head: 0.6, dur: 2000, desc: 'Protege a cabeça: tiros na cabeça causam bem menos dano.' },
  milgloves: { img: 'milgloves', name: 'Luvas táticas', icon: '🧤', stack: 1, type: 'clothing', slot: 'gloves', mil: true, warm: 0.5, dur: 1200, desc: 'Muito resistentes: 1200 golpes.' },
  milboots: { img: 'milboots', name: 'Coturno militar', icon: '🥾', stack: 1, type: 'clothing', slot: 'shoes', mil: true, warm: 1, dur: 25000, desc: 'Quase não gastam: ≈25 km.' },
  pack_impro: { name: 'Mochila improvisada', icon: '🎒', img: 'pack_impro', stack: 1, type: 'backpack', slots: 20, desc: 'Saco de pano amarrado em galhos. 20 espaços (5×4).' },
  pack_small: { name: 'Mochila pequena', icon: '🎒', img: 'pack_small', stack: 1, type: 'backpack', slots: 35, desc: '35 espaços em grade (7×5). Encontrada em casas e baús.' },
  pack_medium: { name: 'Mochila média', icon: '🎒', img: 'pack_medium', stack: 1, type: 'backpack', slots: 55, desc: '55 espaços em grade (5×11).' },
  pack_large: { name: 'Mochila grande', icon: '🎒', img: 'pack_large', stack: 1, type: 'backpack', slots: 70, desc: '70 espaços em grade (10×7).' },
  pack_climb: { name: 'Mochila de escalada', icon: '🎒', img: 'pack_climb', stack: 1, type: 'backpack', slots: 110, desc: '110 espaços (10×11), com corda e saco de dormir. Só na zona tóxica e em bases militares.' },
  ratsuit: { name: 'Roupa R.A.T', icon: '☣️', img: 'ratsuit', stack: 1, type: 'suit', armor: 0.15, warm: 3, desc: 'Roupa de Área Tóxica: máscara de gás e traje selado. Protege da névoa tóxica e da radiação. Ao vestir, as outras roupas e a mochila caem no chão; tem uma mochila própria de 12 espaços (4×3). Encontrada em laboratórios.' },
  pill_green: { name: 'Comprimido verde', icon: '💊', img: 'pill_green', stack: 10, type: 'medical', pill: true, cure: ['poison', 'tox', 'gut'], desc: 'Toxinas, venenos, enjoo e infecção do estômago. A cartela vem com quantidade variada.' },
  spoiledfood: { name: 'Comida estragada', icon: '🤢', img: 'canned', stack: 20, type: 'food', food: 2, risk: 0.9, riskMsg: '🤢 Comida estragada! Intoxicação.', kg: 0.2, desc: 'Ficou tempo demais guardada e estragou. Comer dá intoxicação; serve na composteira.' },
  egg: { name: 'Ovo de galinha', icon: '🥚', stack: 12, type: 'food', food: 6, water: 1, kg: 0.06, desc: 'Ovo pego do ninho. Cru mata pouco a fome — cozinhe na fogueira.' },
  cooked_egg: { name: 'Ovo cozido', icon: '🍳', stack: 12, type: 'food', food: 16, heal: 2, kg: 0.06, desc: 'Ovo cozido na fogueira. +16 fome, cura 2.' },
  feather: { name: 'Pena', icon: '🪶', img: 'feather', stack: 40, type: 'resource', kg: 0.005, desc: 'Pena de galinha ou de pato. Faz flechas melhores (5 de uma vez, na mão).' },
  bandage_impro: { name: 'Bandagem improvisada', icon: '🩹', img: 'bandage', stack: 10, type: 'medical', heal: 8, cure: ['bleed'], kg: 0.05, desc: 'Fibra trançada com folhas: estanca o sangramento e cura um pouco. Feita na mão.' },
  herbtea: { name: 'Chá de ervas', icon: '🍵', img: 'water', stack: 5, type: 'drink', water: 15, cure: ['flu', 'gut', 'hypo'], desc: 'Chá de folhas e cogumelo fervidos na fogueira. Cura a gripe e a infecção do estômago e aquece o corpo (a pneumonia só sai com antibiótico).' },
  pill_orange: { name: 'Comprimido laranja', icon: '💊', img: 'pill_orange', stack: 10, type: 'medical', pill: true, cure: ['fever'], desc: 'Febre e inflamação.' },
  pill_yellow: { name: 'Comprimido amarelo', icon: '💊', img: 'pill_yellow', stack: 10, type: 'medical', pill: true, cure: ['fatigue'], energy: 25, desc: 'Fadiga, fraqueza e sistema nervoso. +25 energia.' },
  pill_blue: { name: 'Comprimido azul', icon: '💊', img: 'pill_blue', stack: 10, type: 'medical', pill: true, cure: ['hypo'], desc: 'Hipotermia, falta de ar e mente. Aquece o corpo.' },
  radpills: { name: 'Remédio antirradiação', icon: '☢️', img: 'radpills', stack: 6, type: 'medical', bottle: true, cure: ['rad'], desc: 'Frasco de iodeto. Única cura para a contaminação por radiação. Encontrado em laboratórios e bases militares.' },
  dinheiro: { name: 'Dinheiro', icon: '💵', stack: 10000000, type: 'misc', kg: 0, desc: 'Dinheiro vivo. Os mercadores só aceitam dinheiro na mão — saque no caixa eletrônico das áreas Safe.' },
  soap: { img: 'soap', name: 'Sabonete líquido', icon: '🧴', stack: 3, type: 'tool', tool: 'soap', desc: 'Segure o sabonete na mão, mire num item contaminado no chão e aperte E: lava UM item por vez (4 s) e tira toda a radiação dele. Cada frasco lava 5 itens.' },
  antidote: { img: 'antidote', name: 'Antídoto', icon: '🧪', stack: 5, type: 'medical', heal: 5, cure: ['poison'], desc: 'Neutraliza veneno de escorpião.' },
};
// ícones desenhados a partir dos próprios modelos 3D (tools/gun_icons.py): armas de fogo e ferramentas/armas brancas
for (const [k, it] of Object.entries(ITEMS)) if (!it.img && it.type === 'tool') { if (it.tool === 'gun') it.img = 'gun_' + k; else if (['axe_iron', 'pickaxe_iron', 'knife_iron', 'machete'].includes(k)) it.img = null; else if (['axe', 'scrapaxe', 'pickaxe', 'spear', 'scrapspear', 'shockspear', 'knife', 'scrapknife', 'torch', 'hammer', 'c4'].includes(k)) it.img = 'tool_' + k; }

// Fabricação (combinação de materiais). station: null | 'bench' | 'fire'
// itens novos das bancadas
Object.assign(ITEMS, cropItems()); // sementes e frutos da plantação (farm.js)
for (const [id, [name, icon, type, ex, desc]] of Object.entries(NEW_ITEMS)) if (!ITEMS[id]) ITEMS[id] = { name, icon, stack: 1, type, ...ex, desc };
export const RECIPES = [
  { id: 'lockpick', out: 'lockpick', n: 2, cost: { scrap: 2, fiber: 1 }, station: 'bench' },
  { id: 'blueprint', out: 'blueprint', n: 1, cost: { leaf: 3, fiber: 2 }, station: null },
  { id: 'hammer', out: 'hammer', n: 1, cost: { stick: 2, wood: 2, fiber: 2 }, station: null },
  { id: 'axe', out: 'axe', n: 1, cost: { stick: 2, stone: 3, fiber: 2 }, station: null },
  { id: 'pickaxe', out: 'pickaxe', n: 1, cost: { stick: 2, stone: 4, fiber: 2 }, station: null },
  { id: 'spear', out: 'spear', n: 1, cost: { stick: 3, stone: 1, fiber: 2 }, station: null },
  { id: 'c4', out: 'c4', n: 1, cost: { scrap: 2, circuit: 1, cloth: 1, crystal: 1 }, station: 'bench_guns' },
  { id: 'shirt', out: 'shirt', n: 1, cost: { cloth: 4, cord: 2 }, station: 'bench' },
  { id: 'pants', out: 'pants', n: 1, cost: { cloth: 5, cord: 2 }, station: 'bench' },
  { id: 'clothvest', out: 'clothvest', n: 1, cost: { cloth: 3, leather: 1, cord: 1 }, station: 'bench' },
  { id: 'hat', out: 'hat', n: 1, cost: { fiber: 6, cord: 1 }, station: 'bench' },
  { id: 'fibergloves', out: 'fibergloves', n: 1, cost: { fiber: 6, cord: 1 }, station: null },
  { id: 'fibershoes', out: 'fibershoes', n: 1, cost: { fiber: 8, cord: 2 }, station: null },
  { id: 'leathergloves', out: 'leathergloves', n: 1, cost: { leather: 2, cord: 1 }, station: 'bench' },
  { id: 'leatherboots', out: 'leatherboots', n: 1, cost: { leather: 3, cord: 2 }, station: 'bench' },
  { id: 'knife', out: 'knife', n: 1, cost: { stone: 2, stick: 1, fiber: 1 }, station: null },
  { id: 'scrapknife', out: 'scrapknife', n: 1, cost: { scrap: 2, wood: 1, cloth: 1 }, station: 'bench' },
  { id: 'torch', out: 'torch', n: 1, cost: { stick: 1, leaf: 2, fiber: 1 }, station: 'bench' },
  { id: 'solarlamp', out: 'solarlamp', n: 1, cost: { solarpanel: 1, circuit: 1, scrap: 2 }, station: 'bench_mech' },
  { id: 'fishing_rod', out: 'fishing_rod', n: 1, cost: { stick: 3, cord: 2, scrap: 1 }, station: null },
  { id: 'bait_lure', out: 'bait_lure', n: 1, cost: { scrap: 2, fiber: 1 }, station: 'bench' },
  { id: 'cooked_fillet', out: 'cooked_fillet', n: 1, cost: { fish_fillet: 1 }, station: 'fire' },
  { id: 'lock_wood', out: 'lock_wood', n: 1, cost: { wood: 3, scrap: 1 }, station: 'bench' },
  { id: 'lock_iron', out: 'lock_iron', n: 1, cost: { iron: 3, scrap: 2 }, station: 'bench' },
  { id: 'lock_gold', out: 'lock_gold', n: 1, cost: { iron: 2, ingot_gold: 2, circuit: 1 }, station: 'bench' },
  { id: 'cord', out: 'cord', n: 1, cost: { fiber: 3 }, station: null },
  { id: 'bow', out: 'bow', n: 1, cost: { stick: 1, cord: 2 }, station: 'bench' },
  { id: 'arrow', out: 'arrow', n: 1, cost: { stick: 1, stone: 1 }, station: 'bench' },
  { id: 'bandage', out: 'bandage', n: 1, cost: { fiber: 3, leaf: 2 }, station: 'bench' },
  { id: 'cookedmeat', out: 'cookedmeat', n: 1, cost: { meat: 1 }, station: 'fire' },
  { id: 'cooked_egg', out: 'cooked_egg', n: 1, cost: { egg: 1 }, station: 'fire' },
  { id: 'herbtea', out: 'herbtea', n: 1, cost: { leaf: 4, mushroom: 1, water: 1 }, station: 'fire' },
  ...['cow', 'boar', 'chicken', 'duck', 'deer', 'human'].map((k) => ({ id: 'cooked_' + k, out: 'cooked_' + k, n: 1, cost: { ['meat_' + k]: 1 }, station: 'fire' })),
  { id: 'cookedmush', out: 'cookedmush', n: 1, cost: { mushroom: 1 }, station: 'fire' },
  { id: 'scrapaxe', out: 'scrapaxe', n: 1, cost: { wood: 2, scrap: 3, fiber: 2 }, station: 'bench' },
  { id: 'scrapspear', out: 'scrapspear', n: 1, cost: { wood: 3, scrap: 2, fiber: 2 }, station: 'bench' },
  { id: 'shockspear', out: 'shockspear', n: 1, cost: { wood: 2, scrap: 3, circuit: 2, core: 1 }, station: 'bench_mech' },
  { id: 'barkarmor', out: 'barkarmor', n: 1, cost: { wood: 6, fiber: 5 }, station: 'bench' },
  { id: 'scraparmor', out: 'scraparmor', n: 1, cost: { scrap: 6, cloth: 2, circuit: 1 }, station: 'bench' },
  { id: 'ammo42', out: 'ammo42', n: 10, cost: { scrap: 2, stone: 1 }, station: 'bench_guns' },
  { id: 'shells', out: 'shells', n: 6, cost: { scrap: 2, cloth: 1 }, station: 'bench_guns' },
  { id: 'pistol', out: 'pistol', n: 1, cost: { scrap: 8, wood: 1, circuit: 1 }, station: 'bench_guns' },
  { id: 'antidote', out: 'antidote', n: 1, cost: { mushroom: 2, honey: 1 }, station: 'fire' },
  { id: 'parka', out: 'parka', n: 1, cost: { cloth: 5, fiber: 4, leaf: 6 }, station: 'bench' },
  { id: 'iron', out: 'iron', n: 1, cost: { scrap: 3 }, station: 'fire' },
  { id: 'copperwire', out: 'copperwire', n: 4, cost: { circuit: 1, scrap: 1 }, station: 'bench_mech' },
  // ---- bancada de armas: armas, peças, acessórios e munições ----
  { id: 'gunparts_b', out: 'gunparts', n: 1, cost: { iron: 2, scrap: 2 }, station: 'bench_guns' },
  { id: 'pistol35', out: 'pistol35', n: 1, cost: { iron: 3, gunparts: 2, wood: 1 }, station: 'bench_guns' },
  { id: 'pistol65', out: 'pistol65', n: 1, cost: { iron: 5, gunparts: 3, ingot_silver: 1 }, station: 'bench_guns' },
  { id: 'shotgun', out: 'shotgun', n: 1, cost: { iron: 6, gunparts: 3, wood: 3 }, station: 'bench_guns' },
  { id: 'rifle', out: 'rifle', n: 1, cost: { iron: 8, gunparts: 4, wood: 2, ingot_copper: 1 }, station: 'bench_guns' },
  { id: 'sniper', out: 'sniper', n: 1, cost: { iron: 10, gunparts: 5, wood: 2, ingot_silver: 2 }, station: 'bench_guns' },
  { id: 'ammo35', out: 'ammo35', n: 12, cost: { ingot_copper: 1, charcoal: 1 }, station: 'bench_guns' },
  { id: 'ammo65', out: 'ammo65', n: 8, cost: { ingot_copper: 1, charcoal: 1, scrap: 1 }, station: 'bench_guns' },
  { id: 'ammo555', out: 'ammo555', n: 15, cost: { ingot_copper: 2, charcoal: 2 }, station: 'bench_guns' },
  { id: 'ammo540', out: 'ammo540', n: 12, cost: { ingot_copper: 2, charcoal: 2 }, station: 'bench_guns' },
  { id: 'ammo577', out: 'ammo577', n: 10, cost: { ingot_copper: 2, charcoal: 2, iron: 1 }, station: 'bench_guns' },
  { id: 'ammo745', out: 'ammo745', n: 6, cost: { ingot_copper: 2, charcoal: 2, iron: 1 }, station: 'bench_guns' },
  { id: 'ammo769', out: 'ammo769', n: 6, cost: { ingot_copper: 2, charcoal: 2, iron: 1 }, station: 'bench_guns' },
  { id: 'ammo790', out: 'ammo790', n: 5, cost: { ingot_copper: 2, charcoal: 3, iron: 1 }, station: 'bench_guns' },
  { id: 'sil_pistol', out: 'sil_pistol', n: 1, cost: { iron: 2, gunparts: 1 }, station: 'bench_guns' },
  { id: 'sil_rifle', out: 'sil_rifle', n: 1, cost: { iron: 3, gunparts: 1 }, station: 'bench_guns' },
  { id: 'mag_pistol', out: 'mag_pistol', n: 1, cost: { iron: 1, scrap: 1 }, station: 'bench_guns' },
  { id: 'mag_fa1', out: 'mag_fa1', n: 1, cost: { iron: 2, scrap: 1 }, station: 'bench_guns' },
  { id: 'scope4', out: 'scope4', n: 1, cost: { iron: 2, ingot_silver: 1, crystal: 1 }, station: 'bench_guns' },
  { id: 'scope8', out: 'scope8', n: 1, cost: { iron: 3, ingot_gold: 1, crystal: 2 }, station: 'bench_guns' },
  // ---- bancada mecânica (Engenharia): peças de veículos e a bolsa da moto ----
  { id: 'tire_sedan', out: 'tire_sedan', n: 1, cost: { iron: 2, scrap: 3, cloth: 2 }, station: 'bench_mech' },
  { id: 'tire_hatch', out: 'tire_hatch', n: 1, cost: { iron: 2, scrap: 3, cloth: 2 }, station: 'bench_mech' },
  { id: 'tire_suv', out: 'tire_suv', n: 1, cost: { iron: 3, scrap: 3, cloth: 3 }, station: 'bench_mech' },
  { id: 'tire_pickup', out: 'tire_pickup', n: 1, cost: { iron: 3, scrap: 4, cloth: 3 }, station: 'bench_mech' },
  { id: 'mototire', out: 'mototire', n: 1, cost: { iron: 1, scrap: 2, cloth: 2 }, station: 'bench_mech' },
  { id: 'engine', out: 'engine', n: 1, cost: { iron: 8, ingot_copper: 3, scrap: 6, circuit: 2 }, station: 'bench_mech' },
  { id: 'motoengine', out: 'motoengine', n: 1, cost: { iron: 5, ingot_copper: 2, scrap: 4, circuit: 1 }, station: 'bench_mech' },
  { id: 'gearbox', out: 'gearbox', n: 1, cost: { iron: 5, scrap: 4 }, station: 'bench_mech' },
  { id: 'motobag', out: 'motobag', n: 1, cost: { leather: 4, cloth: 4, iron: 1 }, station: 'bench_mech' },
  // ---- bancada comum: kit de conserto e eletrônica com os lingotes ----
  { id: 'repairkit', out: 'repairkit', n: 1, cost: { cloth: 2, cord: 1, scrap: 2, fiber: 2 }, station: 'bench' },
  { id: 'circuit_b', out: 'circuit', n: 1, cost: { ingot_silver: 1, ingot_copper: 1, scrap: 1 }, station: 'bench_mech' },
  { id: 'copperwire_b', out: 'copperwire', n: 6, cost: { ingot_copper: 1 }, station: 'bench_mech' },
  { id: 'jack', out: 'jack', n: 1, cost: { iron: 3, scrap: 4 }, station: 'bench_mech' },
  { id: 'harpoonammo', out: 'harpoonammo', n: 1, cost: { cord: 2, iron: 1, scrap: 1 }, station: 'bench_guns' },
  { id: 'printer3d', out: 'printer3d', n: 1, cost: { scrap: 8, iron: 4, circuit: 4, wood: 2 }, station: 'bench_mech' },
  { id: 'epanel', out: 'epanel', n: 1, cost: { scrap: 4, circuit: 3, copperwire: 2 }, station: 'bench_mech' },
  { id: 'windkit', out: 'windkit', n: 1, cost: { scrap: 10, iron: 3, circuit: 2, wood: 4 }, station: 'bench_mech' },
  { id: 'wheelkit', out: 'wheelkit', n: 1, cost: { wood: 12, iron: 2, scrap: 4, circuit: 1 }, station: 'bench_mech' },
  { id: 'torchtip', out: 'torchtip', n: 1, cost: { iron: 2, copperwire: 1 }, station: 'bench_mech' },
  { id: 'gascyl', out: 'gascyl', n: 1, cost: { iron: 5, scrap: 2 }, station: 'bench_mech' },
  { id: 'blowtorch', out: 'blowtorch', n: 1, cost: { gascyl: 1, torchtip: 1 }, station: 'bench_mech' },
  { id: 'flashlight', out: 'flashlight', n: 1, cost: { scrap: 2, circuit: 1, cloth: 1 }, station: 'bench_mech' },
  { id: 'nvcell', out: 'nvcell', n: 1, cost: { scrap: 1, copperwire: 1, crystal: 1 }, station: 'bench_mech' },
  { id: 'bat_m', out: 'bat_m', n: 1, cost: { scrap: 2, copperwire: 2, crystal: 2 }, station: 'bench_mech' },
  { id: 'bat_l', out: 'bat_l', n: 1, cost: { scrap: 3, copperwire: 3, crystal: 3, circuit: 1 }, station: 'bench_mech' },
  { id: 'chargerkit', out: 'chargerkit', n: 1, cost: { scrap: 4, copperwire: 3, circuit: 2 }, station: 'bench_mech' },
  { id: 'elampkit', out: 'elampkit', n: 1, cost: { scrap: 2, copperwire: 2, crystal: 1 }, station: 'bench_mech' },
  { id: 'carbat', out: 'carbat', n: 1, cost: { scrap: 5, copperwire: 3, circuit: 1, crystal: 2 }, station: 'bench_mech' },
  { id: 'battery', out: 'battery', n: 1, cost: { scrap: 4, circuit: 2, crystal: 2 }, station: 'bench_mech' },
  { id: 'pack_impro', out: 'pack_impro', n: 1, cost: { stick: 3, cord: 3, leaf: 8 }, station: null },
  { id: 'jerrycan', out: 'jerrycan', n: 1, cost: { scrap: 4, iron: 1 }, station: 'bench_mech' },
  { id: 'soro', out: 'soro', n: 1, cost: { water: 1, honey: 1 }, station: 'fire' },
  { id: 'boilwater', out: 'water', n: 1, cost: { dirtywater: 1 }, station: 'fire' },
  { id: 'gl', out: 'gl', n: 1, cost: { scrap: 8, gunparts: 2, iron: 3, cloth: 3, wood: 2, cord: 2 }, station: 'bench_guns' },
  { id: 'medkit', out: 'medkit', n: 1, cost: { bandage: 2, mushroom: 2, cloth: 1 }, station: 'bench' },
];

// ---------- fabricação na mão (sem bancada) ----------
export const HAND_RECIPES = [['arrow', 5, { stick: 2, stone: 1, feather: 1 }, 'h_arrow_pena'], ['pickaxe', 1, { stick: 2, stone: 4, fiber: 2 }], ['axe', 1, { stick: 2, stone: 3, fiber: 2 }], ['spear', 1, { stick: 3, stone: 1, fiber: 2 }], ['bow', 1, { stick: 2, cord: 2 }], ['arrow', 3, { stick: 1, stone: 1, fiber: 1 }],
  ['fishing_rod', 1, { stick: 3, cord: 2 }], ['hook', 2, { bone: 1 }], ['knife', 1, { stone: 2, stick: 1, fiber: 1 }], ['cord', 1, { fiber: 3 }], ['bandage_impro', 1, { fiber: 3, leaf: 2 }], ['molotov', 1, { bottle_fuel: 1, cloth: 1 }], ['hammer', 1, { stick: 2, stone: 2, fiber: 2 }], ['blueprint', 1, { leaf: 3, fiber: 2 }], ['impro_fabric', 1, { fiber: 5 }], ['fishline', 1, { fiber: 3 }], ['bobber', 1, { stick: 1, leaf: 1 }]]; // na mão (lista do menu de criação)
export const HAND_LABEL = { h_hook: 'Anzol improvisado', h_impro_fabric: 'Tecido de fibra', h_bobber: 'Boia de pesca', h_arrow_pena: 'Flecha com pena' };
export const HAND_CATS = { ferr: ['h_axe', 'h_pickaxe', 'h_knife', 'h_hammer', 'h_fishing_rod', 'h_hook', 'h_blueprint'], armas: ['h_bow', 'h_arrow', 'h_arrow_pena', 'h_spear', 'h_molotov'], mat: ['h_cord', 'h_impro_fabric', 'h_fishline', 'h_bobber'], med: ['h_bandage_impro'] };
// bala reforçada de titânio: junta uma caixa (30 balas) da munição normal com 1 lingote de titânio — dá mais dano e
// atravessa melhor a blindagem; a arma escolhe qual usar segurando R
export const TI_AMMO = ['ammo35', 'ammo42', 'ammo65', 'ammo540', 'ammo555', 'ammo577', 'ammo745', 'ammo769', 'ammo790', 'shells'], TI_DMG = 1.4;
for (const b of TI_AMMO) { const B = ITEMS[b]; if (!B) continue; const nm = b === 'shells' ? 'Cartuchos de escopeta reforçados de titânio' : B.name + ' reforçada de titânio';
  ITEMS[b + '_ti'] = { ...B, img: b + '_ti', name: nm, desc: `${B.desc} Ponta de titânio: 40% mais dano e fura melhor a blindagem dos robôs. Feita na bancada de armas juntando 30 da munição normal com 1 lingote de titânio.` };
  BENCH_RECIPES.bench_guns.push([b + '_ti', 30, `${b}:30 ingot_titanium:1`, 2]); } /* titânio só na bancada de armas */
// ---------- receitas por bancada ----------
const OLD_COST = {}; for (const r of RECIPES) if (r.station !== 'fire' && !OLD_COST[r.out]) OLD_COST[r.out] = r.cost; for (const r of RECIPES) if (!OLD_COST[r.out]) OLD_COST[r.out] = r.cost;
const KEEP_FIRE = RECIPES.filter((r) => r.station === 'fire' && !['antidote', 'soro', 'iron'].includes(r.out));
export const BENCH_TIER = {}; // receita → [bancada, nível, habilidade]
{ const out = [...KEEP_FIRE]; const used = new Set(out.map((r) => r.id));
  for (const [st, list] of Object.entries(BENCH_RECIPES)) for (const [o, n, c, tier, sk] of list) {
    if (!ITEMS[o]) { console.warn('bancada: item não existe', o); continue; }
    let cost = c ? Object.fromEntries(c.split(/\s+/).filter(Boolean).map((t) => { const [k, v] = t.split(':'); return [k, +v]; })) : OLD_COST[o];
    if (!cost) { console.warn('bancada: sem custo', o); continue; } cost = { ...cost }; for (const k of Object.keys(cost)) if (!ITEMS[k] || !(cost[k] > 0)) { console.warn('bancada: ingrediente', o, k); delete cost[k]; }
    let id = o; if (used.has(id)) id = o + '@' + st; used.add(id);
    out.push({ id, out: o, n, cost, station: st }); BENCH_TIER[id] = [st, tier, sk || BENCHES[st].skill]; }
  /* na mão (sem bancada): ferramentas de pedra e o básico para sobreviver */
  for (const [o, n, cost, hid] of HAND_RECIPES) if (ITEMS[o]) { const id = hid || 'h_' + o; out.push({ id, out: o, n, cost: { ...cost }, station: null }); }
  RECIPES.length = 0; RECIPES.push(...out); }
// ---------- habilidades (liberadas lendo o livro de cada uma) ----------
export const SKILLS = [
  { id: 'carpintaria', name: 'Carpintaria', icon: '🔨', desc: 'Bancada comum e bancada de carpintaria: tábuas, móveis, kits de parede, fundação, telhado, portas, janelas, torres, pontes e trancas.', where: 'Você já começa com este livro.' },
  { id: 'medicina', name: 'Medicina', icon: '➕', desc: 'Bancada médica: curativos, kits de primeiros socorros, remédios (analgésico, antibiótico, antídoto…), seringas e kit de sutura.', where: 'Hospitais.' },
  { id: 'engenharia', name: 'Engenharia', icon: '⚙️', desc: 'Bancada de armas: pistolas, escopeta, arco composto, besta, munições, peças, lunetas, silenciadores, granadas, minas, C4 e fuzis.', where: 'Indústrias e bases militares.' },
  { id: 'mecanica', name: 'Mecânica', icon: '🔧', desc: 'Bancada mecânica: parafusos, engrenagens, pistões, motores, radiador, freios, suspensão, chassis, rodas, pneus, macaco e guincho.', where: 'Indústrias.' },
  { id: 'eletrica', name: 'Elétrica', icon: '⚡', desc: 'Bancada tecnológica (energia): placa solar, gerador, turbina eólica, roda d’água, para-raios, baterias, cabos, fusíveis e painel elétrico.', where: 'Indústrias e prateleiras das casas.' },
  { id: 'agricultura', name: 'Agricultura', icon: '🌱', desc: 'Canteiros elevados para plantar frutas e cogumelos.', where: 'Vilarejos e cozinhas.' },
  { id: 'metalurgia', name: 'Metalurgia', icon: '⛓️', desc: 'Bancada de metalurgia: barras, chapas, arame, tubos, pregos, grades, portas e portões de metal, armário metálico, cofre e trancas.', where: 'Indústrias e bases militares.' },
  { id: 'costura', name: 'Costura', icon: '🧵', desc: 'Bancada têxtil: pano, tecido, linha, roupas, casaco, moletom, roupa militar e camuflada, mochilas, bolsa militar e saco de dormir.', where: 'Guarda-roupas das casas.' },
  { id: 'pesca', name: 'Pesca', icon: '🎣', desc: 'Cada nível deixa a pescaria mais fácil: o peixe morde mais rápido, a faixa verde fica maior e mais lenta e a linha estica menos.', where: 'Vilarejos à beira d’água e portos.' },
  { id: 'eletronica', name: 'Eletrônica', icon: '💾', desc: 'Bancada tecnológica (eletrônicos): placas, microchips, sensores, câmera, alarme, rádio, GPS, computador, torre de comunicação e impressora 3D.', where: 'Laboratórios e bases militares.' },
];
// o que cada habilidade libera (receitas por id e construções por tipo); o que não está aqui é livre (sobrevivência básica)
export const SKILL_OF = {
  // nível 1 (livro Nv. 1)
  wall: 'carpintaria', floor: 'carpintaria', door: 'carpintaria', chest: 'carpintaria', bench: 'carpintaria', shelter: 'carpintaria', bed: 'carpintaria', lock_wood: 'carpintaria', bench_mech: 'engenharia',
  bandage: 'medicina', soro: 'medicina', windkit: 'engenharia', waterwheel: 'engenharia', wind: 'engenharia', wheelkit: 'mecanica', jack: 'mecanica', tire_sedan: 'mecanica', tire_hatch: 'mecanica', tire_suv: 'mecanica', tire_pickup: 'mecanica', mototire: 'mecanica',
  copperwire: 'eletrica', copperwire_b: 'eletrica', solarlamp: 'eletrica', planter: 'agricultura', iron: 'metalurgia', scrapaxe: 'metalurgia', scrapspear: 'metalurgia', scrapknife: 'metalurgia',
  shirt: 'costura', pants: 'costura', clothvest: 'costura', hat: 'costura', battery: 'eletronica', flashlight: 'eletronica', nvcell: 'eletronica', circuit_b: 'eletronica',
  // nível 2
  antidote: 'medicina2', lock_iron: 'carpintaria2', engine: 'mecanica2', gearbox: 'mecanica2', motoengine: 'mecanica2', pistol: 'mecanica2', panel: 'eletrica2', solar: 'eletrica2', rod: 'eletrica2', composter: 'agricultura2',
  jerrycan: 'metalurgia2', ammo42: 'metalurgia2', shells: 'metalurgia2', harpoonammo: 'metalurgia2', leathergloves: 'costura2', leatherboots: 'costura2', barkarmor: 'costura2', epanel: 'eletronica2', bat_m: 'eletronica2',
  // nível 3
  medkit: 'medicina3', lock_gold: 'carpintaria3', c4: 'engenharia3', gl: 'mecanica3', shockspear: 'eletrica3', scraparmor: 'metalurgia3', parka: 'costura3', printer3d: 'eletronica3', bat_l: 'eletronica3',
};
// livros em 3 níveis: Nv. 1 libera o básico, Nv. 2 e Nv. 3 liberam mais fabricações; só lê o nível seguinte depois de ler o anterior
// cada receita de bancada pede o livro do nível dela (nível 0 é livre)
for (const [id, [, tier, sk]] of Object.entries(BENCH_TIER)) { if (tier > 0) SKILL_OF[id] = sk + (tier > 1 ? tier : ''); else delete SKILL_OF[id]; }
export const skillBase = (k) => String(k).replace(/[23]$/, ''); export const skillLvl = (k) => { const m = /([23])$/.exec(String(k)); return m ? +m[1] : 1; };
for (const s of SKILLS) for (const lv of [1, 2, 3]) { const key = lv === 1 ? s.id : s.id + lv; const list = Object.keys(SKILL_OF).filter((k) => SKILL_OF[k] === key).map((k) => (ITEMS[k] && ITEMS[k].name) || k);
  ITEMS['book_' + s.id + (lv > 1 ? '_' + lv : '')] = { name: `Livro de ${s.name} — Nv. ${lv}`, icon: lv === 1 ? '📕' : lv === 2 ? '📘' : '📗', img: 'book_' + s.id, stack: 1, type: 'book', skill: key, lvl: lv, kg: 0.5, desc: `Livro raro (nível ${lv}). Clique com o botão direito e escolha "Ler".${lv > 1 ? ` Precisa ter lido o Nv. ${lv - 1} antes.` : ''} Libera: ${list.length ? list.join(', ') : s.desc}` }; }
export const PIECES = {
  flag: { name: 'Territoritek', icon: '📡', img: 'tk_territoritek', cost: { scrap: 6, wood: 4, fiber: 4 }, desc: 'Estaca de território: você finca no chão, se afasta e ela abre, arma e dispara uma luz bem alta para o céu. Marca sua área (raio de 32 m): só dentro dela dá para construir a base (Projeto), bancadas, baús e o armário. Não pode ficar perto do território de outro jogador.', shape: { type: 'cyl', r: 0.6, h: 2.2 }, snap: false },
  campfire: { name: 'Fogueira', icon: '🔥', cost: { stone: 5, stick: 4 }, desc: 'Luz, calor e cozinhar.', shape: { type: 'cyl', r: 0.75, h: 0.4 }, snap: false },
  tent: { name: 'Barraca', icon: '⛺', cost: { stick: 6, leaf: 8, fiber: 4 }, desc: 'Dormir e definir ponto de renascimento.', shape: { type: 'box', hx: 0.95, hz: 1.3, h: 1.4 }, snap: false },
  bed: { name: 'Cama', icon: '🛏', img: 'bed', cost: { wood: 16, cloth: 6, fiber: 6 }, desc: 'Cama de casal de madeira. Deite (E) para marcar seu ponto de surgimento; depois das 20:00 dá para dormir até amanhecer. Ao morrer você escolhe no mapa: renascer na cama ou num lugar aleatório.', shape: { type: 'box', hx: 0.9, hz: 1.15, h: 1.3 }, snap: false },
  shelter: { name: 'Abrigo', icon: '🛖', cost: { wood: 8, leaf: 10, fiber: 4 }, desc: 'Abrigo de troncos. Dormir e renascer.', shape: { type: 'box', hx: 1.55, hz: 1.55, h: 2.6 }, snap: false },
  wall: { legacy: true, name: 'Muro de madeira', icon: '🪵', cost: { wood: 4 }, desc: 'Muro alto de tábuas (4 m × 5 m), bem mais resistente que a parede de madeira: aguenta 3 C4. Não precisa de fundação. Gira livre com o mouse.', shape: { type: 'box', hx: 2, hz: 0.18, h: 5 }, snap: 'free' },
  wallgate: { legacy: true, power: 'door', name: 'Portão de muro', icon: '🚪', cost: { wood: 6, fiber: 2 }, desc: 'Portão de troncos para o muro de madeira: abre e fecha com E (aceita tranca).', shape: { type: 'box', hx: 1.5, hz: 0.27, h: 4.3 }, snap: 'free' },
  floor: { legacy: true, name: 'Piso de madeira', icon: '🟫', cost: { wood: 4 }, desc: 'Plataforma nivelada (encaixa na grade).', shape: { type: 'box', hx: 1.5, hz: 1.5, h: 0.25 }, snap: 'cell' },
  door: { legacy: true, power: 'door', name: 'Porta', icon: '🚪', cost: { wood: 5, fiber: 2 }, desc: 'Batente com porta que abre e fecha.', shape: { type: 'box', hx: 1.5, hz: 0.22, h: 2.7 }, snap: 'edge' },
  gtrap: { name: 'Armadilha de granada', icon: '🪤', cost: { hg_frag: 1, fiber: 2, stick: 2 }, desc: 'Granada de fragmentação presa num fio esticado entre duas estacas (2,4 m). Quem tropeçar no fio detona a granada 1 s depois. Cuidado: vale para você também.', shape: { type: 'box', hx: 1.2, hz: 0.12, h: 0.3 }, snap: false },
  chest: { name: 'Baú de madeira', icon: '🧰', img: 'tk_chest_wood', cost: { wood: 8, fiber: 2 }, desc: 'Guarda 16 tipos de itens. Sem tranca qualquer um abre; coloque uma tranca para trancar. Aguenta pouco: um C4 destrói e o loot cai no chão.', shape: { type: 'box', hx: 0.45, hz: 0.29, h: 0.66 }, snap: false },
  chest_wi: { name: 'Baú de madeira e ferro', icon: '🧰', img: 'tk_chest_wi', cost: { wood: 8, iron: 3 }, desc: 'Madeira reforçada com tiras de ferro: guarda 24 tipos de itens e aguenta umas 2 cargas de C4.', shape: { type: 'box', hx: 0.45, hz: 0.29, h: 0.66 }, snap: false },
  chest_iron: { name: 'Baú de ferro', icon: '🧰', img: 'tk_chest_iron', cost: { iron: 8, scrap: 4 }, desc: 'Todo de chapa rebitada: guarda 32 tipos de itens e aguenta umas 3 cargas de C4.', shape: { type: 'box', hx: 0.45, hz: 0.29, h: 0.66 }, snap: false },
  cabinet: { name: 'Armário de território', icon: '🗄️', img: 'tk_cabinet', cost: { wood: 12, iron: 2 }, desc: 'Um por território. Guarde aqui madeira, pedra e sucata/ferro: ele gasta um pouco por dia para manter as construções de pé (o material de cada nível). Vazio, as paredes vão perdendo vida até cair. Mostra quantos dias o estoque aguenta.', shape: { type: 'box', hx: 0.56, hz: 0.3, h: 1.85 }, snap: false },
  bench: { name: 'Bancada comum', icon: '🛠️', img: 'bench_common', cost: { wood: 10, stone: 6 }, desc: 'Cria as coisas comuns do jogo: ferramentas, roupas, trancas, kit de conserto, máquinas.', shape: { type: 'box', hx: 0.95, hz: 0.48, h: 1.0 }, snap: false },
  bench_mech: { name: 'Bancada mecânica e de tecnologia', icon: '🔧', img: 'bench_mech', cost: { iron: 6, scrap: 8, copperwire: 2, wood: 4 }, desc: 'Peças de veículos (pneus, motores, câmbio, macaco, galão, bolsa da moto) e tudo de tecnologia: baterias, lanterna, fios, circuitos, painéis, impressora 3D, kits de turbina e roda. Só com a habilidade Engenharia.', shape: { type: 'box', hx: 0.95, hz: 0.48, h: 1.0 }, snap: false },
  bench_guns: { name: 'Bancada de armas', icon: '🔫', img: 'bench_guns', cost: { iron: 6, scrap: 6, wood: 6 }, desc: 'Armas, peças de armas, acessórios e munições.', shape: { type: 'box', hx: 0.95, hz: 0.48, h: 1.0 }, snap: false },
  furnace: { name: 'Forno', icon: '🔥', img: 'furnace', cost: { stone: 30, wood: 6 }, desc: 'Forno de pedra: coloque minério e combustível e acenda — o minério derrete e vira lingote.', shape: { type: 'box', hx: 1.1, hz: 1.1, h: 1.9 }, snap: false },
  printer: { name: 'Impressora 3D', icon: '🖨️', cost: { printer3d: 1 }, desc: 'Imprime peças com filamento + energia.', shape: { type: 'box', hx: 0.5, hz: 0.45, h: 1.0 }, snap: false, power: 'use', kit: true },
  panel: { name: 'Painel elétrico', icon: '🎛️', cost: { epanel: 1 }, desc: 'Centro da rede elétrica.', shape: { type: 'box', hx: 0.35, hz: 0.25, h: 1.7 }, snap: false, power: 'hub', kit: true },
  solar: { name: 'Placa solar', icon: '🔷', cost: { solarpanel: 1, scrap: 2 }, desc: 'Fonte: energia do sol (até 60 W). Poste improvisado com asas de borboleta solar como painéis, controlador numa caixa de munição, bateria e inversor.', shape: { type: 'box', hx: 1.45, hz: 0.6, h: 2.5 }, snap: false, power: 'gen', kit: true },
  wind: { name: 'Turbina eólica', icon: '🌬️', cost: { windkit: 1 }, desc: 'Fonte: energia do vento (até 120 W).', shape: { type: 'cyl', r: 0.45, h: 6.5 }, snap: false, power: 'gen', kit: true },
  waterwheel: { name: 'Roda d’água', icon: '🛞', cost: { wheelkit: 1 }, desc: 'Fonte: 90 W constantes na beira de rio/lago.', shape: { type: 'box', hx: 1.0, hz: 1.6, h: 2.8 }, snap: false, power: 'gen', kit: true },
  rod: { name: 'Para-raios', icon: '⚡', cost: { iron: 3, copperwire: 4, stone: 4 }, desc: 'Atrai os raios das tempestades num raio de 35 m: eles caem nele e não em você nem nas suas construções. Ligue o fio dele na ENTRADA de uma bateria de energia: cada raio carrega 25% dela.', shape: { type: 'box', hx: 0.35, hz: 0.35, h: 6.8 }, snap: false, power: 'gen' },
  battery: { name: 'Bateria de energia', icon: '🔋', cost: { battery: 1 }, desc: 'Guarda até 100 Wh. Polo vermelho = ENTRADA (até 3 fontes), polo verde = SAÍDA (1 painel elétrico ou 1 aparelho).', shape: { type: 'box', hx: 0.3, hz: 0.22, h: 0.6 }, snap: false, power: 'store', kit: true },
  charger: { name: 'Carregador de baterias', icon: '🔌', cost: { chargerkit: 1 }, desc: 'Aparelho (40 W): carrega até 4 baterias (de carro e pequenas). E coloca as descarregadas e tira as carregadas.', shape: { type: 'box', hx: 0.45, hz: 0.3, h: 0.6 }, snap: false, power: 'use', kit: true },
  elamp: { name: 'Lâmpada elétrica', icon: '💡', cost: { elampkit: 1 }, desc: 'Aparelho (12 W): ilumina em volta quando tem energia.', shape: { type: 'cyl', r: 0.22, h: 2.6 }, snap: false, power: 'use', kit: true },
  planter: { name: 'Canteiro de plantio', icon: '🌱', img: 'canteiro', cost: { canteirokit: 1 }, desc: 'Canteiro de terra (1,3 m). E com sementes na mochila: planta. Regue com garrafa de água (ou deixe a chuva molhar): só cresce com a terra molhada. Adubo acelera e rende mais.', shape: { type: 'box', hx: 0.65, hz: 0.65, h: 0.24 }, snap: false },
  collector: { name: 'Coletor de chuva', icon: '🛢️', cost: { wood: 4, cloth: 3, scrap: 2 }, desc: 'Barril com funil de lona: junta a água da chuva, que é potável (até 10 garrafas). E para encher garrafas.', shape: { type: 'box', hx: 0.95, hz: 0.65, h: 2.2 }, snap: false },
  composter: { name: 'Composteira', icon: '♻️', cost: { wood: 6, stick: 4 }, desc: 'Coloque 10 terras e 10 comidas (E). Cheia, a barra de compostagem começa a carregar; quando aparecer o ✔ verde em cima, pegue o adubo para os canteiros.', shape: { type: 'box', hx: 0.75, hz: 0.55, h: 1.0 }, snap: false },
  // peças do Projeto (não aparecem no menu B — construídas com o projeto na mão)
  s_found: { hidden: true, name: 'Fundação', icon: '⬛', cost: { wood: 2 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 1.5, h: 3 } }, s_tfound: { hidden: true, name: 'Fundação triangular', icon: '🔺', cost: { wood: 1 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 1.3, h: 3 } },
  s_wall: { hidden: true, name: 'Parede', icon: '🧱', cost: { wood: 2 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 0.15, h: 3 } }, s_halfwall: { hidden: true, name: 'Meia parede', icon: '▬', cost: { wood: 1 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 0.15, h: 1.5 } },
  s_doorway: { hidden: true, power: 'door', name: 'Parede com porta', icon: '🚪', cost: { wood: 2 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 0.15, h: 3 } }, s_stairs: { hidden: true, name: 'Escada', icon: '🪜', cost: { wood: 3 }, desc: '', shape: { type: 'box', hx: 0.7, hz: 1.5, h: 3 } },
  s_ladder: { hidden: true, name: 'Escada vertical', icon: '🪜', cost: { wood: 3 }, desc: '', shape: { type: 'box', hx: 0.3, hz: 0.1, h: 3 } }, s_roof: { hidden: true, name: 'Telhado', icon: '⬜', cost: { wood: 2 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 1.5, h: 0.25 } },
  s_ramp: { hidden: true, name: 'Rampa', icon: '◢', cost: { wood: 2 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 1.5, h: 3 } }, s_fhatch: { hidden: true, name: 'Fundação com alçapão', icon: '🔳', cost: { wood: 2 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 1.5, h: 0.5 } }, s_hatch: { hidden: true, name: 'Telhado com alçapão', icon: '🔳', cost: { wood: 2 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 1.5, h: 0.25 } },
  s_troof: { hidden: true, name: 'Telhado triangular', icon: '🔻', cost: { wood: 1 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 1.3, h: 0.25 } },
};
// bancadas (estações) e peças novas que se colocam no chão com o kit fabricado
for (const [k, b] of Object.entries(BENCHES)) PIECES[k] = { ...(PIECES[k] || {}), name: b.name, icon: b.icon, img: PIECES[k] && PIECES[k].img, cost: BENCH_COST[k], desc: b.desc, shape: { type: 'box', hx: 0.95, hz: 0.48, h: 1.0 }, snap: false, bench: true, noFlag: !!b.noFlag };
if (PIECES.bench_pilao) PIECES.bench_pilao.shape = { type: 'cyl', r: 0.36, h: 0.75 }; /* pilão: pequeno, no chão */
for (const [k, d] of Object.entries(DECO)) PIECES[k] = { name: d.name, icon: d.icon, cost: { [d.kit]: 1 }, desc: (ITEMS[d.kit] && ITEMS[d.kit].desc) || '', shape: d.shape, snap: false, kit: true, deco: d, power: d.power };
// o que agora sai da bancada como kit (para colocar no chão)
for (const [k, kit] of [['campfire', 'campfirekit'], ['chest', 'chestkit'], ['bed', 'bedkit'], ['tent', 'bedrollkit'], ['cabinet', 'cabinetkit'], ['chest_wi', 'reinfboxkit'], ['chest_iron', 'safekit'], ['rod', 'rodkit'], ['planter', 'canteirokit']]) if (PIECES[k]) { PIECES[k].cost = { [kit]: 1 }; PIECES[k].kit = true; }
for (const [id, it] of Object.entries(ITEMS)) if (it.kit && it.kit.type && !it.place) it.kitPiece = it.kit.type;


// ---------- tamanho dos itens na grade (largura × altura em células) ----------
const SIZE_BY_ID = {
  uranio: [1, 1],
  canned: [1, 2], water: [1, 2], dirtywater: [1, 2], medkit: [2, 1], bandage: [1, 1],
  pill_green: [2, 1], pill_orange: [2, 1], pill_yellow: [2, 1], pill_blue: [2, 1], radpills: [1, 1], soap: [1, 2],
  axe: [1, 3], scrapaxe: [1, 3], axe_titan: [1, 3], pickaxe_titan: [2, 3], armor_titan: [2, 2], chainsaw: [1, 4], mdrill: [2, 2], knife: [1, 2], scrapknife: [1, 2], pickaxe: [2, 3], spear: [1, 4], scrapspear: [1, 4], shockspear: [1, 4], torch: [1, 2], solarlamp: [1, 2], bow: [1, 4],
  pistol35: [2, 1], pistol: [2, 2], pistol65: [2, 2], shotgun: [4, 2], rifle540: [4, 2], rifle: [4, 2], rifle577: [4, 2], sniper745: [5, 2], sniper: [5, 2], sniper790: [5, 2], barrett: [6, 2],
  scope4: [2, 1], scope8: [2, 1], mag_pistol: [1, 1], mag_fa1: [1, 2], mag_fa2: [1, 2], mag_fa3: [1, 2], mag_fp1: [1, 1], mag_fp2: [1, 1], mag_fp3: [1, 2], sil_pistol: [2, 1], sil_rifle: [2, 1], sil_rifle_long: [3, 1], sil_sniper: [3, 1], sil_sniper_max: [4, 1], ratsuit: [2, 2], scraparmor: [2, 2], barkarmor: [2, 2], vest: [2, 2], parka: [2, 2],
  rags_shirt: [2, 2], rags_pants: [2, 2], sunga: [2, 1], top_f: [2, 1], short_f: [2, 1], rags_shoes: [2, 1], tenis: [2, 1], shirt: [2, 2], pants: [2, 2], clothvest: [2, 2], parka: [2, 2], milshirt: [2, 2], milpants: [2, 2], barkarmor: [2, 2], scraparmor: [2, 2], vest: [2, 2], hat: [2, 1], milhelmet: [2, 2], fibergloves: [1, 1], leathergloves: [1, 1], milgloves: [1, 1], fibershoes: [2, 1], leatherboots: [2, 1], milboots: [2, 1],
  harpoon: [2, 2], jack: [2, 1], motobag: [2, 2], repairkit: [1, 1], ingot_copper: [2, 1], ingot_silver: [2, 1], ingot_gold: [2, 1], geiger: [2, 2], c4: [2, 1], lock_wood: [1, 1], fishing_rod: [1, 3], fish_bass: [2, 1], fish_koi: [2, 1], fish_angel: [1, 1], lock_iron: [1, 1], lock_gold: [1, 1], nvg: [2, 1], tire: [2, 2], tire_suv: [2, 2], tire_sedan: [2, 2], tire_hatch: [2, 2], tire_pickup: [2, 2], mototire: [2, 2], engine: [3, 2], motoengine: [2, 2], gearbox: [2, 2], jerrycan: [2, 2], gl: [4, 2], rpg: [5, 1], rocket: [3, 1], gren_he: [1, 1], gren_gas: [1, 1], gren_smoke: [1, 1], soro: [1, 2], book_carpintaria: [2, 2], book_medicina: [2, 2], book_engenharia: [2, 2], book_mecanica: [2, 2], book_eletrica: [2, 2], book_agricultura: [2, 2], book_metalurgia: [2, 2], book_costura: [2, 2], book_eletronica: [2, 2], nvcell: [1, 1], nvcell_dead: [1, 1], harpoonammo: [3, 1], printer3d: [3, 3], epanel: [2, 2], windkit: [2, 4], wheelkit: [3, 3], battery: [2, 2], copperwire: [1, 1], filament: [2, 2], iron: [1, 1], gunparts: [1, 1],
  labcard: [1, 1], bkcard_off: [1, 1], bkcard0: [1, 1], bkcard1: [1, 1], bkcard2: [1, 1], bkcard3: [1, 1], bkcard4: [1, 1], bkcard5: [1, 1],
  gascyl: [1, 2], torchtip: [1, 1], blowtorch: [2, 2], carbat: [2, 2], carbat_dead: [2, 2], chargerkit: [2, 2], elampkit: [1, 3],
  pack_impro: [2, 2], pack_small: [2, 2], pack_medium: [2, 3], pack_large: [3, 3], pack_climb: [3, 4], solarpanel: [2, 1], core: [1, 1], cookedmeat: [1, 1], honey: [1, 1],
};
for (let n = 0; n <= 15; n++) { SIZE_BY_ID['maleta_u' + n] = [2, 2]; if (n) SIZE_BY_ID['maleta_s' + n] = [2, 2]; }
export function itemSize(id) { return SIZE_BY_ID[id] || [1, 1]; }
// mochilas: grade (colunas × linhas)
export const PACKS = { pack_impro: [5, 4], pack_small: [7, 5], pack_medium: [5, 11], pack_large: [10, 7], pack_climb: [10, 11], ratsuit: [4, 3] };
// peso (kg) por item: valor próprio (it.kg) ou pelo tipo
const KG_TYPE = { part: 8, clothing: 0.6, resource: 0.3, food: 0.35, drink: 0.6, medical: 0.12, ammo: 0.02, tool: 1.2, armor: 3, backpack: 0.9, suit: 2.5, attachment: 0.4, machine: 6, misc: 0.3 };
const KG_ID = { wood: 0.8, stone: 1.0, scrap: 0.6, iron: 1.5, log: 6, stick: 0.2, fiber: 0.05, leaf: 0.02, cloth: 0.1, cord: 0.1, water: 0.6, shells: 0.04, arrow: 0.05, harpoonammo: 0.5,
  pistol: 1.0, pistol35: 0.8, pistol65: 1.3, shotgun: 3.4, rifle: 3.5, rifle540: 3.3, rifle577: 3.8, sniper: 5.5, sniper745: 5.0, sniper790: 6.2, barrett: 12.9, bow: 1.0, harpoon: 1.3, spear: 1.5, scrapspear: 1.8, shockspear: 2.0, axe: 1.6, scrapaxe: 1.8, pickaxe: 2.0, knife: 0.3, scrapknife: 0.35 };
export function itemKg(id) { const it = ITEMS[id]; if (!it) return 0; return it.kg ?? KG_ID[id] ?? KG_TYPE[it.type] ?? 0.3; }
export const CARRY_KG = 45, MAX_KG = 95; // só fica lento com MUITA coisa pesada
export const CLOTH_SLOTS = ['hat', 'shirt', 'vest', 'gloves', 'pants', 'shoes'];
export const SLOT_NAMES = { hat: 'Chapéu', shirt: 'Camisa', vest: 'Colete', gloves: 'Luvas', pants: 'Calça', shoes: 'Sapatos' };
// armas grandes vão para as costas (2 espaços), não para o inventário
export const LARGE = new Set(['gl', 'rpg', 'bow', 'bow2', 'crossbow', 'shotgun', 'rifle', 'rifle540', 'rifle577', 'sniper', 'sniper745', 'sniper790', 'barrett', 'axe', 'scrapaxe', 'pickaxe', 'spear', 'scrapspear', 'shockspear']);
export const POCKETS = [5, 3];
export const SIDEARMS = new Set(['pistol35', 'pistol', 'pistol65', 'knife', 'scrapknife']);
export function quickClass(id) { return LARGE.has(id) ? 'big' : SIDEARMS.has(id) || id === 'harpoon' ? 'side' : 'misc'; }
export function slotClass(k) { return k < 2 ? 'big' : k === 2 ? 'side' : 'misc'; }

// Inventório em grade: cada item ocupa células conforme o tamanho; pilhas de munição/recursos somam no mesmo espaço.
// Itens contaminados por radiação (rad) não empilham com os limpos.
// modo deus “criar fácil”: construir e fabricar sem gastar materiais
export const FREE = { on: false };
export class GridInventory {
  constructor() { this.conts = [{ key: 'pockets', name: 'Bolsos', w: POCKETS[0], h: POCKETS[1] }]; this.items = []; this.onChange = null; this.onAdd = null; }
  get slots() { return this.items; }
  get size() { return this.conts.reduce((a, c) => a + c.w * c.h, 0); }
  used() { return this.items.reduce((a, e) => { const [w, h] = this.dims(e); return a + w * h; }, 0); }
  dims(e) { const c = this.conts[e.c]; if (c && c.belt) return [1, 1]; /* barra rápida: 1 espaço por item */ const [w, h] = itemSize(e.id); return e.rot ? [h, w] : [w, h]; }
  _occ(skip) { const g = this.conts.map((c) => new Uint8Array(c.w * c.h)); for (const e of this.items) { if (e === skip) continue; const [w, h] = this.dims(e), c = this.conts[e.c], o = g[e.c]; if (!c) continue; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[(e.y + y) * c.w + e.x + x] = 1; } return g; }
  fits(ci, x, y, w, h, occ) { const c = this.conts[ci]; if (!c || x < 0 || y < 0 || x + w > c.w || y + h > c.h) return false; const o = occ[ci]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (o[(y + j) * c.w + x + i]) return false; return true; }
  _spot(id, occ) { const [w, h] = itemSize(id); for (let ci = this.conts.length - 1; ci >= 0; ci--) for (const [ww, hh, rot] of [[w, h, 0], [h, w, 1]]) { if (rot && w === h) continue; const c = this.conts[ci]; if (c.belt) continue; /* a barra rápida só recebe item arrastado */ for (let y = 0; y + hh <= c.h; y++) for (let x = 0; x + ww <= c.w; x++) if (this.fits(ci, x, y, ww, hh, occ)) return { c: ci, x, y, rot }; } return null; }
  _mark(occ, e) { const [w, h] = this.dims(e), c = this.conts[e.c], o = occ[e.c]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[(e.y + y) * c.w + e.x + x] = 1; }
  count(id) { let n = 0; for (const e of this.items) if (e.id === id) n += e.qty; return n; }
  has(cost) { if (FREE.on && this.main !== false) return true; for (const [id, n] of Object.entries(cost)) if (this.count(id) < n) return false; return true; }
  room(id, rad = false) { const st = ITEMS[id].stack; let r = 0; for (const e of this.items) if (e.id === id && !!e.rad === !!rad) r += st - e.qty; const occ = this._occ(); let k = 0; while (k < 60) { const sp = this._spot(id, occ); if (!sp) break; this._mark(occ, { id, ...sp }); r += st; k++; } return r; }
  add(id, qty = 1, opt = {}) {
    if (!ITEMS[id] || qty <= 0) return 0; const st = ITEMS[id].stack, radV = RADV(opt.rad), rad = radV > 0; let left = qty;
    for (const e of this.items) { if (left <= 0) break; if (e.id === id && !!e.rad === rad && e.qty < st) { const k = Math.min(st - e.qty, left); e.qty += k; left -= k; if (rad) e.rad = Math.max(RADV(e.rad), radV); } }
    const occ = this._occ(); while (left > 0) { const sp = this._spot(id, occ); if (!sp) break; const k = Math.min(st, left); const e = { id, qty: k, ...sp }; if (rad) e.rad = radV; if (opt.m) e.m = opt.m; this.items.push(e); this._mark(occ, e); left -= k; }
    if (left !== qty) { this._changed(); this.onAdd && this.onAdd(id); } return qty - left;
  }
  remove(id, qty = 1) { let left = qty; for (let i = this.items.length - 1; i >= 0 && left > 0; i--) { const e = this.items[i]; if (e.id !== id) continue; const k = Math.min(e.qty, left); e.qty -= k; left -= k; if (e.qty <= 0) this.items.splice(i, 1); } if (left !== qty) this._changed(); return qty - left; }
  pay(cost) { if (FREE.on && this.main !== false) return true; if (!this.has(cost)) return false; for (const [id, n] of Object.entries(cost)) this.remove(id, n); return true; }
  takeSlot(i, qty) { const e = this.items[i]; if (!e) return null; const k = Math.min(qty ?? e.qty, e.qty); e.qty -= k; if (e.qty <= 0) this.items.splice(i, 1); this._changed(); return e.m ? { id: e.id, qty: k, rad: !!e.rad, m: e.m } : { id: e.id, qty: k, rad: !!e.rad }; }
  // move um item para (contêiner, x, y); junta com pilha igual se soltar em cima dela
  moveTo(i, ci, x, y, rot) {
    const e = this.items[i]; if (!e) return false; const tgt = this.items.find((o) => o !== e && o.c === ci && x >= o.x && y >= o.y && x < o.x + this.dims(o)[0] && y < o.y + this.dims(o)[1]);
    if (tgt && tgt.id === e.id && !!tgt.rad === !!e.rad) { const st = ITEMS[e.id].stack, k = Math.min(st - tgt.qty, e.qty); if (k <= 0) return false; tgt.qty += k; e.qty -= k; if (e.qty <= 0) this.items.splice(i, 1); this._changed(); return true; }
    const r = rot ?? e.rot ?? 0; const [w, h] = this.conts[ci] && this.conts[ci].belt ? [1, 1] : itemSize(e.id); const [ww, hh] = r ? [h, w] : [w, h]; if (!this.fits(ci, x, y, ww, hh, this._occ(e))) return false; e.c = ci; e.x = x; e.y = y; e.rot = r ? 1 : 0; this._changed(); return true;
  }
  split(i) { const e = this.items[i]; if (!e || e.qty < 2) return false; const occ = this._occ(); const sp = this._spot(e.id, occ); if (!sp) return false; const h = Math.floor(e.qty / 2); e.qty -= h; const n = { id: e.id, qty: h, ...sp }; if (e.rad) n.rad = true; this.items.push(n); this._changed(); return true; }
  // troca os contêineres (ex.: nova mochila); devolve o que não couber
  setContainers(list) {
    const old = this.conts, keep = this.items; this.conts = list; this.items = []; const out = []; const occ = this._occ();
    const sorted = [...keep].sort((a, b) => { const [aw, ah] = itemSize(a.id), [bw, bh] = itemSize(b.id); return bw * bh - aw * ah; });
    for (const e of sorted) { const ck = old[e.c] && old[e.c].key; const ci = list.findIndex((c) => c.key === ck); const [w, h] = this.dims(e);
      if (ci >= 0 && this.fits(ci, e.x, e.y, w, h, occ)) { e.c = ci; this.items.push(e); this._mark(occ, e); continue; }
      const sp = this._spot(e.id, occ); if (sp) { Object.assign(e, sp); this.items.push(e); this._mark(occ, e); } else out.push(e.m ? { id: e.id, qty: e.qty, rad: !!e.rad, m: e.m } : { id: e.id, qty: e.qty, rad: !!e.rad }); }
    this._changed(); return out;
  }
  // põe itens só no contêiner pedido (ex.: a mochila que está na mão)
  addIn(key, id, qty = 1, opt = {}) { const ci = this.conts.findIndex((c) => c.key === key); if (ci < 0 || !ITEMS[id] || qty <= 0) return 0; const st = ITEMS[id].stack, radV = RADV(opt.rad), rad = radV > 0; let left = qty;
    for (const e of this.items) { if (left <= 0) break; if (e.c === ci && e.id === id && !!e.rad === rad && e.qty < st) { const k = Math.min(st - e.qty, left); e.qty += k; left -= k; } }
    const occ = this._occ(); const [w, h] = itemSize(id); outer: while (left > 0) { for (const [ww, hh, rot] of [[w, h, 0], [h, w, 1]]) { if (rot && w === h) continue; const c = this.conts[ci]; for (let y = 0; y + hh <= c.h; y++) for (let x = 0; x + ww <= c.w; x++) if (this.fits(ci, x, y, ww, hh, occ)) { const k = Math.min(st, left); const e = { id, qty: k, c: ci, x, y, rot }; if (rad) e.rad = radV; this.items.push(e); this._mark(occ, e); left -= k; continue outer; } } break; }
    if (left !== qty) this._changed(); return qty - left; }
  itemsIn(key) { const ci = this.conts.findIndex((c) => c.key === key); return ci < 0 ? [] : this.items.filter((e) => e.c === ci); }
  clearContainer(key) { const ci = this.conts.findIndex((c) => c.key === key); if (ci < 0) return []; const out = this.items.filter((e) => e.c === ci).map((e) => (e.m ? { id: e.id, qty: e.qty, rad: !!e.rad, m: e.m } : { id: e.id, qty: e.qty, rad: !!e.rad })); this.items = this.items.filter((e) => e.c !== ci); this._changed(); return out; }
  kg() { let t = 0; for (const e of this.items) t += itemKg(e.id) * e.qty; return t; }
  // organiza: junta pilhas e reempacota tudo do maior para o menor
  organize() { const bi = this.conts.findIndex((c) => c.belt), belt = this.items.filter((e) => e.c === bi); this.items = this.items.filter((e) => e.c !== bi); const m = []; for (const e of this.items) { const st = ITEMS[e.id].stack; let left = e.qty; for (const o of m) { if (left <= 0) break; if (o.id === e.id && !!o.rad === !!e.rad && o.qty < st) { const k = Math.min(st - o.qty, left); o.qty += k; left -= k; } } if (left > 0) m.push({ ...e, qty: left }); }
    m.sort((a, b) => { const [aw, ah] = itemSize(a.id), [bw, bh] = itemSize(b.id); return bw * bh - aw * ah || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    this.items = belt.slice(); const occ = this._occ(); const out = []; for (const e of m) { const sp = this._spot(e.id, occ); if (sp) { Object.assign(e, sp); this.items.push(e); this._mark(occ, e); } else out.push(e); } this._changed(); return out; }
  decontaminate() { let n = 0; for (const e of this.items) if (e.rad) { delete e.rad; n++; } const merged = []; for (const e of this.items) { const m = merged.find((o) => o.id === e.id && !o.rad && o.qty < ITEMS[e.id].stack && itemSize(e.id)[0] * itemSize(e.id)[1] === 1); if (m && m !== e) { const k = Math.min(ITEMS[e.id].stack - m.qty, e.qty); m.qty += k; e.qty -= k; if (e.qty > 0) merged.push(e); } else merged.push(e); } this.items = merged; if (n) this._changed(); return n; }
  contaminated() { return this.items.filter((e) => e.rad).length; }
  _changed() { this.onChange && this.onChange(); }
  serialize() { return { v: 2, items: this.items.map((e) => [e.id, e.qty, e.c, e.x, e.y, e.rot ? 1 : 0, e.rad ? Math.max(1, Math.round(RADV(e.rad))) : 0, e.m || 0]) }; }
  load(a) {
    const AL = { ammo9: 'ammo42', ammo556: 'ammo555', ammo762: 'ammo769', backpack: 'pack_small', milpack: 'pack_large' }; this.items = [];
    if (a && a.v === 2) { const occ = this._occ(); for (const [id0, qty, c, x, y, rot, rad, m] of a.items) { const id = AL[id0] || id0; if (!ITEMS[id]) continue; const e = { id, qty, c, x, y, rot }; if (rad) e.rad = RADV(rad); if (m) e.m = m; const [w, h] = this.dims(e); if (this.fits(c, x, y, w, h, occ)) { this.items.push(e); this._mark(occ, e); } else this._pending = (this._pending || []).concat([{ id, qty, rad: !!rad }]); } }
    else for (const s of a || []) if (s) { const id = AL[s[0]] || s[0]; if (ITEMS[id]) this.add(id, s[1]); }
    for (const p of this._pending || []) this.add(p.id, p.qty, { rad: p.rad }); this._pending = null; this._changed();
  }
}

// bolsos aleatórios por peça: roupa comum até 10, militar até 20 (camisa, calça e colete)
export function rollPockets(id, rnd = Math.random) { const it = ITEMS[id]; if (!it || !it.pockets || !['shirt', 'pants', 'vest'].includes(it.slot)) return it && it.pockets ? it.pockets.slice() : null; const max = it.mil ? 20 : 10, lo = it.mil ? 6 : 2; const n = lo + Math.floor(rnd() * (max - lo + 1)); const h = Math.ceil(n / 5), w = Math.ceil(n / h); return [w, h]; }
export class Inventory {
  constructor(size = 24, hotbar = 0) { this.size = size; this.hotbar = hotbar; this.slots = new Array(size).fill(null); this.onChange = null; }
  resize(n) { const out = []; if (n < this.size) for (let i = n; i < this.size; i++) if (this.slots[i]) out.push(this.slots[i]); this.slots = n > this.size ? this.slots.concat(new Array(n - this.size).fill(null)) : this.slots.slice(0, n); this.size = n; for (const s of out) { const k = this.add(s.id, s.qty); if (k < s.qty) s.qty -= k; else s.qty = 0; } this._changed && this._changed(); return out.filter((s) => s.qty > 0); }
  count(id) { let n = 0; for (const s of this.slots) if (s && s.id === id) n += s.qty; return n; }
  has(cost) { if (FREE.on && this.main !== false) return true; for (const [id, n] of Object.entries(cost)) if (this.count(id) < n) return false; return true; }
  // quantidade que cabe
  room(id) { const st = ITEMS[id].stack; let r = 0; for (const s of this.slots) { if (!s) r += st; else if (s.id === id) r += st - s.qty; } return r; }
  add(id, qty = 1, opt = {}) {
    if (!ITEMS[id] || qty <= 0) return 0; const st = ITEMS[id].stack; let left = qty; const rad = !!opt.rad;
    for (const s of this.slots) { if (left <= 0) break; if (s && s.id === id && !!s.rad === rad && s.qty < st) { const k = Math.min(st - s.qty, left); s.qty += k; left -= k; } }
    // novos itens vão para a mochila (espaços 7+); a barra rápida (1–6) só é usada se a mochila estiver cheia
    const hb = this.hotbar; const order = [...Array(this.size).keys()].filter((i) => i >= hb).concat([...Array(hb).keys()]);
    for (const i of order) { if (left <= 0) break; if (!this.slots[i]) { const k = Math.min(st, left); this.slots[i] = rad ? { id, qty: k, rad: RADV(opt.rad) } : { id, qty: k }; left -= k; } }
    if (left !== qty) this._changed(); return qty - left; // quantidade adicionada
  }
  remove(id, qty = 1) {
    let left = qty;
    for (let i = this.size - 1; i >= 0 && left > 0; i--) { const s = this.slots[i]; if (s && s.id === id) { const k = Math.min(s.qty, left); s.qty -= k; left -= k; if (s.qty <= 0) this.slots[i] = null; } }
    if (left !== qty) this._changed(); return qty - left;
  }
  pay(cost) { if (FREE.on && this.main !== false) return true; if (!this.has(cost)) return false; for (const [id, n] of Object.entries(cost)) this.remove(id, n); return true; }
  takeSlot(i, qty) { const s = this.slots[i]; if (!s) return null; const k = Math.min(qty ?? s.qty, s.qty); s.qty -= k; if (s.qty <= 0) this.slots[i] = null; this._changed(); return { id: s.id, qty: k, rad: !!s.rad }; }
  move(a, b) {
    if (a === b) return; const A = this.slots[a], Bs = this.slots[b];
    if (A && Bs && A.id === Bs.id) { const st = ITEMS[A.id].stack; const k = Math.min(st - Bs.qty, A.qty); Bs.qty += k; A.qty -= k; if (A.qty <= 0) this.slots[a] = null; }
    else { this.slots[a] = Bs; this.slots[b] = A; }
    this._changed();
  }
  used() { return this.slots.filter(Boolean).length; }
  _changed() { this.onChange && this.onChange(); }
  serialize() { return this.slots.map((s) => (s ? (s.rad ? [s.id, s.qty, Math.max(1, Math.round(RADV(s.rad)))] : [s.id, s.qty]) : null)); }
  load(a) { const AL = { ammo9: 'ammo42', ammo556: 'ammo555', ammo762: 'ammo769' }; this.slots = new Array(this.size).fill(null); (a || []).forEach((s, i) => { const id = s && (AL[s[0]] || s[0]); if (s && ITEMS[id] && i < this.size) this.slots[i] = s[2] ? { id, qty: s[1], rad: RADV(s[2]) } : { id, qty: s[1] }; }); this._changed(); }
}
export const costText = (cost, inv) => Object.entries(cost).map(([id, n]) => `<span class="${inv && inv.count(id) >= n ? 'ok' : 'no'}">${ITEMS[id].icon} ${inv ? inv.count(id) + '/' : ''}${n} ${ITEMS[id].name}</span>`).join(' ');

// baterias pequenas (aparelhos): segundos de uso por tipo
export const BATT = { nvcell: 900, bat_m: 1800, bat_l: 3600 };

// itens sem imagem própria: usam o ícone de game-icons.net (item_icons.js)
import { ITEM_ICONS } from './item_icons.js';
for (const k in ITEM_ICONS) if (ITEMS[k] && !ITEMS[k].img) ITEMS[k].img = k;
