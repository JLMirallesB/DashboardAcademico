/* Una asignatura, de 1.º al último curso — pruebas/transversal.mjs
 *
 *   node pruebas/transversal.mjs
 *
 * La tabla de «¿en qué curso flojea cada asignatura?». Lo que se vigila es que
 * no saque conclusiones de dos alumnos, que los filtros no dejen la pantalla
 * vacía sin decirlo y que cada curso salga del fichero de su etapa.
 */
import { filasTransversales, filtrarFilas, ordenarFilas, valoracionDeCelda,
         SIN_FILTROS } from '../src/nucleo/transversal.js';
import { parseCSV } from '../src/nucleo/csv.js';
import { procesarDatos } from '../src/nucleo/datos.js';
import { csv, fila } from './fixtures.mjs';
import { comprobar, seccion, terminar, casi, UMBRALES } from './ayuda.mjs';

const asig = (nivel, asignatura, registros, media, susp) => fila({ tipo: 'CURSO_ASIG', nivel, asignatura,
  registros, media, suspendidos: susp, aprobados: 1 - susp });
const total = (nivel) => fila({ tipo: 'CURSO_TOTAL', nivel, asignatura: 'Total', registros: 100, media: 7 });
const global = fila({ tipo: 'GLOBAL', nivel: 'GLOBAL', asignatura: 'Total', registros: 400, media: 7 });

/* Lenguaje Musical y Arpa, con las cifras que dieron la cara. */
const ELEMENTAL = csv({ trimestre: '1EV', filas: [global,
  ...['1EEM', '2EEM', '3EEM', '4EEM'].map(total),
  asig('1EEM', 'LENGUAJE MUSICAL', 86, 5.94, 0.2209), asig('2EEM', 'LENGUAJE MUSICAL', 85, 7.46, 0.0824),
  asig('3EEM', 'LENGUAJE MUSICAL', 73, 6.34, 0.2055), asig('4EEM', 'LENGUAJE MUSICAL', 57, 6.21, 0.3684),
  asig('1EEM', 'ARPA', 1, 9, 0), asig('2EEM', 'ARPA', 2, 6.5, 0), asig('3EEM', 'ARPA', 2, 7.5, 0), asig('4EEM', 'ARPA', 1, 2, 1),
  asig('1EEM', 'VIOLÍN', 20, 8.5, 0.05), asig('2EEM', 'VIOLÍN', 20, 7.5, 0.1), asig('3EEM', 'VIOLÍN', 20, 6.5, 0.2), asig('4EEM', 'VIOLÍN', 20, 5.5, 0.3),
  asig('3EEM', 'CONJUNTO', 30, 8, 0), asig('4EEM', 'CONJUNTO', 30, 8.1, 0)
] });
const PROFESIONAL = csv({ trimestre: '1EV', filas: [global, total('1EPM'), asig('1EPM', 'VIOLÍN', 12, 9, 0)] });

const datosCompletos = {}, trimestresDisponibles = [];
[ELEMENTAL, PROFESIONAL].forEach((x) => {
  const p = procesarDatos(parseCSV(x));
  datosCompletos[p.trimestre] = p.datos; trimestresDisponibles.push(p.trimestre);
});
const NIVELES = ['1EEM', '2EEM', '3EEM', '4EEM'];
const base = { datosCompletos, trimestresDisponibles, trimestre: trimestresDisponibles[0], modoEtapa: 'EEM',
  asignaturas: ['Total', 'ARPA', 'CONJUNTO', 'LENGUAJE MUSICAL', 'VIOLÍN'], niveles: NIVELES };
const filas = filasTransversales(base);
const de = (n, l = filas) => l.find((f) => f.asignatura === n);
const nombres = (l) => l.map((f) => f.asignatura).join();

seccion('1. La tabla');
{
  comprobar('una fila por asignatura y una celda por curso',
    filas.length === 5 && filas.every((f) => f.celdas.length === 4));
  comprobar('con su nota, sus suspensos y sus alumnos',
    casi(de('LENGUAJE MUSICAL').celdas[3].suspendidos, 36.84) && de('LENGUAJE MUSICAL').celdas[3].registros === 57);
  comprobar('CANDADO: donde no se cursa no hay celda, ni cero',
    de('CONJUNTO').celdas[0] === null && de('CONJUNTO').puntos.length === 2);
}

