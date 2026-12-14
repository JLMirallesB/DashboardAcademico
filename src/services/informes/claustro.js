/* El informe para el claustro: se proyecta, y se lee desde la última fila
 *
 * Sigue el guion de las presentaciones que jefatura hacía a mano en Keynote con
 * capturas del Dashboard: indicadores y alumnado, distribución y calificaciones,
 * tipos de asignatura y correlaciones; más una de comparación con el año
 * pasado. Al hacerlo solo no se pueden pegar las cifras de una etapa en la otra,
 * que es lo que pasó en la de la 2.ª evaluación del 25-26.
 */

import { crearLienzo, TINTA, COLORES_LINEA, cursoConBarra, fNota, fPct, fEntero, cambio } from './lienzo.js';
import { TEMA } from './tema.js';
import { cohorteDe, nivelAnterior, sumarCohorte } from '../../nucleo/cohorte.js';
import { resumenDeEtapa, calificaciones, fraseSinEvaluar, notasSinEvaluar } from '../../nucleo/resumen-informe.js';
import { parseTrimestre, ordenDeEvaluacion } from '../../nucleo/texto.js';
import { paresDe, porNiveles, paresMasFuertes } from '../../nucleo/correlaciones.js';
import { abreviarAsignatura } from '../../utils/formatters.js';

const M = 18;

