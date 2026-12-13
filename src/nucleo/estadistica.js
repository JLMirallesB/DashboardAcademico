/* Núcleo — estadística: clasificación por umbrales y análisis de tendencia
 *
 * Sin React. `calcularTendencia` es matemática pura y se movió VERBATIM desde
 * `useStatisticalCalculations`: es el trozo más delicado del proyecto —
 * regresión lineal y cuadrática, puntos de inflexión y doce patrones— y
 * reescribirlo «de paso» habría sido cambiar resultados sin querer.
 *
 * Lo único que se separó es el ROTULO de cada patrón. Antes el mapa de
 * tendencias mezclaba la clasificación con `t(...)` y con clases de Tailwind,
 * así que no se podía usar fuera del navegador ni probar en node. Aquí queda
 * el dato —tipo, icono, color y prioridad de orden— y la traducción se pone
 * arriba, en la capa que pinta.
 */

/* ------------------------------------------------------------------ */
/* Clasificación por umbrales                                          */

/** DIFÍCIL / FÁCIL / null, según los umbrales configurables.
 *  Ojo al orden: difícil gana a fácil. Una asignatura con muchos suspensos y
 *  a la vez media alta se marca como difícil, que es lo que interesa mirar. */
export const calcularResultado = (stats, umbrales) => {
  if (!stats || !umbrales) return null;

  const esDificil = stats.suspendidos >= umbrales.suspensosAlerta ||
                    stats.notaMedia < umbrales.mediaCritica;
  const esFacil = stats.aprobados >= umbrales.aprobadosMinimo ||
                  stats.notaMedia >= umbrales.mediaFacil;

  if (esDificil) return 'DIFÍCIL';
  if (esFacil) return 'FÁCIL';
  return null;
};

/** La etapa a la que pertenece un nivel. `GLOBAL` no es de ninguna. */
/* Sin distinguir mayúsculas desde el 23/08/2026. Había DOS criterios: este y
   una copia dentro del generador de PDF que sí las ignoraba, así que un nivel
   escrito «1eem» —el analizador se rellena a mano— quedaba fuera de la etapa
   en la pantalla y dentro en el informe. Se unifica en el del núcleo, que es
   el que usan los KPIs, la dificultad y las alertas, y se le añade lo único
   que la otra sabía de más. */
export const detectarEtapa = (nivel) => {
  if (!nivel || nivel === 'GLOBAL') return null;
  const n = String(nivel).toUpperCase();
  if (n.includes('EEM')) return 'EEM';
  if (n.includes('EPM')) return 'EPM';
  return null;
};

/* ------------------------------------------------------------------ */
/* Tendencia                                                           */

/** Clasifica una serie de valores en uno de doce patrones.
 *  Devuelve { tipo, icono, pendiente, curvatura, confianza, r2, puntosInflexion }. */
