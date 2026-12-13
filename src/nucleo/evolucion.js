/* Núcleo — la evolución entre trimestres
 *
 * Sin React. Había dos cálculos casi iguales y en sitios muy distintos: uno
 * dentro del render de la vista «Evolución» y otro en un `useMemo` que prepara
 * la gráfica del PDF. Los dos construían el eje temporal, y los dos lo
 * construían mal, cada uno a su manera.
 *
 * ---------------------------------------------------------------------------
 * QUÉ PASABA, PORQUE NO ES OBVIO
 *
 * Un trimestre aquí no es «1EV»: es «1EV-EEM» o «1EV-EPM». La etapa forma
 * parte de la clave porque cada fichero trae una sola. Pero **la etapa no es
 * una posición en el tiempo**: la primera evaluación de elemental y la primera
 * de profesional son el mismo momento del curso.
 *
 * En la pantalla, con las dos etapas cargadas y en modo TODOS, el eje pasaba a
 * ser la lista completa de claves: `1EV-EEM, 1EV-EPM, 2EV-EEM, 2EV-EPM`. Entre
 * la primera y la segunda evaluación de elemental se colaba la primera de
 * profesional, y la línea zigzagueaba. Se leía como «en la segunda baja y
 * luego sube» cuando las dos etapas subían.
 *
 * En el PDF era peor: colapsaba la etiqueta a la evaluación pero NO fusionaba
 * los puntos, así que el eje salía literalmente `1EV, 1EV, 2EV, 2EV` y las
 * líneas de una etapa cruzaban por encima de los puntos de la otra.
 *
 * ---------------------------------------------------------------------------
 * LA REGLA
 *
 * **El eje es la evaluación. La etapa es una dimensión de la serie, no una
 * posición del eje.** Cada serie —una selección, o un nivel— sabe de qué etapa
 * es, y en cada evaluación busca el fichero de SU etapa.
 *
 * Y `connectNulls` fuera. Un hueco es un hueco: si una asignatura existe en la
 * primera evaluación y en la tercera pero no en la segunda, la recta que las
 * unía dibujaba en la segunda un valor que nadie había calculado, y se leía
 * como dato.
 */

import { parseTrimestre, momentosDe, esDelMomento,
         compararTrimestres, ordenDeEvaluacion, esSoloRecuperacion } from './texto.js';
import { detectarEtapa } from './estadistica.js';

/** El fichero cargado que corresponde a un MOMENTO —curso + evaluación— y una
 *  etapa. Si los trimestres vinieran sin etapa, se casa por el momento a
 *  secas, que es todo lo que hay. */
export const trimestreDe = (trimestres, momento, etapa) => {
  const conEtapa = (trimestres || []).find((t) => {
    if (!esDelMomento(t, momento)) return false;
    const p = parseTrimestre(t);
    return !etapa || (p && p.etapa === etapa);
  });
  if (conEtapa) return conEtapa;
  return (trimestres || []).find((t) => esDelMomento(t, momento)) || null;
};

/** De qué etapa es una serie. Puede decirlo ella misma (`etapa`, ver
 *  `seriesDeSelecciones`) o llevarlo en el nivel («3EPM»); `GLOBAL` a secas no,
 *  y entonces es la etapa que se está mirando. Sin esto se pedía el fichero
 *  «de cualquier etapa» y salía el primero cargado: en modo EPM, la línea
 *  GLOBAL pintaba la media de elemental. */
const etapaDeSerie = (sel, modoEtapa) =>
  sel.etapa || detectarEtapa(sel.nivel) || (modoEtapa && modoEtapa !== 'TODOS' ? modoEtapa : null);

/** El fichero de una serie en un momento, SIN el respaldo de `trimestreDe`: si
 *  su etapa no tiene esa evaluación —la FI es de elemental, la OR de
 *  profesional— no hay dato, y poner el de la otra sería pintar a otra gente.
 *  Solo vale el de otra clave si el fichero no dice de qué etapa es. */
const trimestreDeSerie = (trimestres, momento, etapa) => {
  const t = trimestreDe(trimestres, momento, etapa);
  const suya = t && (parseTrimestre(t) || {}).etapa;
  return etapa && suya && suya !== etapa ? null : t;
};

/** Los ficheros de la etapa que se mira. */
const deLaEtapa = (trimestresDisponibles, modoEtapa) =>
  (trimestresDisponibles || []).filter((t) => {
    if (modoEtapa === 'TODOS' || !modoEtapa) return true;
    const p = parseTrimestre(t);
    /* Ojo con la tolerancia: `!p` estaba aquí para los trimestres sin etapa
       del formato antiguo, y con una clave que el parser no entendiera dejaría
       pasar TODO, incluidos los ficheros de la otra etapa y de otro curso. Por
       eso ahora se exige que el parseo funcione y que la etapa falte de
       verdad, en vez de dar por buena la ausencia de respuesta. */
    return !p ? false : (p.etapa === null || p.etapa === modoEtapa);
  });

