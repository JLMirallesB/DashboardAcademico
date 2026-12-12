/* Las selecciones que compone el usuario, al cambiar de etapa — pruebas/selecciones.mjs
 *
 *   node pruebas/selecciones.mjs
 *
 * Visto el 12/12/2026 con dos cursos reales cargados: en «Estadísticas» el
 * desplegable decía «25/26 · 1EV (EEM)» y la cifra de debajo era la de
 * OR+EX de PROFESIONAL. La selección guardaba un fichero de la otra etapa, que
 * no está entre las opciones del desplegable, y un <select> cuyo valor no
 * existe enseña la primera opción. Nada fallaba: el rótulo mentía.
 */
import { ajustarSelecciones, ajustarSeleccionesEvolucion, seriesDeSelecciones }
  from '../src/nucleo/selecciones.js';
import { serieEvolucionSelecciones, serieEntreCursos } from '../src/nucleo/evolucion.js';
import { parseCSV } from '../src/nucleo/csv.js';
import { procesarDatos } from '../src/nucleo/datos.js';
import { csv, fila } from './fixtures.mjs';
import { comprobar, seccion, terminar, casi } from './ayuda.mjs';

const fichero = (trimestre, curso, nivel, media, asignatura) => csv({ trimestre, curso, filas: [
  fila({ tipo: 'GLOBAL', nivel: 'GLOBAL', asignatura: 'Total', registros: 40, media }),
  fila({ tipo: 'GLOBAL_NOESP', nivel: 'GLOBAL', registros: 20, media,
    asignatura: nivel.includes('EPM') ? 'Total No Especialidad' : 'Total no Especialidad' }),
  fila({ tipo: 'GLOBAL_ASIG', nivel: 'GLOBAL', asignatura, registros: 20, media }),
  fila({ tipo: 'CURSO_TOTAL', nivel, asignatura: 'Total', registros: 20, media }),
  fila({ tipo: 'CURSO_ASIG', nivel, asignatura, registros: 20, media })
] });

const datosCompletos = {}, trimestresDisponibles = [];
[['1EV', '25/26', '1EEM', 7.1, 'Coro'], ['1EV', '25/26', '1EPM', 6.1, 'Armonía'],
 ['FI', '25/26', '1EEM', 7.4, 'Coro'], ['OR', '25/26', '1EPM', 6.4, 'Armonía'],
 ['1EV', '26/27', '1EEM', 6.7, 'Coro'], ['1EV', '26/27', '1EPM', 6.9, 'Armonía']].forEach((a) => {
  const p = procesarDatos(parseCSV(fichero(...a)));
  datosCompletos[p.trimestre] = p.datos; trimestresDisponibles.push(p.trimestre);
});
const mundo = { datosCompletos, trimestresDisponibles };
const s = (trimestre, nivel = 'GLOBAL', asignatura = 'Total', id = 0) => ({ id, trimestre, nivel, asignatura });
const ver = (l) => l.map((x) => [x.trimestre, x.nivel, x.asignatura].join(' ')).join(' | ');

seccion('1. Estadísticas: ninguna selección de la etapa que no se mira');
{
  const r = ajustarSelecciones({ ...mundo, modoEtapa: 'EEM', trimestreSeleccionado: '1EV-2627-EEM',
    selecciones: [s('1EV-2526-EPM')] });
  comprobar('CANDADO: pasa al mismo momento de la etapa elegida', ver(r) === '1EV-2526-EEM GLOBAL Total', ver(r));

  const sinPar = ajustarSelecciones({ ...mundo, modoEtapa: 'EEM', trimestreSeleccionado: '1EV-2627-EEM',
    selecciones: [s('OR-2526-EPM')] });
  comprobar('CANDADO: si ese momento no existe en la etapa, la del que se está viendo',
    ver(sinPar) === '1EV-2627-EEM GLOBAL Total', ver(sinPar));

  const nivel = ajustarSelecciones({ ...mundo, modoEtapa: 'EPM', trimestreSeleccionado: '1EV-2627-EPM',
    selecciones: [s('1EV-2526-EEM', '1EEM', 'Coro')] });
  comprobar('un nivel y una asignatura que allí no existen no se arrastran',
    ver(nivel) === '1EV-2526-EPM GLOBAL Total', ver(nivel));

  const grafia = ajustarSelecciones({ ...mundo, modoEtapa: 'EPM', trimestreSeleccionado: '1EV-2627-EPM',
    selecciones: [s('1EV-2526-EEM', 'GLOBAL', 'Total no Especialidad')] });
  comprobar('el total que se escribe distinto en cada etapa se conserva',
    ver(grafia) === '1EV-2526-EPM GLOBAL Total No Especialidad', ver(grafia));

  const dos = ajustarSelecciones({ ...mundo, modoEtapa: 'EEM', trimestreSeleccionado: '1EV-2627-EEM',
    selecciones: [s('1EV-2526-EPM', '1EPM', 'Total', 3), s('1EV-2526-EPM', 'GLOBAL', 'Total', 4)] });
  comprobar('dos que acaban siendo la misma quedan en una', dos.length === 1 && dos[0].id === 3, ver(dos));

  const bien = [s('1EV-2526-EEM'), s('1EV-2627-EEM', 'GLOBAL', 'Total', 1)];
  comprobar('lo que ya está bien no se toca (misma referencia: si no, bucle de render)',
    ajustarSelecciones({ ...mundo, modoEtapa: 'EEM', trimestreSeleccionado: '1EV-2627-EEM', selecciones: bien }) === bien);
  comprobar('y en TODOS caben las dos etapas',
    ajustarSelecciones({ ...mundo, modoEtapa: 'TODOS', trimestreSeleccionado: '1EV-2627-EEM',
      selecciones: bien }) === bien);
}

