import { Species, TimePeriod, Environment } from './types';

// Helper to generate DNA string from morphology and lineage
const generateDNA = (morph: any, length: number = 6, seed: string = '', difficulty: string = 'easy'): string => {
  // 1. Phenotype Mapping (First 8-12 bases)
  const traitMap: any = {
    head: { round: 'AA', square: 'TT', triangle: 'CC' },
    pattern: { solid: 'GG', striped: 'GT', spotted: 'TT' },
    color: {
      red: 'AA', blue: 'CC', green: 'TT', yellow: 'GG', 
      purple: 'AC', darkpink: 'AG', azure: 'CG', brown: 'TA', 
      slate: 'GC', orange: 'TC'
    }
  };

  const getNumBases = (n: number) => {
    const bases = ["A", "T", "C", "G"];
    return bases[n % 4] + bases[(n + 1) % 4];
  };

  const phenotype = [
    traitMap.head[morph.headShape] || 'AA',
    getNumBases(morph.bodySegments || 1),
    getNumBases(morph.legCount || 0),
    morph.hasTail ? 'AT' : 'GC',
    traitMap.pattern[morph.pattern] || 'GG',
    traitMap.color[morph.colorName] || 'AA'
  ].join(''); // 12 bases

  // 2. Lineage-based Inheritance (Deterministic mutations)
  // We define a deterministic path of mutations based on the tree structure
  const getLineagePath = (id: string): string[] => {
    const parents: Record<string, string> = {
      'anc_A_t4': 'root', 'anc_B_t4': 'root',
      'anc_A1_t3': 'anc_A_t4', 'anc_B1_t3': 'anc_B_t4', 'anc_B2_t3': 'anc_B_t4',
      'anc_A1a_t2': 'anc_A1_t3', 'anc_A1b_t2': 'anc_A1_t3',
      'anc_B1a_t2': 'anc_B1_t3', 'anc_B1b_t2': 'anc_B1_t3', 'anc_B2a_t2': 'anc_B2_t3',
      'anc_A1a_1_t1': 'anc_A1a_t2', 'anc_A1b_1_t1': 'anc_A1b_t2',
      'anc_B1a_1_t1': 'anc_B1a_t2', 'anc_B1b_1_t1': 'anc_B1b_t2', 'anc_B2a_1_t1': 'anc_B2a_t2',
      'anc_A1a_1_s1': 'anc_A1a_1_t1', 'anc_A1a_1_s2': 'anc_A1a_1_t1',
      'anc_A1b_1_s1': 'anc_A1b_1_t1', 'anc_A1b_1_s2': 'anc_A1b_1_t1',
      'anc_B1a_1_s1': 'anc_B1a_1_t1', 'anc_B1a_1_s2': 'anc_B1a_1_t1',
      'anc_B1b_1_s1': 'anc_B1b_1_t1', 'anc_B1b_1_s2': 'anc_B1b_1_t1',
      'anc_B2a_1_s1': 'anc_B2a_1_t1', 'anc_B2a_1_s2': 'anc_B2a_1_t1',
      'tip_1': 'anc_A1a_1_s1', 'tip_2': 'anc_A1a_1_s1', 'tip_11': 'anc_A1a_1_s2', 'tip_12': 'anc_A1a_1_s2',
      'tip_3': 'anc_A1b_1_s1', 'tip_4': 'anc_A1b_1_s1', 'tip_13': 'anc_A1b_1_s2', 'tip_14': 'anc_A1b_1_s2',
      'tip_5': 'anc_B1a_1_s1', 'tip_6': 'anc_B1a_1_s1', 'tip_15': 'anc_B1a_1_s2', 'tip_16': 'anc_B1a_1_s2',
      'tip_7': 'anc_B1b_1_s1', 'tip_8': 'anc_B1b_1_s1', 'tip_17': 'anc_B1b_1_s2', 'tip_18': 'anc_B1b_1_s2',
      'tip_9': 'anc_B2a_1_s1', 'tip_10': 'anc_B2a_1_s1', 'tip_19': 'anc_B2a_1_s2', 'tip_20': 'anc_B2a_1_s2'
    };
    const path = [];
    let curr = id;
    while (curr) {
      path.unshift(curr);
      curr = parents[curr];
    }
    return path;
  };

  const bases = ["A", "T", "G", "C"];
  const path = getLineagePath(seed);
  let lineageDNA = "AAAAAAAAAAAAAAAAAAAAAAAA".split(''); // 24 bases base

  path.forEach((nodeId, depth) => {
    // Deterministic mutation for each node in the tree
    let hash = 0;
    for (let i = 0; i < nodeId.length; i++) {
      hash = ((hash << 5) - hash) + nodeId.charCodeAt(i);
      hash |= 0;
    }
    const pos = Math.abs(hash) % 24;
    const baseIdx = Math.abs(hash >> 2) % 4;
    lineageDNA[pos] = bases[baseIdx];
  });

  const lineageStr = lineageDNA.join('');
  
  // Combine phenotype and lineage
  // For short sequences (easy/medium), we prioritize phenotype
  // For long sequences (hard), we interleave them
  let finalDNA = "";
  if (length <= 12) {
    finalDNA = phenotype.substring(0, length);
  } else {
    // Interleave phenotype (12) and lineage (12)
    for (let i = 0; i < 12; i++) {
      finalDNA += phenotype[i];
      finalDNA += lineageStr[i + 8]; // Use middle part of lineage for variation
    }
  }

  return finalDNA.substring(0, length);
};

