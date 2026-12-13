/* Núcleo — una asignatura, de 1.º al último curso, en UNA evaluación
 *
 * Sin React. Contesta a «¿en qué curso flojea cada asignatura?». La cuenta
 * estaba dos veces, una en la pantalla de Evolución y otra en el informe, y
 * ahora las dos leen de aquí.
 *
 * Dos cosas que conviene saber antes de leer una tendencia de estas:
 *
 *  · **Cada curso son alumnos distintos.** Que 4.º salga por debajo de 3.º no
 *    es que un grupo haya empeorado.
 *  · **Los cursos con muy pocas notas se enseñan, pero no cuentan para la
 *    tendencia** (`MINIMO_TENDENCIA`). Arpa, con uno o dos alumnos por curso,
 *    salía como «decreciente sostenido», que es una conclusión sobre una
 *    persona.
 */

import { parseTrimestre, sinAcentos, esAgregado } from './texto.js';
import { calcularTendencia, calcularTendenciaSuspensos, detectarEtapa,
         lecturaDeTendencia, MINIMO_TENDENCIA } from './estadistica.js';
import { trimestreDe } from './evolucion.js';
import { familiasDe } from './agrupaciones.js';

const numero = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Una fila por asignatura, con una celda por curso.
 *
 * @returns [{ asignatura, agregado, celdas, puntos, tendenciaMedia, tendenciaSuspensos }]
 *          · `celdas`  una por nivel, en orden; `null` donde no se cursa
 *          · `puntos`  las celdas que existen, que es lo que se dibuja
 */
export const filasTransversales = ({
  datosCompletos = {}, trimestresDisponibles = [], trimestre, modoEtapa,
  asignaturas = [], niveles = [], minimo = MINIMO_TENDENCIA
}) => {
  const momento = parseTrimestre(trimestre);
  /* En modo TODOS cada nivel sale del fichero de SU etapa, en ese momento. */
  const ficheroDe = (nivel) => (modoEtapa === 'TODOS' && momento
    ? trimestreDe(trimestresDisponibles, momento, detectarEtapa(nivel)) : trimestre);

  return asignaturas.map((asignatura) => {
    const celdas = niveles.map((nivel) => {
      const d = ((datosCompletos[ficheroDe(nivel)] || {})[nivel] || {})[asignatura];
      if (!d || !d.stats) return null;
      const registros = d.stats.registros || 0;
      return { nivel, registros, pocos: registros < minimo,
               notaMedia: numero(d.stats.notaMedia), suspendidos: numero(d.stats.suspendidos) };
    });
    const puntos = celdas.filter(Boolean);
    const solidos = puntos.filter((p) => !p.pocos);
    return {
      asignatura, agregado: esAgregado(asignatura), celdas, puntos,
      tendenciaMedia: calcularTendencia(solidos.map((p) => p.notaMedia)),
      tendenciaSuspensos: calcularTendenciaSuspensos(solidos.map((p) => p.suspendidos))
    };
  }).filter((f) => f.puntos.length);
};

/** El estado de partida de los filtros: no quitan nada. */
export const SIN_FILTROS = {
  texto: '', familia: '', lectura: '', tipoMedia: 'all', tipoSuspensos: 'all', elegidas: []
};

export const tendenciaDe = (fila, medida) =>
  (medida === 'suspendidos' ? fila.tendenciaSuspensos : fila.tendenciaMedia);

/** Las filas que cumplen todos los filtros.
 *
 *  Una familia o una asignatura elegida que no exista en lo que se mira se
 *  ignora: al pasar de profesional a elemental, «Armonía» dejaría la tabla
 *  vacía sin que nada dijera por qué. */
export const filtrarFilas = (filas, { filtros = SIN_FILTROS, medida = 'notaMedia', agrupaciones = {} } = {}) => {
  const f = { ...SIN_FILTROS, ...filtros };
  const texto = sinAcentos(f.texto || '');
  const familias = (fila) => familiasDe(fila.asignatura, agrupaciones);
  const hayFamilia = !!f.familia && filas.some((x) => familias(x).includes(f.familia));
  const elegidas = f.elegidas.filter((a) => filas.some((x) => x.asignatura === a));

  return filas.filter((x) =>
    (!texto || sinAcentos(x.asignatura).includes(texto)) &&
    (!hayFamilia || familias(x).includes(f.familia)) &&
    (!elegidas.length || elegidas.includes(x.asignatura)) &&
    (!f.lectura || lecturaDeTendencia(tendenciaDe(x, medida).tipo) === f.lectura) &&
    (f.tipoMedia === 'all' || x.tendenciaMedia.tipo === f.tipoMedia) &&
    (f.tipoSuspensos === 'all' || x.tendenciaSuspensos.tipo === f.tipoSuspensos));
};

/** Ordena por un curso, o por nombre. Los totales van siempre arriba y en su
 *  orden; lo que no se cursa, siempre al final; y lo de muy pocos alumnos, detrás de lo
 *  sólido: si no, la cabeza de «los peores de 4.º» sería quien está solo. */
export const ordenarFilas = (filas, { columna = null, asc = true, medida = 'notaMedia' } = {}) => {
  if (!columna) return filas;
  const signo = asc ? 1 : -1;
  const celda = (f) => f.celdas.find((c) => c && c.nivel === columna) || null;
  const puesto = (c) => (!c || c[medida] === null ? 2 : (c.pocos ? 1 : 0));
  return filas.slice().sort((a, b) => {
    if (a.agregado !== b.agregado) return a.agregado ? -1 : 1;
    if (a.agregado) return 0;
    const porNombre = a.asignatura.localeCompare(b.asignatura, 'es');
    if (columna === 'asignatura') return signo * porNombre;
    const ca = celda(a), cb = celda(b);
    if (puesto(ca) !== puesto(cb)) return puesto(ca) - puesto(cb);
    if (puesto(ca) === 2 || ca[medida] === cb[medida]) return porNombre;
    return signo * (ca[medida] - cb[medida]);
  });
};

/** Cómo se pinta una celda: 'mal', 'bien' o `null`. Son los umbrales que ya
 *  usa toda la aplicación, y con pocos alumnos no se opina. */
export const valoracionDeCelda = (celda, medida, umbrales) => {
  if (!celda || celda.pocos || celda[medida] === null || !umbrales) return null;
  const v = celda[medida];
  if (medida === 'suspendidos') {
    if (v >= umbrales.suspensosAlerta) return 'mal';
    return v <= 100 - umbrales.aprobadosMinimo ? 'bien' : null;
  }
  if (v < umbrales.mediaCritica) return 'mal';
  return v >= umbrales.mediaFacil ? 'bien' : null;
};