/** @param trimestresDelMomento  los ficheros que entran, uno por etapa */
export const informeClaustro = ({ datosCompletos, trimestresDelMomento, trimestresDisponibles, agrupacionesCompletas = {},
  correlacionesCompletas = {}, metadata = {}, nombreCentro, fecha, t }) => {
  const L = crearLienzo('pantalla');
  const { pdf, ancho, alto } = L;
  const orden = trimestresDelMomento.slice().sort((a, b) => parseTrimestre(a).etapa.localeCompare(parseTrimestre(b).etapa));
  const primero = parseTrimestre(orden[0]);
  const evaluacion = t('evaluacion_' + primero.base) || primero.base;

  const momento = `${evaluacion} · ${cursoConBarra(primero.curso)}`;
  TEMA.portada(L, { centro: nombreCentro, titulo: t('claTitulo'), subtitulo: `${evaluacion}  |  ${t('academicYear')} ${cursoConBarra(primero.curso)}`, fecha });

  const nombreEtapa = (e) => t(e === 'EEM' ? 'elementaryEducation' : 'professionalEducation');
  const pagina = (etapa, titulo) => {
    pdf.addPage();
    TEMA.pagina(L, { etapa, nombreEtapa: nombreEtapa(etapa), titulo, momento });
    L.texto(String(pdf.getNumberOfPages()), ancho - M, alto - 7, { tam: 10, color: TINTA.suave, align: 'right' });
  };

  orden.forEach((trimestre) => {
    const r = resumenDeEtapa({ datosCompletos, trimestres: trimestresDisponibles, trimestre, agrupaciones: agrupacionesCompletas[trimestre] || {} });
    if (!r || !r.total.ahora) return;
    const { etapa } = r, hoy = r.total.ahora, ayer = r.total.antes || {};
    const cAntes = cursoConBarra(r.cursoAntes), cAhora = cursoConBarra(r.curso);
    /* «25/26: 7.18» y debajo el cambio, con su color. */
    const pie = (campo, f, op) => (r.cursoAntes && typeof ayer[campo] === 'number'
      ? [{ texto: `${cAntes}: ${f(ayer[campo])}` }, cambio(hoy[campo], ayer[campo], op)] : []);

    if (TEMA.separador) { pdf.addPage(); TEMA.separador(L, { titulo: nombreEtapa(etapa) }); }

    /* 1 — Indicadores y alumnado. */
    pagina(etapa, t('claIndicadores'));
    const w5 = (ancho - 2 * M - 4 * 6) / 5;
    [[t('average'), fNota(hoy.notaMedia), pie('notaMedia', fNota)],
     [t('kpiStdDev'), fNota(hoy.desviacion), pie('desviacion', fNota, { neutro: true })],
     [t('mode'), fEntero(hoy.moda), r.cursoAntes ? [{ texto: `${cAntes}: ${fEntero(ayer.moda)}` }] : []],
     [t('fam_colAprobados'), fPct(hoy.aprobados), pie('aprobados', fPct, { pct: true })],
     [t('fam_colSuspensos'), fPct(hoy.suspendidos), pie('suspendidos', fPct, { pct: true, masEsPeor: true })]
    ].forEach(([rotulo, valor, notas], i) => L.tarjeta({ x: M + i * (w5 + 6), y: 38, w: w5, h: 48, rotulo, valor, notas, escala: 1.45 }));
    L.texto(`${t('studentsPerCourse')} (${r.niveles.reduce((s, n) => s + n.alumnos, 0)})`, M, 106, { tam: 17, negrita: true, color: TINTA.negro });
    const wn = (ancho - 2 * M - (r.niveles.length - 1) * 5) / r.niveles.length;
    r.niveles.forEach((n, i) => {
      const x = M + i * (wn + 5);
      L.caja(x, 113, wn, 42, { borde: TINTA.linea });
      L.texto(n.nivel, x + wn / 2, 122, { tam: 14, color: TINTA.suave, align: 'center' });
      L.texto(String(n.alumnos), x + wn / 2, 138, { tam: 30, negrita: true, color: TINTA.negro, align: 'center' });
      if (n.alumnosAntes !== null) L.texto(`${cAntes}: ${n.alumnosAntes}`, x + wn / 2, 149, { tam: 12, color: TINTA.suave, align: 'center' });
    });
    L.texto(t('claAlumnosNota'), M, 166, { tam: 11, color: TINTA.suave });
    const fuera = fraseSinEvaluar(notasSinEvaluar({ metadata, trimestres: [trimestre] }), t);
    if (fuera) L.texto(fuera, M, 173, { tam: 11, color: TINTA.suave });

    /* 2 — Distribución y calificaciones. */
    pagina(etapa, t('claDistribucion'));
    const reparto = (c) => { const n = Object.values(c.distribucion).reduce((a, b) => a + b, 0);
      return Array.from({ length: 10 }, (_, i) => (n ? (c.distribucion[i + 1] / n) * 100 : null)); };
    const azul = { nombre: cAhora, color: TEMA.ahora, valores: reparto(hoy) };
    const series = r.total.antes ? [{ nombre: cAntes, color: TEMA.antes, valores: reparto(ayer) }, azul] : [azul];
    L.leyenda(series, M + 8, 40, { tam: 13 });
    L.barras({ x: M + 12, y: 50, w: 168, h: 108, rotulos: Array.from({ length: 10 }, (_, i) => String(i + 1)), series, tam: 11, conValor: series.length - 1 });
    L.texto(t('claPorcentajeNotas'), M + 96, 172, { tam: 11, color: TINTA.suave, align: 'center' });
    const ca = calificaciones(hoy.distribucion), cb = r.total.antes ? calificaciones(ayer.distribucion) : null;
    L.tabla({ y: 42, x: 222, margen: M, ancho: ancho - M - 222, tam: 15, relleno: 4.2,
      cabecera: [t('claCalificacion'), cAhora, ...(cb ? [cAntes] : [])],
      filas: ca.map((c, i) => [{ content: `${t(c.clave)}`, styles: { fontStyle: 'bold' } },
        { content: `${c.n}\n${fPct(c.pct)}` }, ...(cb ? [{ content: fPct(cb[i].pct), styles: { textColor: TINTA.suave } }] : [])]),
      anchos: { 0: { cellWidth: 45 } } });

    /* 3 — Por tipo de asignatura. */
    pagina(etapa, t('claTipos'));
    const wt = (ancho - 2 * M - (r.tipos.length - 1) * 10) / r.tipos.length;
    r.tipos.forEach((tipo, i) => {
      const x = M + i * (wt + 10);
      L.caja(x, 37, wt, 124, { borde: TINTA.linea });
      L.texto(t({ troncal: 'theoreticalCore', especialidad: 'specialties', noEspecialidad: 'nonSpecialties' }[tipo.clave]), x + 7, 49, { tam: 18, negrita: true, color: TINTA.negro });
      [[t('average'), 'notaMedia', fNota, {}], [t('kpiStdDev'), 'desviacion', fNota, { neutro: true }], [t('claModa'), 'moda', fEntero, null],
       [t('fam_colAprobados'), 'aprobados', fPct, { pct: true }], [t('fam_colSuspensos'), 'suspendidos', fPct, { pct: true, masEsPeor: true }]
      ].forEach(([rotulo, campo, f, op], k) => {
        const y = 66 + k * 21;
        L.linea(x + 7, y - 10.5, x + wt - 7, y - 10.5);
        L.texto(rotulo, x + 7, y - 4, { tam: 11, color: TINTA.suave });
        L.texto(f(tipo.ahora[campo]), x + 7, y + 5.5, { tam: 21, negrita: true, color: TINTA.negro });
        if (tipo.antes) {
          const c = op ? cambio(tipo.ahora[campo], tipo.antes[campo], op) : null;
          L.texto(`${cAntes}: ${f(tipo.antes[campo])}`, x + wt - 7, y, { tam: 12, color: TINTA.suave, align: 'right' });
          if (c) L.texto(c.texto, x + wt - 7, y + 6, { tam: 12, negrita: !!c.color, color: c.color || TINTA.suave, align: 'right' });
        }
      });
    });
    const depurada = r.tipos.some((x) => x.depurada);
    if (etapa === 'EPM') L.texto(`${t('claNotaTroncal')}${depurada ? '  ·  ' + t('claNotaNoEsp') : ''}`, M, 173, { tam: 12, cursiva: true, color: TINTA.suave });

    /* 4 — Correlaciones. */
    const corr = correlacionesCompletas[trimestre] || [];
    const niveles = r.niveles.map((n) => n.nivel);
    const pares = corr.length ? paresMasFuertes(corr, paresDe(corr, etapa), niveles, 10) : [];
    if (pares.length) {
      pagina(etapa, t('correlationsTitle'));
      const puntos = porNiveles(corr, pares, niveles, abreviarAsignatura);
      const lineas = pares.map((p, i) => {
        const nombre = `${abreviarAsignatura(p.asig1)}-${abreviarAsignatura(p.asig2)}`;
        return { nombre, color: COLORES_LINEA[i % COLORES_LINEA.length], valores: puntos.map((q) => (typeof q[nombre] === 'number' ? q[nombre] : null)) };
      });
      const menor = Math.min(0, ...lineas.flatMap((l) => l.valores.filter((v) => v !== null)));
      L.lineas({ x: M + 12, y: 40, w: ancho - 2 * M - 12, h: 98, rotulos: niveles, series: lineas, min: Math.floor(menor * 5) / 5, max: 1, tam: 11 });
      const yl = L.leyenda(lineas, M + 8, 154, { tam: 13, rayas: true, anchoMax: ancho - 2 * M - 10 });
      L.texto(t('claNotaCorrelacion'), M, Math.max(yl + 10, 170), { tam: 11, color: TINTA.suave, anchoMax: ancho - 2 * M });
    }

    /* 5 — Frente al año pasado, por curso. Sin asignaturas sueltas: ver
       `resumenDeEtapa`. */
    if (r.total.antes) {
      pagina(etapa, `${t('claFrente')} ${cAntes}`);
      const sup = (c) => (c ? c.suspendidos : null);
      const s5 = [{ nombre: cAntes, color: TEMA.antes, valores: r.niveles.map((n) => sup(n.antes)) },
                  { nombre: cAhora, color: TEMA.ahora, valores: r.niveles.map((n) => sup(n.ahora)) }];
      L.texto(t('fam_colSuspensos'), M + 8, 41, { tam: 14, negrita: true });
      L.leyenda(s5, M + 60, 41, { tam: 13 });
      L.barras({ x: M + 12, y: 52, w: 140, h: 104, rotulos: r.niveles.map((n) => n.nivel), series: s5, tam: 11, conValor: 1 });
      const fila = (nombre, a, b, negrita) => {
        const cn = cambio(a.notaMedia, b && b.notaMedia), cs = cambio(a.suspendidos, b && b.suspendidos, { pct: true, masEsPeor: true });
        const est = negrita ? { fontStyle: 'bold' } : {};
        return [{ content: nombre, styles: { fontStyle: 'bold' } },
          { content: b ? `${fNota(b.notaMedia)} → ${fNota(a.notaMedia)}` : fNota(a.notaMedia), styles: est },
          { content: cn ? cn.texto : '—', styles: { textColor: (cn && cn.color) || TINTA.suave, fontStyle: 'bold' } },
          { content: b ? `${fPct(b.suspendidos)} → ${fPct(a.suspendidos)}` : fPct(a.suspendidos), styles: est },
          { content: cs ? cs.texto.replace(' puntos', '') : '—', styles: { textColor: (cs && cs.color) || TINTA.suave, fontStyle: 'bold' } }];
      };
      L.tabla({ y: 36, x: 184, margen: M, ancho: ancho - M - 184, tam: 12.5, relleno: r.niveles.length > 4 ? 3.6 : 4.6,
        cabecera: [t('level'), t('average'), '', t('fam_colSuspensos'), ''],
        filas: [...r.niveles.map((n) => fila(n.nivel, n.ahora, n.antes)), fila(t('claTotal'), hoy, ayer, true)] });
      L.texto(t('claNotaCohorte'), M, 173, { tam: 11, color: TINTA.suave, anchoMax: ancho - 2 * M });
    }

    /* 6 — Los mismos alumnos. Aquí sí es la misma gente. */
    const coh = cohorteDe({ metadata, trimestres: [trimestre] });
    const pasos = coh ? coh.totales.filter((f) => f.mediaAntes !== null) : [];
    if (pasos.length) {
      pagina(etapa, t('cohTitulo'));
      const de = (n) => `${nivelAnterior(n)} a ${n}`;
      const s6 = [{ nombre: cAntes, color: TEMA.antes, valores: pasos.map((f) => f.pctAntes) }, { nombre: cAhora, color: TEMA.ahora, valores: pasos.map((f) => f.pctAhora) }];
      L.texto(t('fam_colSuspensos'), M + 8, 41, { tam: 14, negrita: true });
      L.leyenda(s6, M + 54, 41, { tam: 13 });
      L.barras({ x: M + 12, y: 52, w: 92, h: 100, rotulos: pasos.map((f) => f.nivel), series: s6, tam: 11, conValor: 1 });
      const fila = (nombre, f, alumnos) => {
        const cn = cambio(f.mediaAhora, f.mediaAntes), cs = cambio(f.pctAhora, f.pctAntes, { pct: true, masEsPeor: true });
        const est = (c) => ({ fontStyle: 'bold', textColor: (c && c.color) || TINTA.texto });
        return [{ content: nombre, styles: { fontStyle: 'bold' } }, alumnos, { content: `${fNota(f.mediaAntes)} → ${fNota(f.mediaAhora)}`, styles: est(cn) },
          { content: `${fPct(f.pctAntes)} → ${fPct(f.pctAhora)}`, styles: est(cs) }, { content: String(f.dejan), styles: { halign: 'center' } }, { content: String(f.recuperan), styles: { halign: 'center' } }];
      };
      const alumnosDe = (n) => String((coh.alumnos.find((x) => x.nivel === n) || {}).mismos ?? '—');
      L.tabla({ y: 34, x: 130, margen: M, ancho: ancho - M - 130, tam: 12, tamCabecera: 10.5, relleno: 3.2,
        anchos: { 0: { cellWidth: 37.5 }, 1: { cellWidth: 25, halign: 'center' }, 2: { cellWidth: 34 }, 3: { cellWidth: 40 }, 4: { cellWidth: 27 }, 5: { cellWidth: 27 } },
        alPintar: (d) => { if (d.section === 'head' && [1, 4, 5].includes(d.column.index)) d.cell.styles.halign = 'center'; },
        cabecera: [t('cohPaso'), t('cohAlumnos'), t('average'), t('fam_colSuspensos'), t('cohDejanCorto'), t('cohRecuperanCorto')],
        filas: [...pasos.map((f) => fila(de(f.nivel), f, alumnosDe(f.nivel))),
          ...(pasos.length > 1 ? [fila(t('claTotal'), sumarCohorte(pasos), String(pasos.reduce((s, f) => s + Number(alumnosDe(f.nivel)), 0)))] : [])] });
      L.texto(`${t('cohDesc').replace('{curso}', cAntes)} ${t('cohPieClaustro')}`, M, 168, { tam: 11, color: TINTA.suave, anchoMax: ancho - 2 * M });
    }
  });

  const nombre = `Claustro_${primero.base}_${cursoConBarra(primero.curso).replace('/', '-')}.pdf`;
  return { pdf, nombre, paginas: pdf.getNumberOfPages() };
};

/** Los ficheros de un momento del curso, uno por etapa. Profesional cierra con
 *  OR y elemental con FI: son el mismo momento aunque no se llamen igual. */
export const trimestresDelMomento = (trimestres, trimestre) => {
  const yo = parseTrimestre(trimestre);
  if (!yo) return trimestre ? [trimestre] : [];
  const otro = (trimestres || []).find((x) => {
    const p = parseTrimestre(x);
    return p && p.etapa && p.etapa !== yo.etapa && p.curso === yo.curso && ordenDeEvaluacion(p.base) === ordenDeEvaluacion(yo.base);
  });
  return otro ? [trimestre, otro] : [trimestre];
};
