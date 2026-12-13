/* Las piezas con que se dibujan los informes cortos
 *
 * Todo es vectorial: ni una captura de pantalla. Las gráficas del informe
 * completo se fotografían de la página y una salió a medio dibujar (13/12/2026);
 * aquí no hay nada que esperar, se leen igual de bien proyectadas que impresas
 * y se generan también en node, que es como se prueban.
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { TEMA } from './tema.js';

export const TINTA = {
  negro: [17, 24, 39], texto: [30, 41, 59], suave: [100, 116, 139], linea: [226, 232, 240], fondo: [246, 248, 250],
  azul: [37, 99, 235], gris: [176, 186, 199], rojo: [185, 28, 28], verde: [21, 128, 61],
  rojoFondo: [254, 226, 226], verdeFondo: [220, 252, 231], blanco: [255, 255, 255]
};
export const COLORES_LINEA = [[37, 99, 235], [220, 38, 38], [22, 163, 74], [147, 51, 234], [234, 88, 12],
  [13, 148, 136], [219, 39, 119], [101, 163, 13], [71, 85, 105], [202, 138, 4]];

/* Las fuentes estándar de un PDF no tienen flechas ni signos como «≥»: salen
   como «!'». Se cambian aquí, en la única puerta por la que pasa el texto. */
export const imprimible = (s) => String(s == null ? '' : s)
  .replace(/\s*→\s*/g, ' a ').replace(/\s*↔\s*/g, ' - ').replace(/≥\s*/g, 'desde ').replace(/≤\s*/g, 'hasta ').replace(/−/g, '-');