export const ENVIRONMENTS: Environment[] = [
  { id: 'env_ocean', name: 'Océano', type: 'aquatic', description: 'Aguas profundas.' },
  { id: 'env_forest', name: 'Bosque', type: 'forest', description: 'Vegetación alta.' },
  { id: 'env_desert', name: 'Desierto', type: 'desert', description: 'Arena y sol.' },
  { id: 'env_tundra', name: 'Tundra', type: 'tundra', description: 'Frío y hielo.' },
];

/* 
  TRUTH TREE STRUCTURE (Deep Time: T-5 to T0)
  Root (T-5) -> Splits to Clade A (Legless/Aquatic) and Clade B (Legged/Terrestrial)
*/

// --- T-5: ANCIENT ROOT ---
const morph_Root = { bodySegments: 1, legCount: 0, headShape: 'round', hasTail: true, color: '#94a3b8', colorName: 'slate', pattern: 'solid', size: 30 };
const sp_Root: Species = {
  id: 'root', code: 'LUCA', name: 'Primus', timePeriod: TimePeriod.ANCIENT,
  morphology: morph_Root as any, dnaSequence: generateDNA(morph_Root), parentId: null
};

// --- T-4: MIOCENE (First Split) ---
// Lineage A: Kept round head, aquatic
const morph_A_T4 = { ...morph_Root, size: 35, color: '#64748b', colorName: 'slate' }; 
const sp_A_T4: Species = {
  id: 'anc_A_t4', code: 'AQU', name: 'Aqua', timePeriod: TimePeriod.MIOCENE,
  morphology: morph_A_T4 as any, dnaSequence: generateDNA(morph_A_T4), parentId: 'root'
};

// Lineage B: Developed legs, moved to land
const morph_B_T4 = { ...morph_Root, legCount: 2, headShape: 'square', color: '#92400e', colorName: 'brown' }; // Brown
const sp_B_T4: Species = {
  id: 'anc_B_t4', code: 'TER', name: 'Terra', timePeriod: TimePeriod.MIOCENE,
  morphology: morph_B_T4 as any, dnaSequence: generateDNA(morph_B_T4), parentId: 'root'
};

