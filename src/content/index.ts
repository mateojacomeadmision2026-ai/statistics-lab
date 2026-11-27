import { M1 } from './academy/m1';
import { M2 } from './academy/m2';
import { M3 } from './academy/m3';
import { M4 } from './academy/m4';
import { M5 } from './academy/m5';
import { M6 } from './academy/m6';
import type { Lesson, Module } from './types';

export const MODULES: Module[] = [M1, M2, M3, M4, M5, M6];
export const LESSONS: Lesson[] = MODULES.flatMap((m) => m.lessons);
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
export const moduleById = (id: number) => MODULES.find((m) => m.id === id);

export function nextLesson(id: string): Lesson | undefined {
  const i = LESSONS.findIndex((l) => l.id === id);
  return i >= 0 ? LESSONS[i + 1] : undefined;
}
export function prevLesson(id: string): Lesson | undefined {
  const i = LESSONS.findIndex((l) => l.id === id);
  return i > 0 ? LESSONS[i - 1] : undefined;
}

export { FORMULAS } from './formulas';
export { GLOSSARY } from './glossary';
export { VARIABLES } from './variables';
