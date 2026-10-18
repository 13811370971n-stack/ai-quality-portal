/**
 * 全站统一的设计色彩常量 —— 唯一色彩来源。
 *
 * 任何页面需要使用 DMAIC 阶段色或品牌色时，都从这里取，
 * 不要再在组件里硬编码色值或 Tailwind 颜色类。
 */

/** 品牌主色（与 tailwind.config.js 的 mckinsey 调色板保持一致） */
export const BRAND = {
  navy: '#051C2C',
  blue: '#0C2E4E',
  steel: '#1E3A5F',
  teal: '#00A0AF',
  gold: '#C5A572',
  light: '#F5F7FA',
  muted: '#8B9DAF',
  border: '#E2E8F0',
} as const;

/** 单个 DMAIC 阶段的颜色定义 */
export interface DmaicColor {
  /** 内联样式使用的十六进制色值 */
  hex: string;
  /** Tailwind 渐变类（用于大色块，如 methodology 页的阶段圆钮/标签） */
  gradient: string;
}

/**
 * DMAIC 五阶段统一语义色。
 * 以「全名」为键，供 methodology 页等直接使用。
 */
export const DMAIC_COLORS: Record<'define' | 'measure' | 'analyze' | 'improve' | 'control', DmaicColor> = {
  define:  { hex: '#3b82f6', gradient: 'from-blue-500 to-blue-600' },
  measure: { hex: '#14b8a6', gradient: 'from-teal-500 to-teal-600' },
  analyze: { hex: '#f59e0b', gradient: 'from-amber-500 to-amber-600' },
  improve: { hex: '#10b981', gradient: 'from-emerald-500 to-emerald-600' },
  control: { hex: '#8b5cf6', gradient: 'from-violet-500 to-violet-600' },
};

export type DmaicKey = keyof typeof DMAIC_COLORS;

/** 字母 id（D/M/A/I/C）→ 全名 的映射，供 dmaicPhases 数据复用同一套色 */
export const DMAIC_ID_TO_KEY = {
  D: 'define',
  M: 'measure',
  A: 'analyze',
  I: 'improve',
  C: 'control',
} as const;

export type DmaicId = keyof typeof DMAIC_ID_TO_KEY;

/** 按字母 id 取 DMAIC 颜色（内联样式场景） */
export function dmaicColorById(id: DmaicId): DmaicColor {
  return DMAIC_COLORS[DMAIC_ID_TO_KEY[id]];
}