/** Los momentos que se pueden poner en fila, y los que no.
 *
 *  La extraordinaria se aparta, con el mismo criterio que en las alertas: solo
 *  trae lo suspendido, así que su media —2,23 con datos reales, entre un 7,40
 *  y un 7,42— hundía la línea de profesional en un punto que no es del centro.
 *  Si es lo único cargado se deja: ahí no se compara con nada.
 *
 *  @returns { momentos, omitidos } */
export const momentosEnFila = (trimestresDisponibles, modoEtapa) => {
  const todos = momentosDe(deLaEtapa(trimestresDisponibles, modoEtapa));
  const enFila = todos.filter((m) => !esSoloRecuperacion(m.base));
  return enFila.length
    ? { momentos: enFila, omitidos: todos.filter((m) => esSoloRecuperacion(m.base)) }
    : { momentos: todos, omitidos: [] };
};

const ejeDe = (trimestresDisponibles, modoEtapa) =>
  momentosEnFila(trimestresDisponibles, modoEtapa).momentos;

/* Lo que se puede poner en el eje vertical. La nota es lo de siempre; los
   suspensos, desde el 13/12/2026. */
const valorDe = (d, medida) =>
  (d && d.stats && typeof d.stats[medida] === 'number' ? d.stats[medida] : null);
const registrosDe = (d) => (d && d.stats && d.stats.registros) || 0;

/** La evolución de las selecciones que el usuario ha ido añadiendo (cada una
 *  es un par nivel + asignatura).
 *
 * @param opciones { trimestresDisponibles, datosCompletos, selecciones, modoEtapa,
 *                   medida }  — 'notaMedia' (por defecto) o 'suspendidos'
 * @returns { puntos, hayDatos, huecos }
 *          · `puntos`  una entrada por EVALUACIÓN, con `<medida>_<i>` por
 *            selección y `registros_<i>`, de cuántas notas sale
 *          · `huecos`  cuántas parejas (selección, evaluación) no tienen dato
 */
export const serieEvolucionSelecciones = ({
  trimestresDisponibles = [],
  datosCompletos = {},
  selecciones = [],
  modoEtapa,
  medida = 'notaMedia'
}) => {
  const momentos = ejeDe(trimestresDisponibles, modoEtapa);
  let huecos = 0;

  const puntos = momentos.map((m) => {
    const punto = { trimestre: m.clave, momento: m };
    selecciones.forEach((sel, idx) => {
      /* Cada selección busca el fichero de SU etapa. Es lo que permite que
         una línea de 1EEM y otra de 1EPM compartan el mismo eje sin pisarse. */
      const trim = trimestreDeSerie(trimestresDisponibles, m, etapaDeSerie(sel, modoEtapa));
      const d = trim && datosCompletos[trim] &&
                datosCompletos[trim][sel.nivel] &&
                datosCompletos[trim][sel.nivel][sel.asignatura];
      const v = valorDe(d, medida);
      if (v === null) huecos++;
      punto[`${medida}_${idx}`] = v;
      punto[`registros_${idx}`] = registrosDe(d);
      punto[`label_${idx}`] = `${sel.nivel}-${sel.asignatura}`;
    });
    return punto;
  });

  const hayDatos = puntos.some((p) =>
    selecciones.some((_, idx) => p[`${medida}_${idx}`] !== null));

  return { puntos, hayDatos, huecos, momentos };
};

/** La evolución de la nota media de cada nivel, para la gráfica del informe.
 *
 * @param opciones { trimestresDisponibles, datosCompletos, modoEtapa }
 * @returns { datos, niveles } — o `null` si no hay al menos dos evaluaciones.
 */
