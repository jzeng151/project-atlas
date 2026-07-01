export type OwnerId = string;

/** Single local user until auth exists. Nothing else may assume one universe. */
export const LOCAL_OWNER: OwnerId = 'local';

export type MasterySource = 'self-rated' | 'assessment-derived' | 'decayed';
export type BodyStatus = 'confirmed' | 'candidate';
export type EdgeLevel = 'universe' | 'galaxy';

export interface Galaxy {
  id: string;
  ownerId: OwnerId;
  title: string;
  description: string;
  color: string;
  position: [number, number, number];
  /** Stored aggregate; visuals derive brightness from bodies (see mastery.ts). */
  mastery: number;
  edges: string[];
}

export interface Body {
  id: string;
  ownerId: OwnerId;
  galaxyId: string;
  title: string;
  description: string;
  /** Significance/breadth, 0..1. Drives rendered size, never light. */
  size: number;
  /** 0..1. Raw stored value — display brightness is ALWAYS derived, never read directly. */
  mastery: number;
  masterySource: MasterySource;
  evidenceCount: number;
  /** ISO timestamps; null = never. Strings so JSON export/import is lossless. */
  lastTouched: string | null;
  lastAssessed: string | null;
  /** Body id this body orbits (planets/moons around a star). */
  orbits?: string;
  notes: string;
  edges: string[];
  status: BodyStatus;
}

export interface Edge {
  id: string;
  source: string;
  target: string;
  type: string;
  weight: number;
  level: EdgeLevel;
}

export type AssessmentItemType = 'flashcard' | 'quiz';

export interface AssessmentResult {
  at: string;
  correct: boolean;
}

export interface AssessmentItem {
  id: string;
  bodyId: string;
  type: AssessmentItemType;
  prompt: string;
  answer: string;
  /** Present for quiz items (multiple choice). */
  options?: string[];
  source: 'llm' | 'manual';
  status: 'draft' | 'approved' | 'rejected';
  history: AssessmentResult[];
}

export interface MasteryLevel {
  id: string;
  label: string;
  /** Temperature color: hotter = more mastered. */
  color: string;
  lightIntensity: number;
  order: number;
  /** Lower bound of the mastery range this level covers. */
  min: number;
}
