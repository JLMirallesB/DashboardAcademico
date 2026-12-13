/* Cómo se visten los informes cortos
 *
 * Todo lo que es aspecto —letra, colores, portada, cabecera— está aquí, y lo que
 * dicen los informes, en `claustro.js` y `departamento.js`. Este es el tema
 * neutro, el de la web pública. Un centro que quiera el suyo cambia ESTE fichero
 * y ninguno más; el Dashboard del conservatorio lo sustituye por el de su
 * plantilla de presentaciones.
 */

const NEGRO = [17, 24, 39], BLANCO = [255, 255, 255], GRIS = [176, 186, 199], SUAVE = [100, 116, 139];

export const TEMA = {
  fuente: 'helvetica',
  ahora: [37, 99, 235],
  antes: GRIS,
  tarjeta: [246, 248, 250],
  /** Antes de escribir nada: aquí se cargaría una letra propia. */
  preparar: () => {},

  /** La portada del claustro. */
  portada: (L, { centro, titulo, subtitulo, fecha }) => {
    L.pdf.setFillColor(...NEGRO); L.pdf.rect(0, 0, L.ancho, L.alto, 'F');
    L.texto(centro || '', 18, 26, { tam: 17, color: BLANCO });
    L.texto(titulo, 18, L.alto / 2 - 4, { tam: 48, color: BLANCO, negrita: true });
    L.texto(subtitulo, 18, L.alto / 2 + 16, { tam: 25, color: BLANCO });
    if (fecha) L.texto(fecha, 18, L.alto - 16, { tam: 12, color: GRIS });
  },
  /** Una página delante de cada etapa, si el tema la lleva. */
  separador: null,
  /** Lo fijo de cada página del claustro. */
  pagina: (L, { etapa, nombreEtapa, titulo, momento }) => {
    L.pdf.setFillColor(...(etapa === 'EEM' ? [4, 120, 87] : [109, 40, 217])); L.pdf.rect(0, 0, 5, L.alto, 'F');
    L.texto(nombreEtapa, 18, 15, { tam: 13, color: SUAVE });
    L.texto(titulo, 18, 27, { tam: 27, negrita: true, color: NEGRO });
    L.texto(momento, L.ancho - 18, 15, { tam: 12, color: SUAVE, align: 'right' });
  },
  /** La banda de la primera página de un departamento: 33 mm de alto. */
  banda: (L, { titulo, momento, centro, fecha }) => {
    L.pdf.setFillColor(...NEGRO); L.pdf.rect(0, 0, L.ancho, 33, 'F');
    L.texto(titulo, 15, 16, { tam: 21, negrita: true, color: BLANCO });
    L.texto(momento, 15, 26, { tam: 13, color: BLANCO });
    L.texto(centro || '', L.ancho - 15, 16, { tam: 11, color: BLANCO, align: 'right' });
    if (fecha) L.texto(fecha, L.ancho - 15, 26, { tam: 9, color: GRIS, align: 'right' });
  },
  /** La cabecera de las demás: 14 mm. */
  cabecera: (L, { centro, texto }) => {
    L.texto(centro || '', 15, 10, { tam: 8.5, color: SUAVE });
    L.texto(texto, L.ancho - 15, 10, { tam: 8.5, color: SUAVE, align: 'right' });
  }
};
