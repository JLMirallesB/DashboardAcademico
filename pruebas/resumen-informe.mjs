/* Las cifras del claustro y de los departamentos — pruebas/resumen-informe.mjs
 *
 *   node pruebas/resumen-informe.mjs
 *
 * Estos dos informes se envían. Lo que se vigila: que la comparación sea con la
 * misma evaluación, que nadie pueda leer la nota de una persona, y que una
 * asignatura nueva no desaparezca de los siete sin que se note.
 */
import { resumenDeEtapa, sumarCifras, trimestreAnterior, cambiosEntreCursos, calificaciones,
         esReservado } from '../src/nucleo/resumen-informe.js';
import { DEPARTAMENTOS, SIN_INFORME, departamentoDe, informeDeDepartamento,
         asignaturasSinDepartamento } from '../src/nucleo/departamentos.js';
import { comprobar, seccion, terminar, casi, UMBRALES } from './ayuda.mjs';

/* `notas`: las notas de verdad; de ahí sale todo, como en un fichero real. */
const fila = (notas) => {
  const n = notas.length, m = notas.reduce((a, b) => a + b, 0) / n, d = {};
  for (let i = 1; i <= 10; i++) d[i] = notas.filter((x) => x === i).length;
  const s = (notas.filter((x) => x < 5).length / n) * 100;
  return { stats: { registros: n, notaMedia: m, suspendidos: s, aprobados: 100 - s, desviacion: 1, moda: 7 }, distribucion: d };
};
const rep = (n, v) => Array(n).fill(v);
/** { nivel: { asignatura: notas } } → un fichero, con sus totales. */
const fichero = (niveles) => {
  const out = { GLOBAL: {} }, porAsig = {}; let todas = [];
  Object.entries(niveles).forEach(([nivel, asigs]) => {
    out[nivel] = {}; let deNivel = [];
    Object.entries(asigs).forEach(([a, notas]) => {
      out[nivel][a] = fila(notas); deNivel = deNivel.concat(notas);
      porAsig[a] = (porAsig[a] || []).concat(notas);
    });
    out[nivel].Total = fila(deNivel); out[nivel]['Total Especialidad'] = fila(deNivel); todas = todas.concat(deNivel);
  });
  Object.entries(porAsig).forEach(([a, n]) => { out.GLOBAL[a] = fila(n); });
  out.GLOBAL.Total = fila(todas); out.GLOBAL['Total Especialidad'] = fila(todas);
  return out;
};

const D = {
  '1EV-2627-EEM': fichero({
    '1EEM': { 'VIOLÍN': [...rep(6, 8), ...rep(2, 4)], 'LENGUAJE MUSICAL': rep(20, 7), 'ARPA': [3] },
    '4EEM': { 'VIOLÍN': [...rep(4, 8), ...rep(4, 3)], 'LENGUAJE MUSICAL': [...rep(36, 7), ...rep(21, 3)], 'ARPA': [9, 9] } }),
  '1EV-2526-EEM': fichero({
    '1EEM': { 'VIOLÍN': rep(8, 8), 'LENGUAJE MUSICAL': rep(20, 7) },
    '4EEM': { 'VIOLÍN': rep(8, 8), 'LENGUAJE MUSICAL': [...rep(69, 8), ...rep(4, 3)] } }),
  'FI-2526-EEM': fichero({ '4EEM': { 'LENGUAJE MUSICAL': rep(10, 10) } }),
  '1EV-2627-EPM': fichero({ '5EPM': { 'VIOLÍN': rep(7, 7), 'ACOMPAÑAMIENTO': rep(6, 8), 'ESTÉTICA DE LA MÚSICA': rep(9, 9),
    'ANÁLISIS': rep(10, 5), 'CORO': rep(10, 9), 'ASIGNATURA NUEVA': rep(5, 6) } })
};
D['1EV-2627-EPM'].GLOBAL['Teórica Troncal'] = D['1EV-2627-EPM'].GLOBAL['ANÁLISIS'];
D['1EV-2627-EPM'].GLOBAL['Total No Especialidad'] = fila([...rep(10, 5), ...rep(10, 9), ...rep(9, 9)]);
const T = Object.keys(D);

seccion('1. Con qué se compara');
{
  comprobar('CANDADO: con la misma evaluación del año anterior, no con la última',
    trimestreAnterior(T, '1EV-2627-EEM') === '1EV-2526-EEM', trimestreAnterior(T, '1EV-2627-EEM'));
  comprobar('y nunca con la otra etapa', trimestreAnterior(T, '1EV-2627-EPM') === null);
  const { filas } = cambiosEntreCursos({ ahora: D['1EV-2627-EEM'], antes: D['1EV-2526-EEM'] });
  comprobar('CANDADO: va delante lo que afecta a más gente, no el porcentaje más llamativo',
    filas[0].asignatura === 'LENGUAJE MUSICAL' && filas[0].nivel === '4EEM' && filas[1].asignatura === 'VIOLÍN',
    filas.map((f) => f.asignatura + f.nivel + ' ' + f.difSuspensos.toFixed(1)).join(' · '));
  comprobar('CANDADO: 21 suspensos de 57, con el 5,5 % del año pasado, son 18 de más',
    Math.round(filas[0].suspensosDeMas) === 18, String(filas[0].suspensosDeMas));
  comprobar('y empeorar es positivo', filas[0].difSuspensos > 0 && filas[0].difNota < 0);
}

