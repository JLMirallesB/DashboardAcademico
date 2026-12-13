/* Núcleo — los mismos alumnos, un año después
 *
 * Sin React. Las filas vienen en la sección `#COHORTE` del CSV, que solo puede
 * escribir quien tiene las notas una a una; aquí no hay forma de saber quién es
 * quién, y está bien que no la haya. Aquí se ordenan, se suman y se filtran.
 */

import { normalizar, parseTrimestre } from './texto.js';

const pct = (n, total) => (typeof n === 'number' && total ? (n / total) * 100 : null);

/** Una fila del fichero, con los porcentajes hechos. */
const leerFila = (f) => ({
  tipo: f.Tipo, nivel: f.Nivel, asignatura: f.Asignatura, mismos: f.Mismos || 0,
  mediaAntes: f.MediaAntes, mediaAhora: f.MediaAhora, suspensosAntes: f.SuspensosAntes, suspensosAhora: f.SuspensosAhora,
  pctAntes: pct(f.SuspensosAntes, f.Mismos), pctAhora: pct(f.SuspensosAhora, f.Mismos),
  dejan: f.Dejan, recuperan: f.Recuperan, repiten: f.Repiten || 0, sinPareja: f.SinPareja || 0
});

/** «4EEM» → «3EEM»; 1.º de profesional viene de 4.º de elemental. */
export const nivelAnterior = (nivel) => {
  const m = /^(\d)(E[EP]M)$/.exec(nivel || '');
  if (!m) return null;
  if (m[1] === '1') return m[2] === 'EPM' ? '4EEM' : null;
  return (m[1] - 1) + m[2];
};

/** Lo que hay de los mismos alumnos en unos ficheros, o `null`.
 *
 *  @param metadata    el mapa por trimestre
 *  @param trimestres  los ficheros que se miran
 *  @param incluye     (asignatura) => boolean
 *  @returns { cursoAnterior, alumnos, totales, especialidades, asignaturas, reservadas }
 *     · `asignaturas`  delante las que más alumnos han pasado de aprobar a
 *                      suspender
 *     · `reservadas`   cuántas tienen una o dos parejas y no llevan cifras */
export const cohorteDe = ({ metadata = {}, trimestres = [], incluye = () => true }) => {
  const crudas = trimestres.flatMap((t) => ((metadata[t] || {}).cohorte || []));
  if (!crudas.length) return null;
  const filas = crudas.map(leerFila);
  const orden = (x) => (/EEM$/.test(x.nivel) ? 0 : 10) + parseInt(x.nivel, 10);
  const porNivel = (tipo) => filas.filter((f) => f.tipo === tipo).sort((a, b) => orden(a) - orden(b));
  const suyas = filas.filter((f) => f.tipo === 'ASIG' && f.mismos > 0 && incluye(f.asignatura));
  return {
    cursoAnterior: crudas[0].CursoAnterior || '',
    alumnos: porNivel('ALUMNOS'), totales: porNivel('TOTAL'), especialidades: porNivel('ESP'),
    asignaturas: suyas.filter((f) => f.mediaAntes !== null).sort((a, b) =>
      (b.dejan - b.recuperan) - (a.dejan - a.recuperan) || (a.mediaAhora - a.mediaAntes) - (b.mediaAhora - b.mediaAntes) || orden(a) - orden(b)),
    reservadas: suyas.filter((f) => f.mediaAntes === null).length
  };
};

/** Varias filas en una, contando parejas. */
export const sumarCohorte = (filas) => {
  const con = (filas || []).filter((f) => f && f.mediaAntes !== null);
  const mismos = con.reduce((s, f) => s + f.mismos, 0);
  if (!mismos) return null;
  const suma = (k) => con.reduce((s, f) => s + f[k], 0);
  const media = (k) => con.reduce((s, f) => s + f[k] * f.mismos, 0) / mismos;
  return { mismos, mediaAntes: media('mediaAntes'), mediaAhora: media('mediaAhora'), suspensosAntes: suma('suspensosAntes'), suspensosAhora: suma('suspensosAhora'),
           pctAntes: pct(suma('suspensosAntes'), mismos), pctAhora: pct(suma('suspensosAhora'), mismos), dejan: suma('dejan'), recuperan: suma('recuperan') };
};

export const cursoDeCohorte = (trimestre) => (parseTrimestre(trimestre) || {}).curso || null;
export const coincide = (asignatura, texto) => normalizar(asignatura).includes(normalizar(texto));
