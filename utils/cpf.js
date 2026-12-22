'use strict';

/**
 * Utilitarios de CPF: normalizacao, validacao (digitos verificadores) e formatacao.
 */

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

/**
 * Normaliza um CPF para 11 digitos ou null quando invalido em tamanho.
 */
function normalize(value) {
  const digits = onlyDigits(value);
  if (digits.length !== 11) return null;
  return digits;
}

/**
 * Valida CPF pelo algoritmo oficial dos digitos verificadores.
 * Rejeita sequencias repetidas (00000000000, 11111111111, ...).
 */
function isValid(value) {
  const cpf = normalize(value);
  if (!cpf) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  const digits = cpf.split('').map(Number);

  const calcDigit = (sliceLength) => {
    let sum = 0;
    let weight = sliceLength + 1;
    for (let i = 0; i < sliceLength; i += 1) {
      sum += digits[i] * weight;
      weight -= 1;
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  const firstCheck = calcDigit(9);
  if (firstCheck !== digits[9]) return false;

  const secondCheck = calcDigit(10);
  if (secondCheck !== digits[10]) return false;

  return true;
}

/**
 * Formata 00000000000 -> 000.000.000-00 (apenas exibicao).
 */
function format(value) {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11) return value;
  return `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`;
}

/**
 * Mascara para exibicao segura: 123.***.***-45
 */
function mask(value) {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11) return '***';
  return `${cpf.slice(0, 3)}.***.***-${cpf.slice(9)}`;
}

module.exports = { onlyDigits, normalize, isValid, format, mask };
