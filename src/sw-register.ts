/** Registro del Service Worker con actualización controlada (el usuario decide cuándo recargar). */
import { toast } from './ui/controls';

export let updateAvailable: (() => void) | null = null;
const listeners = new Set<() => void>();
export function onUpdate(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function registerSW() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      const notify = (w: ServiceWorker) => {
        updateAvailable = () => {
          w.postMessage({ type: 'SKIP_WAITING' });
        };
        listeners.forEach((l) => l());
        toast('Hay una nueva versión disponible. Actualízala desde Configuración.');
      };
      if (reg.waiting && navigator.serviceWorker.controller) notify(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) notify(nw);
        });
      });
      let reloaded = false;
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // En la primera instalación no se recarga: solo al aceptar una actualización.
        if (reloaded || !hadController) return;
        reloaded = true;
        location.reload();
      });
    } catch (e) {
      console.warn('Service Worker no registrado:', e);
    }
  });
}

export async function checkForUpdate(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return false;
  await reg.update();
  return !!reg.waiting || !!reg.installing;
}
