'use strict';

const DESCUENTO_POR_PAREJA = 30000;
const CONFIGURACION_INICIAL = { activa: false, inicia: null, vence: null };

function fechaValida(valor, nombre) {
  if (!valor) return null;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) throw new Error(`La fecha ${nombre} no es válida.`);
  return fecha.toISOString();
}

function configurar(valor) {
  const config = valor && typeof valor === 'object' ? valor : {};
  const inicia = fechaValida(config.inicia, 'de inicio');
  const vence = fechaValida(config.vence, 'de fin');
  if (inicia && vence && new Date(vence) < new Date(inicia)) {
    throw new Error('La fecha final de Doble Navidad debe ser posterior a la inicial.');
  }
  return { activa: config.activa === true, inicia, vence };
}

function vigente(config, ahora = new Date()) {
  if (!config || config.activa !== true) return false;
  if (config.inicia && new Date(config.inicia) > ahora) return false;
  if (config.vence && new Date(config.vence) < ahora) return false;
  return true;
}

function calcular(lineas, config, ahora = new Date()) {
  if (!vigente(config, ahora)) return { pares: 0, descuento: 0 };
  const paresDisponibles = (lineas || []).reduce((total, linea) => {
    const categoria = String(linea.p && linea.p.category || '').trim().toLowerCase();
    return categoria === 'tenis' ? total + Math.max(0, Math.floor(Number(linea.qty) || 0)) : total;
  }, 0);
  const pares = Math.floor(paresDisponibles / 2);
  return { pares, descuento: pares * DESCUENTO_POR_PAREJA };
}

function publico(config, ahora = new Date()) {
  return {
    activa: vigente(config, ahora),
    inicia: config && config.inicia || null,
    vence: config && config.vence || null,
    descuento: DESCUENTO_POR_PAREJA
  };
}

module.exports = {
  DESCUENTO_POR_PAREJA,
  CONFIGURACION_INICIAL,
  configurar,
  vigente,
  calcular,
  publico
};
