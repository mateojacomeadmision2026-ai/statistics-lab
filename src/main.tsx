import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/app.css';
import { loadState } from './storage/store';
import { registerSW } from './sw-register';

const root = createRoot(document.getElementById('root')!);
loadState()
  .catch((e) => console.error('No se pudo cargar el estado local', e))
  .finally(() => root.render(<App />));
registerSW();
