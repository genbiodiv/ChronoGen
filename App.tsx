import React, { useState, useEffect, useRef } from 'react';
import { GameVersion, GameDifficulty, GameState, Species, TimePeriod, NodePosition, TreeLink } from './types';
import { INITIAL_SPECIES, ENVIRONMENTS, getDynamicDNA } from './constants';
import { Creature } from './components/Creature';
import { CheatSheet } from './components/CheatSheet';
import { CharacterMatrix } from './components/CharacterMatrix';
import { DNAAlignment } from './components/DNAAlignment';
import { generateNewickString } from './utils';
import { Language, translations } from './translations';

export default function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('chrono-gen-lang');
    return (saved as Language) || 'es';
  });
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('chrono-gen-theme');
    return (saved as 'dark' | 'light') || 'dark';
  });
  const [showSplash, setShowSplash] = useState(true);
  const [hPressCount, setHPressCount] = useState(0);
  const [showSecretButtons, setShowSecretButtons] = useState(false);

  const [showInstructions, setShowInstructions] = useState(false);

  const t = translations[language];

  const [gameState, setGameState] = useState<GameState>({
    version: GameVersion.V1_MORPHOLOGY,
    difficulty: GameDifficulty.MEDIUM,
    score: 0,
    message: t.initMsg,
    placedNodes: {},
    hypotheticalNodes: {},
    nodeStatuses: {},
    links: [],
    selectedSpeciesId: null,
    selectedHypothesisId: null,
    selectedIds: [],
    speciesList: INITIAL_SPECIES,
    environments: ENVIRONMENTS
  });

  const [activeSpecies, setActiveSpecies] = useState<Species[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);
  const [showCheatSheet, setShowCheatSheet] = useState(false);
  const [copiedNewick, setCopiedNewick] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showMatrix, setShowMatrix] = useState(false);
  const [showAlignment, setShowAlignment] = useState(false);
  const [zoomX, setZoomX] = useState(1);
  const [zoomY, setZoomY] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [draggingNode, setDraggingNode] = useState<{ id: string, type: 'species' | 'hypothesis' } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h') {
        setHPressCount(prev => {
          const next = prev + 1;
          if (next >= 5) {
            setShowSecretButtons(true);
            return 0;
          }
          return next;
        });
      } else {
        setHPressCount(0);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    localStorage.setItem('chrono-gen-lang', language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem('chrono-gen-theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Filter species based on version complexity and difficulty
  useEffect(() => {
    let filtered: Species[] = [];
    const extant = INITIAL_SPECIES.filter(s => s.timePeriod === TimePeriod.CONTEMPORARY);
    
    let count = 10;
    if (gameState.difficulty === GameDifficulty.EASY) count = 4;
    if (gameState.difficulty === GameDifficulty.MEDIUM) count = 10;
    if (gameState.difficulty === GameDifficulty.HARD) count = 20;

    const selectedExtant = extant.slice(0, count);

    if (gameState.version === GameVersion.V1_MORPHOLOGY || gameState.version === GameVersion.V4_METABARCODING) {
        filtered = selectedExtant;
    } else if (gameState.version === GameVersion.V2_FOSSILS) {
        // For fossils, we need the ancestors of the selected extant species
        const ancestorIds = new Set<string>();
        selectedExtant.forEach(s => {
            let curr = s;
            while(curr.parentId) {
                ancestorIds.add(curr.parentId);
                const parent = INITIAL_SPECIES.find(p => p.id === curr.parentId);
                if (!parent) break;
                curr = parent;
            }
        });
        filtered = INITIAL_SPECIES.filter(s => selectedExtant.some(e => e.id === s.id) || ancestorIds.has(s.id));
    }

    // Shuffle species
    const shuffled = [...filtered].sort(() => Math.random() - 0.5);
    
    // Update DNA based on difficulty
    const withDynamicDNA = shuffled.map(s => ({
        ...s,
        dnaSequence: getDynamicDNA(s, gameState.difficulty)
    }));

    setActiveSpecies(withDynamicDNA);
    
    setGameState(prev => ({
      ...prev,
      placedNodes: {},
      hypotheticalNodes: {},
      nodeStatuses: {},
      links: [],
      selectedSpeciesId: null,
      selectedHypothesisId: null,
      message: getIntroMessage(prev.version)
    }));
    setZoomX(1);
    setZoomY(1);
    setShowSuccessModal(false);
  }, [gameState.version, gameState.difficulty, language]);

  const getIntroMessage = (v: GameVersion) => {
    switch(v) {
      case GameVersion.V1_MORPHOLOGY: return t.mode1;
      case GameVersion.V2_FOSSILS: return t.mode2;
      case GameVersion.V4_METABARCODING: return t.mode4;
      default: return "";
    }
  };

  const handlePlaceAll = () => {
    const newPlacedNodes: Record<string, NodePosition> = {};
    activeSpecies.forEach((s, i) => {
      // Arrange in a grid or random positions
      const cols = Math.ceil(Math.sqrt(activeSpecies.length));
      const x = 100 + (i % cols) * 150;
      const y = 100 + Math.floor(i / cols) * 150;
      newPlacedNodes[s.id] = { x, y };
    });
    setGameState(prev => ({
      ...prev,
      placedNodes: newPlacedNodes,
      message: t.speciesPlaced
    }));
  };

  const handleAutoSolve = () => {
    const newPlacedNodes: Record<string, NodePosition> = {};
    const newHypotheticalNodes: Record<string, NodePosition> = {};
    const newLinks: TreeLink[] = [];
    
    // Track all nodes involved in the tree
    const involvedNodeIds = new Set<string>();
    activeSpecies.forEach(s => {
      involvedNodeIds.add(s.id);
      let curr = s;
      while (curr.parentId) {
        involvedNodeIds.add(curr.parentId);
        const parent = INITIAL_SPECIES.find(p => p.id === curr.parentId);
        if (!parent) break;
        curr = parent;
      }
    });

    // Group nodes by level for positioning
    const levels: Record<number, string[]> = {};
    involvedNodeIds.forEach(id => {
      const species = INITIAL_SPECIES.find(s => s.id === id);
      if (species) {
        const level = Math.abs(species.timePeriod);
        if (!levels[level]) levels[level] = [];
        levels[level].push(id);
      }
    });

    const nodePositions: Record<string, NodePosition> = {};
    const levelHeight = 150;
    const siblingSpacing = 180;
    
    // 1. Position Level 0 (Tips) first to establish width
    if (levels[0]) {
        levels[0].forEach((id, i) => {
            nodePositions[id] = { x: 100 + (i * siblingSpacing), y: 100 };
        });
    }

    // 2. Position higher levels bottom-up based on child averages
    const sortedLevels = Object.keys(levels).map(Number).sort((a, b) => a - b);
    for (const level of sortedLevels) {
        if (level === 0) continue;
        levels[level].forEach(id => {
            const children = Array.from(involvedNodeIds).filter(childId => {
                const child = INITIAL_SPECIES.find(s => s.id === childId);
                return child && child.parentId === id;
            });
            
            let x: number;
            if (children.length > 0) {
                const childXs = children.map(cid => nodePositions[cid]?.x).filter(x => x !== undefined);
                if (childXs.length > 0) {
                    x = childXs.reduce((a, b) => a + b, 0) / childXs.length;
                } else {
                    x = 100;
                }
            } else {
                x = 100;
            }
            nodePositions[id] = { x, y: 100 + (level * levelHeight) };
        });
        
        // Resolve overlaps at this level
        const levelNodes = levels[level].sort((a, b) => nodePositions[a].x - nodePositions[b].x);
        for (let i = 1; i < levelNodes.length; i++) {
            const prevId = levelNodes[i-1];
            const currId = levelNodes[i];
            const minSpacing = 120;
            if (nodePositions[currId].x < nodePositions[prevId].x + minSpacing) {
                nodePositions[currId].x = nodePositions[prevId].x + minSpacing;
            }
        }
    }

    // Apply positions and statuses
    const newNodeStatuses: Record<string, 'correct' | 'incorrect' | 'pending'> = {};
    involvedNodeIds.forEach(id => {
        const pos = nodePositions[id];
        newNodeStatuses[id] = 'correct';
        if (activeSpecies.some(s => s.id === id)) {
          newPlacedNodes[id] = pos;
        } else {
          newHypotheticalNodes[id] = pos;
        }
    });

    // Create links
    involvedNodeIds.forEach(id => {
      const species = INITIAL_SPECIES.find(s => s.id === id);
      if (species && species.parentId && involvedNodeIds.has(species.parentId)) {
        newLinks.push({ 
          parentId: species.parentId, 
          childId: id, 
          status: 'correct' 
        });
      }
    });

    setGameState(prev => ({
      ...prev,
      placedNodes: newPlacedNodes,
      hypotheticalNodes: newHypotheticalNodes,
      links: newLinks,
      selectedSpeciesId: null,
      selectedHypothesisId: null,
      selectedIds: [],
      nodeStatuses: newNodeStatuses,
      message: t.excellentDeduction
    }));
  };

  const handleTidyTree = () => {
    const allNodeIds = [
      ...Object.keys(gameState.placedNodes),
      ...Object.keys(gameState.hypotheticalNodes)
    ];
    if (allNodeIds.length === 0) return;

    const childrenMap: Record<string, string[]> = {};
    const parentMap: Record<string, string> = {};

    allNodeIds.forEach(id => {
      childrenMap[id] = gameState.links.filter(l => l.parentId === id).map(l => l.childId);
      const parentLink = gameState.links.find(l => l.childId === id);
      if (parentLink) parentMap[id] = parentLink.parentId;
    });

    const roots = allNodeIds.filter(id => !parentMap[id]);
    const newPositions: Record<string, NodePosition> = {};
    const horizontalSpacing = 140;
    const verticalSpacing = 160;

    const memoWidth: Record<string, number> = {};
    const getSubtreeWidth = (id: string): number => {
      if (memoWidth[id]) return memoWidth[id];
      const children = childrenMap[id] || [];
      if (children.length === 0) return horizontalSpacing;
      const width = children.reduce((acc, child) => acc + getSubtreeWidth(child), 0);
      memoWidth[id] = Math.max(width, horizontalSpacing);
      return memoWidth[id];
    };

    const nodeHeights: Record<string, number> = {};
    const getNodeHeight = (id: string): number => {
      if (nodeHeights[id] !== undefined) return nodeHeights[id];
      
      const species = INITIAL_SPECIES.find(s => s.id === id);
      if (species) {
        nodeHeights[id] = Math.abs(species.timePeriod);
        return nodeHeights[id];
      }
      
      const children = childrenMap[id] || [];
      if (children.length === 0) return 1;
      
      const maxHeight = Math.max(...children.map(child => getNodeHeight(child)));
      nodeHeights[id] = maxHeight + 1;
      return nodeHeights[id];
    };

    const positionNode = (id: string, xStart: number) => {
      const width = getSubtreeWidth(id);
      const children = childrenMap[id] || [];
      
      const y = getNodeHeight(id) * verticalSpacing + 100;
      
      newPositions[id] = { x: xStart + width / 2, y };

      let childX = xStart;
      children.forEach(child => {
        positionNode(child, childX);
        childX += getSubtreeWidth(child);
      });
    };

    let currentX = 100;
    roots.sort().forEach(root => {
      positionNode(root, currentX);
      currentX += getSubtreeWidth(root) + horizontalSpacing;
    });

    setGameState(prev => {
      const nextPlaced = { ...prev.placedNodes };
      const nextHypo = { ...prev.hypotheticalNodes };
      Object.entries(newPositions).forEach(([id, pos]) => {
        if (nextPlaced[id]) nextPlaced[id] = pos;
        if (nextHypo[id]) nextHypo[id] = pos;
      });
      return { ...prev, placedNodes: nextPlaced, hypotheticalNodes: nextHypo };
    });
  };

  const handleSaveSession = () => {
    localStorage.setItem('chrono-gen-session', JSON.stringify(gameState));
    setGameState(prev => ({ ...prev, message: t.sessionSaved }));
  };

  const handleParsimony = () => {
    setGameState(prev => {
        let currentLinks = [...prev.links];
        let currentHypo = { ...prev.hypotheticalNodes };
        let changed = true;
        let removedCount = 0;

        while (changed) {
            changed = false;
            const hypoIds = Object.keys(currentHypo);
            
            for (const id of hypoIds) {
                const children = currentLinks.filter(l => l.parentId === id);
                const parentLink = currentLinks.find(l => l.childId === id);

                // Case 1: No children - useless node
                if (children.length === 0) {
                    currentLinks = currentLinks.filter(l => l.childId !== id);
                    delete currentHypo[id];
                    removedCount++;
                    changed = true;
                    break;
                }

                // Case 2: Exactly one child and one parent - redundant intermediate
                if (children.length === 1 && parentLink) {
                    const childId = children[0].childId;
                    const parentId = parentLink.parentId;

                    // Bypass: Connect parent directly to child
                    currentLinks = currentLinks.filter(l => l.parentId !== id && l.childId !== id);
                    currentLinks.push({ parentId, childId });
                    
                    delete currentHypo[id];
                    removedCount++;
                    changed = true;
                    break;
                }
            }
        }

        return {
            ...prev,
            links: currentLinks,
            hypotheticalNodes: currentHypo,
            message: removedCount > 0 ? `${t.parsimony}: ${removedCount} nodos eliminados` : prev.message
        };
    });
  };

  const handleLoadSession = () => {
    const saved = localStorage.getItem('chrono-gen-session');
    if (saved) {
      const parsed = JSON.parse(saved);
      setGameState(parsed);
      setGameState(prev => ({ ...prev, message: t.sessionLoaded }));
    } else {
      setGameState(prev => ({ ...prev, message: t.noSession }));
    }
  };

  const handleZoomX = (delta: number) => setZoomX(prev => Math.min(Math.max(prev + delta, 0.5), 3));
  const handleZoomY = (delta: number) => setZoomY(prev => Math.min(Math.max(prev + delta, 0.5), 3));
  const handleResetZoom = () => { setZoomX(1); setZoomY(1); };

  const handleClearAll = () => {
    setGameState(prev => ({
      ...prev,
      placedNodes: {},
      hypotheticalNodes: {},
      links: [],
      nodeStatuses: {},
      selectedSpeciesId: null,
      selectedHypothesisId: null,
      selectedIds: [],
      message: t.initMsg
    }));
  };

  const handleFitToScreen = () => {
    const allNodes = [
      ...Object.values(gameState.placedNodes),
      ...Object.values(gameState.hypotheticalNodes)
    ];
    
    if (allNodes.length === 0) {
      handleResetZoom();
      centerCanvas();
      return;
    }

    const minX = Math.min(...allNodes.map(n => (n as NodePosition).x)) - 150;
    const maxX = Math.max(...allNodes.map(n => (n as NodePosition).x)) + 150;
    const minY = Math.min(...allNodes.map(n => (n as NodePosition).y)) - 150;
    const maxY = Math.max(...allNodes.map(n => (n as NodePosition).y)) + 150;

    const contentWidth = maxX - minX;
    const contentHeight = maxY - minY;
    
    if (scrollContainerRef.current) {
      const { clientWidth, clientHeight } = scrollContainerRef.current;
      const newZoomX = Math.min(Math.max(clientWidth / contentWidth, 0.3), 2);
      const newZoomY = Math.min(Math.max(clientHeight / contentHeight, 0.3), 2);
      
      setZoomX(newZoomX);
      setZoomY(newZoomY);
      
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollLeft = (minX + (maxX - minX) / 2) * newZoomX - clientWidth / 2;
          scrollContainerRef.current.scrollTop = (minY + (maxY - minY) / 2) * newZoomY - clientHeight / 2;
        }
      }, 50);
    }
  };

  const centerCanvas = () => {
    if (scrollContainerRef.current) {
      const { scrollWidth, scrollHeight, clientWidth, clientHeight } = scrollContainerRef.current;
      scrollContainerRef.current.scrollLeft = (scrollWidth - clientWidth) / 2;
      scrollContainerRef.current.scrollTop = (scrollHeight - clientHeight) / 2;
    }
  };

  useEffect(() => {
    if (!showSplash) {
      setTimeout(centerCanvas, 100);
    }
  }, [showSplash]);

  const handleCopyNewick = () => {
    const newick = generateNewickString(activeSpecies, gameState.links);
    navigator.clipboard.writeText(newick).then(() => {
        setCopiedNewick(true);
        setTimeout(() => setCopiedNewick(false), 2000);
    });
  };

  const handleAddHypothesisNode = () => {
      const id = `hypo_${Date.now()}`;
      setGameState(prev => ({
          ...prev,
          hypotheticalNodes: { ...prev.hypotheticalNodes, [id]: { x: 400, y: 300 } }
      }));
  };

  const handleSelection = (id: string, type: 'species' | 'hypothesis', e?: React.MouseEvent) => {
      if (hasDragged) return;
      const currentId = gameState.selectedSpeciesId || gameState.selectedHypothesisId;
      
      // Handle multi-selection with Shift/Ctrl
      if (e && (e.shiftKey || e.ctrlKey || e.metaKey)) {
          setGameState(prev => {
              const isSelected = prev.selectedIds.includes(id);
              const nextSelected = isSelected 
                ? prev.selectedIds.filter(sid => sid !== id)
                : [...prev.selectedIds, id];
              return { ...prev, selectedIds: nextSelected };
          });
          return;
      }

      if (currentId === id) {
          setGameState(prev => ({ ...prev, selectedSpeciesId: null, selectedHypothesisId: null, selectedIds: [], message: t.selectionCanceled }));
          return;
      }

      if (!currentId) {
          if (type === 'species') {
             setGameState(prev => ({ 
                 ...prev, 
                 selectedSpeciesId: id, 
                 selectedHypothesisId: null,
                 selectedIds: [id],
                 message: prev.placedNodes[id] ? t.speciesSelectedPlaced : t.speciesSelectedNotPlaced
             }));
          } else {
             setGameState(prev => ({ 
                 ...prev, 
                 selectedHypothesisId: id, 
                 selectedSpeciesId: null,
                 selectedIds: [id],
                 message: t.hypoSelected
             }));
          }
          return;
      }

      const parentId = currentId;
      const childId = id;
      if (parentId === childId) return;

      // Check if link already exists to DELETE it
      const existingLinkIndex = gameState.links.findIndex(l => 
        (l.parentId === parentId && l.childId === childId) || 
        (l.parentId === childId && l.childId === parentId)
      );

      if (existingLinkIndex !== -1) {
          setGameState(prev => ({
              ...prev,
              links: prev.links.filter((_, i) => i !== existingLinkIndex),
              selectedSpeciesId: null,
              selectedHypothesisId: null,
              selectedIds: [],
              message: t.connectionDeleted || "Conexión eliminada"
          }));
          return;
      }

      const childrenCount = gameState.links.filter(l => l.parentId === parentId).length;
      if (childrenCount >= 2) {
          setGameState(prev => ({ ...prev, message: t.restriction2Desc, selectedSpeciesId: null, selectedHypothesisId: null, selectedIds: [] }));
          return;
      }

      const existingParent = gameState.links.find(l => l.childId === childId);
      if (existingParent) {
           setGameState(prev => ({ ...prev, message: t.error2Anc, selectedSpeciesId: null, selectedHypothesisId: null, selectedIds: [] }));
           return;
      }

      setGameState(prev => ({
          ...prev,
          links: [...prev.links, { parentId, childId }],
          selectedSpeciesId: null,
          selectedHypothesisId: null,
          selectedIds: [],
          message: t.connectionEst
      }));
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / zoomX;
    const y = (e.clientY - rect.top) / zoomY;

    if (gameState.selectedSpeciesId) {
        // Only allow placing if it's NOT already on the board
        const isAlreadyPlaced = !!gameState.placedNodes[gameState.selectedSpeciesId];
        if (!isAlreadyPlaced) {
            setGameState(prev => ({
                ...prev,
                placedNodes: { ...prev.placedNodes, [prev.selectedSpeciesId!]: { x, y } },
                selectedSpeciesId: null,
                message: t.speciesPlaced
            }));
        } else {
            // If already placed, clicking the canvas just deselects
            setGameState(prev => ({ 
                ...prev, 
                selectedSpeciesId: null, 
                selectedHypothesisId: null, 
                selectedIds: [] 
            }));
        }
    } else if (gameState.selectedHypothesisId) {
        // Hypothesis nodes are always "placed" when created, so clicking canvas deselects
        setGameState(prev => ({ 
            ...prev, 
            selectedSpeciesId: null, 
            selectedHypothesisId: null, 
            selectedIds: [] 
        }));
    } else {
        // Create hypothetical node on empty canvas click in any mode
        const id = `hypo_${Date.now()}`;
        setGameState(prev => ({
            ...prev,
            hypotheticalNodes: { ...prev.hypotheticalNodes, [id]: { x, y } },
            selectedSpeciesId: null,
            selectedHypothesisId: null,
            selectedIds: []
        }));
    }
  };

  const handleMouseDown = (id: string, type: 'species' | 'hypothesis', e: React.MouseEvent) => {
    e.stopPropagation();
    setHasDragged(false);
    setDraggingNode({ id, type });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingNode) return;
    setHasDragged(true);
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / zoomX;
    const y = (e.clientY - rect.top) / zoomY;

    setGameState(prev => {
      const dx = x - (prev.placedNodes[draggingNode.id]?.x || prev.hypotheticalNodes[draggingNode.id]?.x || 0);
      const dy = y - (prev.placedNodes[draggingNode.id]?.y || prev.hypotheticalNodes[draggingNode.id]?.y || 0);

      const nextPlaced = { ...prev.placedNodes };
      const nextHypo = { ...prev.hypotheticalNodes };

      // If the dragged node is part of a selection, move all selected nodes
      if (prev.selectedIds.includes(draggingNode.id)) {
          prev.selectedIds.forEach(sid => {
              if (nextPlaced[sid]) {
                  nextPlaced[sid] = { x: nextPlaced[sid].x + dx, y: nextPlaced[sid].y + dy };
              } else if (nextHypo[sid]) {
                  nextHypo[sid] = { x: nextHypo[sid].x + dx, y: nextHypo[sid].y + dy };
              }
          });
      } else {
          // Otherwise just move the dragged node
          if (draggingNode.type === 'species') {
            nextPlaced[draggingNode.id] = { x, y };
          } else {
            nextHypo[draggingNode.id] = { x, y };
          }
      }

      return { ...prev, placedNodes: nextPlaced, hypotheticalNodes: nextHypo };
    });
  };

  const handleMouseUp = () => {
    setDraggingNode(null);
    // Reset hasDragged after a short delay to allow onClick to check it
    setTimeout(() => setHasDragged(false), 50);
  };

  const handleDeleteHypothesis = (id: string) => {
    setGameState(prev => {
        const n = {...prev.hypotheticalNodes};
        delete n[id];
        return { 
            ...prev, 
            hypotheticalNodes: n, 
            links: prev.links.filter(l => l.parentId !== id && l.childId !== id) 
        };
    });
  };

  const handleDoubleClick = (id: string, type: 'species' | 'hypothesis') => {
      setGameState(prev => {
          const nextPlaced = { ...prev.placedNodes };
          const nextHypo = { ...prev.hypotheticalNodes };
          
          if (type === 'species') {
              delete nextPlaced[id];
          } else {
              delete nextHypo[id];
          }

          return {
              ...prev,
              placedNodes: nextPlaced,
              hypotheticalNodes: nextHypo,
              links: prev.links.filter(l => l.parentId !== id && l.childId !== id),
              selectedIds: prev.selectedIds.filter(sid => sid !== id),
              selectedSpeciesId: prev.selectedSpeciesId === id ? null : prev.selectedSpeciesId,
              selectedHypothesisId: prev.selectedHypothesisId === id ? null : prev.selectedHypothesisId,
              message: type === 'species' ? t.speciesReturned : t.hypoDeleted
          };
      });
  };

  const findTrueAncestor = (speciesId: string): string[] => {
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
      const firstList = ancestorLists[0];
      for (const ancestor of firstList) {
          if (ancestorLists.every(list => list.includes(ancestor))) return ancestor;
      }
      return null;
  };

  const validateTree = () => {
    const allPlacedSpeciesIds = Object.keys(gameState.placedNodes);
    const allHypoIds = Object.keys(gameState.hypotheticalNodes);
    const allNodeIds = [...allPlacedSpeciesIds, ...allHypoIds];

    // 1. Check if all active species are placed
    if (allPlacedSpeciesIds.length < activeSpecies.length) {
        setGameState(prev => ({ ...prev, message: t.errorMissingSpecies }));
        return;
    }

    // 2. Check for connectivity (must be a single tree)
    // In a tree/forest where each node has at most one parent, 
    // connectivity is equivalent to having exactly one root.
    const roots = allNodeIds.filter(id => !gameState.links.some(l => l.childId === id));
    
    if (allNodeIds.length > 1 && roots.length > 1) {
        setGameState(prev => ({ ...prev, message: t.errorMultipleTrees }));
        return;
    }

    let score = 0;
    let errors: string[] = [];
    const updatedLinks = [...gameState.links];
    const newNodeStatuses: Record<string, 'correct' | 'incorrect' | 'pending'> = {};

    // Initialize all placed nodes as pending
    Object.keys(gameState.placedNodes).forEach(id => newNodeStatuses[id] = 'pending');
    Object.keys(gameState.hypotheticalNodes).forEach(id => newNodeStatuses[id] = 'pending');

    const getNodeDescendants = (nodeId: string, visited = new Set<string>()): string[] => {
        if (visited.has(nodeId)) return [];
        visited.add(nodeId);
        const directChildren: string[] = gameState.links.filter(l => l.parentId === nodeId).map(l => l.childId);
        let leaves: string[] = [];
        directChildren.forEach((child: string) => {
            if (gameState.hypotheticalNodes[child]) leaves = [...leaves, ...getNodeDescendants(child, visited)];
            else leaves.push(child);
        });
        return leaves;
    };

    updatedLinks.forEach(link => {
        const parentId = link.parentId;
        const childId = link.childId;
        let isCorrect = false;

        if (!gameState.hypotheticalNodes[parentId]) {
            // Species to Species connection (Fossil mode)
            const parentSpecies = INITIAL_SPECIES.find(s => s.id === parentId);
            const childSpecies = INITIAL_SPECIES.find(s => s.id === childId);
            if (parentSpecies && childSpecies) {
                // Ground truth check
                if (childSpecies.parentId === parentId) {
                    isCorrect = true;
                    score += 10;
                    newNodeStatuses[parentId] = 'correct';
                    newNodeStatuses[childId] = 'correct';
                } else {
                    errors.push(`${childSpecies.code} ${t.noDescendant} ${parentSpecies.code}`);
                    newNodeStatuses[parentId] = newNodeStatuses[parentId] === 'correct' ? 'correct' : 'incorrect';
                    newNodeStatuses[childId] = 'incorrect';
                }
            }
        } else {
            // Hypothesis to Species/Hypothesis connection
            const descendants = getNodeDescendants(parentId);
            if (descendants.length >= 2) {
                const lcaId = getCommonTruthAncestor(descendants);
                if (lcaId) {
                    // If the child is a species, check if it's a direct descendant of the LCA or part of the clade
                    const childIsSpecies = !gameState.hypotheticalNodes[childId];
                    if (childIsSpecies) {
                        const trueAncestors = findTrueAncestor(childId);
                        if (trueAncestors.includes(lcaId)) {
                            isCorrect = true;
                            score += 15;
                            newNodeStatuses[parentId] = 'correct';
                            newNodeStatuses[childId] = 'correct';
                        } else {
                            newNodeStatuses[childId] = 'incorrect';
                        }
                    } else {
                        // Child is another hypothesis, check if its descendants are also under the same LCA
                        const childDescendants = getNodeDescendants(childId);
                        const childLca = getCommonTruthAncestor(childDescendants);
                        if (childLca && (childLca === lcaId || findTrueAncestor(childLca).includes(lcaId))) {
                            isCorrect = true;
                            score += 15;
                            newNodeStatuses[parentId] = 'correct';
                            newNodeStatuses[childId] = 'correct';
                        } else {
                            newNodeStatuses[childId] = 'incorrect';
                        }
                    }
                } else {
                    errors.push(t.groupNoExclAnc);
                    newNodeStatuses[parentId] = 'incorrect';
                }
            }
        }
        link.status = isCorrect ? 'correct' : 'incorrect';
    });

    setGameState(prev => {
        const isPerfect = errors.length === 0 && 
                         updatedLinks.length > 0 && 
                         updatedLinks.every(l => l.status === 'correct') &&
                         activeSpecies.every(s => prev.placedNodes[s.id]);

        if (isPerfect) {
            setShowSuccessModal(true);
        }

        return { 
            ...prev, 
            links: updatedLinks, 
            nodeStatuses: newNodeStatuses,
            message: errors.length === 0 && gameState.links.length > 0 ? t.structurePlausible : `${t.errorsDetected}: ${errors.slice(0, 1).join(' | ')}`,
            score: prev.score + score 
        };
    });
  };

  const renderConnections = () => {
    return gameState.links.map((link, i) => {
        const p = (gameState.placedNodes[link.parentId] || gameState.hypotheticalNodes[link.parentId]);
        const c = (gameState.placedNodes[link.childId] || gameState.hypotheticalNodes[link.childId]);
        if (!p || !c) return null;

        let strokeClass = 'text-slate-400 dark:text-slate-500';
        if (link.status === 'correct') strokeClass = 'text-emerald-500';
        if (link.status === 'incorrect') strokeClass = 'text-rose-500';

        const midX = (p.x + c.x) / 2;
        const midY = (p.y + c.y) / 2;

        return (
            <g key={i}>
                <line x1={p.x} y1={p.y} x2={c.x} y2={c.y} stroke="currentColor" className={theme === 'dark' ? 'text-slate-950' : 'text-slate-900'} strokeWidth="6" strokeLinecap="round" opacity="0.8" />
                <line x1={p.x} y1={p.y} x2={c.x} y2={c.y} stroke="currentColor" className={strokeClass} strokeWidth="2" />
                {/* Arrow at midpoint */}
                <line x1={p.x} y1={p.y} x2={midX} y2={midY} stroke="transparent" strokeWidth="1" markerEnd="url(#arrowhead)" />
            </g>
        );
    });
  };

  const renderTimeGuidelines = () => {
    if (gameState.version !== GameVersion.V2_FOSSILS) return null;
    return (
        <div className={`absolute inset-0 pointer-events-none flex flex-col ${theme === 'dark' ? 'opacity-20' : 'opacity-10'} font-mono text-xl md:text-4xl font-black text-slate-500 select-none`}>
            <div className={`flex-1 border-b ${theme === 'dark' ? 'border-slate-700' : 'border-slate-300'} flex items-center justify-end px-4`}>{t.t0}</div>
            <div className={`flex-1 border-b ${theme === 'dark' ? 'border-slate-700' : 'border-slate-300'} flex items-center justify-end px-4`}>{t.t1}</div>
            <div className={`flex-1 border-b ${theme === 'dark' ? 'border-slate-700' : 'border-slate-300'} flex items-center justify-end px-4`}>{t.t2}</div>
            <div className={`flex-1 border-b ${theme === 'dark' ? 'border-slate-700' : 'border-slate-300'} flex items-center justify-end px-4`}>{t.t3}</div>
            <div className={`flex-1 border-b ${theme === 'dark' ? 'border-slate-700' : 'border-slate-300'} flex items-center justify-end px-4`}>{t.t4}</div>
            <div className="flex-1 flex items-center justify-end px-4">{t.t5}</div>
        </div>
    );
  };

  if (showSplash) {
    return (
      <div className={`flex flex-col items-center justify-start md:justify-center min-h-screen w-full py-8 md:py-12 overflow-y-auto transition-colors duration-500 ${theme === 'dark' ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'}`}>
        <div className="max-w-2xl p-6 md:p-8 text-center space-y-8 animate-in fade-in zoom-in duration-700 my-auto">
          <h1 className="text-5xl md:text-6xl font-black tracking-tighter font-mono">CHRONO<span className="text-cyan-500">.GEN</span></h1>
          <div className="space-y-4">
            <p className={`${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'} leading-relaxed text-sm md:text-base`}>{t.splashDesc}</p>
            <p className="text-[10px] md:text-xs font-medium text-slate-500 italic">
              Desarrollado por Rafik Neme para el curso de Biología Evolutiva en la Universidad del Norte.
            </p>
          </div>
          
          <div className="flex flex-wrap gap-2 justify-center">
            <button 
              onClick={() => setShowInstructions(true)}
              className={`px-4 py-2 rounded-lg border text-xs font-bold font-mono transition-all flex items-center gap-2 ${theme === 'dark' ? 'bg-slate-900 border-slate-800 text-cyan-400 hover:bg-slate-800' : 'bg-white border-slate-200 text-cyan-600 hover:bg-slate-50'}`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              {language === 'es' ? 'INSTRUCCIONES DETALLADAS' : 'DETAILED INSTRUCTIONS'}
            </button>
          </div>

          {showInstructions && (
            <div className={`text-left p-6 rounded-xl border space-y-4 animate-in slide-in-from-top-4 duration-300 ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
              <h3 className="font-bold uppercase text-xs tracking-widest text-cyan-500">{t.instructions}</h3>
              <ul className="space-y-2 text-xs md:text-sm font-mono">
                <li>{t.step1}</li>
                <li>{t.step2}</li>
                <li>{t.step3}</li>
                <li>{t.step4}</li>
                <li>{t.step5}</li>
                <li>{t.step6}</li>
                <li>{t.step7}</li>
              </ul>
              <button onClick={() => setShowInstructions(false)} className="text-[10px] font-bold text-slate-500 hover:text-cyan-500 underline uppercase tracking-widest">{language === 'es' ? 'Cerrar' : 'Close'}</button>
            </div>
          )}

          <div className="flex flex-col gap-4 items-center">
            <div className="flex flex-col gap-2 w-full max-w-xs">
              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest text-center">{t.difficulty}</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: GameDifficulty.EASY, label: t.easy },
                  { id: GameDifficulty.MEDIUM, label: t.medium },
                  { id: GameDifficulty.HARD, label: t.hard }
                ].map(d => (
                  <button 
                    key={d.id}
                    onClick={() => setGameState(prev => ({ ...prev, difficulty: d.id }))}
                    className={`py-2 text-xs font-mono font-bold rounded-lg border transition-all ${
                      gameState.difficulty === d.id 
                        ? 'bg-amber-600 text-white border-amber-500 shadow-lg shadow-amber-900/20' 
                        : (theme === 'dark' ? 'bg-slate-900 text-slate-500 border-slate-800 hover:border-slate-700' : 'bg-slate-200 text-slate-600 border-slate-300 hover:border-slate-400')
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <button onClick={() => setShowSplash(false)} className="px-12 py-4 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-full shadow-lg shadow-cyan-900/20 transition-all transform hover:scale-105">
                {t.startGame}
              </button>
              <div className="flex gap-2">
                <button onClick={() => setLanguage(language === 'es' ? 'en' : 'es')} className={`p-3 rounded-full border ${theme === 'dark' ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-200'} transition-colors`}>
                  {language === 'es' ? '🇺🇸 EN' : '🇪🇸 ES'}
                </button>
                <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className={`p-3 rounded-full border ${theme === 'dark' ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-200'} transition-colors`}>
                  {theme === 'dark' ? '☀️' : '🌙'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex h-[100dvh] w-full transition-colors duration-300 font-sans overflow-hidden ${theme === 'dark' ? 'bg-slate-950 text-slate-200' : 'bg-slate-50 text-slate-800'}`}>
      
      <CheatSheet isOpen={showCheatSheet} onClose={() => setShowCheatSheet(false)} allSpecies={INITIAL_SPECIES} language={language} />
      <CharacterMatrix isOpen={showMatrix} onClose={() => setShowMatrix(false)} species={activeSpecies} language={language} theme={theme} />
      <DNAAlignment 
        isOpen={showAlignment}
        onClose={() => setShowAlignment(false)}
        placedSpecies={activeSpecies.filter(s => gameState.placedNodes[s.id])}
        language={language}
        theme={theme}
      />

      {/* Success Modal */}
      {showSuccessModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300 overflow-y-auto">
              <div className={`max-w-md w-full p-8 rounded-2xl border-2 shadow-2xl transform animate-in zoom-in slide-in-from-bottom-8 duration-500 my-auto ${theme === 'dark' ? 'bg-slate-900 border-emerald-500/50 text-white' : 'bg-white border-emerald-500/50 text-slate-900'}`}>
                  <div className="flex flex-col items-center text-center space-y-6">
                      <div className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/20">
                          <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                      </div>
                      <div className="space-y-2">
                          <h2 className="text-2xl font-black tracking-tight font-mono text-emerald-500">{t.successTitle}</h2>
                          <p className="text-lg font-medium leading-tight">{t.successMsg}</p>
                      </div>
                      <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>{t.successSuggest}</p>
                      <button 
                        onClick={() => setShowSuccessModal(false)}
                        className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-900/20 transition-all transform hover:scale-105"
                      >
                        {t.close}
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Sidebar */}
      <div className={`border-r transition-all duration-300 z-20 flex flex-col shadow-xl ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} ${sidebarOpen ? 'w-full md:w-80' : 'w-0 md:w-12 overflow-hidden'}`}>
        <div className={`p-4 border-b flex flex-col gap-3 ${theme === 'dark' ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
          <div className="flex justify-between items-center">
            {sidebarOpen && (
                <div>
                  <h1 className="text-lg font-bold tracking-widest font-mono">CHRONO<span className="text-cyan-500">.GEN</span></h1>
                  <p className="text-[10px] text-slate-500 font-mono uppercase">{t.subtitle}</p>
                </div>
            )}
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className={`p-1 ${theme === 'dark' ? 'hover:bg-slate-800' : 'hover:bg-slate-200'} rounded text-slate-400`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={sidebarOpen ? "M11 19l-7-7 7-7m8 14l-7-7 7-7" : "M13 5l7 7-7 7M5 5l7 7-7 7"} /></svg>
            </button>
          </div>

          {sidebarOpen && (
            <>
              <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 1, label: t.mode1, desc: t.mode1Desc },
                    { id: 2, label: t.mode2, desc: t.mode2Desc },
                    { id: 4, label: t.mode4, desc: t.mode4Desc }
                  ].map(v => (
                      <button 
                        key={v.id} 
                        onClick={() => setGameState(prev => ({ ...prev, version: v.id as any }))} 
                        title={v.desc}
                        className={`py-1.5 text-[9px] font-mono font-bold rounded border transition-colors ${
                          gameState.version === v.id 
                            ? 'bg-cyan-600 text-white border-cyan-500' 
                            : (theme === 'dark' ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-200 text-slate-600 border-slate-300 hover:border-slate-400')
                        }`}
                      >
                        {v.label}
                      </button>
                  ))}
              </div>

              <div className="flex flex-col gap-1">
                  <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest">{t.difficulty}</span>
                  <div className="grid grid-cols-3 gap-1">
                      {[
                          { id: GameDifficulty.EASY, label: t.easy },
                          { id: GameDifficulty.MEDIUM, label: t.medium },
                          { id: GameDifficulty.HARD, label: t.hard }
                      ].map(d => (
                          <button 
                              key={d.id}
                              onClick={() => setGameState(prev => ({ ...prev, difficulty: d.id }))}
                              className={`py-1 text-[8px] font-mono font-bold rounded border transition-colors ${
                                gameState.difficulty === d.id 
                                  ? 'bg-amber-600 text-white border-amber-500' 
                                  : (theme === 'dark' ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-200 text-slate-600 border-slate-300 hover:border-slate-400')
                              }`}
                          >
                              {d.label}
                          </button>
                      ))}
                  </div>
              </div>
            </>
          )}
        </div>

        {sidebarOpen && (
            <>
                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    <div className="flex items-center justify-between">
                         <h2 className="text-xs font-bold uppercase text-slate-500 tracking-wider font-mono">{t.specimens} ({activeSpecies.length})</h2>
                         <div className="flex gap-2">
                            <button onClick={handlePlaceAll} className="text-[10px] font-bold text-emerald-500 hover:underline">{t.placeAll}</button>
                            <button onClick={() => setShowSplash(true)} className="text-[10px] font-bold text-cyan-500 hover:underline">{t.help}</button>
                         </div>
                    </div>
                    
                    <div className="grid grid-cols-3 md:grid-cols-2 gap-3">
                        {activeSpecies.map(s => {
                            const isPlaced = !!gameState.placedNodes[s.id];
                            return (
                                <div key={s.id} className={`${isPlaced ? 'opacity-20 grayscale' : 'opacity-100'} flex justify-center transition-opacity duration-300`}>
                                    <Creature 
                                        species={s} 
                                        version={gameState.version} 
                                        size={window.innerWidth < 768 ? (gameState.version === 4 ? 45 : 30) : (gameState.version === 4 ? 60 : 40)} 
                                        selected={gameState.selectedSpeciesId === s.id}
                                        status={gameState.nodeStatuses[s.id]}
                                        theme={theme}
                                        onClick={() => handleSelection(s.id, 'species')}
                                    />
                                </div>
                            )
                        })}
                    </div>
                </div>

                <div className={`p-4 border-t space-y-3 ${theme === 'dark' ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
                    <button 
                        onClick={handleAddHypothesisNode}
                        title={t.tooltipHypo}
                        className={`w-full py-2 border rounded text-[10px] md:text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                          theme === 'dark' 
                            ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white' 
                            : 'bg-slate-200 border-slate-300 text-slate-600 hover:bg-slate-300 hover:text-slate-900'
                        }`}
                    >
                        <span className={`w-4 h-4 rounded-full border border-dashed block ${theme === 'dark' ? 'border-slate-400 bg-slate-900' : 'border-slate-500 bg-slate-300'}`}></span>
                        {t.createHypo}
                    </button>

                    <button 
                        onClick={handleClearAll}
                        title={t.tooltipClearAll}
                        className={`w-full py-2 border rounded text-[10px] md:text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                          theme === 'dark' 
                            ? 'bg-rose-900/20 border-rose-900/50 text-rose-400 hover:bg-rose-900/40 hover:text-rose-300' 
                            : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100 hover:text-rose-700'
                        }`}
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        {t.clearAll}
                    </button>

                    <div className="flex flex-col gap-1">
                         {showSecretButtons && (
                           <div className="flex flex-col gap-1">
                             <button onClick={handleAutoSolve} title={t.tooltipAutoSolve} className={`w-full py-1.5 border rounded text-[10px] font-bold transition-colors ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-slate-200 border-slate-300 text-slate-600 hover:text-slate-900'}`}>{t.autoSolve}</button>
                             <div className="flex gap-1">
                                <button onClick={() => setShowCheatSheet(true)} title={t.tooltipSolution} className={`flex-1 py-1.5 border rounded text-[10px] font-bold transition-colors ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-slate-200 border-slate-300 text-slate-600 hover:text-slate-900'}`}>{t.solutionTree}</button>
                                <button onClick={handleCopyNewick} title={t.tooltipNewick} className={`flex-1 py-1.5 border rounded text-[10px] font-bold transition-colors ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-slate-200 border-slate-300 text-slate-600 hover:text-slate-900'}`}>{copiedNewick ? t.copied : t.newick}</button>
                             </div>
                           </div>
                         )}
                         <div className="flex gap-1">
                            <button onClick={handleSaveSession} className={`flex-1 py-1 border rounded text-[8px] font-bold transition-colors ${theme === 'dark' ? 'bg-slate-900 border-slate-800 text-slate-500 hover:text-white' : 'bg-slate-300 border-slate-400 text-slate-700 hover:text-slate-900'}`}>{t.saveSession}</button>
                            <button onClick={handleLoadSession} className={`flex-1 py-1 border rounded text-[8px] font-bold transition-colors ${theme === 'dark' ? 'bg-slate-900 border-slate-800 text-slate-500 hover:text-white' : 'bg-slate-300 border-slate-400 text-slate-700 hover:text-slate-900'}`}>{t.loadSession}</button>
                         </div>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      <button onClick={() => setLanguage(language === 'es' ? 'en' : 'es')} className="text-[10px] font-bold text-slate-500 hover:text-cyan-500 uppercase tracking-widest">
                        {language === 'es' ? 'English' : 'Español'}
                      </button>
                      <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="text-lg">
                        {theme === 'dark' ? '☀️' : '🌙'}
                      </button>
                    </div>
                </div>
            </>
        )}
      </div>

      {/* Main Canvas */}
      <div className="flex-1 flex flex-col relative">
        <div className={`min-h-[3.5rem] border-b flex flex-col md:flex-row items-center justify-between px-4 md:px-6 shadow-lg z-10 transition-colors ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
            <div className="flex items-center w-full md:w-auto py-2 md:py-0">
                {!sidebarOpen && (
                  <button onClick={() => setSidebarOpen(true)} className={`mr-2 p-1 ${theme === 'dark' ? 'hover:bg-slate-800' : 'hover:bg-slate-200'} rounded text-slate-400 md:hidden`}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                  </button>
                )}
                <span className={`font-bold font-mono ${theme === 'dark' ? 'text-slate-300' : 'text-slate-500'} text-[10px] md:text-xs truncate flex-1 min-w-0`}>{gameState.message}</span>
            </div>
            <div className="flex gap-1 md:gap-2 pb-2 md:pb-0 overflow-x-auto no-scrollbar w-full md:w-auto justify-end">
                {gameState.version === GameVersion.V4_METABARCODING && (
                  <button onClick={() => setShowAlignment(true)} title={t.tooltipAlignment} className="flex-shrink-0 px-2 md:px-4 py-1.5 bg-emerald-700 text-white rounded text-[9px] md:text-xs font-bold font-mono shadow-lg hover:bg-emerald-600 transition-colors uppercase">{t.alignmentMode}</button>
                )}
                <button onClick={() => setShowMatrix(true)} title={t.tooltipMatrix} className="flex-shrink-0 px-2 md:px-4 py-1.5 bg-cyan-700 text-white rounded text-[9px] md:text-xs font-bold font-mono shadow-lg hover:bg-cyan-600 transition-colors uppercase">{t.matrixTitle}</button>
                <button onClick={handleParsimony} title={t.tooltipParsimony} className="flex-shrink-0 px-2 md:px-4 py-1.5 bg-slate-800 text-slate-300 border border-slate-700 rounded text-[9px] md:text-xs font-bold font-mono shadow-lg hover:bg-slate-700 hover:text-white transition-colors uppercase">{t.parsimony}</button>
                <button onClick={handleTidyTree} title={t.tooltipTidy} className="flex-shrink-0 px-2 md:px-4 py-1.5 bg-slate-700 text-white rounded text-[9px] md:text-xs font-bold font-mono shadow-lg hover:bg-slate-600 transition-colors uppercase">{t.tidyTree}</button>
                <button onClick={validateTree} title={t.tooltipValidate} className="flex-shrink-0 px-2 md:px-4 py-1.5 bg-emerald-600 text-white rounded text-[9px] md:text-xs font-bold font-mono shadow-lg hover:bg-emerald-500 transition-colors uppercase">{t.validate}</button>
            </div>
        </div>

        <div className="flex-1 relative overflow-auto custom-scrollbar bg-slate-900/10" ref={scrollContainerRef}>
            <div className={`absolute bottom-6 right-6 z-50 grid grid-cols-3 gap-1 rounded border p-2 shadow-xl ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                {/* Row 1 */}
                <div></div>
                <button onClick={() => handleZoomY(0.1)} title="Zoom Y +" className={`w-8 h-8 flex items-center justify-center text-lg font-bold rounded transition-colors ${theme === 'dark' ? 'bg-slate-800/50 text-slate-400 hover:text-cyan-500' : 'bg-slate-200 text-slate-600 hover:text-cyan-600'}`}>
                  <span className="relative -top-1">↑</span>
                </button>
                <div></div>

                {/* Row 2 */}
                <button onClick={() => handleZoomX(-0.1)} title="Zoom X -" className={`w-8 h-8 flex items-center justify-center text-lg font-bold rounded transition-colors ${theme === 'dark' ? 'bg-slate-800/50 text-slate-400 hover:text-cyan-500' : 'bg-slate-200 text-slate-600 hover:text-cyan-600'}`}>
                  <span>←</span>
                </button>
                <button onClick={handleResetZoom} title="Reset Zoom" className={`w-8 h-8 flex items-center justify-center text-[10px] font-mono rounded transition-colors ${theme === 'dark' ? 'bg-slate-800/50 text-slate-500 hover:text-white' : 'bg-slate-200 text-slate-700 hover:text-slate-900'}`}>1:1</button>
                <button onClick={() => handleZoomX(0.1)} title="Zoom X +" className={`w-8 h-8 flex items-center justify-center text-lg font-bold rounded transition-colors ${theme === 'dark' ? 'bg-slate-800/50 text-slate-400 hover:text-cyan-500' : 'bg-slate-200 text-slate-600 hover:text-cyan-600'}`}>
                  <span>→</span>
                </button>

                {/* Row 3 */}
                <button onClick={handleFitToScreen} title={t.tooltipFitToScreen} className={`w-8 h-8 flex items-center justify-center text-[10px] font-bold rounded transition-colors ${theme === 'dark' ? 'bg-slate-800/50 text-slate-400 hover:text-cyan-500' : 'bg-slate-200 text-slate-600 hover:text-cyan-600'}`}>
                  {t.fitToScreen}
                </button>
                <button onClick={() => handleZoomY(-0.1)} title="Zoom Y -" className={`w-8 h-8 flex items-center justify-center text-lg font-bold rounded transition-colors ${theme === 'dark' ? 'bg-slate-800/50 text-slate-400 hover:text-cyan-500' : 'bg-slate-200 text-slate-600 hover:text-cyan-600'}`}>
                  <span className="relative top-1">↓</span>
                </button>
                <button onClick={centerCanvas} title="Center Canvas" className={`w-8 h-8 flex items-center justify-center text-lg font-bold rounded transition-colors ${theme === 'dark' ? 'bg-slate-800/50 text-slate-400 hover:text-cyan-500' : 'bg-slate-200 text-slate-600 hover:text-cyan-600'}`}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                </button>
            </div>

            <div 
                style={{ 
                    width: 4000 * zoomX, 
                    height: 4000 * zoomY,
                    position: 'relative',
                    minWidth: '100%',
                    minHeight: '100%'
                }}
            >
                <div 
                    ref={containerRef}
                    className="cursor-crosshair"
                    style={{ 
                        width: 4000, 
                        height: 4000,
                        transform: `scale(${zoomX}, ${zoomY})`,
                        transformOrigin: 'top left',
                        position: 'absolute',
                        top: 0,
                        left: 0
                    }}
                    onClick={handleCanvasClick}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                >
                    <div className={`absolute inset-0 opacity-5 pointer-events-none`} style={{ width: '100%', height: '100%', backgroundImage: `linear-gradient(${theme === 'dark' ? '#334155' : '#cbd5e1'} 1px, transparent 1px), linear-gradient(90deg, ${theme === 'dark' ? '#334155' : '#cbd5e1'} 1px, transparent 1px)`, backgroundSize: '40px 40px' }}></div>
                
                {renderTimeGuidelines()}

                <svg className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-visible">
                    <defs>
                        <marker 
                            id="arrowhead" 
                            markerWidth="10" 
                            markerHeight="7" 
                            refX="5" 
                            refY="3.5" 
                            orient="auto"
                        >
                            <polygon 
                                points="0 0, 10 3.5, 0 7" 
                                fill="currentColor" 
                                className={theme === 'dark' ? 'text-slate-500' : 'text-slate-400'} 
                            />
                        </marker>
                    </defs>
                    {renderConnections()}
                </svg>

                {/* Render Species Nodes */}
                {Object.entries(gameState.placedNodes).map((entry) => {
                    const id = entry[0];
                    const pos = entry[1] as NodePosition;
                    const species = activeSpecies.find(s => s.id === id);
                    if (!species) return null;
                    
                    // Compensate for non-uniform zoom to keep organisms 1:1
                    const avgZoom = (zoomX + zoomY) / 2;
                    const scaleX = avgZoom / zoomX;
                    const scaleY = avgZoom / zoomY;

                    return (
                        <div 
                            key={id} 
                            className="absolute z-10 group" 
                            style={{ 
                                left: pos.x, 
                                top: pos.y,
                                transform: `translate(-50%, -50%) scale(${scaleX}, ${scaleY})`
                            }}
                            onMouseDown={(e) => handleMouseDown(id, 'species', e)}
                            onDoubleClick={(e) => { e.stopPropagation(); handleDoubleClick(id, 'species'); }}
                        >
                            <Creature 
                                species={species} 
                                version={gameState.version} 
                                size={window.innerWidth < 768 ? (gameState.version === 4 ? 50 : 35) : (gameState.version === 4 ? 75 : 50)} 
                                selected={gameState.selectedIds.includes(id)} 
                                status={gameState.nodeStatuses[id]}
                                theme={theme}
                                onClick={(e) => { e.stopPropagation(); handleSelection(id, 'species', e); }} 
                            />
                             <div className="hidden group-hover:flex absolute -right-2 -top-2 w-5 h-5 bg-red-600 rounded-full items-center justify-center text-white cursor-pointer z-30 shadow-lg" onClick={(e) => { e.stopPropagation(); handleDoubleClick(id, 'species'); }}>×</div>
                        </div>
                    );
                })}

                {/* Render Hypothetical Nodes */}
                {Object.entries(gameState.hypotheticalNodes).map((entry) => {
                    const id = entry[0];
                    const pos = entry[1] as NodePosition;
                    
                    // Compensate for non-uniform zoom to keep organisms 1:1
                    const avgZoom = (zoomX + zoomY) / 2;
                    const scaleX = avgZoom / zoomX;
                    const scaleY = avgZoom / zoomY;

                    return (
                    <div 
                        key={id} 
                        className={`absolute z-10 w-8 h-8 md:w-10 md:h-10 rounded-full border-2 border-dashed flex items-center justify-center cursor-pointer transition-all group
                            ${gameState.selectedIds.includes(id) 
                                ? (theme === 'dark' ? 'border-cyan-400 bg-cyan-900/30 shadow-[0_0_15px_rgba(34,211,238,0.5)]' : 'border-cyan-600 bg-cyan-100 shadow-[0_0_15px_rgba(8,145,178,0.2)]') : 
                              gameState.nodeStatuses[id] === 'correct' 
                                ? (theme === 'dark' ? 'border-emerald-500 bg-emerald-900/30' : 'border-emerald-600 bg-emerald-100') :
                              gameState.nodeStatuses[id] === 'incorrect' 
                                ? (theme === 'dark' ? 'border-rose-500 bg-rose-900/30' : 'border-rose-600 bg-rose-100') :
                              (theme === 'dark' ? 'border-slate-500 bg-slate-900/50 hover:border-slate-300' : 'border-slate-400 bg-slate-100 hover:border-slate-500')}
                        `}
                        style={{ 
                            left: pos.x, 
                            top: pos.y,
                            transform: `translate(-50%, -50%) scale(${scaleX}, ${scaleY})`
                        }}
                        onClick={(e) => { e.stopPropagation(); handleSelection(id, 'hypothesis', e); }}
                        onMouseDown={(e) => handleMouseDown(id, 'hypothesis', e)}
                        onDoubleClick={(e) => { e.stopPropagation(); handleDoubleClick(id, 'hypothesis'); }}
                    >
                        <span className={`text-[8px] md:text-[10px] font-mono ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>ANC?</span>
                        <div className="absolute -right-2 -top-2 w-5 h-5 bg-red-600 rounded-full text-white flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100" onClick={(e) => { e.stopPropagation(); handleDoubleClick(id, 'hypothesis'); }}>×</div>
                    </div>
                )})}
            </div>
        </div>
      </div>
    </div>
  </div>
);
}
