import React, { useState, useEffect } from 'react';
import { Species } from '../types';
import { Language, translations } from '../translations';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface DNAAlignmentProps {
  isOpen: boolean;
  onClose: () => void;
  placedSpecies: Species[];
  language: Language;
  theme: 'dark' | 'light';
}

const SortableRow: React.FC<{ 
  species: Species, 
  maxLen: number, 
  theme: 'dark' | 'light',
  getBaseColor: (base: string, isInactive: boolean) => string,
  inactiveColumns: Set<number>
}> = ({ species, maxLen, theme, getBaseColor, inactiveColumns }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: species.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 0,
    position: 'relative' as const,
  };

  return (
    <tr 
      ref={setNodeRef} 
      style={style} 
      className={`group ${theme === 'dark' ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'} ${isDragging ? 'opacity-50' : ''}`}
    >
      <td 
        {...attributes} 
        {...listeners}
        className={`sticky left-0 z-10 p-3 border-b cursor-grab active:cursor-grabbing ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0.5 opacity-30">
            <div className="w-3 h-0.5 bg-current"></div>
            <div className="w-3 h-0.5 bg-current"></div>
            <div className="w-3 h-0.5 bg-current"></div>
          </div>
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: species.morphology.color }}></div>
          <span className={`text-xs font-bold font-mono ${theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}`}>{species.code}</span>
        </div>
      </td>
      {species.dnaSequence.split('').map((base, idx) => (
        <td key={idx} className={`p-1 border-b ${theme === 'dark' ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className={`w-8 h-8 flex items-center justify-center rounded-sm font-mono text-xs font-bold shadow-sm transition-all group-hover:scale-110 ${getBaseColor(base, inactiveColumns.has(idx))}`}>
            {base}
          </div>
        </td>
      ))}
      {Array.from({ length: maxLen - species.dnaSequence.length }).map((_, i) => (
        <td key={`empty-${i}`} className={`p-1 border-b ${theme === 'dark' ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="w-8 h-8 rounded-sm bg-slate-800/20 border border-dashed border-slate-700/30"></div>
        </td>
      ))}
    </tr>
  );
};

export const DNAAlignment: React.FC<DNAAlignmentProps> = ({ isOpen, onClose, placedSpecies, language, theme }) => {
  const t = translations[language];
  const [orderedSpecies, setOrderedSpecies] = useState<Species[]>([]);
  const [inactiveColumns, setInactiveColumns] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (isOpen) {
      // Start with random order as requested
      const shuffled = [...placedSpecies].sort(() => Math.random() - 0.5);
      setOrderedSpecies(shuffled);
    }
  }, [isOpen, placedSpecies.length]);

  const toggleColumn = (idx: number) => {
    setInactiveColumns(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  if (!isOpen) return null;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setOrderedSpecies((items) => {
        const oldIndex = items.findIndex(i => i.id === active.id);
        const newIndex = items.findIndex(i => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const getBaseColor = (base: string, isInactive: boolean) => {
    if (isInactive) return theme === 'dark' ? 'bg-slate-800 text-slate-600' : 'bg-slate-200 text-slate-400';
    switch (base) {
      case 'A': return 'bg-rose-500/80 text-white';
      case 'T': return 'bg-sky-400/80 text-white';
      case 'C': return 'bg-emerald-400/80 text-white';
      case 'G': return 'bg-amber-400/80 text-white';
      default: return 'bg-slate-500/80 text-white';
    }
  };

  const maxLen = Math.max(...placedSpecies.map(s => s.dnaSequence.length), 0);
  const positions = Array.from({ length: maxLen }, (_, i) => i + 1);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <div className={`${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden`}>
        {/* Header */}
        <div className={`p-4 border-b ${theme === 'dark' ? 'border-slate-800' : 'border-slate-200'} flex justify-between items-center`}>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-500/20 rounded-lg">
              <svg className="w-5 h-5 text-cyan-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
              </svg>
            </div>
            <div>
              <h2 className={`text-lg font-bold font-mono tracking-tight ${theme === 'dark' ? 'text-slate-100' : 'text-slate-800'}`}>
                {t.alignmentTitle}
              </h2>
              <p className="text-[10px] text-slate-500 font-mono uppercase tracking-widest">Molecular_Analysis_v3.0</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className={`p-2 rounded-full transition-colors ${theme === 'dark' ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6 custom-scrollbar">
          {placedSpecies.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
              <svg className="w-16 h-16 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <p className="font-mono text-sm uppercase tracking-widest">{t.errorMissingSpecies}</p>
            </div>
          ) : (
            <div className="min-w-max">
              <DndContext 
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={`sticky left-0 z-20 p-3 text-left text-[10px] font-mono uppercase tracking-widest border-b ${theme === 'dark' ? 'bg-slate-900 border-slate-800 text-slate-500' : 'bg-white border-slate-200 text-slate-400'}`}>
                        {t.specimens}
                      </th>
                      {positions.map((pos, idx) => (
                        <th 
                          key={pos} 
                          onClick={() => toggleColumn(idx)}
                          className={`p-3 text-center text-[10px] font-mono border-b cursor-pointer transition-colors ${inactiveColumns.has(idx) ? 'bg-slate-800/20 text-slate-700' : (theme === 'dark' ? 'border-slate-800 text-slate-500 hover:text-cyan-400' : 'border-slate-200 text-slate-400 hover:text-cyan-600')}`}
                        >
                          <div className="flex flex-col items-center gap-1">
                            <span>{pos.toString().padStart(2, '0')}</span>
                            <div className={`w-1 h-1 rounded-full ${inactiveColumns.has(idx) ? 'bg-slate-700' : 'bg-cyan-500'}`}></div>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <SortableContext 
                      items={orderedSpecies.map(s => s.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {orderedSpecies.map((s) => (
                        <SortableRow 
                          key={s.id} 
                          species={s} 
                          maxLen={maxLen} 
                          theme={theme} 
                          getBaseColor={getBaseColor} 
                          inactiveColumns={inactiveColumns}
                        />
                      ))}
                    </SortableContext>
                  </tbody>
                </table>
              </DndContext>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`p-4 border-t ${theme === 'dark' ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'} flex justify-between items-center`}>
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-rose-500/80"></div>
              <span className="text-[10px] font-mono text-slate-500">Adenina (A)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-sky-400/80"></div>
              <span className="text-[10px] font-mono text-slate-500">Timina (T)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-emerald-400/80"></div>
              <span className="text-[10px] font-mono text-slate-500">Citosina (C)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-amber-400/80"></div>
              <span className="text-[10px] font-mono text-slate-500">Guanina (G)</span>
            </div>
          </div>
          <div className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">
            {placedSpecies.length} {t.specimens}
          </div>
        </div>
      </div>
    </div>
  );
};
