import { useEffect, useState } from 'react';
import { useStore, updateSettings, exportBackup, validateBackup, restoreBackup, resetAll, defaultSettings, SCHEMA_VERSION } from '../storage/store';
import { getBackend, requestPersistence, isPersisted, storageEstimate } from '../storage/idb';
import { PageHeader, Seg, Slider, Note, downloadText, pickFile, toast } from '../ui/controls';
import { QUANTILE_METHODS, QuantileMethod } from '../core/math/quantiles';
import { Icon } from '../ui/Icon';
import { checkForUpdate, onUpdate, updateAvailable } from '../sw-register';
import { fmt } from '../core/math/format';

const ACCENTS = ['#0a84ff', '#30b37a', '#ff9f0a', '#e5484d', '#8e6cef', '#00a3bf', '#c76b98', '#1d1d1f'];

export default function Settings() {
  const s = useStore((st) => st.settings);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [est, setEst] = useState<{ usage: number; quota: number } | null>(null);
  const [upd, setUpd] = useState(!!updateAvailable);
  useEffect(() => {
    isPersisted().then(setPersisted);
    storageEstimate().then(setEst);
    return onUpdate(() => setUpd(true));
  }, []);
  const doBackup = () => downloadText(`statistics-lab-copia-${new Date().toISOString().slice(0, 10)}.json`, exportBackup(), 'application/json');
  const doRestore = async () => {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    const v = validateBackup(await f.text());
    if (!v.ok) return toast(v.reason);
    if (!confirm('La restauración reemplazará tu progreso, apuntes y ajustes actuales por los de la copia. ¿Continuar?')) return;
    try {
      await restoreBackup(v.data);
      toast('Copia de seguridad restaurada');
    } catch {
      toast('No se pudo restaurar la copia. Tus datos actuales se conservaron.');
    }
  };
  const doReset = async () => {
    if (!confirm('Esto borrará permanentemente todo tu progreso, apuntes, tarjetas y datos guardados en este dispositivo. ¿Seguro? Te recomendamos exportar antes una copia.')) return;
    try {
      await resetAll();
      toast('Datos borrados');
    } catch {
      toast('No se pudieron borrar los datos guardados.');
    }
  };
  return (
    <>
      <PageHeader title="Configuración" lead="Apariencia, accesibilidad, convenciones matemáticas, almacenamiento y copias de seguridad." />
      <div className="grid two">
        <section className="card stack">
          <h3 style={{ margin: 0 }}>Apariencia</h3>
          <Seg label="Tema" value={s.theme} onChange={(v) => updateSettings({ theme: v })} options={[{ value: 'auto', label: 'Automático' }, { value: 'claro', label: 'Claro' }, { value: 'oscuro', label: 'Oscuro' }]} />
          <div className="stack" style={{ gap: 6 }}>
            <span className="faint" style={{ fontWeight: 600 }}>Color de acento</span>
            <div className="row" style={{ gap: 8 }}>
              {ACCENTS.map((c) => <button key={c} aria-label={`Color ${c}`} aria-pressed={s.accent === c} onClick={() => updateSettings({ accent: c })} style={{ width: 34, height: 34, borderRadius: '50%', background: c, border: s.accent === c ? '3px solid var(--text)' : '2px solid var(--line)', cursor: 'pointer' }} />)}
              <input type="color" value={s.accent} onChange={(e) => updateSettings({ accent: e.target.value })} aria-label="Color personalizado" style={{ width: 40, height: 34, border: 0, background: 'none' }} />
            </div>
          </div>
          <Slider label="Tamaño del texto" value={s.textScale} min={0.85} max={1.4} step={0.05} onChange={(v) => updateSettings({ textScale: v })} format={(v) => fmt(v * 100, 0) + ' %'} />
          <label className="check"><input type="checkbox" checked={s.showExtensions} onChange={(e) => updateSettings({ showExtensions: e.target.checked })} /> Mostrar ampliaciones pedagógicas en la Academia</label>
        </section>
        <section className="card stack">
          <h3 style={{ margin: 0 }}>Accesibilidad</h3>
          <Seg label="Reducir movimiento" value={s.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} options={[{ value: 'auto', label: 'Según el sistema' }, { value: 'si', label: 'Sí' }, { value: 'no', label: 'No' }]} />
          <Seg label="Paleta de las gráficas" value={s.palette} onChange={(v) => updateSettings({ palette: v })} options={[{ value: 'estandar', label: 'Estándar' }, { value: 'daltonismo', label: 'Apta para daltonismo' }, { value: 'alto-contraste', label: 'Alto contraste' }]} />
          <div className="row" style={{ gap: 4 }}>{[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <span key={i} style={{ width: 26, height: 14, borderRadius: 3, background: `var(--c${i})` }} />)}</div>
          <p className="faint" style={{ margin: 0 }}>Las gráficas no usan solo el color: también líneas discontinuas, formas y etiquetas, y todas ofrecen una tabla alternativa y una descripción textual. Navegación por teclado: Tab, ⌘/Ctrl + K para buscar, Alt + 1…9 para las secciones.</p>
        </section>
        <section className="card stack">
          <h3 style={{ margin: 0 }}>Convenciones matemáticas</h3>
          <Slider label="Decimales mostrados" value={s.digits} min={0} max={10} onChange={(v) => updateSettings({ digits: v })} />
          <p className="faint" style={{ margin: 0 }}>Solo afecta a la presentación: los cálculos internos usan precisión completa (doble precisión, sumas compensadas y fracciones exactas cuando procede).</p>
          <label className="field"><span>Convención predeterminada para cuartiles y percentiles</span>
            <select className="input" value={s.quantileMethod} onChange={(e) => updateSettings({ quantileMethod: e.target.value as QuantileMethod })}>{QUANTILE_METHODS.map((q) => <option key={q.id} value={q.id}>{q.name} — {q.usedBy}</option>)}</select>
          </label>
          <p className="faint" style={{ margin: 0 }}>Moda: si todos los valores tienen la misma frecuencia, el conjunto se considera «sin moda».</p>
          <Slider label="Objetivo diario de ejercicios" value={s.dailyGoal} min={1} max={60} onChange={(v) => updateSettings({ dailyGoal: v })} />
          <button className="btn small ghost" onClick={() => updateSettings({ ...defaultSettings })}>Restablecer ajustes</button>
        </section>
        <section className="card stack">
          <h3 style={{ margin: 0 }}>Datos y copias de seguridad</h3>
          <Note kind="warning">Tus datos se guardan solo en este navegador/dispositivo ({getBackend() === 'indexeddb' ? 'IndexedDB' : getBackend() === 'localstorage' ? 'almacenamiento local' : 'memoria temporal'}). El sistema operativo puede borrarlos si falta espacio o si se borran los datos del navegador (en iPhone/iPad, Safari puede eliminar datos de sitios no usados durante semanas si no se instala la app en la pantalla de inicio). Exporta copias de seguridad con regularidad.</Note>
          <div className="row">
            <button className="btn primary" onClick={doBackup}><Icon name="download" size={16} /> Exportar copia (.json)</button>
            <button className="btn" onClick={doRestore}><Icon name="upload" size={16} /> Restaurar copia</button>
          </div>
          <div className="row">
            <span className="faint">Almacenamiento persistente: {persisted === null ? 'no disponible en este navegador' : persisted ? 'concedido' : 'no concedido'}</span>
            {persisted === false && <button className="btn small" onClick={async () => { const r = await requestPersistence(); setPersisted(r); toast(r ? 'Almacenamiento persistente concedido' : 'El navegador no concedió el permiso'); }}>Solicitar</button>}
          </div>
          {est && <span className="faint">Espacio usado: {fmt(est.usage / 1024 / 1024, 2)} MB de {fmt(est.quota / 1024 / 1024, 0)} MB disponibles.</span>}
          <span className="faint">Versión del esquema de datos: {SCHEMA_VERSION} (las copias antiguas se migran automáticamente).</span>
          <button className="btn danger" onClick={doReset}><Icon name="trash" size={16} /> Borrar todos mis datos…</button>
        </section>
        <section className="card stack">
          <h3 style={{ margin: 0 }}>Aplicación y funcionamiento sin conexión</h3>
          <p className="muted" style={{ margin: 0 }}>Tras la primera carga, todos los recursos (código, fórmulas KaTeX, tipografías matemáticas) quedan guardados en la caché del dispositivo y la aplicación funciona sin internet. No usa servidores, cuentas, rastreadores ni APIs externas.</p>
          <div className="row">
            <button className="btn" onClick={async () => { const has = await checkForUpdate(); toast(has ? 'Descargando actualización…' : 'Tienes la última versión disponible'); }}>Buscar actualizaciones</button>
            {upd && <button className="btn primary" onClick={() => updateAvailable?.()}>Instalar la nueva versión y recargar</button>}
          </div>
          <details><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Cómo instalar la aplicación</summary>
            <ul style={{ paddingLeft: 18 }}>
              <li><b>iPhone / iPad (Safari):</b> botón Compartir → «Añadir a pantalla de inicio».</li>
              <li><b>Android (Chrome):</b> menú ⋮ → «Instalar aplicación».</li>
              <li><b>Windows / macOS (Chrome o Edge):</b> icono de instalación en la barra de direcciones, o menú → «Instalar Statistics Lab».</li>
              <li><b>macOS (Safari 17+):</b> Archivo → «Añadir al Dock».</li>
            </ul>
          </details>
          <span className="faint">Statistics Lab 1.0.0 · Contenido educativo original · Licencias en LICENSES.md</span>
        </section>
      </div>
    </>
  );
}
