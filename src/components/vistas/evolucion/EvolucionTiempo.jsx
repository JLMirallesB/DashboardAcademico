/* Evolución, primera pestaña: una asignatura a lo largo del curso
 *
 * Cada línea es una selección —un curso y una asignatura—. Con dos cursos
 * académicos cargados, el eje pasa a ser la evaluación y cada año es una línea.
 */

import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { serieEvolucionSelecciones, serieEntreCursos, momentosEnFila } from '../../../nucleo/evolucion.js';
import { seriesDeSelecciones } from '../../../nucleo/selecciones.js';
import { formatearCursoAcademico } from '../../../utils/formatters.js';
import { SelectorMedida, conUnidad } from './SelectorMedida.jsx';

const COLORES = ['#1a1a2e', '#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#14b8a6', '#f97316', '#a855f7', '#f43f5e', '#84cc16', '#0ea5e9', '#f472b6'];
const MAXIMO = 15;
const claseSelect = 'px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-gray-900';

const Globo = ({ active, payload, label, medida, rotular, t }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white p-3 border border-gray-300 rounded-lg text-sm">
      <p className="font-semibold text-gray-900 mb-1">{rotular(label)}</p>
      {payload.filter((p) => typeof p.value === 'number').map((p) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: <strong>{conUnidad(p.value, medida)}</strong>
          <span className="text-gray-500"> · {p.payload['registros_' + String(p.dataKey).replace(medida + '_', '')]} {t('evoNotas')}</span>
        </p>
      ))}
    </div>
  );
};

/* Los suspensos no llenan la escala de 0 a 100 casi nunca: se abre hasta la
   decena siguiente, con un mínimo de 20 para que un 3 % no parezca enorme. */
const techo = (max) => Math.min(100, Math.max(20, Math.ceil((max || 0) / 10) * 10));

