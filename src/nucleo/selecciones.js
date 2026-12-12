/* Núcleo — las selecciones que compone el usuario, y la etapa que se mira
 *
 * Sin React. «Estadísticas» y «Evolución» dejan elegir qué comparar, y esa
 * elección se queda guardada aunque luego se cambie de etapa. Como los
 * desplegables solo ofrecen lo de la etapa elegida, una selección de la otra no
 * tiene opción que la represente, y un <select> sin su valor enseña LA PRIMERA:
 * el rótulo decía «1EV (EEM)» y la cifra era de profesional. Pasaba también
 * nada más cargar varios ficheros, sin tocar nada.
 *
 * Las dos primeras funciones devuelven **la misma lista** cuando no hay nada
 * que cambiar: las llama un efecto de React, y una lista nueva cada vez sería
 * un bucle.
 */

import { parseTrimestre, mismoMomento, getTrimestreEtapa, buscarClave } from './texto.js';
import { detectarEtapa } from './estadistica.js';

const ETAPAS = ['EEM', 'EPM'];

/* `buscarClave` y no `obj[nombre]`: el mismo total se escribe «Total no
   Especialidad» en elemental y «Total No Especialidad» en profesional. */
const asignaturaEn = (asigs, nombre) => (asigs ? buscarClave(asigs, nombre) : null) || null;

/** «Estadísticas»: cada selección es fichero + nivel + asignatura. */
export const ajustarSelecciones = ({
  selecciones = [], modoEtapa, trimestreSeleccionado,
  trimestresDisponibles = [], datosCompletos = {}
}) => {
  if (!modoEtapa || modoEtapa === 'TODOS' || !selecciones.length) return selecciones;
  const ajena = (s) => {
    const e = getTrimestreEtapa(s.trimestre);
    return !!e && e !== modoEtapa;
  };
  if (!selecciones.some(ajena)) return selecciones;

  const deLaEtapa = trimestresDisponibles.filter((t) => getTrimestreEtapa(t) === modoEtapa && datosCompletos[t]);
  /* Los ficheros de la etapa pueden no haber llegado todavía, en mitad de una
     carga: mejor esperar que vaciar lo que el usuario había compuesto. */
  if (!deLaEtapa.length) return selecciones;

  const vistas = new Set();
  const nuevas = [];
  selecciones.forEach((s) => {
    let n = s;
    if (ajena(s)) {
      const trimestre = deLaEtapa.find((t) => mismoMomento(t, s.trimestre));
      if (!trimestre) return;
      const nivel = datosCompletos[trimestre][s.nivel] ? s.nivel : 'GLOBAL';
      const asignatura = nivel === s.nivel
        ? asignaturaEn(datosCompletos[trimestre][nivel], s.asignatura) : null;
      n = { ...s, trimestre, nivel, asignatura: asignatura || 'Total' };
    }
    const clave = JSON.stringify([n.trimestre, n.nivel, n.asignatura]);
    if (vistas.has(clave)) return;
    vistas.add(clave);
    nuevas.push(n);
  });
  if (nuevas.length) return nuevas;

  return [{ id: 0, nivel: 'GLOBAL', asignatura: 'Total',
            trimestre: deLaEtapa.includes(trimestreSeleccionado) ? trimestreSeleccionado : deLaEtapa[0] }];
};

/** «Evolución»: cada selección es nivel + asignatura, sin fichero. */
export const ajustarSeleccionesEvolucion = ({
  selecciones = [], modoEtapa, trimestresDisponibles = [], datosCompletos = {}
}) => {
  if (!modoEtapa || modoEtapa === 'TODOS') return selecciones;
  const deLaEtapa = trimestresDisponibles.filter((t) => {
    const e = getTrimestreEtapa(t);
    return (!e || e === modoEtapa) && datosCompletos[t];
  });
  if (!deLaEtapa.length) return selecciones;

  let cambia = false;
  const nuevas = selecciones.map((s) => {
    const e = detectarEtapa(s.nivel);
    const nivel = e && e !== modoEtapa ? 'GLOBAL' : s.nivel;
    const hay = deLaEtapa.map((t) => asignaturaEn(datosCompletos[t][nivel], s.asignatura)).find(Boolean);
    const asignatura = hay || 'Total';
    if (nivel === s.nivel && asignatura === s.asignatura) return s;
    cambia = true;
    return { ...s, nivel, asignatura };
  });
  return cambia ? nuevas : selecciones;
};

/** Las líneas que hay que pintar para estas selecciones.
 *
 * En modo TODOS, `GLOBAL` no es una cosa: es el centro de elemental y el de
 * profesional, que son dos poblaciones y no tienen una media conjunta que
 * signifique algo —la misma razón por la que los KPIs se dan por separado—. Se
 * pintaba la del primer fichero que se encontrara. Ahora son dos líneas, cada
 * una con su `etapa`. */
export const seriesDeSelecciones = ({
  selecciones = [], modoEtapa, trimestresDisponibles = [], datosCompletos = {}
}) => {
  if (modoEtapa !== 'TODOS') return selecciones;
  return selecciones.flatMap((s) => {
    if (s.nivel !== 'GLOBAL') return [s];
    const porEtapa = ETAPAS.map((etapa) => {
      const asignatura = trimestresDisponibles
        .filter((t) => (parseTrimestre(t) || {}).etapa === etapa)
        .map((t) => asignaturaEn((datosCompletos[t] || {}).GLOBAL, s.asignatura)).find(Boolean);
      return asignatura ? { ...s, asignatura, etapa } : null;
    }).filter(Boolean);
    return porEtapa.length ? porEtapa : [s];
  });
};
