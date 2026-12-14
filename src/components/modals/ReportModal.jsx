/**
 * Dashboard Académico - Modal de Configuración de Informe
 * Diseño Minimalista: Sin gradientes, botones con bordes oscuros
 */

import React from 'react';

/**
 * Checkbox con etiqueta estilizada - Estilo minimalista
 */
const CheckboxOption = ({ checked, onChange, label, disabled = false }) => (
  <label className={`flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-white transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      className="w-5 h-5 text-gray-900 rounded border-gray-300 focus:ring-2 focus:ring-gray-900 disabled:opacity-50"
    />
    <span className="text-sm text-gray-700">{label}</span>
  </label>
);

/**
 * Modal de configuración de informe PDF
 * @param {boolean} isOpen - Si el modal está visible
 * @param {Function} onClose - Callback al cerrar modal
 * @param {Object} config - Configuración del informe
 * @param {Function} onConfigChange - Callback al cambiar configuración
 * @param {Function} onGeneratePDF - Callback al generar PDF
 * @param {boolean} isGenerating - Si se está generando el PDF
 * @param {string} progressMessage - Mensaje de progreso durante generación
 * @param {Array} agrupacionesDisponibles - Lista de agrupaciones disponibles para filtrar
 * @param {number} trimestresCount - Número de trimestres cargados (para habilitar/deshabilitar evolución)
 * @param {Function} t - Función de traducción
 */
export const ReportModal = ({
  isOpen,
  onClose,
  config,
  onConfigChange,
  onGeneratePDF,
  isGenerating,
  progressMessage = '',
  agrupacionesDisponibles = [],
  trimestresCount = 1,
  evaluaciones = [],
  evaluacionActual = '',
  onEvaluacionChange,
  rotularMomento = (m) => m.clave,
  ficheros = [],
  variasEtapas = true,
  sinDepartamento = [],
  t
}) => {
  if (!isOpen) return null;
  const tipo = config.tipo || 'completo';

  // Helper para actualizar config
  const updateConfig = (key, value) => {
    onConfigChange({ ...config, [key]: value });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl border border-gray-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">{t('reportConfig')}</h2>
          <p className="text-sm text-gray-500 mt-1">{t('reportConfigDesc') || 'Configura el contenido del informe PDF'}</p>
        </div>

        <div className="p-6 space-y-6">
          {/* Qué informe. Lo primero: de esto depende todo lo demás. */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3">{t('infTipo')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3" role="radiogroup" aria-label={t('infTipo')}>
              {[['completo', 'infCompleto'], ['claustro', 'infClaustro'], ['departamentos', 'infDepartamentos']].map(([clave, rotulo]) => (
                <button key={clave} role="radio" aria-checked={tipo === clave} onClick={() => updateConfig('tipo', clave)}
                  className={`text-left rounded-lg border p-3 transition-colors ${tipo === clave
                    ? 'border-gray-900 ring-1 ring-gray-900 bg-white' : 'border-gray-200 bg-gray-50 hover:border-gray-400'}`}>
                  <span className="block text-sm font-semibold text-gray-900">{t(rotulo)}</span>
                  <span className="block text-xs text-gray-500 mt-1">{t(rotulo + 'Desc')}</span>
                </button>
              ))}
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm text-gray-700">
              {t('infEvaluacion')}
              <select value={evaluacionActual} onChange={(e) => onEvaluacionChange?.(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-900 bg-white">
                {evaluaciones.map((m) => <option key={m.clave} value={m.clave}>{rotularMomento(m)}</option>)}
              </select>
            </label>
            {tipo !== 'completo' && (
              <div className="mt-3 bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm text-gray-700 space-y-1">
                <p>{t('infEntran')} <strong>{ficheros.join(' · ')}</strong></p>
                {!variasEtapas && <p className="text-amber-700">{t('infFaltaEtapa')}</p>}
                {tipo === 'departamentos' && <p>{t('infOptativasFuera')}</p>}
                {tipo === 'departamentos' && sinDepartamento.length > 0 && (
                  <p className="text-amber-700">{t('infSinDepartamento')} <strong>{sinDepartamento.join(' · ')}</strong></p>
                )}
              </div>
            )}
            {tipo === 'departamentos' && (
              <div className="mt-3">
                <CheckboxOption checked={!!config.sinValoraciones}
                  onChange={(e) => updateConfig('sinValoraciones', e.target.checked)} label={t('infSinValoraciones')} />
                <p className="text-xs text-gray-500 pl-10">{t('infSinValoracionesDesc')}</p>
              </div>
            )}
            {/* El del claustro no lleva asignaturas sueltas: no le afecta. */}
            {tipo !== 'claustro' && (
              <div className="mt-3">
                <CheckboxOption checked={config.gruposPequenos !== false}
                  onChange={(e) => updateConfig('gruposPequenos', e.target.checked)} label={t('infGruposPequenos')} />
                <p className="text-xs text-gray-500 pl-10">{t('infGruposPequenosDesc')}</p>
              </div>
            )}
          </div>

          {/* Datos del centro */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-900 uppercase tracking-wide mb-2">
                {t('centerName')}
              </label>
              <input
                type="text"
                value={config.nombreCentro}
                onChange={(e) => updateConfig('nombreCentro', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-gray-900 focus:outline-none"
                placeholder={t('centerNamePlaceholder') || 'Nombre del conservatorio'}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-900 uppercase tracking-wide mb-2">
                {t('academicYear')}
              </label>
              <input
                type="text"
                value={config.cursoAcademico}
                onChange={(e) => updateConfig('cursoAcademico', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-gray-900 focus:outline-none"
                placeholder="2024-2025"
              />
            </div>
          </div>

          {tipo === 'completo' && (<>
          {/* Secciones del informe */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {t('reportSections') || 'Secciones del informe'}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 bg-gray-50 border border-gray-200 rounded-lg p-4">
              {/* Columna 1 */}
              <div className="space-y-1">
                <CheckboxOption
                  checked={config.incluirPortada !== false}
                  onChange={(e) => updateConfig('incluirPortada', e.target.checked)}
                  label={t('includeCover') || 'Portada'}
                />
                <CheckboxOption
                  checked={config.incluirAnalisisGlobal !== false}
                  onChange={(e) => updateConfig('incluirAnalisisGlobal', e.target.checked)}
                  label={t('includeGlobalAnalysis') || 'Análisis global de centro'}
                />
                <CheckboxOption
                  checked={config.incluirKPIs !== false}
                  onChange={(e) => updateConfig('incluirKPIs', e.target.checked)}
                  label={t('includeKPIs') || 'KPIs de centro'}
                />
                <CheckboxOption
                  checked={config.incluirMapaDispersion !== false}
                  onChange={(e) => updateConfig('incluirMapaDispersion', e.target.checked)}
                  label={t('includeScatterMap') || 'Mapa de dispersión'}
                />
              </div>

              {/* Columna 2 */}
              <div className="space-y-1">
                <CheckboxOption
                  checked={config.incluirEvolucionCorrelaciones !== false}
                  onChange={(e) => updateConfig('incluirEvolucionCorrelaciones', e.target.checked)}
                  label={t('includeCorrelationEvolution') || 'Evolución de correlaciones'}
                />
                <CheckboxOption
                  checked={config.incluirCorrelaciones !== false}
                  onChange={(e) => updateConfig('incluirCorrelaciones', e.target.checked)}
                  label={t('includeCorrelations') || 'Correlaciones (detalle)'}
                />
                <CheckboxOption
                  checked={config.incluirTablaNiveles !== false}
                  onChange={(e) => updateConfig('incluirTablaNiveles', e.target.checked)}
                  label={t('infTablaNiveles')}
                />
                <CheckboxOption
                  checked={config.incluirCohorte !== false}
                  onChange={(e) => updateConfig('incluirCohorte', e.target.checked)}
                  label={t('cohTitulo')}
                />
                <CheckboxOption
                  checked={!!config.incluirComparativaTransversal}
                  onChange={(e) => updateConfig('incluirComparativaTransversal', e.target.checked)}
                  label={t('infLineas')}
                />
                <CheckboxOption
                  checked={config.incluirDatosAsignaturas !== false}
                  onChange={(e) => updateConfig('incluirDatosAsignaturas', e.target.checked)}
                  label={t('includeSubjectData') || 'Datos de asignaturas'}
                />
                {/* Las que antes solo existían en pantalla. Van con el resto y
                    no en un apartado aparte: para quien genera el informe son
                    secciones como las demás, no una novedad. */}
                <CheckboxOption
                  checked={config.incluirIndice !== false}
                  onChange={(e) => updateConfig('incluirIndice', e.target.checked)}
                  label={t('includeIndex') || 'Índice'}
                />
                <CheckboxOption
                  checked={config.incluirSenales !== false}
                  onChange={(e) => updateConfig('incluirSenales', e.target.checked)}
                  label={t('infSenalesTitulo') || 'Qué merece mirarse'}
                />
                <CheckboxOption
                  checked={config.incluirNotaMetodologica !== false}
                  onChange={(e) => updateConfig('incluirNotaMetodologica', e.target.checked)}
                  label={t('metTitulo') || 'Cómo hay que leer este informe'}
                />
                <CheckboxOption
                  checked={config.incluirFicha !== false}
                  onChange={(e) => updateConfig('incluirFicha', e.target.checked)}
                  label={t('fichaTitulo') || 'En qué se basa este informe'}
                />
                <CheckboxOption
                  checked={config.incluirAlertas !== false}
                  onChange={(e) => updateConfig('incluirAlertas', e.target.checked)}
                  label={t('alrTitulo') || 'Alertas a lo largo del curso'}
                />
                <CheckboxOption
                  checked={config.incluirEntreCursos !== false}
                  onChange={(e) => updateConfig('incluirEntreCursos', e.target.checked)}
                  label={t('entreCursosTitulo') || 'Comparación con cursos anteriores'}
                />
                <CheckboxOption
                  checked={config.incluirFamilias !== false}
                  onChange={(e) => updateConfig('incluirFamilias', e.target.checked)}
                  label={t('fam_titulo') || 'Familias de asignaturas'}
                />
                <CheckboxOption
                  checked={config.incluirSelecciones !== false}
                  onChange={(e) => updateConfig('incluirSelecciones', e.target.checked)}
                  label={t('statistics') || 'Estadísticas'}
                />
              </div>
            </div>
          </div>

          {/* Análisis de dificultad (solo si datos de asignaturas está activo) */}
          {config.incluirDatosAsignaturas !== false && (
            <div className="pl-4 border-l-2 border-gray-300">
              <CheckboxOption
                checked={config.incluirDificultad !== false}
                onChange={(e) => updateConfig('incluirDificultad', e.target.checked)}
                label={t('includeDifficulty') || 'Incluir análisis de dificultad detallado'}
              />
            </div>
          )}

          {/* Análisis adicionales */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Análisis adicionales
            </h3>

            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-1">
              <CheckboxOption
                checked={config.incluirAnalisisTendencias !== false}
                onChange={(e) => updateConfig('incluirAnalisisTendencias', e.target.checked)}
                label={t('includeTrendAnalysis') || 'Análisis de tendencias'}
              />
              <div className="flex items-center gap-2">
                <CheckboxOption
                  checked={!!config.incluirEvolucionNotas && trimestresCount >= 2}
                  onChange={(e) => updateConfig('incluirEvolucionNotas', e.target.checked)}
                  disabled={trimestresCount < 2}
                  label={t('includeGradeEvolution') || 'Evolución de notas medias'}
                />
                {trimestresCount < 2 && (
                  <span className="text-xs text-gray-600 bg-gray-200 px-2 py-0.5 rounded-full">
                    {t('requiresMultipleTrm') || 'Requiere 2+ trimestres'}
                  </span>
                )}
              </div>
              <CheckboxOption
                checked={!!config.incluirDistribucionNotas}
                onChange={(e) => updateConfig('incluirDistribucionNotas', e.target.checked)}
                label={t('includeDistributionCharts') || 'Distribución de notas por asignatura'}
              />
            </div>
          </div>

          {/* Filtro por agrupaciones */}
          {agrupacionesDisponibles.length > 0 && (
            <div>
              <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                {t('filterByGroups') || 'Filtrar por agrupaciones'}
              </h3>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <input
                    type="checkbox"
                    checked={config.filtroAgrupaciones == null}
                    onChange={(e) => {
                      if (e.target.checked) {
                        updateConfig('filtroAgrupaciones', null);
                      } else {
                        updateConfig('filtroAgrupaciones', []);
                      }
                    }}
                    className="w-4 h-4 text-gray-900 rounded border-gray-300 focus:ring-2 focus:ring-gray-900"
                  />
                  <span className="text-sm font-medium text-gray-900">
                    {t('allGroups') || 'Todas las agrupaciones'}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 pl-4 border-l-2 border-gray-300">
                  {agrupacionesDisponibles.map((grupo) => (
                    <label key={grupo} className={`flex items-center gap-2 p-1.5 rounded transition-colors ${config.filtroAgrupaciones == null ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-white'}`}>
                      <input
                        type="checkbox"
                        checked={config.filtroAgrupaciones?.includes(grupo) || false}
                        onChange={(e) => {
                          const currentFilters = config.filtroAgrupaciones || [];
                          if (e.target.checked) {
                            updateConfig('filtroAgrupaciones', [...currentFilters, grupo]);
                          } else {
                            updateConfig('filtroAgrupaciones', currentFilters.filter(g => g !== grupo));
                          }
                        }}
                        disabled={config.filtroAgrupaciones == null}
                        className="w-4 h-4 text-gray-900 rounded border-gray-300 focus:ring-2 focus:ring-gray-900 disabled:opacity-50"
                      />
                      <span className={`text-sm ${config.filtroAgrupaciones == null ? 'text-gray-400' : 'text-gray-700'}`}>
                        {grupo}
                      </span>
                    </label>
                  ))}
                </div>

                <p className="text-xs text-gray-500 mt-3">
                  {t('groupFilterInfo') || 'Selecciona agrupaciones específicas o deja "Todas" para incluir todo.'}
                </p>
              </div>
            </div>
          )}

          </>)}

          {/* Información sobre orientación */}
          {tipo === 'completo' && (
          <div className="bg-gray-100 border border-gray-200 rounded-lg p-4 flex items-start gap-3">
            <svg className="w-5 h-5 text-gray-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="text-sm text-gray-900 font-medium">
                {t('landscapeInfo') || 'Formato horizontal'}
              </p>
              <p className="text-xs text-gray-600 mt-1">
                {t('landscapeInfoDesc') || 'El informe se generará en formato horizontal (A4 apaisado) para mejor visualización de gráficas.'}
              </p>
            </div>
          </div>
          )}
        </div>

        {/* Botones */}
        <div className="p-6 border-t border-gray-200 flex gap-3 justify-end">
          <button
            onClick={onClose}
            disabled={isGenerating}
            className="px-6 py-3 bg-white border-2 border-gray-900 text-gray-900 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
          >
            {t('cancel')}
          </button>
          <button
            onClick={onGeneratePDF}
            disabled={isGenerating}
            className="px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-black transition-colors font-medium disabled:opacity-50 flex items-center gap-2 min-w-[180px] justify-center"
          >
            {isGenerating ? (
              <>
                <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="text-sm">{progressMessage || t('generating')}</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {t('generatePDF')}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReportModal;
