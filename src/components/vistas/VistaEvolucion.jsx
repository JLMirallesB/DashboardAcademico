/* Evolución: tres preguntas, tres pestañas
 *
 * Hasta el 13/12/2026 las dos iban una debajo de otra en la misma página: la
 * gráfica del curso arriba y, debajo, dos gráficas por asignatura, todas
 * abiertas. Con datos reales eran 89 gráficas y 59 pantallas de altura en
 * profesional, y los controles de una parte parecían de la otra.
 *
 *  · «A lo largo del curso» recorre los MOMENTOS: no obedece a la evaluación
 *    elegida arriba.
 *  · «De 1.º a 4.º» es la foto de UNA evaluación, la de la barra de arriba, que
 *    en esta pestaña vuelve a ser un desplegable.
 *  · «Los mismos alumnos» sigue a cada uno de un año a otro, también en la
 *    evaluación elegida arriba.
 *
 * Qué pestaña está abierta lo guarda el componente principal, porque de eso
 * depende lo que tiene que decir la barra de contexto.
 */

import React from 'react';
import { EvolucionTiempo } from './evolucion/EvolucionTiempo.jsx';
import { EvolucionNiveles } from './evolucion/EvolucionNiveles.jsx';
import { EvolucionCohorte } from './evolucion/EvolucionCohorte.jsx';

export const VistaEvolucion = ({ pestana, setPestana, t, modoEtapa, ...resto }) => {
  const pestanas = [
    { clave: 'tiempo', titulo: t('evoPestanaTiempo'), desc: t('evoPestanaTiempoDesc') },
    { clave: 'niveles', titulo: t('evoPestanaNiveles' + modoEtapa), desc: t('evoPestanaNivelesDesc') },
    { clave: 'cohorte', titulo: t('cohTitulo'), desc: t('cohPestanaDesc') }
  ];
  return (
    <div className="max-w-7xl mx-auto pb-24">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5" role="tablist">
        {pestanas.map((p) => {
          const activa = p.clave === pestana;
          return (
            <button key={p.clave} role="tab" aria-selected={activa} onClick={() => setPestana(p.clave)}
              className={`text-left rounded-xl border px-5 py-4 transition-colors ${activa
                ? 'bg-white border-gray-900 ring-1 ring-gray-900'
                : 'bg-gray-50 border-gray-200 hover:bg-white hover:border-gray-400'}`}>
              <span className={`block text-base font-semibold ${activa ? 'text-gray-900' : 'text-gray-600'}`}>{p.titulo}</span>
              <span className="block text-sm text-gray-500 mt-0.5">{p.desc}</span>
            </button>
          );
        })}
      </div>
      {pestana === 'niveles' && <EvolucionNiveles t={t} modoEtapa={modoEtapa} {...resto} />}
      {pestana === 'cohorte' && <EvolucionCohorte t={t} modoEtapa={modoEtapa} {...resto} />}
      {pestana === 'tiempo' && <EvolucionTiempo t={t} modoEtapa={modoEtapa} {...resto} />}
    </div>
  );
};

export default VistaEvolucion;
