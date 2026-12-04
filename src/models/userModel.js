const { getLogger } = require('../utils/logger');

const logger = getLogger('model');
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class User {
  constructor({ id, name, email, passwordHash, createdAt = new Date().toISOString() }) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.passwordHash = passwordHash;
    this.createdAt = createdAt;
  }

  /** Valida os dados de cadastro. Retorna a lista de problemas (vazia se válido). */
  static validateRegistration({ name, email, password } = {}) {
    const errors = [];
    if (typeof name !== 'string' || name.trim().length < 2) errors.push('name deve ter ao menos 2 caracteres');
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email)) errors.push('email deve ser um e-mail válido');
    if (typeof password !== 'string' || password.length < 6) errors.push('password deve ter ao menos 6 caracteres');
    if (errors.length) logger.debug('User: cadastro inválido', { errors });
    return errors;
  }

  /** Nunca expõe o hash de senha. */
  toJSON() {
    return { id: this.id, name: this.name, email: this.email, createdAt: this.createdAt };
  }
}

module.exports = User;
