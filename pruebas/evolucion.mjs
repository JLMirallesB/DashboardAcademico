/* La evolución entre trimestres — pruebas/evolucion.mjs
 *
 *   node pruebas/evolucion.mjs
 *
 * Este es EL fallo que el usuario notaba: «la comparativa de trimestre no iba
 * bien». Con las dos etapas cargadas y en modo TODOS, el eje del tiempo era la
 * lista de ficheros —1EV-EEM, 1EV-EPM, 2EV-EEM, 2EV-EPM— en vez de los momentos
 * del curso, así que entre la primera y la segunda evaluación de elemental se
 * colaba la primera de profesional y la línea zigzagueaba.
 *
 * El escenario de abajo es el suyo, con números que lo hacen visible: las dos
 * etapas SUBEN de la primera a la segunda evaluación, y la gráfica antigua
 * dibujaba una bajada en medio.
 */
import { serieEvolucionSelecciones, serieEvolucionNiveles, trimestreDe,
         serieEntreCursos, momentosEnFila } from '../src/nucleo/evolucion.js';
import { momentosDe } from '../src/nucleo/texto.js';
import { parseCSV } from '../src/nucleo/csv.js';
import { procesarDatos } from '../src/nucleo/datos.js';
import { elemental, profesional } from './fixtures.mjs';
import { comprobar, seccion, terminar, casi } from './ayuda.mjs';

/* Elemental sube 7,25 → 7,30. Profesional sube 6,90 → 7,00. */
const datosCompletos = {}, trimestresDisponibles = [];
[elemental('1EV', 7.25), profesional('1EV', 6.9),
 elemental('2EV', 7.30), profesional('2EV', 7.0)].forEach((texto) => {
  const p = procesarDatos(parseCSV(texto));
  datosCompletos[p.trimestre] = p.datos;
  trimestresDisponibles.push(p.trimestre);
});

const SEL_EEM = { nivel: '1EEM', asignatura: 'Total' };
const SEL_EPM = { nivel: '1EPM', asignatura: 'Total' };

seccion('1. El eje del tiempo son las evaluaciones, no los ficheros (fallo 1)');
{
  const r = serieEvolucionSelecciones({
    trimestresDisponibles, datosCompletos,
    selecciones: [SEL_EEM, SEL_EPM], modoEtapa: 'TODOS'
  });
  comprobar('CANDADO: cuatro ficheros son DOS puntos en el eje, no cuatro',
    r.puntos.length === 2, r.puntos.map((p) => p.trimestre).join(' · '));
  /* Las etiquetas son MOMENTOS —curso + evaluación—, no evaluaciones a secas:
     con dos cursos cargados, la primera evaluación de cada uno es un punto
     distinto del eje. Cada punto lleva su momento desmontado para que la
     pantalla decida si hace falta decir el curso o basta la evaluación. */
  comprobar('y cada punto sabe de qué momento es',
    r.puntos.map((p) => p.momento.base).join() === '1EV,2EV' &&
    r.puntos.every((p) => p.momento.curso === '2627'),
    r.puntos.map((p) => p.trimestre).join());

  /* La comprobación que de verdad importa: cada serie sube, y ninguna baja
     por haberse cruzado con la otra etapa. */
  const eem = r.puntos.map((p) => p.notaMedia_0);
  const epm = r.puntos.map((p) => p.notaMedia_1);
  comprobar('CANDADO: elemental sube y solo tiene valores de elemental',
    casi(eem[0], 7.25) && casi(eem[1], 7.30), JSON.stringify(eem));
  comprobar('CANDADO: profesional sube y solo tiene valores de profesional',
    casi(epm[0], 6.9) && casi(epm[1], 7.0), JSON.stringify(epm));
  comprobar('las dos series están completas: ningún hueco que interpolar',
    r.huecos === 0, r.huecos + ' huecos');
}

seccion('2. En modo de una sola etapa, solo esa');
{
  const r = serieEvolucionSelecciones({
    trimestresDisponibles, datosCompletos, selecciones: [SEL_EEM], modoEtapa: 'EEM'
  });
  comprobar('dos evaluaciones, con los valores de elemental',
    r.puntos.length === 2 && casi(r.puntos[0].notaMedia_0, 7.25) && casi(r.puntos[1].notaMedia_0, 7.30));
  comprobar('y hay datos', r.hayDatos === true);
}

