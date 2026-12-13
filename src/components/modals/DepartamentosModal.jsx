import React from 'react';

/** Los informes de los departamentos, ya hechos: se miran uno a uno y se bajan
 *  los que hagan falta. Nada se descarga sin pedirlo. */
export const DepartamentosModal = ({ informes, onVer, onDescargar, onClose, t }) => {
  if (!informes) return null;
  /* De uno en uno y con un respiro: si se piden todas las descargas a la vez,
     el navegador se queda con la última. */
  const todos = async () => {
    for (const i of informes) { onDescargar(i); await new Promise((ok) => setTimeout(ok, 400)); }
  };
  const boton = 'px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-300 text-gray-800 hover:bg-gray-100';
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label={t('infListos')}>
      <div className="bg-white rounded-xl border border-gray-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200"><h2 className="text-2xl font-bold text-gray-900">{t('infListos')}</h2></div>
        <ul className="px-6 divide-y divide-gray-200">
          {informes.map((i) => (
            <li key={i.clave} className="py-3 flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-gray-900">{i.nombre}</span>
                <span className="block text-xs text-gray-500 truncate">{i.archivo} · {i.paginas} {t('pages')}</span>
              </span>
              <span className="flex gap-2 shrink-0">
                <button onClick={() => onVer(i)} className={boton}>{t('infVer')}</button>
                <button onClick={() => onDescargar(i)} className={boton}>{t('download')}</button>
              </span>
            </li>
          ))}
        </ul>
        <div className="p-6 border-t border-gray-200 flex items-center justify-between gap-4">
          <p className="text-xs text-gray-500">{t('infDescargarTodosNota')}</p>
          <span className="flex gap-3 shrink-0">
            <button onClick={onClose} className="px-5 py-2.5 border-2 border-gray-900 text-gray-900 rounded-lg hover:bg-gray-50 font-medium">{t('close')}</button>
            <button onClick={todos} className="px-5 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-black font-medium">{t('infDescargarTodos')}</button>
          </span>
        </div>
      </div>
    </div>
  );
};

export default DepartamentosModal;
