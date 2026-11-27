export interface NavItem {
  path: string;
  label: string;
  icon: string;
  group: 'Aprender' | 'Herramientas' | 'Practicar' | 'Personal';
  key?: string; // atajo Alt+tecla
}

export const NAV: NavItem[] = [
  { path: '/', label: 'Inicio', icon: 'home', group: 'Aprender', key: '1' },
  { path: '/academia', label: 'Academia', icon: 'book', group: 'Aprender', key: '2' },
  { path: '/laboratorio', label: 'Laboratorio', icon: 'flask', group: 'Aprender', key: '3' },
  { path: '/tutor', label: 'Tutor', icon: 'tutor', group: 'Aprender' },
  { path: '/calculadora', label: 'Calculadora', icon: 'calc', group: 'Herramientas', key: '4' },
  { path: '/graficador', label: 'Graficador', icon: 'chart', group: 'Herramientas', key: '5' },
  { path: '/simulador', label: 'Probabilidad', icon: 'dice', group: 'Herramientas', key: '6' },
  { path: '/distribuciones', label: 'Distribuciones', icon: 'bell', group: 'Herramientas' },
  { path: '/datos', label: 'Explorador de datos', icon: 'table', group: 'Herramientas', key: '7' },
  { path: '/formulario', label: 'Formulario', icon: 'sigma', group: 'Herramientas' },
  { path: '/medica', label: 'Estadística médica', icon: 'heart', group: 'Herramientas' },
  { path: '/ejercicios', label: 'Ejercicios', icon: 'list', group: 'Practicar', key: '8' },
  { path: '/simulacros', label: 'Simulacros', icon: 'timer', group: 'Practicar' },
  { path: '/cuaderno', label: 'Cuaderno', icon: 'note', group: 'Personal', key: '9' },
  { path: '/progreso', label: 'Progreso', icon: 'progress', group: 'Personal' },
  { path: '/configuracion', label: 'Configuración', icon: 'gear', group: 'Personal' },
];

/** Pestañas de la barra inferior del iPhone (alcance del pulgar); el resto, en «Más». */
export const TAB_PATHS = ['/', '/academia', '/laboratorio', '/ejercicios'];

export function activeNav(path: string): NavItem {
  if (path === '/') return NAV[0];
  return [...NAV].filter((n) => n.path !== '/').sort((a, b) => b.path.length - a.path.length).find((n) => path.startsWith(n.path)) ?? NAV[0];
}