seccion('2a. GLOBAL es de la etapa que se está mirando');
{
  /* Visto con datos reales el 12/12/2026: con EPM elegido, la línea
     «GLOBAL - Total» pintaba 7,12 en la segunda evaluación, que es la media de
     ELEMENTAL (la de profesional era 7,08). GLOBAL no lleva etapa en el
     nombre, así que se buscaba el fichero «de cualquiera» y salía el primero
     cargado. Nada fallaba: la cifra era plausible y de otra gente. */
  const GLOBAL = { nivel: 'GLOBAL', asignatura: 'Total' };
  const de = (modoEtapa, lista) => serieEvolucionSelecciones({
    trimestresDisponibles: lista, datosCompletos, selecciones: [GLOBAL], modoEtapa
  }).puntos.map((p) => p.notaMedia_0);
  const suyo = (etapa) => trimestresDisponibles
    .filter((t) => t.endsWith('-' + etapa))
    .map((t) => datosCompletos[t].GLOBAL.Total.stats.notaMedia);
  const iguales = (a, b) => a.length === b.length && a.every((v, i) => casi(v, b[i]));

  comprobar('el escenario distingue las dos etapas (si no, no prueba nada)',
    !casi(suyo('EEM')[0], suyo('EPM')[0]), JSON.stringify([suyo('EEM'), suyo('EPM')]));
  /* En los dos órdenes de carga: con uno solo, «coger el primero» acierta
     por casualidad en una de las dos etapas. */
  const alReves = trimestresDisponibles.slice().reverse();
  [['EEM', trimestresDisponibles], ['EPM', trimestresDisponibles],
   ['EEM', alReves], ['EPM', alReves]].forEach(([etapa, lista], i) => {
    const v = de(etapa, lista);
    comprobar(`CANDADO: GLOBAL en modo ${etapa} es el de ${etapa}` + (i > 1 ? ', cargado al revés' : ''),
      iguales(v, suyo(etapa)), JSON.stringify(v));
  });
}

seccion('2b. El filtro por etapa decide qué momentos entran en el eje');
{
  /* El mundo de arriba es simétrico —las dos etapas tienen las dos
     evaluaciones—, así que filtrar por etapa no puede cambiar el eje y el
     filtro se quedaba sin vigilancia: quitarlo dejaba la prueba en verde.
     Aquí profesional solo tiene la PRIMERA evaluación. */
  const asim = {}, listaAsim = [];
  [elemental('1EV', 7.0), elemental('2EV', 7.5), profesional('1EV', 6.0)].forEach((texto) => {
    const p = procesarDatos(parseCSV(texto));
    asim[p.trimestre] = p.datos; listaAsim.push(p.trimestre);
  });

  const soloEPM = serieEvolucionSelecciones({
    trimestresDisponibles: listaAsim, datosCompletos: asim,
    selecciones: [{ nivel: '1EPM', asignatura: 'Total' }], modoEtapa: 'EPM'
  });
  /* CANDADO: en modo profesional el eje tiene UN punto, porque solo hay una
     evaluación de profesional. Sin el filtro se colaría la segunda de
     elemental y la línea de profesional dibujaría un hueco donde no hay ni
     fichero — un momento del eje que esa etapa no ha vivido. */
  comprobar('CANDADO: en modo EPM el eje solo trae los momentos de profesional',
    soloEPM.puntos.length === 1 && soloEPM.puntos[0].momento.base === '1EV',
    soloEPM.puntos.map((p) => p.momento.base).join());

  const enEEM = serieEvolucionSelecciones({
    trimestresDisponibles: listaAsim, datosCompletos: asim,
    selecciones: [{ nivel: '1EEM', asignatura: 'Total' }], modoEtapa: 'EEM'
  });
  comprobar('y en modo EEM, los dos suyos', enEEM.puntos.length === 2);
  comprobar('mientras que en TODOS caben los dos momentos',
    serieEvolucionSelecciones({ trimestresDisponibles: listaAsim, datosCompletos: asim,
      selecciones: [{ nivel: '1EEM', asignatura: 'Total' }], modoEtapa: 'TODOS' }).puntos.length === 2);
}

seccion('3. Un hueco es un hueco, no un punto inventado');
{
  /* Una asignatura que existe en la primera evaluación y no en la segunda.
     Con la recta que unía los extremos, la gráfica dibujaba en medio un valor
     que nadie había calculado y que se leía como dato. */
  const r = serieEvolucionSelecciones({
    trimestresDisponibles, datosCompletos,
    selecciones: [{ nivel: '1EEM', asignatura: 'Optativa que no existe' }], modoEtapa: 'EEM'
  });
  comprobar('CANDADO: lo que no hay se marca como null, y se cuenta',
    r.puntos.every((p) => p.notaMedia_0 === null) && r.huecos === 2, String(r.huecos));
  comprobar('y se sabe que no hay nada que pintar', r.hayDatos === false);
}

