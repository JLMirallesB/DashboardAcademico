/* Núcleo — de las filas del CSV a la estructura que se consulta
 *
 * Sin React. Aquí se decide la CLAVE con la que vive cada fichero cargado:
 * evaluación + etapa, «1EV-EEM». La etapa no viene escrita en el CSV, se
 * deduce mirando los niveles que trae, porque cada fichero es de una sola
 * etapa por construcción del analizador.
 */

import { normalizar, claveTrimestre } from './texto.js';

/**
 * Procesa datos parseados del CSV y los estructura para el dashboard
 * Soporta tanto el formato antiguo (sin columna Tipo) como el nuevo (con columna Tipo)
 * @param {Object} parsed - Datos parseados del CSV (metadata, estadisticas, correlaciones, agrupaciones)
 * @returns {Object|null} Objeto procesado con trimestre, metadata, datos, correlaciones y agrupaciones
 */
export const procesarDatos = (parsed) => {
  const trimestreBase = parsed.metadata.Trimestre;
  if (!trimestreBase) {
    // Throw error to be caught and translated by the component
    throw new Error('ERROR_NO_TRIMESTER_METADATA');
  }

  // Estructurar datos
  const datosEstructurados = {};

  // Detectar si es nuevo formato (tiene columna Tipo)
  const tieneFormatoNuevo = parsed.estadisticas.length > 0 && parsed.estadisticas[0].Tipo !== undefined;

  parsed.estadisticas.forEach(fila => {
    // En nuevo formato, filtrar solo los tipos que nos interesan para la estructura principal
    // GLOBAL: estadísticas globales, CURSO_ASIG: asignaturas por curso
    // CURSO_TOTAL, CURSO_ESP, CURSO_NOESP: totales agregados por nivel
    if (tieneFormatoNuevo) {
      const tipo = fila.Tipo;
      // Tipos válidos del nuevo formato CSV:
      // - GLOBAL: Total general
      // - GLOBAL_ESP: Total especialidades global
      // - GLOBAL_NOESP: Total no-especialidades global
      // - GLOBAL_ASIG: Asignaturas a nivel global
      // - CURSO_TOTAL: Total por curso
      // - CURSO_ESP: Especialidades por curso
      // - CURSO_NOESP: No-especialidades por curso
      // - CURSO_ASIG: Asignaturas por curso
      const tiposValidos = [
        'GLOBAL', 'GLOBAL_ESP', 'GLOBAL_NOESP', 'GLOBAL_ASIG',
        'CURSO_TOTAL', 'CURSO_ESP', 'CURSO_NOESP', 'CURSO_ASIG'
      ];
      if (!tiposValidos.includes(tipo)) {
        return;
      }
    }

    const nivel = fila.Nivel;
    const asignatura = fila.Asignatura;

    if (!datosEstructurados[nivel]) {
      datosEstructurados[nivel] = {};
    }

    datosEstructurados[nivel][asignatura] = {
      stats: {
        registros: fila.Registros,
        notaMedia: fila.NotaMedia,
        desviacion: fila.Desviacion,
        moda: fila.Moda,
        aprobados: fila.Aprobados,
        suspendidos: fila.Suspendidos,
        modaAprobados: fila.ModaAprobados,
        modaSuspendidos: fila.ModaSuspendidos
      },
      distribucion: {
        1: fila.Dist1 || 0,
        2: fila.Dist2 || 0,
        3: fila.Dist3 || 0,
        4: fila.Dist4 || 0,
        5: fila.Dist5 || 0,
        6: fila.Dist6 || 0,
        7: fila.Dist7 || 0,
        8: fila.Dist8 || 0,
        9: fila.Dist9 || 0,
        10: fila.Dist10 || 0
      }
    };
  });

  // Detectar etapa del dataset basándose en los niveles
  let etapaDetectada = null;
  const niveles = Object.keys(datosEstructurados).filter(n => n !== 'GLOBAL');
  if (niveles.length > 0) {
    const primerNivel = niveles[0];
    if (primerNivel.includes('EEM')) {
      etapaDetectada = 'EEM';
    } else if (primerNivel.includes('EPM')) {
      etapaDetectada = 'EPM';
    }
  }

  /* La clave con la que este fichero va a vivir: evaluación + curso académico
     + etapa. El curso sale de la metadata, y hasta el 23/08/2026 no formaba
     parte de la identidad: cargar la primera evaluación de dos cursos daba la
     MISMA clave y la segunda pisaba a la primera sin decir nada. Ver la
     cabecera de `texto.js`.

     Si el CSV no trae curso —los antiguos no lo traían— la clave sale de dos
     partes y todo sigue funcionando; lo que no se sabe, no se inventa. */
  const cursoAcademico = parsed.metadata.CursoAcademico || parsed.metadata.CursoAcadémico || '';
  const trimestreCompleto = claveTrimestre(trimestreBase, cursoAcademico, etapaDetectada);

  // Procesar agrupaciones: convertir array a mapa { asignatura → [grupos] }
  const agrupacionesMapa = {};
  if (parsed.agrupaciones && parsed.agrupaciones.length > 0) {
    parsed.agrupaciones.forEach(({ Asignatura, Grupos }) => {
      if (Asignatura && Grupos) {
        const asigNorm = normalizar(Asignatura);
        // Dividir grupos por ; y normalizar cada uno
        const gruposArray = Grupos.split(';')
          .map(g => normalizar(g))
          .filter(g => g); // Eliminar vacíos
        agrupacionesMapa[asigNorm] = gruposArray;
      }
    });
  }

  /* Quien no ha podido ser evaluado no tiene nota que contar, pero está
     matriculado: «Alumnos por curso» sale de los registros de especialidad y sin
     esto diría que hay menos gente. */
  (parsed.sinEvaluar || []).filter((f) => f.Especialidad === 'S').forEach((f) => {
    const s = (((datosEstructurados[f.Nivel] || {})['Total Especialidad']) || {}).stats;
    if (s) s.matriculas = (s.matriculas ?? s.registros) + f.Notas;
  });

  return {
    trimestre: trimestreCompleto,
    trimestreBase,
    etapa: etapaDetectada,
    cursoAcademico: cursoAcademico,
    /* La cohorte y lo no evaluado viajan con la metadata y no en un mapa propio: así se guarda, se
       exporta, se importa y se borra con su fichero sin tocar cuatro sitios. */
    metadata: { ...parsed.metadata,
      ...(parsed.cohorte && parsed.cohorte.length ? { cohorte: parsed.cohorte } : {}),
      ...(parsed.sinEvaluar && parsed.sinEvaluar.length ? { sinEvaluar: parsed.sinEvaluar } : {}) },
    datos: datosEstructurados,
    correlaciones: parsed.correlaciones,
    agrupaciones: agrupacionesMapa
  };
};
