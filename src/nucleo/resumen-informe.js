/* Núcleo — las cifras de los informes cortos: el del claustro y el de departamento
 *
 * Sin React y sin jsPDF. El informe completo enseña todo lo que hay; estos dos
 * contestan a una pregunta cada uno, así que aquí se junta lo que la contesta y
 * el que dibuja solo dibuja.
 *
 * Tres reglas:
 *
 *  · **La comparación es siempre con la MISMA evaluación del curso anterior.**
 *    Con la final del año pasado saldría una bajada cada diciembre.
 *  · **Un porcentaje de cinco alumnos baila veinte puntos por una persona.**
 *    Por eso los cambios se ordenan por cuántos suspensos hay de más o de
 *    menos, y no por la diferencia de porcentajes: así el primero de la lista
 *    es el que afecta a más gente.
 *  · **Con una o dos notas no se escribe la media**: es la nota de esa persona,
 *    y estos informes se envían. Se dice cuántas hay y ya está.
 */

import { parseTrimestre, buscarClave, esAgregado } from './texto.js';
import { MINIMO_TENDENCIA } from './estadistica.js';
import { familiasDe } from './agrupaciones.js';

/** Hasta cuántas notas se calla la media. */
export const MAXIMO_RESERVADO = 2;
export const esReservado = (c) => !!c && c.registros > 0 && c.registros <= MAXIMO_RESERVADO;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Las cifras de una fila del fichero, o `null` si no está. */
export const cifrasDe = (contenedor, nombre) => {
  const clave = contenedor ? buscarClave(contenedor, nombre) : null;
  const d = clave ? contenedor[clave] : null;
  if (!d || !d.stats) return null;
  return { registros: d.stats.registros || 0, notaMedia: num(d.stats.notaMedia), desviacion: num(d.stats.desviacion),
           moda: num(d.stats.moda), aprobados: num(d.stats.aprobados), suspendidos: num(d.stats.suspendidos),
           distribucion: d.distribucion || {} };
};

/** Varias filas sumadas como si fueran una. La media y los porcentajes, por
 *  número de notas; la desviación y la moda, del reparto de notas, que es lo
 *  único de donde salen bien: no se pueden promediar. */
export const sumarCifras = (lista) => {
  const filas = (lista || []).filter((c) => c && c.registros > 0);
  if (!filas.length) return null;
  const ponderada = (campo) => {
    const con = filas.filter((f) => f[campo] !== null);
    const peso = con.reduce((s, f) => s + f.registros, 0);
    return peso ? con.reduce((s, f) => s + f[campo] * f.registros, 0) / peso : null;
  };
  const distribucion = {};
  for (let i = 1; i <= 10; i++) distribucion[i] = filas.reduce((s, f) => s + (Number(f.distribucion[i]) || 0), 0);
  const n = Object.values(distribucion).reduce((a, b) => a + b, 0);
  let desviacion = null, moda = null;
  if (n) {
    const m = Object.entries(distribucion).reduce((s, [k, v]) => s + k * v, 0) / n;
    desviacion = Math.sqrt(Object.entries(distribucion).reduce((s, [k, v]) => s + v * (k - m) ** 2, 0) / n);
    moda = Number(Object.entries(distribucion).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]);
  }
  return { registros: filas.reduce((s, f) => s + f.registros, 0), notaMedia: ponderada('notaMedia'),
           aprobados: ponderada('aprobados'), suspendidos: ponderada('suspendidos'), desviacion, moda, distribucion };
};

/** La misma evaluación y etapa, del curso académico anterior más cercano. */
export const trimestreAnterior = (trimestres, trimestre) => {
  const yo = parseTrimestre(trimestre);
  if (!yo || !yo.curso) return null;
  const antes = (trimestres || []).filter((t) => {
    const p = parseTrimestre(t);
    return p && p.curso && p.base === yo.base && p.etapa === yo.etapa && p.curso < yo.curso;
  });
  return antes.sort((a, b) => (parseTrimestre(a).curso < parseTrimestre(b).curso ? 1 : -1))[0] || null;
};

/** Los niveles de un fichero, de 1.º al último. */
export const nivelesDe = (datos) => Object.keys(datos || {}).filter((n) => n !== 'GLOBAL')
  .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