seccion('4. Buscar el fichero de un momento y una etapa');
{
  const m = momentosDe(trimestresDisponibles);
  comprobar('encuentra el de su etapa',
    trimestreDe(trimestresDisponibles, m[0], 'EPM') === '1EV-2627-EPM',
    String(trimestreDe(trimestresDisponibles, m[0], 'EPM')));
  comprobar('y sin etapa coge el primero de ese momento',
    trimestreDe(trimestresDisponibles, m[1], null) === '2EV-2627-EEM');
  comprobar('un momento que no está cargado devuelve null',
    trimestreDe(trimestresDisponibles, { base: '3EV', curso: '2627' }, 'EEM') === null);

  /* CANDADO del cambio: dos cursos cargados. El momento lleva el curso, así
     que pedir la primera evaluación de 25/26 NO puede devolver la de 26/27. */
  const conDosCursos = ['1EV-2526-EEM', '1EV-2627-EEM'];
  const mm = momentosDe(conDosCursos);
  comprobar('CANDADO: el curso forma parte del momento y no se confunden',
    trimestreDe(conDosCursos, mm[0], 'EEM') === '1EV-2526-EEM' &&
    trimestreDe(conDosCursos, mm[1], 'EEM') === '1EV-2627-EEM',
    trimestreDe(conDosCursos, mm[0], 'EEM'));

  /* Formato antiguo, sin curso ni etapa: tiene que seguir funcionando. */
  comprobar('un trimestre del formato antiguo se casa por su base',
    trimestreDe(['1EV-EEM', '2EV-EEM'], { base: '2EV', curso: null }, 'EEM') === '2EV-EEM');
}

seccion('5. La gráfica del informe (fallo 2)');
{
  const r = serieEvolucionNiveles({ trimestresDisponibles, datosCompletos, modoEtapa: 'TODOS' });
  comprobar('CANDADO: el eje no repite etiquetas',
    r.datos.map((d) => d.momento.base).join() === '1EV,2EV',
    r.datos.map((d) => d.trimestre).join());
  comprobar('CANDADO: los niveles van por etapa y luego por número, no intercalados',
    r.niveles.join() === '1EEM,1EPM', r.niveles.join());
  comprobar('y cada nivel toma su valor del fichero de SU etapa',
    casi(r.datos[0]['1EEM'], 7.25) && casi(r.datos[0]['1EPM'], 6.9),
    JSON.stringify(r.datos[0]));

  const soloEPM = serieEvolucionNiveles({ trimestresDisponibles, datosCompletos, modoEtapa: 'EPM' });
  comprobar('CANDADO: un informe de profesional no imprime las líneas de elemental',
    soloEPM.niveles.join() === '1EPM', soloEPM.niveles.join());

  /* Dos FICHEROS no son dos momentos: el 1EV de las dos etapas es el mismo. */
  const unaSola = {};
  ['1EV-2627-EEM', '1EV-2627-EPM'].forEach((k) => { unaSola[k] = datosCompletos[k]; });
  comprobar('CANDADO: con una sola evaluación no hay evolución que dibujar',
    serieEvolucionNiveles({ trimestresDisponibles: ['1EV-2627-EEM', '1EV-2627-EPM'],
      datosCompletos: unaSola, modoEtapa: 'TODOS' }) === null);
}