export const crearLienzo = (formato) => {
  const pdf = formato === 'pantalla'
    ? new jsPDF({ orientation: 'l', unit: 'mm', format: [338.67, 190.5] })
    : new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
  const ancho = pdf.internal.pageSize.getWidth(), alto = pdf.internal.pageSize.getHeight();
  const L = { pdf, ancho, alto };
  TEMA.preparar(pdf);

  L.texto = (s, x, y, { tam = 10, color = TINTA.texto, negrita = false, cursiva = false, align = 'left', anchoMax } = {}) => {
    pdf.setFont(TEMA.fuente, negrita ? 'bold' : (cursiva ? 'italic' : 'normal'));
    pdf.setFontSize(tam);
    pdf.setTextColor(...color);
    const t = anchoMax ? pdf.splitTextToSize(imprimible(s), anchoMax) : imprimible(s);
    pdf.text(t, x, y, { align });
    return Array.isArray(t) ? t.length : 1;
  };
  L.caja = (x, y, w, h, { relleno = TEMA.tarjeta, borde = null, radio = 2.5 } = {}) => {
    pdf.setFillColor(...relleno);
    if (borde) { pdf.setDrawColor(...borde); pdf.setLineWidth(0.3); }
    pdf.roundedRect(x, y, w, h, radio, radio, borde ? 'FD' : 'F');
  };
  L.linea = (x1, y1, x2, y2, color = TINTA.linea, grosor = 0.25) => {
    pdf.setDrawColor(...color); pdf.setLineWidth(grosor); pdf.line(x1, y1, x2, y2);
  };

  /** Una cifra grande con su rótulo, y debajo lo que sirve para leerla. */
  L.tarjeta = ({ x, y, w, h, rotulo, valor, notas = [], escala = 1 }) => {
    L.caja(x, y, w, h, { borde: TINTA.linea });
    L.texto(rotulo, x + 4 * escala, y + 6.5 * escala, { tam: 9 * escala, color: TINTA.suave, anchoMax: w - 6 });
    L.texto(valor, x + 4 * escala, y + 17 * escala, { tam: 21 * escala, negrita: true, color: TINTA.negro });
    notas.filter(Boolean).forEach((n, i) => L.texto(n.texto, x + 4 * escala, y + (23.5 + i * 4.6) * escala,
      { tam: 8.5 * escala, color: n.color || TINTA.suave, negrita: !!n.color }));
  };

  L.leyenda = (nombres, x, y, { tam = 9, rayas = false, anchoMax = 1e9 } = {}) => {
    let cx = x, cy = y;
    nombres.forEach(({ nombre, color }) => {
      pdf.setFont(TEMA.fuente, 'normal'); pdf.setFontSize(tam);
      const w = pdf.getTextWidth(imprimible(nombre)) + 11;
      if (cx + w > x + anchoMax) { cx = x; cy += tam * 0.55; }
      pdf.setFillColor(...color); pdf.setDrawColor(...color);
      if (rayas) { pdf.setLineWidth(0.8); pdf.line(cx, cy - 1.1, cx + 5, cy - 1.1); pdf.circle(cx + 2.5, cy - 1.1, 0.9, 'F'); }
      else pdf.rect(cx, cy - 2.6, 3.4, 3.2, 'F');
      L.texto(nombre, cx + (rayas ? 6.5 : 5), cy, { tam });
      cx += w + (rayas ? 1.5 : 0);
    });
    return cy;
  };

  const eje = (x, y, w, h, max, { min = 0, pasos = 4, formato: f = (v) => `${Math.round(v)}%`, tam = 8 } = {}) => {
    for (let i = 0; i <= pasos; i++) {
      const v = min + ((max - min) * i) / pasos, yy = y + h - (h * i) / pasos;
      L.linea(x, yy, x + w, yy, i ? TINTA.linea : TINTA.gris);
      L.texto(f(v), x - 1.5, yy + 1, { tam, color: TINTA.suave, align: 'right' });
    }
  };
  const techo = (valores) => {
    const m = Math.max(4, ...valores.filter((v) => typeof v === 'number'));
    return [4, 8, 12, 20, 40, 60, 80, 100].find((t) => t >= m) || 100;
  };

  /** Barras por grupo: cada serie es `{ nombre, color, valores }`. */
  L.barras = ({ x, y, w, h, rotulos, series, tam = 8, conValor = 0 }) => {
    const max = techo(series.flatMap((s) => s.valores));
    eje(x, y, w, h, max, { tam });
    const g = w / rotulos.length, b = (g * 0.74) / series.length;
    rotulos.forEach((r, i) => {
      series.forEach((s, k) => {
        const v = s.valores[i];
        if (typeof v !== 'number') return;
        const hh = (h * Math.min(v, max)) / max, bx = x + i * g + g * 0.13 + k * b;
        pdf.setFillColor(...s.color);
        if (hh > 0.05) pdf.rect(bx, y + h - hh, b * 0.94, hh, 'F');
        if (k === conValor) L.texto(`${v.toFixed(v < 10 ? 1 : 0)}%`, bx + b * 0.47, y + h - hh - 1.2, { tam: tam - 0.5, align: 'center', color: s.color, negrita: true });
      });
      L.texto(r, x + i * g + g / 2, y + h + 4.5, { tam: tam + 1, align: 'center' });
    });
  };

  /** Líneas rectas entre puntos que existen; donde falta el dato, se corta. */
  L.lineas = ({ x, y, w, h, rotulos, series, min = 0, max = 1, tam = 8 }) => {
    const pasos = Math.round((max - min) / 0.2);
    eje(x, y, w, h, max, { min, pasos, tam, formato: (v) => v.toFixed(1) });
    const px = (i) => x + (rotulos.length > 1 ? (w * (i + 0.5)) / rotulos.length : w / 2);
    const py = (v) => y + h - (h * (v - min)) / (max - min);
    rotulos.forEach((r, i) => L.texto(r, px(i), y + h + 4.5, { tam: tam + 1, align: 'center' }));
    series.forEach((s) => {
      pdf.setDrawColor(...s.color); pdf.setFillColor(...s.color); pdf.setLineWidth(0.8);
      s.valores.forEach((v, i) => {
        if (typeof v !== 'number') return;
        if (typeof s.valores[i - 1] === 'number') pdf.line(px(i - 1), py(s.valores[i - 1]), px(i), py(v));
        pdf.circle(px(i), py(v), 1.2, 'F');
      });
    });
  };

  /** Una tabla con el estilo de la casa. Devuelve dónde acaba. */
  L.tabla = ({ y, cabecera, filas, margen, anchos, tam = 9, alPintar, ancho: anchoTabla, x, relleno = 2, alSaltar, tamCabecera }) => {
    autoTable(pdf, {
      startY: y, head: [cabecera.map(imprimible)],
      body: filas.map((f) => f.map((c) => (c && typeof c === 'object' ? { ...c, content: imprimible(c.content) } : imprimible(c)))),
      theme: 'plain', tableWidth: anchoTabla || 'auto',
      styles: { font: TEMA.fuente, fontSize: tam, cellPadding: relleno, textColor: TINTA.texto, lineColor: TINTA.linea, lineWidth: { bottom: 0.2 }, valign: 'middle' },
      headStyles: { fontStyle: 'bold', fontSize: tamCabecera || tam, textColor: TINTA.negro, lineColor: TINTA.negro, lineWidth: { bottom: 0.5 } },
      columnStyles: anchos, margin: { left: x ?? margen, right: margen, top: 28, bottom: 16 },
      rowPageBreak: 'avoid', didParseCell: alPintar, didDrawPage: (d) => { if (d.pageNumber > 1 && alSaltar) alSaltar(); }
    });
    return pdf.lastAutoTable.finalY;
  };
  return L;
};

/** «25/26» a partir de «2526». */
export const cursoConBarra = (c) => (c && c.length === 4 ? `${c.slice(0, 2)}/${c.slice(2)}` : c || '');

export const fNota = (v) => (typeof v === 'number' ? v.toFixed(2) : '—');
export const fPct = (v) => (typeof v === 'number' ? `${v.toFixed(1)}%` : '—');
export const fEntero = (v) => (typeof v === 'number' ? String(Math.round(v)) : '—');

/** Cuánto ha cambiado una cifra, con su color. Lo que no se nota no se colorea:
 *  dos centésimas de nota no son ni buena ni mala noticia. */
export const cambio = (ahora, antes, { pct = false, masEsPeor = false, neutro = false } = {}) => {
  if (typeof ahora !== 'number' || typeof antes !== 'number') return null;
  const d = ahora - antes, minimo = pct ? 0.5 : 0.05;
  const texto = `${d >= 0 ? '+' : ''}${pct ? d.toFixed(1) : d.toFixed(2)}${pct ? ' puntos' : ''}`;
  if (neutro || Math.abs(d) < minimo) return { texto, color: null };
  return { texto, color: (d > 0) !== masEsPeor ? TINTA.verde : TINTA.rojo };
};
