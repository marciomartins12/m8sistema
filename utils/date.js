'use strict';

/**
 * O Mercado Pago espera uma data ISO 8601 com offset de fuso.
 * O Brasil (America/Sao_Paulo) nao observa mais horario de verao: -03:00 fixo.
 */
const BRAZIL_OFFSET = '-03:00';

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function toMercadoPagoISO(date) {
  // Ajusta o instante para o fuso do Brasil e formata com o offset correspondente.
  const offsetMinutes = -180; // -03:00
  const shifted = new Date(date.getTime() + offsetMinutes * 60 * 1000);
  return shifted.toISOString().replace('Z', BRAZIL_OFFSET);
}

function mysqlDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

module.exports = { addMinutes, toMercadoPagoISO, mysqlDateTime, BRAZIL_OFFSET };
