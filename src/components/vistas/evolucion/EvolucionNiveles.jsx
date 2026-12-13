/* Evolución, segunda pestaña: cada asignatura, de 1.º al último curso
 *
 * Una tabla en vez de dos gráficas por asignatura. Las gráficas siguen estando:
 * se abren al pulsar la fila, y se pueden abrir varias. Las cuentas vienen
 * hechas de `nucleo/transversal.js`, que es de donde las lee también el informe.
 */

import React, { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { filasTransversales, filtrarFilas, ordenarFilas, tendenciaDe, valoracionDeCelda,
         SIN_FILTROS } from '../../../nucleo/transversal.js';
import { TENDENCIAS, MINIMO_TENDENCIA, LECTURAS_DE_TENDENCIA, lecturaDeTendencia } from '../../../nucleo/estadistica.js';
import { familiasDisponibles } from '../../../nucleo/agrupaciones.js';
import { mismoMomento } from '../../../nucleo/texto.js';
import { SelectorMedida, conUnidad } from './SelectorMedida.jsx';

const claseSelect = 'px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-gray-900';
const FONDO = { mal: 'bg-red-100 text-red-900', bien: 'bg-green-100 text-green-900' };
/* Las claves de familia llegan en minúsculas y pegadas, como en el analizador. */
const nombreDeFamilia = (f, t) => ({ noespecialidad: t('nonSpecialties'), teoricatroncal: t('theoreticalCore') }[f]
  || f.charAt(0).toUpperCase() + f.slice(1));

/* El patrón en llano. «Valle» y «pico» dicen más que «cambia mucho», así que
   en la etiqueta se cuentan; para filtrar van juntos. */
const rotuloLlano = (tipo, t) => (tipo === 'valle' ? t('evoBajaYSube') : tipo === 'pico' ? t('evoSubeYBaja')
  : t('evoLectura_' + lecturaDeTendencia(tipo)));

const Etiqueta = ({ tipo, medida, getTrendInfo, t, exacta }) => {
  if (tipo === 'insuficiente') return <span className="text-xs text-gray-400">{t('evoPocosDatos')}</span>;
  const info = getTrendInfo(tipo, medida === 'suspendidos');
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${info.color}`}
      title={`${info.label}: ${info.desc}`}>
      <span>{info.icono}</span><span>{exacta ? info.label : rotuloLlano(tipo, t)}</span>
    </span>
  );
};

const Globo = ({ active, payload, medida, t }) => {
  if (!active || !payload || !payload[0]) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white p-3 border border-gray-300 rounded-lg text-sm">
      <p className="font-semibold text-gray-900">{d.nivel}</p>
      <p className="text-gray-700">{conUnidad(d[medida], medida)} · {d.registros} {t('evoNotas')}</p>
    </div>
  );
};

const Grafica = ({ fila, medida, getTrendInfo, t }) => {
  const color = medida === 'suspendidos' ? '#ef4444' : '#1a1a2e';
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h4 className="text-sm font-semibold text-gray-700">{t(medida === 'suspendidos' ? 'failedEvolution' : 'averageEvolution')}</h4>
        <Etiqueta tipo={tendenciaDe(fila, medida).tipo} medida={medida} getTrendInfo={getTrendInfo} t={t} exacta />
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={fila.puntos} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="nivel" stroke="#64748b" padding={{ left: 15, right: 15 }} />
          {medida === 'suspendidos'
            ? <YAxis stroke="#64748b" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            : <YAxis stroke="#64748b" domain={[0, 10]} ticks={[0, 2, 4, 5, 6, 8, 10]} />}
          <Tooltip content={<Globo medida={medida} t={t} />} />
          <Line type="monotone" dataKey={medida} stroke={color} strokeWidth={3} dot={{ fill: color, r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

const PATRONES = Object.keys(TENDENCIAS);

export const EvolucionNiveles = ({ agrupacionesCompletas = {}, datosCompletos, filtros, getTrendInfo, medida, modoEtapa,
  nivelesSinGlobalEtapa, setFiltros, setMedida, t, todasLasAsignaturas, trimestreSeleccionado, trimestresDisponibles, umbrales }) => {
  const [abiertas, setAbiertas] = useState([]);
  const [masFiltros, setMasFiltros] = useState(false);
  const [orden, setOrden] = useState({ columna: null, asc: true });

  const filas = useMemo(() => filasTransversales({ datosCompletos, trimestresDisponibles, trimestre: trimestreSeleccionado,
    modoEtapa, asignaturas: todasLasAsignaturas, niveles: nivelesSinGlobalEtapa }),
  [datosCompletos, trimestresDisponibles, trimestreSeleccionado, modoEtapa, todasLasAsignaturas, nivelesSinGlobalEtapa]);

  /* En modo TODOS, las familias de los dos ficheros del momento. */
  const agrupaciones = useMemo(() => Object.assign({}, ...(modoEtapa === 'TODOS'
    ? trimestresDisponibles.filter((x) => mismoMomento(x, trimestreSeleccionado)) : [trimestreSeleccionado])
    .map((x) => agrupacionesCompletas[x] || {})), [agrupacionesCompletas, modoEtapa, trimestresDisponibles, trimestreSeleccionado]);
  const familias = useMemo(() => familiasDisponibles(agrupaciones), [agrupaciones]);

  if (!trimestreSeleccionado) return null;

  const visibles = ordenarFilas(filtrarFilas(filas, { filtros, medida, agrupaciones }), { ...orden, medida });
  const cambiar = (cambio) => setFiltros({ ...filtros, ...cambio });
  const hayFiltros = JSON.stringify({ ...SIN_FILTROS, ...filtros }) !== JSON.stringify(SIN_FILTROS);
  const exactos = filtros.elegidas.length + (filtros.tipoMedia !== 'all') + (filtros.tipoSuspensos !== 'all');
  const alternar = (a) => setAbiertas((l) => (l.includes(a) ? l.filter((x) => x !== a) : [...l, a]));
  /* El primer clic pone lo peor arriba, que es a lo que se viene. */
  const ordenarPor = (columna) => setOrden((o) => {
    const primero = columna === 'asignatura' || medida === 'notaMedia';
    if (o.columna !== columna) return { columna, asc: primero };
    return o.asc === primero ? { columna, asc: !primero } : { columna: null, asc: true };
  });
  const flecha = (c) => (orden.columna === c ? (orden.asc ? ' ↑' : ' ↓') : '');
  const cabecera = 'px-2 py-3 text-xs font-bold text-gray-900 hover:bg-gray-100 cursor-pointer whitespace-nowrap';

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <SelectorMedida medida={medida} setMedida={setMedida} t={t} />
        <input type="search" value={filtros.texto} onChange={(e) => cambiar({ texto: e.target.value })}
          placeholder={t('evoBuscar')} aria-label={t('evoBuscar')} className={`${claseSelect} w-48`} />
        {familias.length > 0 && (
          <select value={familias.includes(filtros.familia) ? filtros.familia : ''} onChange={(e) => cambiar({ familia: e.target.value })}
            aria-label={t('fam_colFamilia')} className={`w-48 ${claseSelect}`}>
            <option value="">{t('evoTodasFamilias')}</option>
            {familias.map((f) => <option key={f} value={f}>{nombreDeFamilia(f, t)}</option>)}
          </select>
        )}
        <select value={filtros.lectura} onChange={(e) => cambiar({ lectura: e.target.value })} aria-label={t('trend')} className={`w-48 ${claseSelect}`}>
          <option value="">{t('evoLecturaTodas')}</option>
          {LECTURAS_DE_TENDENCIA.map((l) => <option key={l} value={l}>{t('evoLectura_' + l)}</option>)}
        </select>
        <button onClick={() => setMasFiltros((v) => !v)} aria-expanded={masFiltros}
          className="px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100">
          {t('evoMasFiltros')}{exactos ? ` (${exactos})` : ''} {masFiltros ? '▴' : '▾'}
        </button>
        {hayFiltros && (
          <button onClick={() => setFiltros(SIN_FILTROS)} className="text-sm text-gray-600 underline hover:text-gray-900">{t('evoQuitarFiltros')}</button>
        )}
      </div>

      {masFiltros && (
        <div className="mt-3 bg-gray-50 rounded-lg p-4 border border-gray-200 space-y-4">
          <div className="flex flex-wrap gap-4">
            {[['tipoMedia', 'notaMedia', 'averageEvolution'], ['tipoSuspensos', 'suspendidos', 'failedEvolution']].map(([campo, m, rotulo]) => (
              <label key={campo} className="text-sm font-medium text-gray-700 flex items-center gap-2">
                {t(rotulo)}
                <select value={filtros[campo]} onChange={(e) => cambiar({ [campo]: e.target.value })} className={claseSelect}>
                  <option value="all">{t('allTrends')}</option>
                  {PATRONES.map((p) => {
                    const info = getTrendInfo(p, m === 'suspendidos');
                    return <option key={p} value={p}>{info.icono} {info.label}</option>;
                  })}
                </select>
              </label>
            ))}
          </div>
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">{t('evoElegidas')}</p>
            <div className="flex flex-wrap gap-1.5">
              {filas.map(({ asignatura }) => {
                const si = filtros.elegidas.includes(asignatura);
                return (
                  <button key={asignatura} aria-pressed={si}
                    onClick={() => cambiar({ elegidas: si ? filtros.elegidas.filter((a) => a !== asignatura) : [...filtros.elegidas, asignatura] })}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium ${si ? 'bg-gray-900 text-white' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-100'}`}>
                    {asignatura}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <p className="mt-4 text-xs text-gray-500 max-w-3xl">{t('evoTablaAyuda')}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
        <span>{t('evoCuantas').replace('{n}', visibles.length).replace('{total}', filas.length)}</span>
        <span className="flex flex-wrap items-center gap-3">
          <span className="px-2 py-0.5 rounded bg-red-100 text-red-900">
            {medida === 'suspendidos' ? `≥ ${umbrales.suspensosAlerta}%` : `< ${umbrales.mediaCritica}`}</span>
          <span className="px-2 py-0.5 rounded bg-green-100 text-green-900">
            {medida === 'suspendidos' ? `≤ ${100 - umbrales.aprobadosMinimo}%` : `≥ ${umbrales.mediaFacil}`}</span>
          <span className="text-gray-400">{t('evoLeyendaPocos').replace('{n}', MINIMO_TENDENCIA)}</span>
        </span>
      </div>

      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-gray-900">
              <th scope="col" onClick={() => ordenarPor('asignatura')} title={t('evoOrdenar')} className={`${cabecera} text-left`}>{t('subject')}{flecha('asignatura')}</th>
              {nivelesSinGlobalEtapa.map((n) => (
                <th scope="col" key={n} onClick={() => ordenarPor(n)} title={t('evoOrdenar')} className={`${cabecera} text-center`}>{n}{flecha(n)}</th>
              ))}
              <th scope="col" className="px-2 py-3 text-xs font-bold text-gray-900 text-left">{t('evoAlAvanzar')}</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((f) => {
              const abierta = abiertas.includes(f.asignatura);
              return (
                <React.Fragment key={f.asignatura}>
                  <tr onClick={() => alternar(f.asignatura)}
                    className={`border-b border-gray-200 cursor-pointer hover:bg-gray-50 ${abierta ? 'bg-gray-50' : ''}`}>
                    <th scope="row" className="px-2 py-2 text-left">
                      <button aria-expanded={abierta} className={`text-sm text-left ${f.agregado ? 'font-bold text-gray-900' : 'font-medium text-gray-800'}`}>
                        <span className="inline-block w-4 text-gray-400">{abierta ? '▾' : '▸'}</span>{f.asignatura}
                      </button>
                    </th>
                    {f.celdas.map((c, i) => {
                      const fondo = FONDO[valoracionDeCelda(c, medida, umbrales)];
                      return (
                        <td key={nivelesSinGlobalEtapa[i]} className="px-1 py-1 text-center">
                          {c ? (
                            <span title={`${c.registros} ${t('evoNotas')}`}
                              className={`block rounded-md px-1 py-1 text-sm leading-tight tabular-nums ${fondo ? fondo + ' font-semibold' : (c.pocos ? 'text-gray-400' : 'text-gray-800')}`}>
                              {conUnidad(c[medida], medida)}
                              <span className="block text-[10px] leading-tight font-normal opacity-60">{c.registros}</span>
                            </span>
                          ) : <span className="text-gray-300">·</span>}
                        </td>
                      );
                    })}
                    <td className="px-2 py-2"><Etiqueta tipo={tendenciaDe(f, medida).tipo} medida={medida} getTrendInfo={getTrendInfo} t={t} /></td>
                  </tr>
                  {abierta && (
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <td colSpan={nivelesSinGlobalEtapa.length + 2} className="p-4">
                        {f.puntos.length < 2
                          ? <p className="text-sm text-gray-500">{t('evoUnSoloCurso')}</p>
                          : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                              <Grafica fila={f} medida="notaMedia" getTrendInfo={getTrendInfo} t={t} />
                              <Grafica fila={f} medida="suspendidos" getTrendInfo={getTrendInfo} t={t} />
                            </div>
                          )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        {!visibles.length && <p className="text-center text-gray-500 py-8">{t('evoNingunaCumple')}</p>}
      </div>
    </div>
  );
};

export default EvolucionNiveles;
