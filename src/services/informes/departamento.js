/* El informe de un departamento, para enviárselo
 *
 * Solo lo suyo, las dos etapas juntas, y el centro y el año pasado como
 * referencia. Sin nombres de alumnado, y —con `gruposPequenos: false`— sin la media
 * de los grupos de una o dos personas, que es su nota.
 *
 * Con `valoraciones: false` no se dice qué está bien ni qué hay que mirar: fuera
 * el bloque de avisos y los fondos de las casillas, y las comparaciones por orden
 * alfabético en vez de por lo que más empeora. Los colores que solo dicen si algo
 * sube o baja se quedan.
 */

import { crearLienzo, TINTA, cursoConBarra, fNota, fPct, fEntero, cambio } from './lienzo.js';
import { TEMA } from './tema.js';
import { cohorteDe, nivelAnterior } from '../../nucleo/cohorte.js';
import { departamentoDe, informeDeDepartamento } from '../../nucleo/departamentos.js';
import { calificaciones, esReservado, fraseSinEvaluar, MAXIMO_RESERVADO, notasSinEvaluar } from '../../nucleo/resumen-informe.js';
import { valoracionDeCelda } from '../../nucleo/transversal.js';
import { MINIMO_TENDENCIA } from '../../nucleo/estadistica.js';
import { parseTrimestre } from '../../nucleo/texto.js';

const M = 15;
const PIE = 14;