seccion('2. Evolución: lo mismo con el nivel');
{
  const r = ajustarSeleccionesEvolucion({ ...mundo, modoEtapa: 'EEM',
    selecciones: [{ nivel: '1EPM', asignatura: 'Armonía' }] });
  comprobar('CANDADO: un nivel de la otra etapa pasa a GLOBAL',
    r[0].nivel === 'GLOBAL' && r[0].asignatura === 'Total', JSON.stringify(r));
  const bien = [{ nivel: '1EEM', asignatura: 'Coro' }, { nivel: 'GLOBAL', asignatura: 'Coro' }];
  comprobar('lo que es de la etapa no se toca',
    ajustarSeleccionesEvolucion({ ...mundo, modoEtapa: 'EEM', selecciones: bien }) === bien);
  comprobar('sin datos cargados tampoco', ajustarSeleccionesEvolucion({ datosCompletos: {},
    trimestresDisponibles: [], modoEtapa: 'EPM', selecciones: bien }) === bien);
}

seccion('3. En TODOS, GLOBAL son dos líneas y no la primera que se encuentre');
{
  const series = seriesDeSelecciones({ ...mundo, modoEtapa: 'TODOS',
    selecciones: [{ nivel: 'GLOBAL', asignatura: 'Total' }] });
  comprobar('una por etapa', series.map((x) => x.etapa).join() === 'EEM,EPM', JSON.stringify(series));

  const r = serieEvolucionSelecciones({ ...mundo, selecciones: series, modoEtapa: 'TODOS' });
  const en = (clave, i) => (r.puntos.find((p) => p.trimestre === clave) || {})['notaMedia_' + i];
  const claves = r.puntos.map((p) => p.trimestre);
  comprobar('CANDADO: cada línea lleva la media de SU etapa',
    casi(en(claves[0], 0), 7.1) && casi(en(claves[0], 1), 6.1), JSON.stringify(r.puntos[0]));
  /* FI solo existe en elemental y OR solo en profesional. El respaldo «lo que
     haya de ese momento» ponía ahí la cifra de la otra etapa. */
  const fi = r.puntos.find((p) => p.momento.base === 'FI'), or = r.puntos.find((p) => p.momento.base === 'OR');
  comprobar('CANDADO: donde una etapa no tiene esa evaluación hay un hueco, no la cifra de la otra',
    casi(fi.notaMedia_0, 7.4) && fi.notaMedia_1 === null && or.notaMedia_0 === null && casi(or.notaMedia_1, 6.4),
    JSON.stringify([fi, or]));

  const una = seriesDeSelecciones({ ...mundo, modoEtapa: 'TODOS',
    selecciones: [{ nivel: 'GLOBAL', asignatura: 'Armonía' }] });
  comprobar('una asignatura que solo existe en una etapa da una línea, no una vacía',
    una.length === 1 && una[0].etapa === 'EPM', JSON.stringify(una));
  const igual = [{ nivel: '1EEM', asignatura: 'Coro' }];
  comprobar('un nivel ya dice su etapa: se queda como está',
    seriesDeSelecciones({ ...mundo, modoEtapa: 'TODOS', selecciones: igual })[0] === igual[0]);
  comprobar('y con una sola etapa en pantalla no se desdobla nada',
    seriesDeSelecciones({ ...mundo, modoEtapa: 'EPM',
      selecciones: [{ nivel: 'GLOBAL', asignatura: 'Total' }] }).length === 1);

  const c = serieEntreCursos({ ...mundo, selecciones: series, modoEtapa: 'TODOS' });
  const p1 = c.puntos.find((p) => p.evaluacion === '1EV');
  comprobar('CANDADO: y curso contra curso, cuatro líneas con cada cifra en la suya',
    c.series.length === 4 && casi(p1.s0_2526, 7.1) && casi(p1.s0_2627, 6.7)
      && casi(p1.s1_2526, 6.1) && casi(p1.s1_2627, 6.9), JSON.stringify(p1));
}

terminar('las selecciones dicen siempre lo que enseñan.');
