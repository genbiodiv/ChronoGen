import React, { useState, useEffect, useRef } from 'react';
import { GameVersion, GameState, Species, TimePeriod, NodePosition, TreeLink, HypotheticalNode } from './types';
import { INITIAL_SPECIES, ENVIRONMENTS } from './constants';
import { Creature } from './components/Creature';
import { CheatSheet } from './components/CheatSheet';
import { getPhylogenyFeedback } from './services/geminiService';
import { generateNewickString } from './utils';

export default function App() {
  const [gameState, setGameState] = useState<GameState>({
    version: GameVersion.V1_MORPHOLOGY,
    score: 0,
    message: "Inicializando sistema de reconstrucción...",
    placedNodes: {},
    hypotheticalNodes: {},
    links: [],
    selectedSpeciesId: null,
    selectedHypothesisId: null,
    speciesList: INITIAL_SPECIES,
    environments: ENVIRONMENTS
  });

  const [aiFeedback, setAiFeedback] = useState<string>("");
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [isAiEnabled, setIsAiEnabled] = useState(true);
  const [activeSpecies, setActiveSpecies] = useState<Species[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showCheatSheet, setShowCheatSheet] = useState(false);
  const [copiedNewick, setCopiedNewick] = useState(false);
  
  // Zoom state
  const [zoom, setZoom] = useState(1);

  const containerRef = useRef<HTMLDivElement>(null);

  // Filter species based on version complexity
  useEffect(() => {
    let filtered: Species[] = [];

    if (gameState.version === GameVersion.V1_MORPHOLOGY || gameState.version === GameVersion.V4_METABARCODING) {
        // Only Contemporary
        filtered = INITIAL_SPECIES.filter(s => s.timePeriod === TimePeriod.CONTEMPORARY);
    } else if (gameState.version === GameVersion.V2_FOSSILS) {
        // V2: Contemporary + Random subset of fossils from Truth Tree
        // We select specific "Key Fossils" to ensure the game is playable but incomplete.
        // Selecting ~50% of the past nodes.
        const keyFossils = [
            'root',          // T-5
            'anc_A_t4',      // T-4
            'anc_B1_t3',     // T-3
            'anc_A1a_t2',    // T-2
            'anc_B2a_t2',    // T-2
            'anc_B1b_1_t1',  // T-1
            'anc_A1b_1_t1'   // T-1
        ];
        
        filtered = INITIAL_SPECIES.filter(s => 
            s.timePeriod === TimePeriod.CONTEMPORARY || 
            keyFossils.includes(s.id)
        );
    }

    setActiveSpecies(filtered);
    
    // Reset board
    setGameState(prev => ({
      ...prev,
      placedNodes: {},
      hypotheticalNodes: {},
      links: [],
      selectedSpeciesId: null,
      selectedHypothesisId: null,
      message: getIntroMessage(prev.version)
    }));
    setAiFeedback("");
    setZoom(1);
  }, [gameState.version]);

  const getIntroMessage = (v: GameVersion) => {
    switch(v) {
      case GameVersion.V1_MORPHOLOGY: return "MODO 1: Reconstrucción Cladística. Usa nodos hipotéticos para agrupar especies.";
      case GameVersion.V2_FOSSILS: return "MODO 2: Registro Fósil Incompleto. Conecta especies y fósiles en el tiempo correcto.";
      case GameVersion.V4_METABARCODING: return "MODO 4: ADN. Agrupa especies por similitud genética usando nodos hipotéticos.";
      default: return "";
    }
  };

  // --- Interaction Handlers ---

  const handleZoom = (delta: number) => {
    setZoom(prev => Math.min(Math.max(prev + delta, 0.5), 2.5));
  };

  const handleResetZoom = () => setZoom(1);

  const handleCopyNewick = () => {
    // Need to merge active species and hypothetical nodes to generate newick
    // This is a simplified call, actual Newick might need more logic for hypo nodes
    const newick = generateNewickString(activeSpecies, gameState.links);
    navigator.clipboard.writeText(newick).then(() => {
        setCopiedNewick(true);
        setTimeout(() => setCopiedNewick(false), 2000);
    });
  };

  const handleAddHypothesisNode = () => {
      const id = `hypo_${Date.now()}`;
      // Place in center of current view roughly
      setGameState(prev => ({
          ...prev,
          hypotheticalNodes: {
              ...prev.hypotheticalNodes,
              [id]: { x: 400, y: 300 }
          }
      }));
  };

  // Generic selection handler for both Species and Hypothesis Nodes
  const handleSelection = (id: string, type: 'species' | 'hypothesis') => {
      // Current selection
      const currentId = gameState.selectedSpeciesId || gameState.selectedHypothesisId;
      
      if (currentId === id) {
          // Deselect
          setGameState(prev => ({ ...prev, selectedSpeciesId: null, selectedHypothesisId: null, message: "Selección cancelada." }));
          return;
      }

      if (!currentId) {
          // Select first node
          if (type === 'species') {
             setGameState(prev => ({ 
                 ...prev, 
                 selectedSpeciesId: id, 
                 selectedHypothesisId: null,
                 message: prev.placedNodes[id] 
                    ? "Especie seleccionada. Haz clic en otra para conectar o en el fondo para mover." 
                    : "Especie seleccionada. Haz clic en la pizarra para colocarla."
             }));
          } else {
             setGameState(prev => ({ 
                 ...prev, 
                 selectedHypothesisId: id, 
                 selectedSpeciesId: null,
                 message: "Nodo hipotético seleccionado. Conecta descendientes o mueve."
             }));
          }
          return;
      }

      // Connecting two nodes
      const parentId = currentId;
      const childId = id;

      // Prevent self-loop
      if (parentId === childId) return;

      // Validate Dichotomy (Parent max 2 children)
      const childrenCount = gameState.links.filter(l => l.parentId === parentId).length;
      if (childrenCount >= 2) {
          setGameState(prev => ({ ...prev, message: "¡Restricción! Un nodo solo puede tener 2 descendientes.", selectedSpeciesId: null, selectedHypothesisId: null }));
          return;
      }

      // Prevent Child having >1 parent
      const existingParent = gameState.links.find(l => l.childId === childId);
      if (existingParent) {
           setGameState(prev => ({ ...prev, message: "¡Error! Un nodo no puede tener dos ancestros.", selectedSpeciesId: null, selectedHypothesisId: null }));
           return;
      }

      // Add Link
      setGameState(prev => ({
          ...prev,
          links: [...prev.links, { parentId, childId }],
          selectedSpeciesId: null,
          selectedHypothesisId: null,
          message: "Conexión establecida."
      }));
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    // If a node is selected, move it to this position (or place it if new)
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / zoom;
    const y = (e.clientY - rect.top) / zoom;

    if (gameState.selectedSpeciesId) {
        // Move or Place Species
        // We remove the check for existing placement to allow new placements from sidebar
        setGameState(prev => ({
            ...prev,
            placedNodes: { ...prev.placedNodes, [prev.selectedSpeciesId!]: { x, y } },
            selectedSpeciesId: null,
            message: "Especie colocada."
        }));
    } else if (gameState.selectedHypothesisId) {
        // Move Hypothesis Node
        setGameState(prev => ({
            ...prev,
            hypotheticalNodes: { ...prev.hypotheticalNodes, [prev.selectedHypothesisId!]: { x, y } },
            selectedHypothesisId: null
        }));
    }
  };

  // --- Validation Logic ---

  const findTrueAncestor = (speciesId: string): string[] => {
      // Returns a list of all ancestor IDs from the truth tree
      let ancestors: string[] = [];
      let current = INITIAL_SPECIES.find(s => s.id === speciesId);
      while(current && current.parentId) {
          ancestors.push(current.parentId);
          current = INITIAL_SPECIES.find(s => s.id === current.parentId);
      }
      return ancestors;
  };

  const getCommonTruthAncestor = (speciesIds: string[]): string | null => {
      if (speciesIds.length < 2) return null;
      
      const ancestorLists = speciesIds.map(id => [id, ...findTrueAncestor(id)]);
      
      // Find intersection
      const firstList = ancestorLists[0];
      for (const ancestor of firstList) {
          if (ancestorLists.every(list => list.includes(ancestor))) {
              return ancestor; // First common one found (closest)
          }
      }
      return null;
  };

  const validateTree = () => {
    let score = 0;
    let errors: string[] = [];

    // Simple recursion limiter to prevent infinite loops if user makes a cycle (though UI tries to prevent)
    const getNodeDescendants = (nodeId: string, visited = new Set<string>()): string[] => {
        if (visited.has(nodeId)) return [];
        visited.add(nodeId);

        const directChildren: string[] = gameState.links.filter(l => l.parentId === nodeId).map(l => l.childId);
        let leaves: string[] = [];
        directChildren.forEach((child: string) => {
            if (child.startsWith('hypo_')) {
                leaves = [...leaves, ...getNodeDescendants(child, visited)];
            } else {
                leaves.push(child);
            }
        });
        return leaves;
    };

    // Iterate over all branch points (nodes with children)
    const allParentIds: string[] = Array.from(new Set(gameState.links.map(l => l.parentId)));

    allParentIds.forEach((parentId: string) => {
        const children: string[] = gameState.links.filter(l => l.parentId === parentId).map(l => l.childId);
        
        // CASE 1: Parent is a real Species/Fossil (V2 mostly)
        if (!parentId.startsWith('hypo_')) {
            const parentSpecies = INITIAL_SPECIES.find(s => s.id === parentId);
            if (!parentSpecies) return;

            children.forEach((childId: string) => {
                if (childId.startsWith('hypo_')) {
                    // Species -> Hypothesis? Valid if Hypothesis represents a clade that evolved from Species.
                    // Skipping complexity for basic validation
                } else {
                    const childSpecies = INITIAL_SPECIES.find(s => s.id === childId);
                    if (!childSpecies) return;

                    // Temporal Paradox Check
                    if (parentSpecies.timePeriod >= childSpecies.timePeriod) { // 0 is contemporary, -5 is ancient
                         errors.push(`Paradoja: ${childSpecies.code} no puede descender de ${parentSpecies.code}`);
                         return;
                    }

                    // Direct Ancestry Check (Allow skipping gaps)
                    const trueAncestors = findTrueAncestor(childId);
                    if (trueAncestors.includes(parentId)) {
                        score += 10;
                    } else {
                        errors.push(`${childSpecies.code} no es descendiente de ${parentSpecies.code}`);
                    }
                }
            });
        } 
        // CASE 2: Parent is Hypothetical (V1/V4)
        else {
            const descendants = getNodeDescendants(parentId);
            if (descendants.length < 2) return; // Need at least 2 to form a clade/group

            // Check if these descendants form a valid Monophyletic group (Clade) in the truth tree
            const lca = getCommonTruthAncestor(descendants);
            
            if (lca) {
                // If they have a common ancestor, user correctly grouped them!
                score += 15;
            } else {
                errors.push(`Grupo no comparte un ancestro exclusivo.`);
            }
        }
    });

    if (errors.length === 0 && gameState.links.length > 0) {
        setGameState(prev => ({ ...prev, message: "¡Estructura filogenética plausible detectada!", score: prev.score + score }));
        setAiFeedback("Excelente deducción de parentescos.");
    } else {
        setGameState(prev => ({ ...prev, message: `Errores detectados: ${errors.slice(0, 1).join(' | ')}` }));
        if (isAiEnabled) askAiForHelp();
    }
  };

  const askAiForHelp = async () => {
    if (!isAiEnabled) return;
    setIsLoadingAi(true);
    setAiFeedback("Analizando topología...");
    
    // Slight delay for effect
    await new Promise(r => setTimeout(r, 500)); 

    try {
        const feedback = await getPhylogenyFeedback(gameState.version, gameState.links, activeSpecies, gameState.message);
        if (isLoadingAi) setAiFeedback(feedback);
    } catch (e) {
        setAiFeedback("Error de comunicación.");
    } finally {
        setIsLoadingAi(false);
    }
  };

  const stopAi = () => {
      setIsLoadingAi(false);
      setAiFeedback("AI Detenida.");
  };

  // --- Render Helpers ---

  const renderConnections = () => {
    return gameState.links.map((link, i) => {
        const p = (gameState.placedNodes[link.parentId] || gameState.hypotheticalNodes[link.parentId]) as NodePosition | undefined;
        const c = (gameState.placedNodes[link.childId] || gameState.hypotheticalNodes[link.childId]) as NodePosition | undefined;
        
        if (!p || !c) return null;
        return (
            <g key={i}>
                <line x1={p.x} y1={p.y} x2={c.x} y2={c.y} stroke="#0f172a" strokeWidth="6" strokeLinecap="round" opacity="0.8" />
                <line x1={p.x} y1={p.y} x2={c.x} y2={c.y} stroke="#94a3b8" strokeWidth="2" markerEnd="url(#arrowhead)" />
            </g>
        );
    });
  };

  const renderTimeGuidelines = () => {
    if (gameState.version !== GameVersion.V2_FOSSILS) return null;
    return (
        <div className="absolute inset-0 pointer-events-none flex flex-col opacity-20 font-mono text-4xl font-black text-slate-500 select-none">
            <div className="flex-1 border-b border-slate-700 flex items-center justify-end px-4">T0: CONTEMPORÁNEO</div>
            <div className="flex-1 border-b border-slate-700 flex items-center justify-end px-4">T-1: PASADO RECIENTE</div>
            <div className="flex-1 border-b border-slate-700 flex items-center justify-end px-4">T-2: PLEISTOCENO</div>
            <div className="flex-1 border-b border-slate-700 flex items-center justify-end px-4">T-3: PLIOCENO</div>
            <div className="flex-1 border-b border-slate-700 flex items-center justify-end px-4">T-4: MIOCENO</div>
            <div className="flex-1 flex items-center justify-end px-4">T-5: ANCESTRAL</div>
        </div>
    );
  };

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-200 font-sans overflow-hidden">
      
      <CheatSheet isOpen={showCheatSheet} onClose={() => setShowCheatSheet(false)} allSpecies={INITIAL_SPECIES} />

      {/* Sidebar */}
      <div className={`bg-slate-900 border-r border-slate-800 flex flex-col shadow-xl z-20 transition-all duration-300 ${sidebarOpen ? 'w-80' : 'w-12'}`}>
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          {sidebarOpen && (
              <div>
                <h1 className="text-lg font-bold tracking-widest font-mono text-slate-100">CHRONO<span className="text-cyan-500">.GEN</span></h1>
                <p className="text-[10px] text-slate-500 font-mono">LABORATORIO V3.0</p>
              </div>
          )}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1 hover:bg-slate-800 rounded text-slate-400">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={sidebarOpen ? "M11 19l-7-7 7-7m8 14l-7-7 7-7" : "M13 5l7 7-7 7M5 5l7 7-7 7"} /></svg>
          </button>
        </div>

        {sidebarOpen && (
            <>
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-900 custom-scrollbar">
                    <div className="flex items-center justify-between">
                         <h2 className="text-xs font-bold uppercase text-slate-500 tracking-wider font-mono">Especímenes ({activeSpecies.length})</h2>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                        {activeSpecies.map(s => {
                            const isPlaced = !!gameState.placedNodes[s.id];
                            return (
                                <div key={s.id} className={`${isPlaced ? 'opacity-20 grayscale' : 'opacity-100'} flex justify-center transition-opacity duration-300`}>
                                    <Creature 
                                        species={s} 
                                        version={gameState.version} 
                                        size={40} 
                                        selected={gameState.selectedSpeciesId === s.id}
                                        onClick={() => handleSelection(s.id, 'species')}
                                    />
                                </div>
                            )
                        })}
                    </div>
                </div>

                <div className="p-4 border-t border-slate-800 bg-slate-950 space-y-3">
                    <button 
                        onClick={handleAddHypothesisNode}
                        className="w-full py-2 bg-slate-800 border border-slate-700 rounded text-xs font-bold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors flex items-center justify-center gap-2"
                    >
                        <span className="w-4 h-4 rounded-full border border-dashed border-slate-400 bg-slate-900 block"></span>
                        CREAR ANCESTRO HIPOTÉTICO
                    </button>

                    {/* AI & Controls */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h2 className="text-xs font-bold text-slate-500 uppercase font-mono">IA Core</h2>
                            <button onClick={() => setIsAiEnabled(!isAiEnabled)} className={`w-8 h-4 rounded-full p-0.5 transition-colors ${isAiEnabled ? 'bg-cyan-600' : 'bg-slate-700'}`}>
                                <div className={`w-3 h-3 bg-white rounded-full shadow-sm transform transition-transform ${isAiEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                            </button>
                        </div>
                        {isLoadingAi && <button onClick={stopAi} className="text-[10px] bg-red-900/50 text-red-400 border border-red-800 px-2 py-0.5 rounded">STOP</button>}
                    </div>
                    
                    <div className={`p-3 rounded border text-sm min-h-[60px] max-h-[80px] overflow-y-auto font-mono text-xs ${isAiEnabled ? 'bg-cyan-950/30 border-cyan-900 text-cyan-400' : 'bg-slate-900 border-slate-800 text-slate-600'}`}>
                       {isAiEnabled ? (isLoadingAi ? "PROCESANDO..." : (aiFeedback || "LISTO.")) : "OFFLINE"}
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                        {[1, 2, 4].map(v => (
                            <button key={v} onClick={() => setGameState(prev => ({ ...prev, version: v }))} className={`py-1.5 text-[10px] font-mono font-bold rounded border ${gameState.version === v ? 'bg-cyan-900 text-cyan-100 border-cyan-700' : 'bg-slate-900 text-slate-500 border-slate-800'}`}>V{v}</button>
                        ))}
                    </div>
                    
                    <div className="flex gap-2">
                         <button onClick={() => setShowCheatSheet(true)} className="flex-1 py-1.5 bg-slate-800 border border-slate-700 rounded text-[10px] font-bold text-slate-400 hover:text-white">SOLUCIÓN</button>
                         <button onClick={handleCopyNewick} className="flex-1 py-1.5 bg-slate-800 border border-slate-700 rounded text-[10px] font-bold text-slate-400 hover:text-white">{copiedNewick ? "COPIADO" : "NEWICK"}</button>
                    </div>
                </div>
            </>
        )}
      </div>

      {/* Main Canvas */}
      <div className="flex-1 flex flex-col relative bg-slate-950">
        <div className="h-14 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 shadow-lg z-10">
            <span className="font-bold font-mono text-slate-300 text-xs truncate max-w-xl">{gameState.message}</span>
            <div className="flex gap-3">
                <button onClick={validateTree} className="px-5 py-1.5 bg-emerald-900 text-emerald-100 border border-emerald-700 rounded text-xs font-bold font-mono shadow-[0_0_10px_rgba(16,185,129,0.2)] hover:bg-emerald-800">VALIDAR</button>
                <button onClick={askAiForHelp} disabled={!isAiEnabled} className="px-4 py-1.5 bg-slate-800 text-cyan-400 border border-slate-700 rounded text-xs font-bold font-mono hover:bg-slate-700">IA HELP</button>
            </div>
        </div>

        <div className="flex-1 relative overflow-hidden bg-slate-950">
            <div className="absolute bottom-6 right-6 z-50 flex flex-col gap-2 bg-slate-900 rounded border border-slate-800 p-1">
                <button onClick={() => handleZoom(0.2)} className="w-8 h-8 text-slate-400 hover:text-white text-xl font-bold">+</button>
                <button onClick={handleResetZoom} className="w-8 h-8 text-slate-500 text-[10px] font-mono">{Math.round(zoom * 100)}%</button>
                <button onClick={() => handleZoom(-0.2)} className="w-8 h-8 text-slate-400 hover:text-white text-xl font-bold">-</button>
            </div>

            <div 
                ref={containerRef}
                className="w-full h-full cursor-crosshair origin-top-left"
                style={{ transform: `scale(${zoom})` }}
                onClick={handleCanvasClick}
            >
                <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ width: '200%', height: '200%', backgroundImage: 'linear-gradient(#334155 1px, transparent 1px), linear-gradient(90deg, #334155 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
                
                {renderTimeGuidelines()}

                <svg className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-visible">
                    <defs><marker id="arrowhead" markerWidth="8" markerHeight="6" refX="24" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#94a3b8" /></marker></defs>
                    {renderConnections()}
                </svg>

                {/* Render Species Nodes */}
                {Object.entries(gameState.placedNodes).map((entry) => {
                    const id = entry[0];
                    const pos = entry[1] as NodePosition;
                    const species = activeSpecies.find(s => s.id === id);
                    if (!species) return null;
                    return (
                        <div key={id} className="absolute transform -translate-x-1/2 -translate-y-1/2 z-10 group" style={{ left: pos.x, top: pos.y }}>
                            <Creature species={species} version={gameState.version} size={50} selected={gameState.selectedSpeciesId === id} onClick={(e) => { e.stopPropagation(); handleSelection(id, 'species'); }} />
                             <div className="hidden group-hover:flex absolute -right-2 -top-2 w-4 h-4 bg-red-900 rounded-full items-center justify-center text-red-200 cursor-pointer z-30" onClick={(e) => { e.stopPropagation(); setGameState(prev => { const n = {...prev.placedNodes}; delete n[id]; return { ...prev, placedNodes: n, links: prev.links.filter(l => l.parentId !== id && l.childId !== id) }; }) }}>×</div>
                        </div>
                    );
                })}

                {/* Render Hypothetical Nodes */}
                {Object.entries(gameState.hypotheticalNodes).map((entry) => {
                    const id = entry[0];
                    const pos = entry[1] as NodePosition;
                    return (
                    <div 
                        key={id} 
                        className={`absolute transform -translate-x-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full border-2 border-dashed flex items-center justify-center cursor-pointer transition-all
                            ${gameState.selectedHypothesisId === id ? 'border-cyan-400 bg-cyan-900/30 shadow-[0_0_15px_rgba(34,211,238,0.5)]' : 'border-slate-500 bg-slate-900/50 hover:border-slate-300'}
                        `}
                        style={{ left: pos.x, top: pos.y }}
                        onClick={(e) => { e.stopPropagation(); handleSelection(id, 'hypothesis'); }}
                    >
                        <span className="text-[10px] text-slate-400 font-mono">ANC?</span>
                        <div className="absolute -right-2 -top-2 w-4 h-4 bg-red-900 rounded-full text-red-200 flex items-center justify-center cursor-pointer opacity-0 hover:opacity-100" onClick={(e) => { e.stopPropagation(); setGameState(prev => { const n = {...prev.hypotheticalNodes}; delete n[id]; return { ...prev, hypotheticalNodes: n, links: prev.links.filter(l => l.parentId !== id && l.childId !== id) }; }) }}>×</div>
                    </div>
                )})}
            </div>
        </div>
      </div>
    </div>
  );
}