export const informeDepartamentoPDF = ({ clave, datosCompletos, trimestresDelMomento, trimestresDisponibles, umbrales, metadata = {}, nombreCentro, fecha, valoraciones = true, gruposPequenos = true, t }) => {
  const r = informeDeDepartamento({ clave, datosCompletos, trimestresDelMomento, trimestresDisponibles, umbrales });
  if (!r) return null;
  const L = crearLienzo('a4');
  const { pdf, ancho, alto } = L;
  const { base, curso } = parseTrimestre(trimestresDelMomento[0]);
  const cAhora = cursoConBarra(curso);
  const evaluacion = `${t('evaluacion_' + base) || base} · ${cAhora}`;
  const nombreDep = t('dep_' + clave);
  const nombreEtapa = (e) => t(e === 'EEM' ? 'elementaryEducation' : 'professionalEducation');
  const etapas = r.etapas.slice().sort((a, b) => a.etapa.localeCompare(b.etapa));

  const cabecera = () => TEMA.cabecera(L, { centro: nombreCentro, texto: `${t('depTitulo')} ${nombreDep} · ${evaluacion}` });
  const pagina = (titulo, sub) => {
    pdf.addPage(); cabecera();
    L.texto(titulo, M, 21, { tam: 17, negrita: true, color: TINTA.negro });
    if (sub) L.texto(sub, M, 27, { tam: 9, color: TINTA.suave, anchoMax: ancho - 2 * M });
  };
  /* Por lo que más empeora es una manera de señalar. */
  const enOrden = (filas) => (valoraciones ? filas : filas.slice().sort((a, b) =>
    a.asignatura.localeCompare(b.asignatura, 'es') || a.nivel.localeCompare(b.nivel)));
  /* Si no cabe, página nueva con la cabecera puesta. */
  const sitio = (y, hace) => { if (y + hace <= alto - PIE) return y; pdf.addPage(); cabecera(); return 20; };

  /* ---- 1. De un vistazo ---- */
  TEMA.banda(L, { titulo: `${t('depTitulo')} ${nombreDep}`, momento: evaluacion, centro: nombreCentro, fecha });

  let y = 43;
  etapas.forEach((e) => {
    const { ahora, antes, centro } = e.total, cAntes = cursoConBarra(e.cursoAntes), w = (ancho - 2 * M - 15) / 4;
    L.texto(nombreEtapa(e.etapa), M, y, { tam: 12, negrita: true, color: TINTA.negro });
    const notas = (campo, f, op) => [
      centro ? { texto: `${t('depCentro')}: ${f(centro[campo])}` } : null,
      antes ? { texto: `${cAntes}: ${f(antes[campo])}` } : null,
      antes ? cambio(ahora[campo], antes[campo], op) : null];
    [[t('average'), fNota(ahora.notaMedia), notas('notaMedia', fNota)],
     [t('fam_colSuspensos'), fPct(ahora.suspendidos), notas('suspendidos', fPct, { pct: true, masEsPeor: true })],
     [t('kpiStdDev'), fNota(ahora.desviacion), notas('desviacion', fNota, { neutro: true })],
     [t('depNotasPuestas'), String(ahora.registros), antes ? [{ texto: `${cAntes}: ${antes.registros}` }] : []]
    ].forEach(([rotulo, valor, n], i) => L.tarjeta({ x: M + i * (w + 5), y: y + 3.5, w, h: 36, rotulo, valor, notas: n }));
    y += 50;
  });

  if (valoraciones) {
  y = sitio(y, 24);
  L.texto(t('depMirar'), M, y + 2, { tam: 12, negrita: true, color: TINTA.negro });
  y += 8;
  const nEtapa = (n) => cursoConBarra((etapas.find((e) => n.endsWith(e.etapa)) || {}).cursoAntes);
  if (!r.mirar.length) { L.texto(t('depNadaQueMirar'), M, y, { tam: 10 }); y += 6; }
  /* Las que caben en esta primera página, que es la que se lee: el resto está
     en la tabla de la siguiente, en rojo. */
  const caben = Math.max(3, Math.floor((alto - PIE - 12 - y) / 6));
  const vistas = r.mirar.length > caben ? caben - 1 : r.mirar.length;
  r.mirar.slice(0, vistas).forEach((m) => {
    pdf.setFillColor(...TINTA.rojo); pdf.circle(M + 1.2, y - 1.2, 0.9, 'F');
    L.texto(`${m.asignatura}, ${m.nivel}`, M + 4, y, { tam: 10, negrita: true });
    L.texto(`${t('depFrase').replace('{media}', fNota(m.cifras.notaMedia)).replace('{susp}', fPct(m.cifras.suspendidos))
      .replace('{n}', m.nSuspensos).replace('{total}', m.cifras.registros)}${m.antes
      ? ' ' + t('depFraseAntes').replace('{curso}', nEtapa(m.nivel)).replace('{media}', fNota(m.antes.notaMedia)).replace('{susp}', fPct(m.antes.suspendidos)) : ''}`,
    M + 90, y, { tam: 10 });
    y += 6;
  });
  if (r.mirar.length > vistas) { L.texto(t('depMasMirar').replace('{n}', r.mirar.length - vistas), M + 4, y, { tam: 9.5, color: TINTA.suave }); y += 5; }
  y += 2;
  L.texto(t('depCriterio').replace('{susp}', umbrales.suspensosAlerta).replace('{media}', umbrales.mediaCritica).replace('{n}', MINIMO_TENDENCIA),
    M, y, { tam: 8.5, color: TINTA.suave, anchoMax: ancho - 2 * M });
  }
  const fuera = fraseSinEvaluar(notasSinEvaluar({ metadata, trimestres: trimestresDelMomento, incluye: (a) => departamentoDe(a) === clave }), t);
  if (fuera) L.texto(fuera, M, alto - 11, { tam: 8.5, color: TINTA.suave });

  /* ---- 2. Cada asignatura, curso a curso ---- */
  pagina(t('depAsignaturas'), [t('depAsignaturasDesc'), valoraciones && t('depColoresDesc').replace('{n}', MINIMO_TENDENCIA),
    !gruposPequenos && t('depReservadasDesc').replace('{max}', MAXIMO_RESERVADO)].filter(Boolean).join(' '));
  y = 41;
  /* Cuerda y Madera tienen catorce filas o más: un poco más juntas, caben en la
     página en vez de dejar una sola en la siguiente. */
  const muchas = etapas.reduce((n, e) => n + e.asignaturas.length, 0) > 11;
  const celda = (c) => {
    if (!c) return { content: '' };
    if (!gruposPequenos && esReservado(c)) return { content: `${c.registros} ${t(c.registros === 1 ? 'evoNota1' : 'evoNotas')}`, styles: { textColor: TINTA.gris, fontSize: 7.5 } };
    const pocas = { ...c, pocos: c.registros < MINIMO_TENDENCIA };
    const susp = valoracionDeCelda(pocas, 'suspendidos', umbrales), media = valoracionDeCelda(pocas, 'notaMedia', umbrales);
    const mal = susp === 'mal' || media === 'mal', bien = !mal && susp === 'bien' && media === 'bien';
    return { content: `${fNota(c.notaMedia)} · ${fPct(c.suspendidos)}\n${c.registros} ${t(c.registros === 1 ? 'evoNota1' : 'evoNotas')}`,
      styles: { textColor: pocas.pocos ? TINTA.suave : TINTA.texto, ...(!valoraciones ? {} : mal ? { fillColor: TINTA.rojoFondo } : bien ? { fillColor: TINTA.verdeFondo } : {}) } };
  };
  etapas.forEach((e) => {
    y = sitio(y, 34);
    L.texto(nombreEtapa(e.etapa), M, y, { tam: 12, negrita: true, color: TINTA.negro });
    const wn = (ancho - 2 * M - 62) / (e.niveles.length + 1);
    const anchos = { 0: { cellWidth: 62, fontStyle: 'bold' } };
    for (let i = 1; i <= e.niveles.length + 1; i++) anchos[i] = { cellWidth: wn, halign: 'center' };
    const fin = L.tabla({ y: y + 2, margen: M, tam: muchas ? 8 : 8.5, relleno: muchas ? 0.95 : 1.4, anchos, alSaltar: cabecera,
      cabecera: [t('subject'), ...e.niveles, t('depTodos')],
      filas: e.asignaturas.map((a) => [a.asignatura + (a.compartida ? ' *' : ''), ...a.celdas.map(celda), celda(a.global)]),
      alPintar: (d) => { if (d.section === 'head' && d.column.index > 0) d.cell.styles.halign = 'center'; } });
    y = fin + 9;
  });
  if (r.compartidas.length) { y = sitio(y, 8); L.texto(`* ${t('depCompartida')}`, M, y - 4, { tam: 8.5, color: TINTA.suave, anchoMax: ancho - 2 * M }); }

  /* ---- 3. Cómo se reparten las notas ---- */
  pagina(t('depReparto'), t('depRepartoDesc'));
  const altoBloque = etapas.length > 1 ? 80 : 120;
  etapas.forEach((e, k) => {
    const y0 = 38 + k * (altoBloque + 3), h = altoBloque - 24;
    const rep = (c) => { const n = Object.values(c.distribucion).reduce((a, b) => a + (Number(b) || 0), 0);
      return Array.from({ length: 10 }, (_, i) => (n ? ((Number(c.distribucion[i + 1]) || 0) / n) * 100 : null)); };
    const series = [{ nombre: t('depCentro'), color: TEMA.antes, valores: rep(e.total.centro) },
                    { nombre: nombreDep, color: TEMA.ahora, valores: rep(e.total.ahora) }];
    L.texto(nombreEtapa(e.etapa), M, y0, { tam: 12, negrita: true, color: TINTA.negro });
    L.leyenda(series, M + 72, y0, { tam: 9 });
    L.barras({ x: M + 9, y: y0 + 8, w: 150, h, rotulos: Array.from({ length: 10 }, (_, i) => String(i + 1)), series, tam: 8, conValor: 1 });
    const ca = calificaciones(e.total.ahora.distribucion), cc = calificaciones(e.total.centro.distribucion);
    const cb = e.total.antes ? calificaciones(e.total.antes.distribucion) : null;
    L.tabla({ y: y0 + 2, x: 186, margen: M, ancho: ancho - M - 186, tam: 9, relleno: etapas.length > 1 ? 1.9 : 3,
      cabecera: [t('claCalificacion'), t('depNotas'), '%', ...(cb ? [cursoConBarra(e.cursoAntes)] : []), t('depCentro')],
      filas: ca.map((c, i) => [`${t(c.clave)} (${c.desde === c.hasta ? c.desde : `${c.desde}-${c.hasta}`})`, fEntero(c.n), fPct(c.pct),
        ...(cb ? [fPct(cb[i].pct)] : []), fPct(cc[i].pct)]) });
  });

  /* ---- 4. Frente al año pasado ---- */
  if (etapas.some((e) => e.cambios.filas.length)) {
    pagina(t('depFrente'), t(valoraciones ? 'depFrenteDesc' : 'depFrenteDescSin').replace('{n}', MINIMO_TENDENCIA));
    y = 41;
    etapas.forEach((e) => {
      if (!e.cambios.filas.length) return;
      const cAntes = cursoConBarra(e.cursoAntes);
      y = sitio(y, 26);
      L.texto(nombreEtapa(e.etapa), M, y, { tam: 12, negrita: true, color: TINTA.negro });
      const anchos = { 0: { cellWidth: 70, fontStyle: 'bold' }, 1: { cellWidth: 20 } };
      for (let i = 2; i < 9; i++) anchos[i] = { halign: 'center' };
      const fin = L.tabla({ y: y + 2, margen: M, tam: 8.5, relleno: 1.5, anchos, alSaltar: cabecera,
        cabecera: [t('subject'), t('level'), `${t('average')} ${cAntes}`, cAhora, t('depCambio'), `${t('fam_colSuspensos')} ${cAntes}`, cAhora, t('depCambio'), t('depDeMas')],
        filas: enOrden(e.cambios.filas).map((f) => {
          const cn = cambio(f.ahora.notaMedia, f.antes.notaMedia), cs = cambio(f.ahora.suspendidos, f.antes.suspendidos, { pct: true, masEsPeor: true });
          const s = Math.round(f.suspensosDeMas);
          const color = (c) => ({ textColor: (c && c.color) || TINTA.suave, fontStyle: 'bold' });
          return [f.asignatura, f.nivel, fNota(f.antes.notaMedia), fNota(f.ahora.notaMedia), { content: cn ? cn.texto : '—', styles: color(cn) },
            fPct(f.antes.suspendidos), fPct(f.ahora.suspendidos), { content: cs ? cs.texto.replace(' puntos', '') : '—', styles: color(cs) },
            { content: s > 0 ? `+${s}` : String(s), styles: { fontStyle: 'bold', textColor: s > 0 ? TINTA.rojo : s < 0 ? TINTA.verde : TINTA.suave } }];
        }),
        alPintar: (d) => { if (d.section === 'head' && d.column.index > 1) d.cell.styles.halign = 'center'; } });
      y = fin + 6;
      if (e.cambios.sinComparar) { y = sitio(y, 6); L.texto(t('depSinComparar').replace('{n}', e.cambios.sinComparar), M, y, { tam: 8.5, color: TINTA.suave }); }
      y += 9;
    });
    /* En el hueco del pie, que siempre está: al final de la tabla se iba solo
       a otra página. */
    L.texto(t('claNotaCohorte'), M, alto - 11, { tam: 8.5, color: TINTA.suave });
  }

  /* ---- 5. Los mismos alumnos ---- */
  const coh = cohorteDe({ metadata, trimestres: trimestresDelMomento, incluye: (a) => departamentoDe(a) === clave });
  if (coh && coh.asignaturas.length) {
    pagina(t('cohTitulo'), t('cohDesc').replace('{curso}', cursoConBarra((etapas.find((e) => e.cursoAntes) || {}).cursoAntes)));
    const anchos = { 0: { cellWidth: 66, fontStyle: 'bold' }, 1: { cellWidth: 32 } };
    for (let i = 2; i < 9; i++) anchos[i] = { halign: 'center' };
    const fin = L.tabla({ y: 33, margen: M, tam: 8.5, relleno: coh.asignaturas.length > 22 ? 1.1 : 1.6, anchos, alSaltar: cabecera,
      cabecera: [t('subject'), t('cohPaso'), t('cohMismos'), `${t('average')} ${t('cohAntes').toLowerCase()}`, t('cohAhora'), `${t('fam_colSuspensos')} ${t('cohAntes').toLowerCase()}`, t('cohAhora'), t('cohDejan'), t('cohRecuperan')],
      filas: enOrden(coh.asignaturas).map((f) => {
        const cn = cambio(f.mediaAhora, f.mediaAntes), cs = cambio(f.pctAhora, f.pctAntes, { pct: true, masEsPeor: true });
        const est = (c) => ({ fontStyle: 'bold', textColor: c || TINTA.suave });
        return [f.asignatura, `${nivelAnterior(f.nivel)} a ${f.nivel}`, String(f.mismos), fNota(f.mediaAntes), { content: fNota(f.mediaAhora), styles: est(cn && cn.color) },
          fPct(f.pctAntes), { content: fPct(f.pctAhora), styles: est(cs && cs.color) }, { content: String(f.dejan), styles: est(f.dejan ? TINTA.rojo : null) }, { content: String(f.recuperan), styles: est(f.recuperan ? TINTA.verde : null) }];
      }),
      alPintar: (d) => { if (d.section === 'head' && d.column.index > 1) d.cell.styles.halign = 'center'; } });
    y = sitio(fin + 6, 14);
    if (coh.reservadas) { L.texto(t('cohReservadas').replace('{n}', coh.reservadas), M, y, { tam: 8.5, color: TINTA.suave }); y += 5; }
    L.texto(t('cohNota'), M, y, { tam: 8.5, color: TINTA.suave, anchoMax: ancho - 2 * M });
  }

  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) { pdf.setPage(i); L.texto(`${i} / ${total}`, ancho / 2, alto - 6, { tam: 8, color: TINTA.suave, align: 'center' }); }
  const limpio = nombreDep.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '_');
  return { pdf, nombre: `Departamento_${limpio}_${base}_${cAhora.replace('/', '-')}.pdf`, paginas: total };
};
