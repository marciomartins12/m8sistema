'use strict';

/**
 * Configuracao do PM2 para producao.
 *
 * Uso no servidor:
 *   pm2 start ecosystem.config.js
 *   pm2 save
 *   pm2 startup            (siga o comando que ele imprimir)
 *
 * Notas:
 *  - exec_mode "fork" com 1 instancia: o rate-limit e a sessao usam estado em
 *    memoria; multiplas instancias exigiriam um store compartilhado.
 *  - cwd aponta para a pasta do projeto, garantindo que DOWNLOAD_FILE_PATH
 *    (relativo, "storage/arquivo.zip") seja resolvido corretamente.
 */

module.exports = {
  apps: [
    {
      name: 'sistema-acesso',
      script: 'app.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '300M',
      // Aguarda estabilidade antes de considerar o app "online".
      min_uptime: '10s',
      max_restarts: 10,
      // Reinicia se o app sair de forma inesperada.
      restart_delay: 2000,
      env: {
        NODE_ENV: 'production',
      },
      // Logs (o pm2-logrotate pode ser usado para rotacionar)
      error_file: 'logs/error.log',
      out_file: 'logs/out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
