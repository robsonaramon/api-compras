const Purchase = require('../models/purchaseModel');
const productRepository = require('../repositories/productRepository');
const purchaseRepository = require('../repositories/purchaseRepository');
const { BadRequestError, NotFoundError, UnprocessableError } = require('../utils/httpErrors');
const { getLogger } = require('../utils/logger');

const logger = getLogger('service');

/** Soma as quantidades de itens repetidos do mesmo produto. */
function mergeItems(items) {
  const merged = new Map();
  items.forEach(({ productId, quantity }) => merged.set(productId, (merged.get(productId) || 0) + quantity));
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

/**
 * Realiza a compra. A operação é atômica: primeiro valida todos os itens
 * (existência e estoque) e só então baixa o estoque e registra a compra.
 */
function createPurchase(userId, data = {}) {
  logger.info('Iniciando compra', { userId, items: data.items, paymentMethod: data.paymentMethod });

  const errors = Purchase.validateRequest(data);
  if (errors.length) {
    logger.warn('Compra recusada: pedido inválido', { userId, errors });
    throw new BadRequestError('Pedido de compra inválido', errors);
  }

  const items = mergeItems(data.items).map(({ productId, quantity }) => {
    const product = productRepository.findById(productId);
    if (!product) {
      logger.warn('Compra recusada: produto inexistente', { userId, productId });
      throw new NotFoundError(`Produto ${productId} não encontrado`);
    }
    if (!product.hasStock(quantity)) {
      logger.warn('Compra recusada: estoque insuficiente', {
        userId, productId, requested: quantity, available: product.stock,
      });
      throw new UnprocessableError(`Estoque insuficiente para "${product.name}"`, {
        productId, requested: quantity, available: product.stock,
      });
    }
    return { product, quantity };
  });

  const lines = items.map(({ product, quantity }) => {
    productRepository.updateStock(product.id, product.stock - quantity);
    return {
      productId: product.id,
      productName: product.name,
      unitPrice: product.price,
      quantity,
      subtotal: Math.round(product.price * 100 * quantity) / 100,
    };
  });

  const purchase = purchaseRepository.create({
    userId,
    items: lines,
    paymentMethod: data.paymentMethod,
    total: Purchase.calculateTotal(lines),
  });

  logger.info('Compra realizada', { purchaseId: purchase.id, userId, total: purchase.total });
  return purchase;
}

function listUserPurchases(userId) {
  const purchases = purchaseRepository.findByUserId(userId);
  logger.info('Compras do usuário listadas', { userId, count: purchases.length });
  return purchases;
}

function getUserPurchase(userId, purchaseId) {
  const purchase = purchaseRepository.findById(purchaseId);
  // Compra de outro usuário é tratada como inexistente para não vazar informação
  if (!purchase || purchase.userId !== userId) {
    logger.warn('Compra não encontrada para o usuário', { userId, purchaseId });
    throw new NotFoundError(`Compra ${purchaseId} não encontrada`);
  }
  return purchase;
}

module.exports = { createPurchase, listUserPurchases, getUserPurchase };
