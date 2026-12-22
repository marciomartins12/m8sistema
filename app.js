'use strict';

const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const { engine } = require('express-handlebars');

const config = require('./config/env');
const { pool, testConnection } = require('./config/database');
const { loadCustomer } = require('./middlewares/auth');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const routes = require('./routes');
const logger = require('./utils/logger');

const app = express();

if (config.trustProxy) app.set('trust proxy', 1);
app.disable('x-powered-by');

// ---- Seguranca ---------------------------------------------------------
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        connectSrc: ["'self'"],
        formAction: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
        upgradeInsecureRequests: config.isProduction ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// ---- Parsers e estaticos ----------------------------------------------
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(
  express.static(path.join(__dirname, 'public'), {
    maxAge: config.isProduction ? '7d' : 0,
  })
);

// ---- Template engine (Handlebars) -------------------------------------
app.engine(
  'hbs',
  engine({
    extname: '.hbs',
    defaultLayout: 'main',
    layoutsDir: path.join(__dirname, 'views', 'layouts'),
    partialsDir: path.join(__dirname, 'views', 'partials'),
    helpers: {
      formatBytes(bytes) {
        const value = Number(bytes) || 0;
        if (value < 1024) return `${value} B`;
        const units = ['KB', 'MB', 'GB'];
        let size = value / 1024;
        let unit = 0;
        while (size >= 1024 && unit < units.length - 1) {
          size /= 1024;
          unit += 1;
        }
        return `${size.toFixed(1).replace('.', ',')} ${units[unit]}`;
      },
    },
  })
);
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// ---- Sessao (armazenada no MySQL) -------------------------------------
const sessionStore = new MySQLStore(
  {
    expiration: 1000 * 60 * 60 * 24,
    createDatabaseTable: true,
    schema: {
      tableName: 'sessions',
      columnNames: {
        session_id: 'session_id',
        expires: 'expires',
        data: 'data',
      },
    },
  },
  pool
);

app.use(
  session({
    key: 'sid',
    secret: config.sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.cookieSecure,
      maxAge: 1000 * 60 * 60 * 24,
    },
  })
);

// ---- Locais globais de template ---------------------------------------
app.locals.appName = 'Acesso Digital';
app.locals.priceLabel = config.business.price.toFixed(2).replace('.', ',');

// ---- Cliente da sessao ------------------------------------------------
app.use(loadCustomer);

// ---- Rotas ------------------------------------------------------------
app.use(routes);

// ---- 404 e erros ------------------------------------------------------
app.use(notFound);
app.use(errorHandler);

// ---- Inicializacao ----------------------------------------------------
async function start() {
  try {
    await testConnection();
    logger.info('Conexao com o MySQL estabelecida', { database: config.db.database });
  } catch (err) {
    logger.error('Nao foi possivel conectar ao MySQL', { error: err.message });
    process.exit(1);
  }

  if (!config.mp.accessToken) {
    logger.warn('MP_ACCESS_TOKEN nao configurado: a pagina de pagamento falhara ate ser definido.');
  }
  if (!config.mp.webhookSecret) {
    logger.warn('MP_WEBHOOK_SECRET nao configurado: a validacao do webhook esta desativada.');
  }

  return app.listen(config.port, () => {
    logger.info(`Servidor iniciado em ${config.appUrl} (porta ${config.port})`);
  });
}

if (require.main === module) {
  start();
}

process.on('unhandledRejection', (reason) => {
  logger.error('Promise rejeitada sem tratamento', { reason: String(reason) });
});

module.exports = { app, start };
