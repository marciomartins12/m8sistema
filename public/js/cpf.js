'use strict';

/**
 * Mascara o campo de CPF enquanto o usuario digita: 000.000.000-00
 */
(function () {
  var input = document.getElementById('cpf');
  if (!input) return;

  function mask(value) {
    var digits = String(value || '').replace(/\D/g, '').slice(0, 11);
    if (digits.length > 9) {
      return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
    }
    if (digits.length > 6) {
      return digits.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
    }
    if (digits.length > 3) {
      return digits.replace(/(\d{3})(\d{1,3})/, '$1.$2');
    }
    return digits;
  }

  input.addEventListener('input', function () {
    input.value = mask(input.value);
  });

  input.addEventListener('paste', function () {
    setTimeout(function () {
      input.value = mask(input.value);
    }, 0);
  });
})();
