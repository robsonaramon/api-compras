# 🛒 API de Compras

## Descrição

API REST em JavaScript (Node.js + Express) para controlar compras. Uma **compra** é uma lista de produtos e suas quantidades que o usuário paga para levar para casa.

- Autenticação com **JWT** (Bearer token)
- **Banco de dados em memória** — nada para instalar; os dados são recriados a cada inicialização
- Documentação **Swagger/OpenAPI** interativa
- **Logs estruturados por camada** para investigação de erros
- Endpoint **/health** para monitoramento

### Arquitetura em camadas

```
src/
├── server.js                 # Server: carrega dados de teste, sobe o HTTP, encerramento gracioso
├── app.js                    # Monta o Express: middlewares globais + controllers
├── config/env.js             # Configurações (porta, JWT, logs)
├── controllers/              # Controllers: declaram rotas e verbos HTTP (router.get/post)
│   ├── authController.js     #   POST /users, POST /login
│   ├── productController.js  #   GET /products, GET /products/:id
│   ├── purchaseController.js #   POST /purchases, GET /purchases, GET /purchases/:id
│   ├── healthController.js   #   GET /health
│   └── docsController.js     #   GET /docs, GET /docs.json
├── middlewares/              # Middlewares: log de requisições, autenticação JWT, erros
├── services/                 # Services: regras de negócio
├── models/                   # Models: User, Product, Purchase (+ validações)
├── repositories/             # Repositories: acesso aos dados
├── database/                 # Banco em memória + seed com dados de teste
├── docs/swagger.json         # Especificação OpenAPI 3
└── utils/                    # Logger, erros HTTP, helpers
```

Fluxo de uma requisição:

```
Requisição → Middlewares (log, auth) → Controller → Service → Repository → Banco em memória
                                                        ↘ Model (validação / entidade)
Erros em qualquer camada → errorMiddleware → resposta JSON padronizada
```

## Como instalar

Pré-requisito: **Node.js 18+**.

```bash
npm install
npm start
```

Para desenvolvimento (reinicia ao salvar arquivos):

```bash
npm run dev
```

