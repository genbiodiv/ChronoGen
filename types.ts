export enum GameVersion {
  V1_MORPHOLOGY = 1,
  V2_FOSSILS = 2,
  V4_METABARCODING = 4
}

export enum TimePeriod {
  CONTEMPORARY = 0,
  RECENT = -1,      // T-1
  PLEISTOCENE = -2, // T-2
  PLIOCENE = -3,    // T-3
  MIOCENE = -4,     // T-4
  ANCIENT = -5      // T-5 (Root)
}

export interface Morphology {
  bodySegments: number; // 1-3
  legCount: number; // 0, 2, 4, 6
  headShape: 'round' | 'square' | 'triangle';
  hasTail: boolean;
  color: string;
  colorName?: string;
  pattern: 'solid' | 'striped' | 'spotted';
  size: number;
}

export interface Environment {
  id: string;
  name: string;
  type: 'aquatic' | 'desert' | 'forest' | 'tundra';
  description: string;
}

export interface Species {
  id: string;
  code: string; // 3-letter code
  name: string;
  timePeriod: TimePeriod;
  morphology: Morphology;
  dnaSequence: string; 
  environmentId?: string; 
  parentId?: string | null; // The "Truth" parent
}

export enum GameDifficulty {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard'
}

export interface NodePosition {
  x: number;
  y: number;
}

export interface HypotheticalNode {
  id: string;
  x: number;
  y: number;
}

export interface TreeLink {
  parentId: string;
  childId: string;
  status?: 'correct' | 'incorrect' | 'pending';
}

export interface GameState {
  version: GameVersion;
  difficulty: GameDifficulty;
  score: number;
  message: string;
  placedNodes: Record<string, NodePosition>; // speciesId -> {x, y}
  hypotheticalNodes: Record<string, NodePosition>; // userCreatedId -> {x, y}
  nodeStatuses: Record<string, 'correct' | 'incorrect' | 'pending'>;
  links: TreeLink[];
  selectedSpeciesId: string | null;
  selectedHypothesisId: string | null;
  selectedIds: string[];
  speciesList: Species[];
  environments: Environment[];
}