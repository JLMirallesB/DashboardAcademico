/* Evolución, tercera pestaña: los mismos alumnos, un año después
 *
 * Las otras dos comparan cursos, que es comparar a gente distinta. Esta sigue a
 * cada uno. Las cuentas vienen hechas en el fichero (`nucleo/cohorte.js`): aquí
 * no hay manera de saber de quién son, y es a propósito.
 */

import React, { useMemo, useState } from 'react';
import { cohorteDe, nivelAnterior, coincide } from '../../../nucleo/cohorte.js';
import { mismoMomento, normalizarCurso } from '../../../nucleo/texto.js';
import { formatearCursoAcademico } from '../../../utils/formatters.js';
import { conUnidad } from './SelectorMedida.jsx';

const claseSelect = 'px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-gray-900';

/** «6.96 → 6.31», con el color de si ha ido a mejor o a peor. */
const Paso = ({ antes, ahora, medida }) => {
  if (antes === null || ahora === null) return <span className="text-gray-300">·</span>;
  const d = ahora - antes, minimo = medida === 'suspendidos' ? 0.5 : 0.05;
  const color = Math.abs(d) < minimo ? 'text-gray-800' : ((d > 0) === (medida === 'suspendidos') ? 'text-red-700' : 'text-green-700');
  return (
    <span className="whitespace-nowrap tabular-nums">
      <span className="text-gray-500">{conUnidad(antes, medida)}</span><span className="text-gray-400 mx-1">→</span>
      <strong className={color}>{conUnidad(ahora, medida)}</strong>
    </span>
  );
};

const Tabla = ({ filas, conAsignatura, alumnos, t }) => {
  const base = 'px-2 py-3 text-xs font-bold text-gray-900 align-bottom';
  const th = `${base} text-center`;
  const td = 'px-2 py-2 text-sm text-center';
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b-2 border-gray-900">
            {conAsignatura && <th scope="col" className={`${base} text-left`}>{t('subject')}</th>}
            <th scope="col" className={`${base} text-left`}>{t('cohPaso')}</th>
            <th scope="col" className={th}>{t('cohMismos')}</th>
            <th scope="col" className={th}>{t('fam_colNotaMedia')}</th>
            <th scope="col" className={th}>{t('fam_colSuspensos')}</th>
            <th scope="col" className={th}>{t('cohDejan')}</th>
            <th scope="col" className={th}>{t('cohRecuperan')}</th>
            <th scope="col" className={th}>{t('cohFuera')}</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => {
            const a = alumnos ? alumnos.find((x) => x.nivel === f.nivel) || f : f;
            return (
              <tr key={f.nivel + f.asignatura} className="border-b border-gray-200 hover:bg-gray-50">
                {conAsignatura && <th scope="row" className="px-2 py-2 text-sm font-medium text-gray-900 text-left">{f.asignatura}</th>}
                <th scope="row" className="px-2 py-2 text-sm font-medium text-gray-800 text-left whitespace-nowrap">{nivelAnterior(f.nivel)} → {f.nivel}</th>
                <td className={`${td} tabular-nums`}><strong>{a.mismos}</strong>{alumnos && <span className="block text-[10px] text-gray-500">{f.mismos} {t('cohNotas')}</span>}</td>
                <td className={td}><Paso antes={f.mediaAntes} ahora={f.mediaAhora} medida="notaMedia" /></td>
                <td className={td}><Paso antes={f.pctAntes} ahora={f.pctAhora} medida="suspendidos" /></td>
                <td className={`${td} tabular-nums font-semibold ${f.dejan ? 'text-red-700' : 'text-gray-400'}`}>{f.dejan}</td>
                <td className={`${td} tabular-nums font-semibold ${f.recuperan ? 'text-green-700' : 'text-gray-400'}`}>{f.recuperan}</td>
                <td className={`${td} text-xs text-gray-500 whitespace-nowrap`}>
                  {[a.repiten && t('cohRepiten').replace('{n}', a.repiten), a.sinPareja && t('cohNuevos').replace('{n}', a.sinPareja)].filter(Boolean).join(' · ') || '·'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export const EvolucionCohorte = ({ metadata, modoEtapa, t, trimestreSeleccionado, trimestresDisponibles }) => {
  const [texto, setTexto] = useState('');
  const [nivel, setNivel] = useState('');
  const c = useMemo(() => cohorteDe({ metadata, trimestres: modoEtapa === 'TODOS'
    ? trimestresDisponibles.filter((x) => mismoMomento(x, trimestreSeleccionado)) : [trimestreSeleccionado] }),
  [metadata, modoEtapa, trimestresDisponibles, trimestreSeleccionado]);

  if (!c) return <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-gray-600 max-w-3xl mx-auto">{t('cohSinDatos')}</div>;

  const niveles = c.totales.map((f) => f.nivel);
  const elegido = niveles.includes(nivel) ? nivel : '';
  const visibles = c.asignaturas.filter((f) => (!elegido || f.nivel === elegido) && (!texto || coincide(f.asignatura, texto)));
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <p className="text-sm text-gray-700 max-w-3xl">{t('cohDesc').replace('{curso}', formatearCursoAcademico(normalizarCurso(c.cursoAnterior)))}</p>
      <h3 className="text-md font-semibold text-gray-700 mt-6 mb-1">{t('cohPorCursos')}</h3>
      <Tabla filas={c.totales.filter((f) => f.mediaAntes !== null)} alumnos={c.alumnos} t={t} />

      <div className="flex flex-wrap items-center gap-3 mt-8 mb-1">
        <h3 className="text-md font-semibold text-gray-700 mr-2">{t('cohPorAsignaturas')}</h3>
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={t('evoBuscar')} aria-label={t('evoBuscar')} className={`${claseSelect} w-48`} />
        <select value={elegido} onChange={(e) => setNivel(e.target.value)} aria-label={t('filterByLevel')} className={`w-48 ${claseSelect}`}>
          <option value="">{t('cohTodosCursos')}</option>
          {niveles.map((n) => <option key={n} value={n}>{nivelAnterior(n)} → {n}</option>)}
        </select>
      </div>
      {visibles.length ? <Tabla filas={visibles} conAsignatura t={t} /> : <p className="text-center text-gray-500 py-8">{t('evoNingunaCumple')}</p>}
      {c.reservadas > 0 && <p className="mt-3 text-xs text-gray-500">{t('cohReservadas').replace('{n}', c.reservadas)}</p>}
      <p className="mt-3 text-xs text-gray-500 max-w-3xl">{t('cohNota')}</p>
    </div>
  );
};

export default EvolucionCohorte;