seccion('6. Curso contra curso: la pregunta del equipo directivo');
{
  /* «¿Vamos mejor que el año pasado?». Con los momentos en fila
     —25/26·1EV, 25/26·2EV, 26/27·1EV…— eso se ve, pero hay que comparar a ojo
     puntos separados por media gráfica. Aquí el eje es la EVALUACIÓN y cada
     curso académico es una línea. */
  const dc = {}, lista = [];
  [elemental('1EV', 6.5, '25/26'), elemental('2EV', 6.8, '25/26'),
   elemental('1EV', 7.2, '26/27'), elemental('2EV', 7.6, '26/27')].forEach((texto) => {
    const p = procesarDatos(parseCSV(texto));
    dc[p.trimestre] = p.datos; lista.push(p.trimestre);
  });
  const sel = [{ nivel: '1EEM', asignatura: 'Total' }];
  const r = serieEntreCursos({ trimestresDisponibles: lista, datosCompletos: dc,
                               selecciones: sel, modoEtapa: 'EEM' });

  /* CANDADO: el eje son DOS puntos —las dos evaluaciones—, no cuatro. Es lo
     que distingue esta vista de la evolución normal. */
  comprobar('CANDADO: el eje son las evaluaciones, y los cursos son líneas',
    r.puntos.length === 2 && r.series.length === 2,
    r.puntos.length + ' puntos · ' + r.series.length + ' series');
  comprobar('una línea por curso académico, en orden',
    r.cursos.join() === '2526,2627', r.cursos.join());

  const linea = (curso) => r.puntos.map((p) => p[r.series.find((s) => s.curso === curso).clave]);
  comprobar('CANDADO: cada línea trae las cifras de SU curso, no mezcladas',
    casi(linea('2526')[0], 6.5) && casi(linea('2526')[1], 6.8) &&
    casi(linea('2627')[0], 7.2) && casi(linea('2627')[1], 7.6),
    JSON.stringify({ pasado: linea('2526'), actual: linea('2627') }));
  /* Y esta es la respuesta que se busca: este curso va por encima en los dos
     momentos. */
  comprobar('la comparación se lee de un vistazo: este curso va por encima',
    linea('2627').every((v, i) => v > linea('2526')[i]));

  /* Un curso al que le falta una evaluación deja hueco, no se estira. */
  const cojo = {}, listaCoja = [];
  [elemental('1EV', 6.5, '25/26'), elemental('1EV', 7.2, '26/27'),
   elemental('2EV', 7.6, '26/27')].forEach((texto) => {
    const p = procesarDatos(parseCSV(texto));
    cojo[p.trimestre] = p.datos; listaCoja.push(p.trimestre);
  });
  const r2 = serieEntreCursos({ trimestresDisponibles: listaCoja, datosCompletos: cojo,
                                selecciones: sel, modoEtapa: 'EEM' });
  const viejo = r2.series.find((s) => s.curso === '2526');
  comprobar('CANDADO: al curso sin segunda evaluación se le deja el hueco',
    r2.puntos[1][viejo.clave] === null, JSON.stringify(r2.puntos[1][viejo.clave]));

  comprobar('sin selecciones no hay nada que dibujar',
    serieEntreCursos({ trimestresDisponibles: lista, datosCompletos: dc,
                       selecciones: [], modoEtapa: 'EEM' }).hayDatos === false);
}

seccion('La extraordinaria no se pone en fila (13/12/2026)');
{
  /* Solo trae lo suspendido: con datos reales su media era 2,23 entre un 7,40
     y un 7,42, y la línea de profesional se hundía. */
  const dc = {}, lista = [];
  [['1EV', 7], ['OR', 7.4], ['EX', 2.2], ['OR+EX', 7.5]].forEach(([ev, m]) => {
    const p = procesarDatos(parseCSV(profesional(ev, m, '25/26')));
    dc[p.trimestre] = p.datos; lista.push(p.trimestre);
  });
  const base = { trimestresDisponibles: lista, datosCompletos: dc, selecciones: [SEL_EPM], modoEtapa: 'EPM' };
  const r = serieEvolucionSelecciones(base);
  comprobar('CANDADO: en la línea del curso no está',
    r.puntos.map((p) => p.momento.base).join() === '1EV,OR,OR+EX', r.puntos.map((p) => p.momento.base).join());
  comprobar('CANDADO: ni en la de curso contra curso',
    serieEntreCursos(base).evaluaciones.join() === '1EV,OR,OR+EX');
  comprobar('ni en la del informe', serieEvolucionNiveles(base).datos.length === 3);
  comprobar('y se sabe cuál falta, para poder decirlo',
    momentosEnFila(lista, 'EPM').omitidos.map((m) => m.base).join() === 'EX');
  const soloEx = lista.filter((x) => /^EX/.test(x));
  comprobar('si es lo único cargado, se enseña',
    momentosEnFila(soloEx, 'EPM').momentos.length === 1 && !momentosEnFila(soloEx, 'EPM').omitidos.length);
  comprobar('CANDADO: los momentos se cuentan por etapa',
    momentosEnFila(lista, 'EEM').momentos.length === 0);
}

seccion('También con el % de suspensos');
{
  const base = { trimestresDisponibles, datosCompletos, selecciones: [SEL_EEM], modoEtapa: 'EEM', medida: 'suspendidos' };
  const r = serieEvolucionSelecciones(base);
  comprobar('CANDADO: trae suspensos, no notas', r.puntos.every((p) => casi(p.suspendidos_0, 10)),
    JSON.stringify(r.puntos));
  comprobar('y de cuántas notas salen', r.puntos.every((p) => p.registros_0 === 25));
  const e = serieEntreCursos(base);
  comprobar('curso contra curso, igual', casi(e.puntos[0][e.series[0].clave], 10));
}

terminar('el eje del tiempo, con las dos etapas a la vez.');
