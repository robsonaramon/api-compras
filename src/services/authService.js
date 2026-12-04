const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpiresIn } = require('../config/env');
const User = require('../models/userModel');
const userRepository = require('../repositories/userRepository');
const { BadRequestError, ConflictError, UnauthorizedError } = require('../utils/httpErrors');
const { getLogger } = require('../utils/logger');

const logger = getLogger('service');
const SALT_ROUNDS = 10;

async function register(data = {}) {
  const errors = User.validateRegistration(data);
  if (errors.length) {
    logger.warn('Cadastro recusado: dados inválidos', { errors });
    throw new BadRequestError('Dados de cadastro inválidos', errors);
  }

  if (userRepository.findByEmail(data.email)) {
    logger.warn('Cadastro recusado: e-mail já existe', { email: data.email });
    throw new ConflictError('Já existe um usuário com este e-mail');
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
  const user = userRepository.create({ name: data.name, email: data.email, passwordHash });
  logger.info('Usuário cadastrado', { userId: user.id });
  return user;
}

async function login({ email, password } = {}) {
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    logger.warn('Login recusado: credenciais ausentes');
    throw new BadRequestError('email e password são obrigatórios');
  }

  const user = userRepository.findByEmail(email);
  // Mesma mensagem para e-mail inexistente e senha errada (não revela quais e-mails existem)
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    logger.warn('Login recusado: credenciais inválidas', { email });
    throw new UnauthorizedError('E-mail ou senha incorretos');
  }

  const token = jwt.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: jwtExpiresIn });
  logger.info('Login realizado', { userId: user.id });
  return { token, type: 'Bearer', expiresIn: jwtExpiresIn, user };
}

/** Valida o token e retorna o usuário dono dele. */
function authenticate(token) {
  let payload;
  try {
    payload = jwt.verify(token, jwtSecret);
  } catch (err) {
    logger.warn('Token rejeitado', { reason: err.message });
    throw new UnauthorizedError(err.name === 'TokenExpiredError' ? 'Token expirado' : 'Token inválido');
  }

  const user = userRepository.findById(payload.sub);
  if (!user) {
    logger.warn('Token de usuário inexistente', { sub: payload.sub });
    throw new UnauthorizedError('Token inválido');
  }
  return user;
}

module.exports = { register, login, authenticate };