export const calcularTendencia = (valores) => {
  if (!valores || valores.length < 2) {
    return {
      tipo: 'insuficiente',
      icono: '📊',
      pendiente: 0,
      curvatura: 0,
      confianza: 'baja',
      r2: 0
    };
  }

  // Filtrar valores nulos/undefined
  const valoresValidos = valores.filter(v => v !== null && v !== undefined && !isNaN(v));
  if (valoresValidos.length < 2) {
    return {
      tipo: 'insuficiente',
      icono: '📊',
      pendiente: 0,
      curvatura: 0,
      confianza: 'baja',
      r2: 0
    };
  }

  const n = valoresValidos.length;

  // ========== REGRESIÓN LINEAL ==========
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
  valoresValidos.forEach((y, x) => {
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumX2 += x * x;
    sumY2 += y * y;
  });

  const denominador = (n * sumX2 - sumX * sumX);
  const pendiente = denominador !== 0 ? (n * sumXY - sumX * sumY) / denominador : 0;
  const intercepto = n !== 0 ? (sumY - pendiente * sumX) / n : 0;

  // Calcular R² para regresión lineal
  const mediaY = sumY / n;
  let ssTotal = 0, ssResidual = 0;
  valoresValidos.forEach((y, x) => {
    const yPred = pendiente * x + intercepto;
    ssTotal += (y - mediaY) ** 2;
    ssResidual += (y - yPred) ** 2;
  });
  const r2Lineal = ssTotal > 0 ? 1 - (ssResidual / ssTotal) : 0;

  // ========== REGRESIÓN CUADRÁTICA (solo si tenemos suficientes datos) ==========
  let curvatura = 0;
  let r2Cuadratica = 0;

  if (n >= 3) {
    // Resolver sistema de ecuaciones para regresión cuadrática: y = ax² + bx + c
    let sumX3 = 0, sumX4 = 0, sumX2Y = 0;
    valoresValidos.forEach((y, x) => {
      sumX3 += x ** 3;
      sumX4 += x ** 4;
      sumX2Y += (x ** 2) * y;
    });

    // Matriz de coeficientes y resolución
    const denom = (sumX4 * (sumX2 * n - sumX * sumX) - sumX3 * (sumX3 * n - sumX * sumX2) + sumX2 * (sumX3 * sumX - sumX2 * sumX2));

    if (Math.abs(denom) > 1e-10) {
      curvatura = (
        (sumX2Y * (sumX2 * n - sumX * sumX) - sumXY * (sumX3 * n - sumX * sumX2) + sumY * (sumX3 * sumX - sumX2 * sumX2))
      ) / denom;

      // Calcular R² para regresión cuadrática
      const b = ((sumX2 * sumX2Y - sumX4 * sumXY) + (sumX3 * sumY * sumX - sumX2 * sumY * sumX2)) / denom;
      const c = (sumY - b * sumX - curvatura * sumX2) / n;

      let ssResidualCuad = 0;
      valoresValidos.forEach((y, x) => {
        const yPred = curvatura * x * x + b * x + c;
        ssResidualCuad += (y - yPred) ** 2;
      });
      r2Cuadratica = ssTotal > 0 ? 1 - (ssResidualCuad / ssTotal) : 0;
    }
  }

  // ========== DETECCIÓN DE PUNTOS DE INFLEXIÓN ==========
  let puntosInflexion = 0;
  let esRecuperacion = false;
  let esPico = false;

  if (n >= 4) {
    const diferencias = [];
    for (let i = 1; i < valoresValidos.length; i++) {
      diferencias.push(valoresValidos[i] - valoresValidos[i - 1]);
    }

    // Contar cambios de signo en las diferencias
    for (let i = 1; i < diferencias.length; i++) {
      if (diferencias[i - 1] * diferencias[i] < 0) {
        puntosInflexion++;
      }
    }

    // Detectar forma de U (recuperación): primero baja, luego sube
    if (puntosInflexion === 1) {
      const mitad = Math.floor(diferencias.length / 2);
      const primerosDiferencias = diferencias.slice(0, mitad);
      const segundosDiferencias = diferencias.slice(mitad);

      const mediaPrimeros = primerosDiferencias.length > 0
        ? primerosDiferencias.reduce((a, b) => a + b, 0) / primerosDiferencias.length
        : 0;
      const mediaSegundos = segundosDiferencias.length > 0
        ? segundosDiferencias.reduce((a, b) => a + b, 0) / segundosDiferencias.length
        : 0;

      if (mediaPrimeros < -0.1 && mediaSegundos > 0.1) {
        esRecuperacion = true;
      } else if (mediaPrimeros > 0.1 && mediaSegundos < -0.1) {
        esPico = true;
      }
    }
  }

  // ========== ANÁLISIS DE OSCILACIONES ==========
  let varianzaDiferencias = 0;
  if (n >= 3) {
    const diferencias = [];
    for (let i = 1; i < valoresValidos.length; i++) {
      diferencias.push(valoresValidos[i] - valoresValidos[i - 1]);
    }

    const mediaDif = diferencias.length > 0
      ? diferencias.reduce((a, b) => a + b, 0) / diferencias.length
      : 0;
    varianzaDiferencias = diferencias.length > 0
      ? diferencias.reduce((sum, d) => sum + (d - mediaDif) ** 2, 0) / diferencias.length
      : 0;
  }

  // ========== CLASIFICACIÓN EN CATEGORÍAS ==========
  const confianza = n >= 4 ? 'alta' : 'baja';
  const umbralEstable = 0.1;
  const umbralCurvatura = 0.05;
  const umbralOscilacion = 0.5;

  let tipo, icono;

  // Prioridad 1: Patrones insuficientes o irregulares
  if (r2Lineal < 0.3 && n >= 3 && varianzaDiferencias > umbralOscilacion) {
    if (puntosInflexion >= 2) {
      tipo = 'oscilante';
      icono = '〰️';
    } else {
      tipo = 'irregular';
      icono = '❓';
    }
  }
  // Prioridad 2: Patrones U/∩ (muy relevantes pedagógicamente)
  else if (esRecuperacion) {
    tipo = 'valle';
    icono = '↗️';
  }
  else if (esPico) {
    tipo = 'pico';
    icono = '⚠️';
  }
  // Prioridad 3: Patrones con curvatura significativa
  else if (n >= 3 && Math.abs(curvatura) > umbralCurvatura && r2Cuadratica > r2Lineal + 0.1) {
    if (pendiente > umbralEstable && curvatura > 0) {
      tipo = 'creciente_acelerado';
      icono = '🚀';
    } else if (pendiente > umbralEstable && curvatura < 0) {
      tipo = 'creciente_desacelerado';
      icono = '📈';
    } else if (pendiente < -umbralEstable && curvatura < 0) {
      tipo = 'decreciente_acelerado';
      icono = '📉';
    } else if (pendiente < -umbralEstable && curvatura > 0) {
      tipo = 'decreciente_desacelerado';
      icono = '⬇️';
    } else {
      // Curvatura sin tendencia clara
      tipo = 'estable';
      icono = '➖';
    }
  }
  // Prioridad 4: Patrones lineales simples
  else {
    if (Math.abs(pendiente) < umbralEstable) {
      tipo = 'estable';
      icono = '➖';
    } else if (pendiente > 0) {
      tipo = 'creciente_sostenido';
      icono = '↗️';
    } else {
      tipo = 'decreciente_sostenido';
      icono = '↘️';
    }
  }

  return {
    tipo,
    icono,
    pendiente,
    curvatura,
    confianza,
    r2: Math.max(r2Lineal, r2Cuadratica),
    puntosInflexion
  };
};