export const EvolucionTiempo = ({ datosCompletos, entreCursos, hayVariosCursos, medida, modoEtapa,
  nivelesDisponibles, renderOpcionesAsignaturas, rotuloDeMomento, seleccionesEvolucion, setEntreCursos,
  setMedida, setSeleccionesEvolucion, t, todasLasAsignaturas, trimestresDisponibles }) => {
  if (trimestresDisponibles.length < 2) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 text-center py-12">
        <p className="text-gray-500 mb-2">{t('needTwoTrimesters')}</p>
        <p className="text-sm text-gray-400">{t('trimestersLoaded')}: {trimestresDisponibles.join(', ') || '—'}</p>
      </div>
    );
  }

  const cambiar = (idx, campo, valor) =>
    setSeleccionesEvolucion(seleccionesEvolucion.map((s, i) => (i === idx ? { ...s, [campo]: valor } : s)));

  /* Lo que se pinta no es siempre una línea por selección: en modo TODOS,
     GLOBAL son dos, la de cada etapa. */
  const series = seriesDeSelecciones({ selecciones: seleccionesEvolucion, modoEtapa, trimestresDisponibles, datosCompletos });
  const opciones = { trimestresDisponibles, datosCompletos, selecciones: series, modoEtapa, medida };
  const entre = entreCursos && hayVariosCursos ? serieEntreCursos(opciones) : null;
  const normal = entre ? null : serieEvolucionSelecciones(opciones);
  const { puntos, hayDatos } = entre || normal;
  const nombreDe = (sel) => `${sel.nivel}${sel.etapa ? ' ' + sel.etapa : ''} - ${sel.asignatura}`;
  const { omitidos } = momentosEnFila(trimestresDisponibles, modoEtapa);

  /* Curso contra curso, el color es la selección y el trazo, el año: el último
     entero, los anteriores a rayas. Con una sola selección el color está libre
     y se usa también para el año, que se distingue antes. */
  const lineas = entre
    ? entre.series.map((s) => {
        const antiguedad = entre.cursos.length - 1 - entre.cursos.indexOf(s.curso);
        return {
          clave: s.clave, nombre: `${formatearCursoAcademico(s.curso)} · ${nombreDe(s.seleccion)}`,
          color: series.length === 1 ? (antiguedad ? ['#64748b', '#94a3b8', '#cbd5e1'][Math.min(antiguedad - 1, 2)] : '#2563eb')
            : COLORES[s.idx % COLORES.length],
          trazo: antiguedad ? '7 5' : undefined, grosor: antiguedad ? 2 : 3.5
        };
      })
    : series.map((s, i) => ({ clave: `${medida}_${i}`, nombre: nombreDe(s), color: COLORES[i % COLORES.length], grosor: 3 }));
  /* Un año con una sola evaluación es un punto suelto: tiene que verse. */
  const sueltos = new Set(lineas.filter((l) => puntos.filter((p) => typeof p[l.clave] === 'number').length === 1).map((l) => l.clave));
  const rotular = entre ? (x) => x : rotuloDeMomento;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-md font-semibold text-gray-700">{t('selections')}</h3>
        <button disabled={seleccionesEvolucion.length >= MAXIMO}
          onClick={() => setSeleccionesEvolucion([...seleccionesEvolucion, { nivel: 'GLOBAL', asignatura: 'Total' }])}
          className="px-3 py-1.5 bg-gray-900 text-white rounded-lg text-sm hover:bg-black disabled:opacity-50 disabled:cursor-not-allowed">
          + {t('add')}
        </button>
      </div>
      <div className="space-y-2 mb-6">
        {seleccionesEvolucion.map((sel, idx) => (
          <div key={idx} className="flex items-center gap-3 p-2.5 bg-gray-50 rounded-lg">
            <span className="text-sm font-semibold text-gray-600 w-24">{t('selection')} {idx + 1}</span>
            <select value={sel.nivel} onChange={(e) => cambiar(idx, 'nivel', e.target.value)}
              aria-label={t('filterByLevel')} className={`w-32 ${claseSelect}`}>
              {nivelesDisponibles.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <select value={sel.asignatura} onChange={(e) => cambiar(idx, 'asignatura', e.target.value)}
              aria-label={t('subject')} className={`flex-1 min-w-0 ${claseSelect}`}>
              {renderOpcionesAsignaturas(todasLasAsignaturas)}
            </select>
            {seleccionesEvolucion.length > 1 && (
              <button onClick={() => setSeleccionesEvolucion(seleccionesEvolucion.filter((_, i) => i !== idx))}
                aria-label={t('evoQuitar')} title={t('evoQuitar')} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <SelectorMedida medida={medida} setMedida={setMedida} t={t} />
        {/* Solo con dos cursos cargados: con uno sería un control que no hace
            nada. Sale ya marcado, que es a lo que se viene. */}
        {hayVariosCursos && (
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <input type="checkbox" checked={entreCursos} onChange={(e) => setEntreCursos(e.target.checked)} className="rounded border-gray-300" />
            {t('evoCompararCursos')}
          </label>
        )}
      </div>
      {!hayDatos ? <p className="text-gray-500 text-center py-8">{t('notEnoughData')}</p> : (
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={puntos} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey={entre ? 'evaluacion' : 'trimestre'} stroke="#64748b" tickFormatter={rotular} padding={{ left: 30, right: 30 }} />
            {medida === 'suspendidos'
              ? <YAxis stroke="#64748b" domain={[0, techo]} tickFormatter={(v) => `${v}%`} />
              : <YAxis stroke="#64748b" domain={[0, 10]} ticks={[0, 2, 4, 5, 6, 8, 10]} />}
            <Tooltip content={<Globo medida={medida} rotular={rotular} t={t} />} />
            {/* Arriba: abajo la tapaban los botones del Dashboard del jardín. */}
            <Legend verticalAlign="top" height={lineas.length > 4 ? 64 : 36} />
            {lineas.map((l) => (
              <Line key={l.clave} type="monotone" dataKey={l.clave} name={l.nombre} stroke={l.color}
                strokeWidth={l.grosor} strokeDasharray={l.trazo} isAnimationActive={false}
                dot={{ fill: l.color, stroke: l.color, strokeDasharray: '0', r: sueltos.has(l.clave) ? 7 : 5 }} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      )}
      {entre && <p className="mt-3 text-xs text-gray-500 max-w-3xl">{t('evoEntreCursosNota')}</p>}
      {omitidos.length > 0 && <p className="mt-3 text-xs text-gray-500 max-w-3xl">{t('evoSinExtraordinaria')}</p>}
    </div>
  );
};

export default EvolucionTiempo;