// --- T-3: PLIOCENE ---
// Lineage A -> A1 (Blue/Ice)
const morph_A1_T3 = { ...morph_A_T4, color: '#3b82f6', colorName: 'blue', size: 40 }; // Blue
const sp_A1_T3: Species = {
  id: 'anc_A1_t3', code: 'GLA', name: 'Glacius', timePeriod: TimePeriod.PLIOCENE,
  morphology: morph_A1_T3 as any, dnaSequence: generateDNA(morph_A1_T3), parentId: 'anc_A_t4'
};
// Lineage B -> B1 (Forest/Green) & B2 (Desert/Red)
const morph_B1_T3 = { ...morph_B_T4, legCount: 4, color: '#15803d', colorName: 'green' }; // Green
const sp_B1_T3: Species = {
  id: 'anc_B1_t3', code: 'SIL', name: 'Silva', timePeriod: TimePeriod.PLIOCENE,
  morphology: morph_B1_T3 as any, dnaSequence: generateDNA(morph_B1_T3), parentId: 'anc_B_t4'
};
const morph_B2_T3 = { ...morph_B_T4, legCount: 2, color: '#ef4444', colorName: 'red' }; // Red
const sp_B2_T3: Species = {
  id: 'anc_B2_t3', code: 'IGN', name: 'Ignis', timePeriod: TimePeriod.PLIOCENE,
  morphology: morph_B2_T3 as any, dnaSequence: generateDNA(morph_B2_T3), parentId: 'anc_B_t4'
};

// --- T-2: PLEISTOCENE ---
// A1 splits -> A1a (Spiked/Triangle), A1b (Round/Fat)
const morph_A1a_T2 = { ...morph_A1_T3, headShape: 'triangle' };
const sp_A1a_T2: Species = {
  id: 'anc_A1a_t2', code: 'TRI', name: 'Triang', timePeriod: TimePeriod.PLEISTOCENE,
  morphology: morph_A1a_T2 as any, dnaSequence: generateDNA(morph_A1a_T2), parentId: 'anc_A1_t3'
};
const morph_A1b_T2 = { ...morph_A1_T3, bodySegments: 2 };
const sp_A1b_T2: Species = {
  id: 'anc_A1b_t2', code: 'SEG', name: 'Segmen', timePeriod: TimePeriod.PLEISTOCENE,
  morphology: morph_A1b_T2 as any, dnaSequence: generateDNA(morph_A1b_T2), parentId: 'anc_A1_t3'
};

// B1 (4 legs) -> B1a (Striped), B1b (Spotted)
const morph_B1a_T2 = { ...morph_B1_T3, pattern: 'striped' };
const sp_B1a_T2: Species = {
  id: 'anc_B1a_t2', code: 'STR', name: 'Striatus', timePeriod: TimePeriod.PLEISTOCENE,
  morphology: morph_B1a_T2 as any, dnaSequence: generateDNA(morph_B1a_T2), parentId: 'anc_B1_t3'
};
const morph_B1b_T2 = { ...morph_B1_T3, pattern: 'spotted' };
const sp_B1b_T2: Species = {
  id: 'anc_B1b_t2', code: 'MAC', name: 'Macula', timePeriod: TimePeriod.PLEISTOCENE,
  morphology: morph_B1b_T2 as any, dnaSequence: generateDNA(morph_B1b_T2), parentId: 'anc_B1_t3'
};

// B2 (2 legs, Red) -> Continues as B2a (adds tail spikes/mod)
const morph_B2a_T2 = { ...morph_B2_T3, hasTail: false }; // Lost tail
const sp_B2a_T2: Species = {
  id: 'anc_B2a_t2', code: 'CUR', name: 'Curtus', timePeriod: TimePeriod.PLEISTOCENE,
  morphology: morph_B2a_T2 as any, dnaSequence: generateDNA(morph_B2a_T2), parentId: 'anc_B2_t3'
};

// --- T-1: RECENT PAST ---
// A1a -> A1a_1 (Purple)
const sp_A1a_1_T1: Species = { id: 'anc_A1a_1_t1', code: 'PUR', name: 'Purp', timePeriod: TimePeriod.RECENT, morphology: { ...morph_A1a_T2, color: '#a855f7', colorName: 'purple' } as any, dnaSequence: '...', parentId: 'anc_A1a_t2' };

// A1b -> A1b_1 (Dark Blue)
const sp_A1b_1_T1: Species = { id: 'anc_A1b_1_t1', code: 'AZU', name: 'Azure', timePeriod: TimePeriod.RECENT, morphology: { ...morph_A1b_T2, color: '#2563eb', colorName: 'azure' } as any, dnaSequence: '...', parentId: 'anc_A1b_t2' };

