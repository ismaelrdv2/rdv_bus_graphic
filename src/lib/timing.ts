import type { AnimationStyle } from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

export function easeOutCubic(t: number): number {
  const value = clamp(t, 0, 1);
  return 1 - (1 - value) ** 3;
}

export interface SceneMotion {
  alpha:number;
  shiftX:number;
  /** Escala do Zoom de Estúdio: 0,82 → 1 → 0,82. */
  scale:number;
  /** Área visível para Cortina e Revelação Central: 0 → 1 → 0. */
  reveal:number;
}
export function motionAt(time: number, duration: number, animation: AnimationStyle): SceneMotion {
  if (animation === 'none' || animation === 'legacy')
    return { alpha:1, shiftX:0, scale:1, reveal:1 };
  const safeDuration = Math.max(.01,duration);
  const enterDuration = Math.min(.8, safeDuration / 3);
  const exitDuration = Math.min(.5, safeDuration / 3);
  const entering = easeOutCubic(time / enterDuration);
  const leaving = easeOutCubic((safeDuration - time) / exitDuration);
  const progress = clamp(Math.min(entering, leaving), 0, 1);
  return {
    alpha: animation === 'curtain' || animation === 'split' ? 1 : progress,
    shiftX: animation === 'slide' ? Math.round((1-progress)*-115) : 0,
    scale: animation === 'zoom' ? .82 + .18*progress : 1,
    reveal: animation === 'curtain' || animation === 'split' ? progress : 1
  };
}

/** Amostra o primeiro e o último quadro sem cortar a saída. */
export function exportFrameTime(index: number, frameCount: number, duration: number): number {
  if (frameCount <= 1) return 0;
  return clamp(index / (frameCount - 1), 0, 1) * duration;
}

/** Quadro estável após entrada e antes da saída, inclusive em clipes de 1 s. */
export function editingPreviewTime(duration:number):number{
  const d=Number.isFinite(duration)&&duration>0?duration:5.3;
  return Math.max(Math.min(.8,d*.65),Math.min(2.5,d/2));
}

/** Only numeric representation limits apply; no application duration ceiling. */
export function normalizeDuration(value:unknown,fallback=5.3):number {
  return typeof value==='number'&&Number.isFinite(value)&&Number.isSafeInteger(Math.ceil(value*60))?Math.max(1,value):fallback;
}
export function videoFrameCount(duration:number,fps:number,rounding:'ceil'|'round'='round'):number {
  const frames=rounding==='ceil'?Math.ceil(duration*fps):Math.round(duration*fps);
  if(!Number.isFinite(duration)||duration<=0||!(fps===30||fps===60)||!Number.isSafeInteger(frames)||frames<1)throw new Error('Duração ou FPS inválidos para exportação.');
  return frames;
}