/* Lo que cada patrón significa para quien pinta: icono, color y en qué orden
   sale en un listado. Las etiquetas y descripciones NO están aquí — son
   traducibles y se resuelven arriba con `t('trend' + …)`. */
export const TENDENCIAS = {
  insuficiente:             { icono: '📊', color: 'bg-gray-100 text-gray-700',       prioridad: 0 },
  estable:                  { icono: '➖', color: 'bg-blue-100 text-blue-700',       prioridad: 5 },
  creciente_sostenido:      { icono: '↗️', color: 'bg-green-100 text-green-700',     prioridad: 8 },
  decreciente_sostenido:    { icono: '↘️', color: 'bg-red-100 text-red-700',         prioridad: 2 },
  creciente_acelerado:      { icono: '🚀', color: 'bg-emerald-100 text-emerald-700', prioridad: 10 },
  creciente_desacelerado:   { icono: '📈', color: 'bg-green-100 text-green-600',     prioridad: 7 },
  decreciente_acelerado:    { icono: '📉', color: 'bg-rose-100 text-rose-700',       prioridad: 1 },
  decreciente_desacelerado: { icono: '⬇️', color: 'bg-orange-100 text-orange-700',   prioridad: 3 },
  valle:                    { icono: '↗️', color: 'bg-teal-100 text-teal-700',       prioridad: 9 },
  pico:                     { icono: '⚠️', color: 'bg-amber-100 text-amber-700',     prioridad: 4 },
  oscilante:                { icono: '〰️', color: 'bg-purple-100 text-purple-700',   prioridad: 6 },
  irregular:                { icono: '❓', color: 'bg-gray-100 text-gray-600',       prioridad: 0 }
};

