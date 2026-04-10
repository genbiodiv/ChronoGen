import React from 'react';
import { Species } from '../types';
import { Language, translations } from '../translations';

interface CheatSheetProps {
  isOpen: boolean;
  onClose: () => void;
  allSpecies: Species[];
  language: Language;
}

export const CheatSheet: React.FC<CheatSheetProps> = ({ isOpen, onClose, allSpecies, language }) => {
  const t = translations[language];
  if (!isOpen) return null;

  // Render tree recursively
  const renderNode = (speciesId: string | null) => {
    const species = allSpecies.find(s => s.id === speciesId);
    if (!species) return null;

    const children = allSpecies.filter(s => s.parentId === speciesId);

    return (
      <div className="flex flex-col items-center mx-1">
        <div 
            className={`
                border rounded px-2 py-1 mb-2 text-[10px] font-mono whitespace-nowrap z-10 bg-slate-900
                ${species.timePeriod === 0 ? 'text-cyan-300 border-cyan-800' : 'text-amber-200 border-amber-800'}
            `}
            title={species.name}
        >
          {species.code}
          <span className="opacity-50 ml-1">T{Math.abs(species.timePeriod)}</span>
        </div>
        
        {children.length > 0 && (
          <div className="flex relative pt-2">
             <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-2 bg-slate-600"></div>
             {/* Horizontal Bar */}
             {children.length > 1 && (
                 <div className="absolute top-0 left-0 right-0 h-px bg-slate-600" style={{ left: '25%', right: '25%' }}></div>
             )}
             
             <div className="flex gap-2">
                {children.map(child => (
                    <div key={child.id} className="relative flex flex-col items-center">
                        <div className="h-2 w-px bg-slate-600 mb-0"></div>
                        {renderNode(child.id)}
                    </div>
                ))}
             </div>
          </div>
        )}
      </div>
    );
  };

  const root = allSpecies.find(s => s.parentId === null);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-lg shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col">
        <div className="p-4 border-b border-slate-800 flex justify-between items-center">
            <h2 className="text-xl font-bold text-slate-100 font-mono tracking-widest">
                <span className="text-emerald-500">{t.solution.toUpperCase()}</span>_TREE.REF
            </h2>
            <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl leading-none">&times;</button>
        </div>
        
        <div className="flex-1 overflow-auto p-8 flex justify-center items-start">
            <div className="min-w-max">
                {root && renderNode(root.id)}
            </div>
        </div>
        
        <div className="p-4 bg-slate-950 border-t border-slate-800 text-xs text-slate-500 font-mono text-center">
            CONFIDENTIAL // {t.solution.toUpperCase()}
        </div>
      </div>
    </div>
  );
};