require('dotenv').config({ quiet: true });

const required = ['BASE_URL', 'SWAGGER_PATH', 'USER_EMAIL', 'USER_PASSWORD', 'INVALID_TOKEN'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  throw new Error(`Variáveis ausentes no .env: ${missing.join(', ')} (veja .env.example)`);
}

module.exports = {
  baseUrl: process.env.BASE_URL,
  swaggerPath: process.env.SWAGGER_PATH,
  userEmail: process.env.USER_EMAIL,
  userPassword: process.env.USER_PASSWORD,
  invalidToken: process.env.INVALID_TOKEN,
};