/** La clave de traducción de un patrón: 'valle' → 'trendValle'. Se deriva en
 *  vez de escribirse a mano para que añadir un patrón no obligue a tocar dos
 *  listas y dejarse una a medias. */
export const claveDeTendencia = (tipo) =>
  'trend' + String(tipo || 'insuficiente').split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');

/* ------------------------------------------------------------------ */
/* Las tendencias, cuando más es peor                                   */

/* El mapa de arriba se pensó para la NOTA, donde subir es bueno. El % de
   suspensos usaba los mismos colores y la misma escala, y salían dos errores
   (13/12/2026): que los suspensos crecieran se pintaba en VERDE, y un cambio
   de un punto porcentual contaba como un punto entero de nota. Lenguaje
   Musical con 22, 8, 21 y 37 % de suspensos salía como «valle», en tono de
   recuperación, cuando el último curso era el peor. */
const ESPEJO = {
  creciente_sostenido: 'decreciente_sostenido', decreciente_sostenido: 'creciente_sostenido',
  creciente_acelerado: 'decreciente_acelerado', decreciente_acelerado: 'creciente_acelerado',
  creciente_desacelerado: 'decreciente_desacelerado', decreciente_desacelerado: 'creciente_desacelerado',
  valle: 'pico', pico: 'valle'
};
/* El icono dice la dirección y no se refleja, salvo los tres que además
   opinan: el cohete y el aviso no pueden decir lo contrario que el color. */
const ICONO_SI_MAS_ES_PEOR = { valle: '⚠️', pico: '↘️', creciente_acelerado: '⬆️' };

/** Icono, color y prioridad de un patrón.
 *  @param masEsPeor  true para los suspensos */
export const aparienciaDeTendencia = (tipo, masEsPeor = false) => {
  const t = TENDENCIAS[tipo] ? tipo : 'insuficiente';
  if (!masEsPeor) return TENDENCIAS[t];
  const reflejo = TENDENCIAS[ESPEJO[t] || t];
  return { icono: ICONO_SI_MAS_ES_PEOR[t] || TENDENCIAS[t].icono, color: reflejo.color, prioridad: reflejo.prioridad };
};

/** La tendencia de una serie de porcentajes de suspensos. Los umbrales de
 *  `calcularTendencia` están en puntos de nota (0-10): se pasa a esa escala en
 *  vez de tener dos juegos de umbrales. */
export const calcularTendenciaSuspensos = (porcentajes) =>
  calcularTendencia((porcentajes || []).map((v) => (typeof v === 'number' ? v / 10 : v)));

/** Con menos notas que estas en un curso, su media no entra en la tendencia:
 *  con uno o dos alumnos, la «tendencia» es quién se matriculó ese año. */
export const MINIMO_TENDENCIA = 5;

/** Los doce patrones, en las cuatro respuestas que se buscan de verdad. */
const LECTURAS = {
  sube: ['creciente_sostenido', 'creciente_acelerado', 'creciente_desacelerado'],
  baja: ['decreciente_sostenido', 'decreciente_acelerado', 'decreciente_desacelerado'],
  estable: ['estable'],
  cambia: ['valle', 'pico', 'oscilante', 'irregular']
};
export const LECTURAS_DE_TENDENCIA = Object.keys(LECTURAS);
export const lecturaDeTendencia = (tipo) =>
  LECTURAS_DE_TENDENCIA.find((l) => LECTURAS[l].includes(tipo)) || 'insuficiente';

/** Si un patrón es buena o mala noticia: 'bien', 'mal', 'igual', 'ojo' o
 *  `null`. Es lo que colorea el informe, que lo decidía buscando «creciente»
 *  dentro del nombre: «de-creciente» también lo contiene, y las notas que
 *  bajaban salían en verde. */
export const sentidoDeTendencia = (tipo, masEsPeor = false) => {
  const lectura = lecturaDeTendencia(tipo);
  if (lectura === 'sube') return masEsPeor ? 'mal' : 'bien';
  if (lectura === 'baja') return masEsPeor ? 'bien' : 'mal';
  if (lectura === 'estable') return 'igual';
  return tipo === 'valle' || tipo === 'pico' ? 'ojo' : null;
};