seccion('2. Sumar filas');
{
  const s = sumarCifras([fila([10, 10]), fila(rep(8, 5))].map((f) => ({ ...f.stats, distribucion: f.distribucion })));
  comprobar('CANDADO: la media pesa por notas', casi(s.notaMedia, 6), String(s.notaMedia));
  comprobar('la desviación sale del reparto, no de promediar', casi(s.desviacion, 2) && s.moda === 5, s.desviacion + ' / ' + s.moda);
  comprobar('y sin nada que sumar, null', sumarCifras([]) === null);
  const c = calificaciones({ 1: 1, 4: 1, 5: 2, 6: 0, 7: 3, 8: 1, 9: 1, 10: 1 });
  comprobar('las cinco calificaciones suman todas las notas', c.map((x) => x.n).join() === '2,2,0,4,2' && casi(c.reduce((a, x) => a + x.pct, 0), 100));
}

seccion('3. El claustro');
{
  const agrupaciones = { 'análisis': ['referencia', 'teoricatroncal'], coro: ['noespecialidad'], 'estética de la música': ['optativas'] };
  const r = resumenDeEtapa({ datosCompletos: D, trimestres: T, trimestre: '1EV-2627-EPM', agrupaciones });
  const no = r.tipos.find((x) => x.clave === 'noEspecialidad');
  comprobar('CANDADO: «No especialidades» va sin troncal ni optativas, y lo dice',
    no.depurada && no.ahora.registros === 10 && casi(no.ahora.notaMedia, 9), JSON.stringify(no.ahora));
  const sin = resumenDeEtapa({ datosCompletos: D, trimestres: T, trimestre: '1EV-2627-EPM' }).tipos.find((x) => x.clave === 'noEspecialidad');
  comprobar('CANDADO: y si no se puede depurar, no presume de ello', !sin.depurada && sin.ahora.registros === 29);
  const e = resumenDeEtapa({ datosCompletos: D, trimestres: T, trimestre: '1EV-2627-EEM' });
  comprobar('elemental no lleva troncal', !e.tipos.some((x) => x.clave === 'troncal'));
  comprobar('y trae el año pasado curso a curso', e.cursoAntes === '2526' && e.niveles[1].antes.registros === 81);
  comprobar('CANDADO: no lleva asignaturas sueltas: se proyecta delante de todos', !/VIOL|LENGUAJE/.test(JSON.stringify(e)));
}

seccion('4. Los departamentos');
{
  const todas = DEPARTAMENTOS.flatMap((d) => d.asignaturas);
  comprobar('ninguna asignatura está en dos', new Set(todas).size === todas.length);
  comprobar('CANDADO: se reconocen como las escribe GEODE',
    departamentoDe('VIOLÍN') === 'cuerda' && departamentoDe('ORQUESTA/BANDA/CONJUNTO') === 'agrupaciones' && departamentoDe('MÚSICA DE CÁMARA') === 'agrupaciones');
  comprobar('CANDADO: Tabalet, en Madera', departamentoDe('TABALET') === 'madera');
  comprobar('CANDADO: las optativas unipersonales no son de ningún informe', SIN_INFORME.every((a) => departamentoDe(a) === null));
  const sueltas = asignaturasSinDepartamento(D, T);
  comprobar('CANDADO: una asignatura nueva se enseña como suelta, y una excluida adrede no',
    sueltas.join() === 'ASIGNATURA NUEVA', sueltas.join());

  const inf = (clave) => informeDeDepartamento({ clave, datosCompletos: D, trimestresDelMomento: ['1EV-2627-EEM', '1EV-2627-EPM'],
    trimestresDisponibles: T, umbrales: UMBRALES });
  const c = inf('cuerda');
  comprobar('las dos etapas en el mismo informe', c.etapas.map((x) => x.etapa).join() === 'EEM,EPM');
  comprobar('CANDADO: solo lo suyo', c.etapas.every((x) => x.asignaturas.every((a) => departamentoDe(a.asignatura) === 'cuerda')));
  comprobar('con su total y el del centro', c.etapas[0].total.ahora.registros === 19 && c.etapas[0].total.centro.registros === 96);
  comprobar('CANDADO: la nota de una sola persona queda reservada',
    esReservado(c.etapas[0].asignaturas.find((a) => a.asignatura === 'ARPA').celdas[0]) && !esReservado(c.etapas[0].asignaturas[1].celdas[0]));
  comprobar('CANDADO: y no sale en «qué conviene mirar»',
    c.mirar.length === 1 && c.mirar[0].asignatura === 'VIOLÍN' && c.mirar[0].nivel === '4EEM' && c.mirar[0].nSuspensos === 4, JSON.stringify(c.mirar));
  comprobar('Tecla avisa de que Acompañamiento reúne varios', inf('tecla').compartidas.join() === 'ACOMPAÑAMIENTO');
  comprobar('y un departamento sin notas no tiene informe', inf('metal') === null);
}

terminar('el claustro y los siete departamentos.');