// B1a (Striped) -> B1a_1 (Orange)
const sp_B1a_1_T1: Species = { id: 'anc_B1a_1_t1', code: 'ORA', name: 'Orang', timePeriod: TimePeriod.RECENT, morphology: { ...morph_B1a_T2, color: '#f97316', colorName: 'orange' } as any, dnaSequence: '...', parentId: 'anc_B1a_t2' };

// B1b (Spotted) -> B1b_1 (Yellow)
const sp_B1b_1_T1: Species = { id: 'anc_B1b_1_t1', code: 'YEL', name: 'Flav', timePeriod: TimePeriod.RECENT, morphology: { ...morph_B1b_T2, color: '#eab308', colorName: 'yellow' } as any, dnaSequence: '...', parentId: 'anc_B1b_t2' };

// B2a (No Tail) -> B2a_1 (Pink)
const sp_B2a_1_T1: Species = { id: 'anc_B2a_1_t1', code: 'ROS', name: 'Rosa', timePeriod: TimePeriod.RECENT, morphology: { ...morph_B2a_T2, color: '#ec4899', colorName: 'darkpink' } as any, dnaSequence: '...', parentId: 'anc_B2a_t2' };

// --- T-0.5: INTERMEDIATE SPLITS (To ensure bifurcating tree) ---
const sp_A1a_1_s1: Species = { id: 'anc_A1a_1_s1', code: 'P1S', name: 'Purp Alpha', timePeriod: -0.5 as any, morphology: sp_A1a_1_T1.morphology, dnaSequence: generateDNA(sp_A1a_1_T1.morphology), parentId: 'anc_A1a_1_t1' };
const sp_A1a_1_s2: Species = { id: 'anc_A1a_1_s2', code: 'P2S', name: 'Purp Beta', timePeriod: -0.5 as any, morphology: sp_A1a_1_T1.morphology, dnaSequence: generateDNA(sp_A1a_1_T1.morphology), parentId: 'anc_A1a_1_t1' };

const sp_A1b_1_s1: Species = { id: 'anc_A1b_1_s1', code: 'A1S', name: 'Azur Alpha', timePeriod: -0.5 as any, morphology: sp_A1b_1_T1.morphology, dnaSequence: generateDNA(sp_A1b_1_T1.morphology), parentId: 'anc_A1b_1_t1' };
const sp_A1b_1_s2: Species = { id: 'anc_A1b_1_s2', code: 'A2S', name: 'Azur Beta', timePeriod: -0.5 as any, morphology: sp_A1b_1_T1.morphology, dnaSequence: generateDNA(sp_A1b_1_T1.morphology), parentId: 'anc_A1b_1_t1' };

const sp_B1a_1_s1: Species = { id: 'anc_B1a_1_s1', code: 'O1S', name: 'Oran Alpha', timePeriod: -0.5 as any, morphology: sp_B1a_1_T1.morphology, dnaSequence: generateDNA(sp_B1a_1_T1.morphology), parentId: 'anc_B1a_1_t1' };
const sp_B1a_1_s2: Species = { id: 'anc_B1a_1_s2', code: 'O2S', name: 'Oran Beta', timePeriod: -0.5 as any, morphology: sp_B1a_1_T1.morphology, dnaSequence: generateDNA(sp_B1a_1_T1.morphology), parentId: 'anc_B1a_1_t1' };

const sp_B1b_1_s1: Species = { id: 'anc_B1b_1_s1', code: 'Y1S', name: 'Flav Alpha', timePeriod: -0.5 as any, morphology: sp_B1b_1_T1.morphology, dnaSequence: generateDNA(sp_B1b_1_T1.morphology), parentId: 'anc_B1b_1_t1' };
const sp_B1b_1_s2: Species = { id: 'anc_B1b_1_s2', code: 'Y2S', name: 'Flav Beta', timePeriod: -0.5 as any, morphology: sp_B1b_1_T1.morphology, dnaSequence: generateDNA(sp_B1b_1_T1.morphology), parentId: 'anc_B1b_1_t1' };

