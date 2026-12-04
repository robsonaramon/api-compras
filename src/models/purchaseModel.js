const { getLogger } = require('../utils/logger');

const logger = getLogger('model');

const PAYMENT_METHODS = Object.freeze(['PIX', 'CREDIT_CARD', 'DEBIT_CARD', 'BOLETO']);

/**
 * Compra: lista de produtos e quantidades que o usuário paga para levar para casa.
 * Cada item guarda nome e preço do produto no momento da compra (snapshot),
 * para que alterações futuras no catálogo não mudem compras antigas.
 */
class Purchase {
  constructor({ id, userId, items, paymentMethod, total, status = 'CONFIRMED', createdAt = new Date().toISOString() }) {
    this.id = id;
    this.userId = userId;
    this.items = items; // [{ productId, productName, unitPrice, quantity, subtotal }]
    this.paymentMethod = paymentMethod;
    this.total = total;
    this.status = status;
    this.createdAt = createdAt;
  }

  /** Valida o formato do pedido de compra. Retorna a lista de problemas. */
  static validateRequest({ items, paymentMethod } = {}) {
    const errors = [];
    if (!Array.isArray(items) || items.length === 0) {
      errors.push('items deve ser uma lista com ao menos um item');
    } else {
      items.forEach((item, i) => {
        if (!item || !Number.isInteger(item.productId) || item.productId <= 0) {
          errors.push(`items[${i}].productId deve ser um inteiro positivo`);
        }
        if (!item || !Number.isInteger(item.quantity) || item.quantity <= 0) {
          errors.push(`items[${i}].quantity deve ser um inteiro positivo`);
        }
      });
    }
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      errors.push(`paymentMethod deve ser um de: ${PAYMENT_METHODS.join(', ')}`);
    }
    if (errors.length) logger.debug('Purchase: pedido inválido', { errors });
    return errors;
  }

  static calculateTotal(items) {
    const cents = items.reduce((sum, item) => sum + Math.round(item.unitPrice * 100) * item.quantity, 0);
    return cents / 100;
  }

  toJSON() {
    return {
      id: this.id,
      userId: this.userId,
      items: this.items,
      paymentMethod: this.paymentMethod,
      total: this.total,
      status: this.status,
      createdAt: this.createdAt,
    };
  }
}

Purchase.PAYMENT_METHODS = PAYMENT_METHODS;

module.exports = Purchase;