### Variáveis de ambiente (opcionais)

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `3000` | Porta HTTP |
| `JWT_SECRET` | `api-compras-segredo-dev` | Segredo de assinatura do JWT (**troque fora do ambiente local**) |
| `JWT_EXPIRES_IN` | `1h` | Validade do token (formato `1h`, `30m`, `7d`...) |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn` ou `error` |
| `LOG_TO_FILE` | `true` | `false` para logar apenas no console |

Exemplo: `LOG_LEVEL=debug PORT=4000 npm start`

## Endpoints

| Método | Rota | Autenticação | Descrição |
|---|---|---|---|
| `GET` | `/health` | — | Saúde da API |
| `GET` | `/docs` | — | Swagger UI |
| `GET` | `/docs.json` | — | Especificação OpenAPI (JSON) |
| `POST` | `/users` | — | Cadastro de usuário |
| `POST` | `/login` | — | Login (retorna token JWT) |
| `GET` | `/products` | Bearer | Lista produtos |
| `GET` | `/products/:id` | Bearer | Detalha um produto |
| `POST` | `/purchases` | Bearer | Realiza uma compra |
| `GET` | `/purchases` | Bearer | Lista as compras do usuário logado |
| `GET` | `/purchases/:id` | Bearer | Detalha uma compra do usuário logado |

Rotas com **Bearer** exigem o header `Authorization: Bearer <token>`.

### Exemplos

**Cadastro**

```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Carlos Pereira","email":"carlos@compras.com","password":"senha123"}'
```

**Login**

```bash
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"email":"maria@compras.com","password":"senha123"}'
```

Resposta: `{ "token": "eyJ...", "type": "Bearer", "expiresIn": "1h", "user": { ... } }`

**Realizar compra**

```bash
curl -X POST http://localhost:3000/purchases \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"items":[{"productId":1,"quantity":2},{"productId":4,"quantity":6}],"paymentMethod":"PIX"}'
```

### Regras da compra

- `items`: lista com ao menos um item; `productId` e `quantity` devem ser inteiros positivos.
- `paymentMethod`: `PIX`, `CREDIT_CARD`, `DEBIT_CARD` ou `BOLETO`.
- Itens repetidos do mesmo produto são somados em uma única linha.
- **Tudo ou nada:** todos os itens são validados (existência e estoque) antes de qualquer baixa de estoque.
- Nome e preço do produto são gravados na compra (snapshot), então mudanças futuras no catálogo não alteram compras antigas.
- Um usuário só enxerga as próprias compras; compra de outro usuário retorna `404`.

### Formato de erro e status HTTP

Todos os erros seguem o formato:

```json
{ "error": "mensagem", "details": ["opcional"], "requestId": "uuid" }
```

| Status | Quando |
|---|---|
| `400` | Dados inválidos, JSON malformado, id não numérico |
| `401` | Token ausente/inválido/expirado ou login incorreto |
| `404` | Produto, compra ou rota inexistente |
| `409` | E-mail já cadastrado |
| `422` | Estoque insuficiente |
| `500` | Erro inesperado (veja `logs/error.log` pelo `requestId`) |

## Dados de teste

Carregados automaticamente ao iniciar a API.

**Usuários** — senha de todos: `senha123`

| Id | Nome | E-mail |
|---|---|---|
| 1 | Maria Silva | maria@compras.com |
| 2 | João Santos | joao@compras.com |
| 3 | Ana Oliveira | ana@compras.com |

**Produtos** (estoque já descontado das compras de teste)

| Id | Produto | Preço (R$) | Estoque |
|---|---|---|---|
| 1 | Arroz 5kg | 27,90 | 98 |
| 2 | Feijão Carioca 1kg | 8,49 | 77 |
| 3 | Café 500g | 18,90 | 58 |
| 4 | Leite Integral 1L | 5,29 | 194 |
| 5 | Azeite Extra Virgem 500ml | 39,90 | 39 |
| 6 | Sabão em Pó 1,6kg | 22,50 | 50 |
| 7 | Smart TV 50" | 2.399,00 | 4 |
| 8 | Fone Bluetooth | 199,90 | 2 |

> 💡 O **Fone Bluetooth** tem apenas 2 unidades — use-o para testar o erro de estoque insuficiente.

**Compras**

| Id | Usuário | Itens | Pagamento | Total (R$) |
|---|---|---|---|---|
| 1 | Maria | 2× Arroz, 3× Feijão, 6× Leite | PIX | 113,01 |
| 2 | Maria | 1× Smart TV | CREDIT_CARD | 2.399,00 |
| 3 | João | 2× Café, 1× Azeite | DEBIT_CARD | 77,70 |

## URLs importantes

| Recurso | URL |
|---|---|
| API | http://localhost:3000 |
| Swagger UI | http://localhost:3000/docs |
| OpenAPI JSON | http://localhost:3000/docs.json |
| Health check | http://localhost:3000/health |

## Logs

Cada evento é uma linha JSON, impressa no console e gravada na pasta `logs/` (criada automaticamente):

```json
{"timestamp":"2026-12-01T20:00:00.000Z","level":"WARN","layer":"service","message":"Compra recusada: estoque insuficiente","context":{"userId":1,"productId":8,"requested":5,"available":2}}
```

| Arquivo | Camada / conteúdo |
|---|---|
| `server.log` | Inicialização, encerramento e falhas fatais |
| `controller.log` | Entrada em cada rota |
| `middleware.log` | Requisições recebidas/concluídas (status, duração), autenticação, erros tratados |
| `service.log` | Regras de negócio: cadastros, logins, compras aceitas e recusadas |
| `model.log` | Falhas de validação das entidades (nível `debug`) |
| `repository.log` | Leituras e escritas de dados, alterações de estoque |
| `database.log` | Inicialização do banco e carga dos dados de teste |
| `app.log` | Todos os eventos, de todas as camadas |
| `error.log` | Apenas eventos de nível `ERROR` |

**Investigando um erro:** toda resposta traz o header `X-Request-Id` (e o campo `requestId` nos erros). Procure esse id nos logs para ver o caminho da requisição por todas as camadas:

```bash
grep "<requestId>" logs/app.log
```

Use `LOG_LEVEL=debug` para ver também as operações de repositório e validações de model.

## Notas finais

- **Dados voláteis:** o banco é em memória; ao reiniciar, tudo volta ao estado dos dados de teste.
- **Segurança:** senhas são guardadas com hash bcrypt e nunca retornadas pela API. O `JWT_SECRET` padrão serve apenas para desenvolvimento.
- **Pagamento:** não há integração real com meios de pagamento; a compra é registrada com status `CONFIRMED`.
- **Testes automatizados:** veja a seção abaixo.

## Testes automatizados

Testes de API com **Mocha** + **Chai** que validam se as respostas estão em conformidade com o JSON Schema do Swagger (cada operação × status documentado). Relatório HTML com **Mochawesome**.

1. Copie `.env.example` para `.env` e preencha (URL da API, caminho do Swagger, credenciais de teste).
2. Suba a API (`npm start`) e, em outro terminal:

| Comando | O que roda |
|---|---|
| `npm test` | Todos os testes (gera `reports/relatorio-testes-api.html`) |
| `npm run test:health` / `test:usuarios` / `test:produtos` / `test:compras` | Só um módulo |
| `npm run test:console` | Todos, com saída só no terminal |

Estrutura: `test/<modulo>/*.test.js` (testes), `test/<modulo>/data/*.json` (massa de dados), `test/helpers/` (login, cliente HTTP, validação de schema, anexos do relatório).