const sp_B2a_1_s1: Species = { id: 'anc_B2a_1_s1', code: 'R1S', name: 'Rosa Alpha', timePeriod: -0.5 as any, morphology: sp_B2a_1_T1.morphology, dnaSequence: generateDNA(sp_B2a_1_T1.morphology), parentId: 'anc_B2a_1_t1' };
const sp_B2a_1_s2: Species = { id: 'anc_B2a_1_s2', code: 'R2S', name: 'Rosa Beta', timePeriod: -0.5 as any, morphology: sp_B2a_1_T1.morphology, dnaSequence: generateDNA(sp_B2a_1_T1.morphology), parentId: 'anc_B2a_1_t1' };

// --- T0: CONTEMPORARY (20 Tips) ---

// From A1a_1 (Purple Triangle)
const tip_1: Species = { id: 'tip_1', code: 'VIO', name: 'Violet', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_A1a_1_T1.morphology, size: 50 }, dnaSequence: generateDNA({...sp_A1a_1_T1.morphology}), parentId: 'anc_A1a_1_s1' };
const tip_2: Species = { id: 'tip_2', code: 'IND', name: 'Indigo', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_A1a_1_T1.morphology, size: 55, pattern: 'striped' }, dnaSequence: generateDNA({...sp_A1a_1_T1.morphology, pattern: 'striped'}), parentId: 'anc_A1a_1_s1' };
const tip_11: Species = { id: 'tip_11', code: 'LAV', name: 'Lavender', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_A1a_1_T1.morphology, size: 42, headShape: 'round' }, dnaSequence: generateDNA({...sp_A1a_1_T1.morphology, headShape: 'round'}), parentId: 'anc_A1a_1_s2' };
const tip_12: Species = { id: 'tip_12', code: 'PLU', name: 'Plum', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_A1a_1_T1.morphology, size: 48, hasTail: false }, dnaSequence: generateDNA({...sp_A1a_1_T1.morphology, hasTail: false}), parentId: 'anc_A1a_1_s2' };

// From A1b_1 (Dark Blue Segmented)
const tip_3: Species = { id: 'tip_3', code: 'DEE', name: 'Deep', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_A1b_1_T1.morphology, size: 45 }, dnaSequence: generateDNA({...sp_A1b_1_T1.morphology}), parentId: 'anc_A1b_1_s1' };
const tip_4: Species = { id: 'tip_4', code: 'ABY', name: 'Abyss', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_A1b_1_T1.morphology, size: 60, hasTail: false }, dnaSequence: generateDNA({...sp_A1b_1_T1.morphology, hasTail: false}), parentId: 'anc_A1b_1_s1' };
const tip_13: Species = { id: 'tip_13', code: 'NAV', name: 'Navy', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_A1b_1_T1.morphology, size: 52, pattern: 'spotted' }, dnaSequence: generateDNA({...sp_A1b_1_T1.morphology, pattern: 'spotted'}), parentId: 'anc_A1b_1_s2' };
const tip_14: Species = { id: 'tip_14', code: 'COB', name: 'Cobalt', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_A1b_1_T1.morphology, size: 58, headShape: 'triangle' }, dnaSequence: generateDNA({...sp_A1b_1_T1.morphology, headShape: 'triangle'}), parentId: 'anc_A1b_1_s2' };

// From B1a_1 (Orange Striped 4-leg)
const tip_5: Species = { id: 'tip_5', code: 'TIG', name: 'Tiger', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B1a_1_T1.morphology, size: 55 }, dnaSequence: generateDNA({...sp_B1a_1_T1.morphology}), parentId: 'anc_B1a_1_s1' };
const tip_6: Species = { id: 'tip_6', code: 'CAT', name: 'Cat', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B1a_1_T1.morphology, size: 30, headShape: 'round' }, dnaSequence: generateDNA({...sp_B1a_1_T1.morphology, headShape: 'round'}), parentId: 'anc_B1a_1_s1' };
const tip_15: Species = { id: 'tip_15', code: 'LYN', name: 'Lynx', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B1a_1_T1.morphology, size: 35, pattern: 'spotted' }, dnaSequence: generateDNA({...sp_B1a_1_T1.morphology, pattern: 'spotted'}), parentId: 'anc_B1a_1_s2' };
const tip_16: Species = { id: 'tip_16', code: 'PUM', name: 'Puma', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B1a_1_T1.morphology, size: 45, color: '#eab308', colorName: 'yellow' }, dnaSequence: generateDNA({...sp_B1a_1_T1.morphology, colorName: 'yellow'}), parentId: 'anc_B1a_1_s2' };

