const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/userRepository');
const productRepository = require('../repositories/productRepository');
const purchaseService = require('../services/purchaseService');
const { getLogger } = require('../utils/logger');

const logger = getLogger('database');

const TEST_PASSWORD = 'senha123';

const users = [
  { name: 'Maria Silva', email: 'maria@compras.com' },
  { name: 'João Santos', email: 'joao@compras.com' },
  { name: 'Ana Oliveira', email: 'ana@compras.com' },
];

const products = [
  { name: 'Arroz 5kg', description: 'Arroz branco tipo 1, pacote de 5kg', price: 27.9, stock: 100 },
  { name: 'Feijão Carioca 1kg', description: 'Feijão carioca tipo 1', price: 8.49, stock: 80 },
  { name: 'Café 500g', description: 'Café torrado e moído', price: 18.9, stock: 60 },
  { name: 'Leite Integral 1L', description: 'Leite UHT integral', price: 5.29, stock: 200 },
  { name: 'Azeite Extra Virgem 500ml', description: 'Azeite de oliva extra virgem', price: 39.9, stock: 40 },
  { name: 'Sabão em Pó 1,6kg', description: 'Sabão em pó para roupas', price: 22.5, stock: 50 },
  { name: 'Smart TV 50"', description: 'Smart TV LED 4K 50 polegadas', price: 2399.0, stock: 5 },
  { name: 'Fone Bluetooth', description: 'Fone de ouvido sem fio', price: 199.9, stock: 2 },
];

// Compras de teste: [índice do usuário, itens, forma de pagamento]
const purchases = [
  [0, [{ productId: 1, quantity: 2 }, { productId: 2, quantity: 3 }, { productId: 4, quantity: 6 }], 'PIX'],
  [0, [{ productId: 7, quantity: 1 }], 'CREDIT_CARD'],
  [1, [{ productId: 3, quantity: 2 }, { productId: 5, quantity: 1 }], 'DEBIT_CARD'],
];

function seedDatabase() {
  const passwordHash = bcrypt.hashSync(TEST_PASSWORD, 10);
  const createdUsers = users.map((u) => userRepository.create({ ...u, passwordHash }));
  products.forEach((p) => productRepository.create(p));
  purchases.forEach(([userIndex, items, paymentMethod]) =>
    purchaseService.createPurchase(createdUsers[userIndex].id, { items, paymentMethod })
  );

  logger.info('Dados de teste carregados', {
    users: users.length,
    products: products.length,
    purchases: purchases.length,
  });
}

module.exports = { seedDatabase, TEST_PASSWORD };
