'use strict';

/**
 * Pagina de pagamento PIX:
 *  - botao "copiar codigo";
 *  - polling do status ate a confirmacao, redirecionando para o download.
 */
(function () {
  var app = document.getElementById('payment-app');
  if (!app) return;

  var statusUrl = app.getAttribute('data-status-url');
  var redirectUrl = app.getAttribute('data-redirect') || '/download';

  var copyBtn = document.getElementById('copyBtn');
  var pixCode = document.getElementById('pixCode');

  if (copyBtn && pixCode) {
    copyBtn.addEventListener('click', function () {
      var text = pixCode.value || pixCode.textContent || '';
      var done = function () {
        copyBtn.textContent = 'Codigo copiado!';
        setTimeout(function () {
          copyBtn.textContent = 'Copiar codigo';
        }, 2000);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {
          pixCode.select();
          document.execCommand('copy');
          done();
        });
      } else {
        pixCode.select();
        document.execCommand('copy');
        done();
      }
    });
  }

  var polling = null;
  var stopped = false;

  function setStatus(kind, message) {
    app.className = 'status status-' + kind;
    app.textContent = message;
  }

  function check() {
    if (stopped) return;

    fetch(statusUrl + '?_=' + Date.now(), {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
    })
      .then(function (response) {
        return response.json();
      })
      .then(function (data) {
        if (data.status === 'approved') {
          stopped = true;
          clearInterval(polling);
          setStatus('approved', 'Pagamento confirmado! Redirecionando...');
          window.location.href = data.redirect || redirectUrl;
          return;
        }
        if (data.status === 'rejected' || data.status === 'refunded') {
          stopped = true;
          clearInterval(polling);
          setStatus('failed', 'Pagamento nao concluido. Recarregue a pagina para gerar um novo PIX.');
          return;
        }
        if (data.expired) {
          stopped = true;
          clearInterval(polling);
          setStatus('failed', 'Este codigo PIX expirou. Recarregue a pagina para gerar um novo.');
        }
      })
      .catch(function () {
        /* falha de rede: tenta novamente no proximo ciclo */
      });
  }

  polling = setInterval(check, 4000);
  setTimeout(check, 1200);
})();
