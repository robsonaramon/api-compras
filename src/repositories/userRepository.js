const database = require('../database/inMemoryDatabase');
const User = require('../models/userModel');
const { getLogger } = require('../utils/logger');

const logger = getLogger('repository');
const TABLE = 'users';

module.exports = {
  findById(id) {
    const user = database.table(TABLE).find((u) => u.id === id) || null;
    logger.debug('users.findById', { id, found: Boolean(user) });
    return user;
  },

  findByEmail(email) {
    const normalized = String(email).trim().toLowerCase();
    const user = database.table(TABLE).find((u) => u.email === normalized) || null;
    logger.debug('users.findByEmail', { email: normalized, found: Boolean(user) });
    return user;
  },

  create({ name, email, passwordHash }) {
    const user = new User({
      id: database.nextId(TABLE),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
    });
    database.table(TABLE).push(user);
    logger.info('users.create', { id: user.id, email: user.email });
    return user;
  },

  count() {
    return database.table(TABLE).length;
  },
};