// From B1b_1 (Yellow Spotted 4-leg)
const tip_7: Species = { id: 'tip_7', code: 'LEO', name: 'Leopard', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B1b_1_T1.morphology, size: 65 }, dnaSequence: generateDNA({...sp_B1b_1_T1.morphology}), parentId: 'anc_B1b_1_s1' };
const tip_8: Species = { id: 'tip_8', code: 'JAG', name: 'Jaguar', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B1b_1_T1.morphology, size: 70, bodySegments: 2 }, dnaSequence: generateDNA({...sp_B1b_1_T1.morphology, bodySegments: 2}), parentId: 'anc_B1b_1_s1' };
const tip_17: Species = { id: 'tip_17', code: 'CHE', name: 'Cheetah', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B1b_1_T1.morphology, size: 60, legCount: 6 }, dnaSequence: generateDNA({...sp_B1b_1_T1.morphology, legCount: 6}), parentId: 'anc_B1b_1_s2' };
const tip_18: Species = { id: 'tip_18', code: 'PAN', name: 'Panther', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B1b_1_T1.morphology, size: 75, color: '#64748b', colorName: 'slate' }, dnaSequence: generateDNA({...sp_B1b_1_T1.morphology, colorName: 'slate'}), parentId: 'anc_B1b_1_s2' };

// From B2a_1 (Pink No-tail 2-leg)
const tip_9: Species = { id: 'tip_9', code: 'FLA', name: 'Flamingo', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B2a_1_T1.morphology, size: 40 }, dnaSequence: generateDNA({...sp_B2a_1_T1.morphology}), parentId: 'anc_B2a_1_s1' };
const tip_10: Species = { id: 'tip_10', code: 'STR', name: 'Ostrich', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B2a_1_T1.morphology, size: 80, color: '#db2777', colorName: 'darkpink' }, dnaSequence: generateDNA({...sp_B2a_1_T1.morphology, colorName: 'darkpink'}), parentId: 'anc_B2a_1_s1' };
const tip_19: Species = { id: 'tip_19', code: 'EMU', name: 'Emu', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B2a_1_T1.morphology, size: 75, pattern: 'striped' }, dnaSequence: generateDNA({...sp_B2a_1_T1.morphology, pattern: 'striped'}), parentId: 'anc_B2a_1_s2' };
const tip_20: Species = { id: 'tip_20', code: 'KIW', name: 'Kiwi', timePeriod: TimePeriod.CONTEMPORARY, morphology: { ...sp_B2a_1_T1.morphology, size: 25, bodySegments: 1 }, dnaSequence: generateDNA({...sp_B2a_1_T1.morphology, bodySegments: 1}), parentId: 'anc_B2a_1_s2' };


export const INITIAL_SPECIES = [
  sp_Root, 
  sp_A_T4, sp_B_T4,
  sp_A1_T3, sp_B1_T3, sp_B2_T3,
  sp_A1a_T2, sp_A1b_T2, sp_B1a_T2, sp_B1b_T2, sp_B2a_T2,
  sp_A1a_1_T1, sp_A1b_1_T1, sp_B1a_1_T1, sp_B1b_1_T1, sp_B2a_1_T1,
  sp_A1a_1_s1, sp_A1a_1_s2, sp_A1b_1_s1, sp_A1b_1_s2,
  sp_B1a_1_s1, sp_B1a_1_s2, sp_B1b_1_s1, sp_B1b_1_s2,
  sp_B2a_1_s1, sp_B2a_1_s2,
  tip_1, tip_2, tip_3, tip_4, tip_5, tip_6, tip_7, tip_8, tip_9, tip_10,
  tip_11, tip_12, tip_13, tip_14, tip_15, tip_16, tip_17, tip_18, tip_19, tip_20
];

export const getDynamicDNA = (species: Species, difficulty: string): string => {
    let length = 6;
    if (difficulty === 'medium') length = 12;
    if (difficulty === 'hard') length = 24;
    return generateDNA(species.morphology, length, species.id, difficulty);
};
