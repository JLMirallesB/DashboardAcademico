/* Núcleo — los departamentos, y el informe de cada uno
 *
 * Sin React. Las familias del analizador (cuerda, madera, metal, tecla) no son
 * los departamentos: tres de los siete no tienen familia, y las de profesional
 * mezclan en «NoEspecialidad» cosas de cuatro. Así que el reparto se escribe
 * aquí, a mano.
 *
 * Es el del CPM Mestre Tárrega, confirmado por jefatura de estudios el
 * 13/12/2026. Otro centro cambia esta tabla y nada más.
 */

import { sinAcentos, esAgregado, parseTrimestre } from './texto.js';
import { MINIMO_TENDENCIA } from './estadistica.js';
import { cifrasDe, sumarCifras, nivelesDe, trimestreAnterior, cambiosEntreCursos } from './resumen-informe.js';

export const DEPARTAMENTOS = [
  { clave: 'tecla', asignaturas: ['Piano', 'Clave', 'Acordeón', 'Órgano', 'Piano Complementario', 'Acompañamiento'] },
  { clave: 'cuerda', asignaturas: ['Violín', 'Viola', 'Viola de Gamba', 'Violoncello', 'Violonchelo', 'Contrabajo', 'Guitarra',
    'Arpa', 'Guitarra Eléctrica', 'Bajo Eléctrico', 'Instrumentos de Púa'] },
  /* Tabalet va aquí porque lo imparte el profesorado de dulzaina. */
  { clave: 'madera', asignaturas: ['Flauta', 'Flauta Travesera', 'Flauta de Pico', 'Oboe', 'Clarinete', 'Fagot', 'Saxofón', 'Dulzaina', 'Tabalet'] },
  { clave: 'metal', asignaturas: ['Trompeta', 'Trompa', 'Trombón', 'Tuba', 'Percusión'] },
  { clave: 'voz', asignaturas: ['Lenguaje Musical', 'Coro', 'Canto', 'Idioma Aplicado al Canto', 'Complemento Coral'] },
  { clave: 'composicion', asignaturas: ['Armonía', 'Análisis', 'Historia de la Música', 'Fundamentos de Composición'] },
  { clave: 'agrupaciones', asignaturas: ['Orquesta/Banda/Conjunto', 'Música de Cámara', 'Conjunto'] }
];

/** Fuera de los informes por decisión del centro: son unipersonales, y un
 *  informe de la asignatura sería un informe de quien la da. */
export const SIN_INFORME = ['Fundamentos de Informática Musical y Edición de Partituras', 'Estética de la Música',
  'Improvisación y Jazz', 'Cultura Audiovisual', 'Creatividad y Música', 'Introducción a la Pedagogía Musical',
  'Educación y Formación Corporal para Músicos', 'Complemento Pianístico / Clavecinístico'];

/** Las que hoy reúnen grupos de varios departamentos y el fichero no separa. */
export const COMPARTIDAS = ['Acompañamiento', 'Conjunto'];

const llano = (s) => sinAcentos(s).replace(/[^a-z0-9]+/g, ' ').trim();
const INDICE = new Map(DEPARTAMENTOS.flatMap((d) => d.asignaturas.map((a) => [llano(a), d.clave])));
const FUERA = new Set(SIN_INFORME.map(llano));
const JUNTAS = new Set(COMPARTIDAS.map(llano));

export const departamentoDe = (asignatura) => INDICE.get(llano(asignatura)) || null;

/** Las asignaturas que no son de nadie: ni tienen departamento ni se han
 *  dejado fuera adrede. Hay que enseñarlas: una asignatura nueva desaparecería
 *  de los siete informes sin que nada lo dijera. */
export const asignaturasSinDepartamento = (datosCompletos, trimestres) => {
  const vistas = new Set();
  (trimestres || []).forEach((t) => Object.keys((datosCompletos[t] || {}).GLOBAL || {}).forEach((a) => {
    if (!esAgregado(a) && !departamentoDe(a) && !FUERA.has(llano(a))) vistas.add(a);
  }));
  return Array.from(vistas).sort((a, b) => a.localeCompare(b, 'es'));
};

/** El informe de un departamento en un momento del curso, con las dos etapas.
 *  `null` si en ese momento no tiene ninguna nota.
 *
 *  @param trimestresDelMomento  el fichero de cada etapa que entra en el informe */
export const informeDeDepartamento = ({
  clave, datosCompletos, trimestresDelMomento = [], trimestresDisponibles = [], umbrales, minimo = MINIMO_TENDENCIA
}) => {
  const suya = (a) => !esAgregado(a) && departamentoDe(a) === clave;

  const etapas = trimestresDelMomento.map((trimestre) => {
    const ahora = datosCompletos[trimestre];
    const nombres = Object.keys((ahora || {}).GLOBAL || {}).filter(suya).sort((a, b) => a.localeCompare(b, 'es'));
    if (!nombres.length) return null;
    const claveAntes = trimestreAnterior(trimestresDisponibles, trimestre);
    const antes = claveAntes ? datosCompletos[claveAntes] : null;
    const total = (d) => sumarCifras(Object.keys((d || {}).GLOBAL || {}).filter(suya).map((a) => cifrasDe(d.GLOBAL, a)));
    const niveles = nivelesDe(ahora).filter((n) => nombres.some((a) => cifrasDe(ahora[n], a)));

    return {
      etapa: parseTrimestre(trimestre).etapa, trimestre, niveles,
      cursoAntes: antes ? parseTrimestre(claveAntes).curso : null,
      total: { ahora: total(ahora), antes: antes ? total(antes) : null, centro: cifrasDe(ahora.GLOBAL, 'Total') },
      asignaturas: nombres.map((asignatura) => ({
        asignatura, compartida: JUNTAS.has(llano(asignatura)),
        global: cifrasDe(ahora.GLOBAL, asignatura),
        celdas: niveles.map((n) => cifrasDe(ahora[n], asignatura))
      })),
      cambios: cambiosEntreCursos({ ahora, antes, incluye: suya, minimo })
    };
  }).filter(Boolean);
  if (!etapas.length) return null;

  /* Por dónde empezar a mirar: lo que pasa los umbrales, con notas suficientes
     para que signifique algo. Primero donde más suspensos hay en número. */
  const mirar = etapas.flatMap((e) => e.asignaturas.flatMap((a) => a.celdas.map((c, i) => {
    if (!c || c.registros < minimo || !umbrales) return null;
    const suspensos = c.suspendidos !== null && c.suspendidos >= umbrales.suspensosAlerta;
    const media = c.notaMedia !== null && c.notaMedia < umbrales.mediaCritica;
    if (!suspensos && !media) return null;
    const cambio = e.cambios.filas.find((f) => f.asignatura === a.asignatura && f.nivel === e.niveles[i]);
    return { asignatura: a.asignatura, nivel: e.niveles[i], cifras: c, antes: cambio ? cambio.antes : null,
             nSuspensos: Math.round(((c.suspendidos || 0) / 100) * c.registros) };
  }).filter(Boolean))).sort((x, y) => y.nSuspensos - x.nSuspensos || x.cifras.notaMedia - y.cifras.notaMedia);

  return { clave, etapas, mirar, compartidas: Array.from(new Set(etapas.flatMap((e) =>
    e.asignaturas.filter((a) => a.compartida).map((a) => a.asignatura)))) };
};
