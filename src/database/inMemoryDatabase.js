const { getLogger } = require('../utils/logger');

const logger = getLogger('database');

/**
 * Banco de dados em memória: cada "tabela" é um array e possui
 * um contador próprio de ids autoincrementais.
 * Os dados vivem enquanto o processo estiver de pé.
 */
class InMemoryDatabase {
  constructor() {
    this.tables = {};
    this.counters = {};
  }

  table(name) {
    if (!this.tables[name]) {
      this.tables[name] = [];
      this.counters[name] = 0;
      logger.debug('Tabela criada', { table: name });
    }
    return this.tables[name];
  }

  nextId(name) {
    this.table(name);
    this.counters[name] += 1;
    return this.counters[name];
  }

  stats() {
    return Object.fromEntries(Object.entries(this.tables).map(([name, rows]) => [name, rows.length]));
  }
}

const database = new InMemoryDatabase();
logger.info('Banco de dados em memória inicializado');

module.exports = database;