/** Insuficiente, suficiente, bien, notable y excelente, con su parte del total. */
export const calificaciones = (distribucion) => {
  const total = Object.values(distribucion || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  return [['insufficient', 1, 4], ['sufficient', 5, 5], ['good', 6, 6], ['notable', 7, 8], ['excellent', 9, 10]]
    .map(([clave, desde, hasta]) => {
      let n = 0;
      for (let i = desde; i <= hasta; i++) n += Number((distribucion || {})[i]) || 0;
      return { clave, desde, hasta, n, pct: total ? (n / total) * 100 : null };
    });
};

/** Cuántas notas quedan fuera de las cifras porque a ese alumno no se le ha
 *  podido evaluar. Las trae contadas el fichero (`#SIN_EVALUAR`). */
export const notasSinEvaluar = ({ metadata = {}, trimestres = [], incluye = () => true }) =>
  trimestres.flatMap((x) => (metadata[x] || {}).sinEvaluar || [])
    .filter((f) => incluye(f.Asignatura)).reduce((s, f) => s + (f.Notas || 0), 0);

/** La frase que lo dice, o cadena vacía si no hay ninguna. */
export const fraseSinEvaluar = (n, t) => (!n ? '' : t(n === 1 ? 'sinEvaluar1' : 'sinEvaluarN').replace('{n}', n));

/** Qué ha cambiado, asignatura a asignatura y curso a curso, respecto al año
 *  pasado. Solo donde hay notas suficientes los DOS años.
 *
 *  `suspensosDeMas`: los que hay, menos los que habría con el porcentaje del
 *  año pasado. 21 suspensos de 57 cuando el año pasado fue el 5,5 % son 18 de
 *  más.
 *
 *  @param incluye  (asignatura) => boolean, para quedarse con un departamento
 *  @returns { filas, sinComparar }  — `sinComparar`: cuántas se quedan fuera */
export const cambiosEntreCursos = ({ ahora, antes, incluye = () => true, minimo = MINIMO_TENDENCIA }) => {
  const filas = [];
  let sinComparar = 0;
  if (!ahora || !antes) return { filas, sinComparar };
  nivelesDe(ahora).forEach((nivel) => {
    Object.keys(ahora[nivel]).forEach((asignatura) => {
      if (esAgregado(asignatura) || !incluye(asignatura)) return;
      const a = cifrasDe(ahora[nivel], asignatura), b = cifrasDe(antes[nivel], asignatura);
      if (!a || !b || a.registros < minimo || b.registros < minimo || a.suspendidos === null || b.suspendidos === null) {
        sinComparar++;
        return;
      }
      filas.push({ asignatura, nivel, ahora: a, antes: b,
        difNota: a.notaMedia !== null && b.notaMedia !== null ? a.notaMedia - b.notaMedia : null,
        difSuspensos: a.suspendidos - b.suspendidos,
        suspensosDeMas: ((a.suspendidos - b.suspendidos) / 100) * a.registros });
    });
  });
  filas.sort((x, y) => Math.abs(y.suspensosDeMas) - Math.abs(x.suspensosDeMas)
    || Math.abs(y.difNota || 0) - Math.abs(x.difNota || 0) || x.asignatura.localeCompare(y.asignatura, 'es'));
  return { filas, sinComparar };
};

/** Una por especialidad cursada, con las de quien no ha podido ser evaluado. */
const matriculasDe = (datosNivel) => {
  const s = (((datosNivel || {})['Total Especialidad']) || {}).stats || {};
  return s.matriculas ?? s.registros ?? 0;
};

/** Lo que enseña el informe del claustro de una etapa. No lleva asignaturas
 *  sueltas a propósito: se proyecta delante de todo el claustro, y muchas las
 *  da una sola persona. */
export const resumenDeEtapa = ({ datosCompletos, trimestres, trimestre, agrupaciones = {} }) => {
  const ahora = datosCompletos[trimestre];
  if (!ahora || !ahora.GLOBAL) return null;
  const claveAntes = trimestreAnterior(trimestres, trimestre);
  const antes = claveAntes ? datosCompletos[claveAntes] : null;
  const { etapa, curso, base } = parseTrimestre(trimestre) || {};

  /* «No especialidades» en profesional, como se presenta al claustro: sin la
     teórica troncal, que va en su columna, y sin optativas. La fila «Total No
     Especialidad» del fichero las incluye, así que no vale. */
  const esGrupo = (a) => {
    const f = familiasDe(a, agrupaciones);
    return f.includes('noespecialidad') && !f.includes('teoricatroncal');
  };
  const hayFamilias = etapa === 'EPM' && Object.keys(ahora.GLOBAL).some(esGrupo);
  const noEspecialidad = (g) => (!g ? null : hayFamilias
    ? sumarCifras(Object.keys(g).filter((a) => !esAgregado(a) && esGrupo(a)).map((a) => cifrasDe(g, a)))
    : cifrasDe(g, 'Total No Especialidad'));

  const par = (f) => ({ ahora: f(ahora), antes: antes ? f(antes) : null });
  const tipos = [
    ...(etapa === 'EPM' ? [{ clave: 'troncal', ...par((d) => cifrasDe(d.GLOBAL, 'Teórica Troncal')) }] : []),
    { clave: 'especialidad', ...par((d) => cifrasDe(d.GLOBAL, 'Total Especialidad')) },
    { clave: 'noEspecialidad', depurada: hayFamilias, ...par((d) => noEspecialidad(d.GLOBAL)) }
  ].filter((x) => x.ahora);

  return {
    etapa, base, curso, cursoAntes: antes ? parseTrimestre(claveAntes).curso : null,
    total: par((d) => cifrasDe(d.GLOBAL, 'Total')),
    tipos,
    niveles: nivelesDe(ahora).map((nivel) => ({
      nivel,
      /* Una matrícula de especialidad por alumno: el «Total» a secas cuenta
         notas de todas las asignaturas. */
      alumnos: matriculasDe(ahora[nivel]),
      alumnosAntes: antes ? matriculasDe(antes[nivel]) : null,
      ...par((d) => cifrasDe(d[nivel], 'Total'))
    }))
  };
};