export const serieEvolucionNiveles = ({
  trimestresDisponibles = [],
  datosCompletos = {},
  modoEtapa
}) => {
  const momentos = ejeDe(trimestresDisponibles, modoEtapa);
  /* Dos FICHEROS no son dos momentos: el 1EV de elemental y el de profesional
     son el mismo momento visto en dos sitios. Antes se miraba
     `trimestresDisponibles.length < 2` y con una sola evaluación de las dos
     etapas ya se dibujaba una «evolución». */
  if (momentos.length < 2) return null;

  const nivelesSet = new Set();
  (trimestresDisponibles || []).forEach((trim) => {
    Object.keys(datosCompletos[trim] || {}).forEach((nivel) => {
      if (nivel === 'GLOBAL') return;
      /* El informe no filtraba por etapa: uno de solo profesional imprimía
         igualmente las líneas de elemental. */
      if (modoEtapa && modoEtapa !== 'TODOS' && detectarEtapa(nivel) !== modoEtapa) return;
      nivelesSet.add(nivel);
    });
  });

  /* Primero por etapa y luego por número. Ordenar solo por el número dejaba
     1EEM y 1EPM intercalados de forma arbitraria en la leyenda. */
  const niveles = Array.from(nivelesSet).sort((a, b) => {
    const ea = detectarEtapa(a) || '';
    const eb = detectarEtapa(b) || '';
    if (ea !== eb) return ea === 'EEM' ? -1 : 1;
    const na = parseInt((a.match(/\d+/) || ['0'])[0], 10);
    const nb = parseInt((b.match(/\d+/) || ['0'])[0], 10);
    return na - nb;
  });

  const datos = momentos.map((m) => {
    const punto = { trimestre: m.clave, momento: m };
    niveles.forEach((nivel) => {
      const trim = trimestreDe(trimestresDisponibles, m, detectarEtapa(nivel));
      const total = trim && datosCompletos[trim] &&
                    datosCompletos[trim][nivel] &&
                    datosCompletos[trim][nivel]['Total'];
      if (total && total.stats && typeof total.stats.notaMedia === 'number') {
        punto[nivel] = total.stats.notaMedia;
      }
    });
    return punto;
  });

  return { datos, niveles, momentos };
};

/* ------------------------------------------------------------------ */
/* CURSO CONTRA CURSO                                                   */

/* La pregunta de un equipo directivo no es «cómo va el curso», es **«vamos
 * mejor que el año pasado»**. Con los momentos en fila —25/26·1EV, 25/26·2EV,
 * 26/27·1EV…— eso se ve, pero mal: los dos años van uno detrás de otro y hay
 * que comparar a ojo puntos separados por media gráfica.
 *
 * Aquí el eje pasa a ser la EVALUACIÓN —1EV, 2EV, 3EV— y cada curso académico
 * es una línea. Es la gráfica interanual de toda la vida: dos líneas
 * paralelas, y la distancia entre ellas es la respuesta.
 *
 * Una advertencia que conviene tener escrita: **dos cursos no son la misma
 * gente**. El 1EEM de este año no son los de el año pasado un año mayores; son
 * otros. Esto compara el estado del centro en el mismo punto del calendario,
 * que es una pregunta legítima y NO es seguir a una cohorte.
 */

/** Una línea por curso académico, con la evaluación en el eje.
 *
 * @param opciones { trimestresDisponibles, datosCompletos, selecciones, modoEtapa, medida }
 * @returns { puntos, series, hayDatos }
 *          · `series` [{ clave, curso, seleccion, idx }] — una por pareja
 *            (selección, curso académico), que es lo que hay que pintar.
 */
export const serieEntreCursos = ({
  trimestresDisponibles = [],
  datosCompletos = {},
  selecciones = [],
  modoEtapa,
  medida = 'notaMedia'
}) => {
  const relevantes = deLaEtapa(trimestresDisponibles, modoEtapa);
  const momentos = ejeDe(trimestresDisponibles, modoEtapa);
  /* Los cursos, en orden, y las evaluaciones distintas: el eje. */
  const cursos = [];
  momentos.forEach((m) => { if (cursos.indexOf(m.curso) < 0) cursos.push(m.curso); });
  const evaluaciones = [];
  momentos.forEach((m) => { if (evaluaciones.indexOf(m.base) < 0) evaluaciones.push(m.base); });
  evaluaciones.sort((a, b) => ordenDeEvaluacion(a) - ordenDeEvaluacion(b));

  const series = [];
  selecciones.forEach((sel, idx) => {
    cursos.forEach((curso) => {
      series.push({ clave: `s${idx}_${curso || 'sin'}`, curso, seleccion: sel, idx });
    });
  });

  const puntos = evaluaciones.map((ev) => {
    const punto = { evaluacion: ev };
    series.forEach((s) => {
      const trim = trimestreDeSerie(relevantes, { base: ev, curso: s.curso },
                                    etapaDeSerie(s.seleccion, modoEtapa));
      const d = trim && datosCompletos[trim] &&
                datosCompletos[trim][s.seleccion.nivel] &&
                datosCompletos[trim][s.seleccion.nivel][s.seleccion.asignatura];
      punto[s.clave] = valorDe(d, medida);
      punto[`registros_${s.clave}`] = registrosDe(d);
    });
    return punto;
  });

  const hayDatos = puntos.some((p) => series.some((s) => p[s.clave] !== null));
  return { puntos, series, evaluaciones, cursos, hayDatos };
};

export { compararTrimestres, momentosDe };