seccion('2. Con uno o dos alumnos no hay tendencia');
{
  comprobar('CANDADO: Arpa se enseña, pero no «decrece»',
    de('ARPA').puntos.length === 4 && de('ARPA').tendenciaMedia.tipo === 'insuficiente', de('ARPA').tendenciaMedia.tipo);
  comprobar('y Violín, con veinte, sí', de('VIOLÍN').tendenciaMedia.tipo === 'decreciente_sostenido');
  comprobar('CANDADO: ni se pinta de rojo un 2 de una sola persona',
    valoracionDeCelda(de('ARPA').celdas[3], 'notaMedia', UMBRALES) === null);
  comprobar('mientras que un 36,8 % de 57, sí',
    valoracionDeCelda(de('LENGUAJE MUSICAL').celdas[3], 'suspendidos', UMBRALES) === 'mal');
  comprobar('en los suspensos, pocos es bueno',
    valoracionDeCelda(de('CONJUNTO').celdas[2], 'suspendidos', UMBRALES) === 'bien');
}

seccion('3. Los filtros');
{
  const agrupaciones = { arpa: ['especialidad', 'cuerda'], 'violín': ['especialidad', 'cuerda'], conjunto: ['noespecialidad'] };
  const f = (filtros, medida) => nombres(filtrarFilas(filas, { filtros, medida, agrupaciones }));
  comprobar('sin filtros salen todas', f(SIN_FILTROS) === nombres(filas));
  comprobar('CANDADO: el buscador no distingue tildes ni mayúsculas', f({ texto: 'violin' }) === 'VIOLÍN');
  comprobar('por familia', f({ familia: 'cuerda' }) === 'ARPA,VIOLÍN');
  comprobar('«baja» es la nota cuando se mira la nota', f({ lectura: 'baja' }) === 'VIOLÍN', f({ lectura: 'baja' }));
  comprobar('CANDADO: y los suspensos cuando se miran los suspensos',
    f({ lectura: 'sube' }, 'suspendidos') === 'VIOLÍN', f({ lectura: 'sube' }, 'suspendidos'));
  comprobar('el patrón exacto de antes sigue estando',
    f({ tipoMedia: 'decreciente_sostenido' }) === 'VIOLÍN' && f({ tipoSuspensos: 'valle' }) === 'LENGUAJE MUSICAL');
  comprobar('y elegir varias a mano', f({ elegidas: ['ARPA', 'CONJUNTO'] }) === 'ARPA,CONJUNTO');
  comprobar('CANDADO: lo que no existe en esta etapa no vacía la tabla',
    f({ elegidas: ['ARMONÍA'] }) === nombres(filas) && f({ familia: 'teoricatroncal' }) === nombres(filas));
}

seccion('4. El orden');
{
  const o = (columna, asc, medida) => nombres(ordenarFilas(filas, { columna, asc, medida }));
  comprobar('CANDADO: por 4.º, el 2 de una sola persona en arpa no encabeza la lista',
    o('4EEM', true) === 'Total,VIOLÍN,LENGUAJE MUSICAL,CONJUNTO,ARPA', o('4EEM', true));
  comprobar('y lo que no se cursa va detrás, en las dos direcciones',
    o('1EEM', true).endsWith('ARPA,CONJUNTO') && o('1EEM', false).endsWith('ARPA,CONJUNTO'), o('1EEM', false));
  const dos = filasTransversales({ ...base, datosCompletos: { [base.trimestre]: { '1EEM': {
    Total: { stats: { registros: 50, notaMedia: 8 } }, 'Total Especialidad': { stats: { registros: 50, notaMedia: 5 } } } } },
    asignaturas: ['Total', 'Total Especialidad'] });
  comprobar('CANDADO: los totales no se barajan al ordenar', nombres(ordenarFilas(dos, { columna: '1EEM' })) === 'Total,Total Especialidad');
  comprobar('por nombre, con los totales arriba', o('asignatura', false) === 'Total,VIOLÍN,LENGUAJE MUSICAL,CONJUNTO,ARPA');
}

seccion('5. Las dos etapas a la vez');
{
  const todos = filasTransversales({ ...base, modoEtapa: 'TODOS', niveles: [...NIVELES, '1EPM'] });
  comprobar('CANDADO: cada curso sale del fichero de su etapa',
    casi(de('VIOLÍN', todos).celdas[4].notaMedia, 9) && casi(de('VIOLÍN', todos).celdas[0].notaMedia, 8.5));
}

terminar('la tabla por cursos, sus filtros y su orden.');
