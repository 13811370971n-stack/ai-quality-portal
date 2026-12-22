/* MBB 读书助手成果 · 门户静态数据类型 */

export type TreeNode = { t: string; c?: TreeNode[] };

export type MapLangData = {
  root: string;
  tree: TreeNode;
  nodes: number;
  leaves: number;
  file: string;
  src: string;
};

export type MapEntry = {
  id: string;
  book: 'L01' | 'L02';
  series: 'macro' | 'section' | 'chapter';
  num: number;
  topic: string;
  label: string;
  zh: MapLangData | null;
  en: MapLangData | null;
  points: { kw: string; branches: string[] } | null;
  bok: string[];
  chapters: number[] | null;
  nodes: number;
  leaves: number;
};

export type MapsData = {
  meta: { topics: number; files: number; nodes: number; l02: number; l01: number };
  maps: MapEntry[];
};

export type DuiduRow = {
  no: string; domain: string; topic: string; l01ch: string; l01page: string;
  l02ch: string; l02page: string; qa: string; pri: string; week: string; how: string; status: string;
};

export type BokRow = {
  bno: string; domain: string; domainQ: string; level: string; en: string; zh: string;
  l01ch: string; l01page: string; l01pdf: string; l02ch: string; l02map: string;
  pri: string; week: string; status: string;
};

export type BokData = {
  total: number;
  domains: { name: string; q: string; n: number }[];
  dist: { level: string; n: number; pct: number }[];
  rows: BokRow[];
};

export type IndexData = {
  terms: { zh: string; en: string; l01page: string; l01ch: string; l02page: string; l02ch: string; note: string }[];
  formulas: { name: string; formula: string; l01: string; l02: string }[];
  l01only: { item: string; pos: string; why: string }[];
  chapters: { l02ch: string; topic: string; l02page: string; l01ch: string; l01page: string; l01map: string }[];
  byType: { type: string; s1: string; s2: string; land: string }[];
  route: { t: string; d: string }[];
};

export type ChecklistData = {
  pb: { id: string; desc: string; essay: string }[];
  dist: { level: string; n: number; pct: string }[];
  ce: { bno: string; level: string; zh: string; en: string; l02ch: string; l02map: string; l01page: string; week: string; domain: string }[];
  ceCount: number;
};

export type PlanData = {
  meta: { title: string; subtitle: string; version: string; updated: string };
  defaults: { startDate: string; examDate: string; regDeadline: string; weeklyGoalMin: number };
  examDate: string;
  regDeadline: string;
  guide: string;
  guideSteps: string[];
  guideNote: string;
  phases: { id: string; name: string; from: number; to: number; focus: string; deliver: string; check: string }[];
  weeks: { id: string; mbb: string; out: string; case: string; cssbb: string; ms: string }[];
  staircase: { lv: string; name: string; weeks: string; count: string; how: string; pass: string }[];
  rubric: string[];
  rhythm: { slot: string; hours: number; content: string }[];
  rhythmNotes: string;
  cssNotes: string;
  cssUnits: { unit: string; name: string; bok: string; weeks: string; out: string }[];
  milestones: { month: string; weeks: string; items: string[] }[];
};

export type Essay = { id: string; titleEn: string; titleCn: string; prompt: string; response: string; chars: number };

export type CaseData = {
  id: string; titleEn: string; titleCn: string; source: string; pages: string;
  instructions: { en: string[]; zh: string[] };
  languages: {
    en: Record<string, any>;
    zh: Record<string, any>;
  };
};

/* qindex.json 的行： [id, bank(0=CSSBB/1=MBB), type, ch, chName, domain, domainName, stem] */
export type QIndexRow = [string, number, string, string, string, string, string, string];
export type QIndex = { total: number; rows: QIndexRow[] };

export type MbbState = {
  startDate?: string;
  ans?: Record<string, { ok: number; n: number; t: number }>;
  starred?: Record<string, boolean>;
  sessions?: { id: string; at: number; mode: string; label: string; bank: string; total: number; correct: number; durSec: number }[];
  tasks?: Record<string, { done: boolean; at: number }>;
  ms?: Record<string, { done: boolean; at: number }>;
  reads?: Record<string, boolean>;
  caseReads?: Record<string, boolean>;
  logs?: { id: string; date: string; type: string; minutes: number; rating: number; note: string; at: number }[];
  updatedAt?: number;
};
