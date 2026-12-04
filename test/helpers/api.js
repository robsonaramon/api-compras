const request = require('supertest');
const { baseUrl } = require('./env');

/** Cliente HTTP apontando para a URL do .env. */
module.exports = () => request(baseUrl);
