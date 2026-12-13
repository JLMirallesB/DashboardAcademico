import React from 'react';

/** Nota media o % de suspensos. Es el mismo en las dos pestañas, y comparten
 *  la elección: quien está mirando suspensos sigue mirando suspensos. */
export const SelectorMedida = ({ medida, setMedida, t }) => (
  <div className="flex gap-1 bg-gray-100 p-1 rounded-lg" role="group" aria-label={t('evoMedida')}>
    {[['notaMedia', t('fam_colNotaMedia')], ['suspendidos', t('fam_colSuspensos')]].map(([clave, rotulo]) => (
      <button key={clave} onClick={() => setMedida(clave)} aria-pressed={medida === clave}
        className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
          medida === clave ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
        {rotulo}
      </button>
    ))}
  </div>
);

/** El valor con su unidad, o «—». Aquí y no en cada sitio, para que la tabla y
 *  el globo de la gráfica redondeen igual. */
export const conUnidad = (v, medida) =>
  (typeof v !== 'number' ? '—' : (medida === 'suspendidos' ? `${v.toFixed(1)}%` : v.toFixed(2)));
