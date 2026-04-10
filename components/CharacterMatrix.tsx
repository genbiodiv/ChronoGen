import React, { useState, useEffect } from 'react';
import { Species } from '../types';
import { translations, Language } from '../translations';

interface CharacterMatrixProps {
  isOpen: boolean;
  onClose: () => void;
  species: Species[];
  language: Language;
  theme: 'light' | 'dark';
}

export const CharacterMatrix: React.FC<CharacterMatrixProps> = ({ isOpen, onClose, species, language, theme }) => {
  const t = translations[language];
  const [characters, setCharacters] = useState<string[]>([]);
  const [newCharName, setNewCharName] = useState('');
  const [matrix, setMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [rowOrder, setRowOrder] = useState<string[]>([]);

  const downloadCSV = () => {
    const header = ['Specimen', ...characters].join(',');
    const rows = rowOrder.map(id => {
      const s = species.find(sp => sp.id === id);
      const code = s?.code || id;
      const values = characters.map(char => matrix[id]?.[char] ? '1' : '0');
      return [code, ...values].join(',');
    });
    
    const csvContent = [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'character_matrix.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const uploadCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n').map(l => l.trim()).filter(l => l);
      if (lines.length === 0) return;

      const header = lines[0].split(',');
      const newCharacters = header.slice(1);
      setCharacters(newCharacters);

      const newMatrix: Record<string, Record<string, boolean>> = {};
      const newRowOrder: string[] = [];

      lines.slice(1).forEach(line => {
        const parts = line.split(',');
        const code = parts[0];
        const values = parts.slice(1);

        const s = species.find(sp => sp.code === code);
        if (s) {
          newRowOrder.push(s.id);
          newMatrix[s.id] = {};
          newCharacters.forEach((char, i) => {
            newMatrix[s.id][char] = values[i] === '1';
          });
        }
      });

      // Add remaining species that weren't in CSV
      species.forEach(s => {
        if (!newRowOrder.includes(s.id)) {
          newRowOrder.push(s.id);
        }
      });

      setMatrix(newMatrix);
      setRowOrder(newRowOrder);
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  useEffect(() => {
    // Initialize row order if species change
    setRowOrder(prev => {
      const currentIds = species.map(s => s.id);
      const existingIds = prev.filter(id => currentIds.includes(id));
      const newIds = currentIds.filter(id => !prev.includes(id));
      return [...existingIds, ...newIds];
    });
  }, [species]);

  const addCharacter = () => {
    if (newCharName.trim() && !characters.includes(newCharName.trim())) {
      setCharacters([...characters, newCharName.trim()]);
      setNewCharName('');
    }
  };

  const toggleCell = (speciesId: string, charName: string) => {
    setMatrix(prev => ({
      ...prev,
      [speciesId]: {
        ...prev[speciesId],
        [charName]: !prev[speciesId]?.[charName]
      }
    }));
  };

  const deleteCharacter = (name: string) => {
    setCharacters(characters.filter(c => c !== name));
    setMatrix(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(sid => {
        if (next[sid]) {
          const { [name]: _, ...rest } = next[sid];
          next[sid] = rest;
        }
      });
      return next;
    });
  };

  // Drag and Drop logic
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const onDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const onDragOver = (index: number) => {
    if (draggedIndex === null || draggedIndex === index) return;
    const newOrder = [...rowOrder];
    const draggedItem = newOrder[draggedIndex];
    newOrder.splice(draggedIndex, 1);
    newOrder.splice(index, 0, draggedItem);
    setDraggedIndex(index);
    setRowOrder(newOrder);
  };

  if (!isOpen) return null;

  return (
    <div className={`fixed right-0 top-0 h-full w-full md:w-[600px] z-[60] shadow-2xl flex flex-col transition-transform duration-300 transform ${isOpen ? 'translate-x-0' : 'translate-x-full'} ${theme === 'dark' ? 'bg-slate-900 text-white border-l border-slate-800' : 'bg-white text-slate-900 border-l border-slate-200'}`}>
      <div className="p-4 border-b flex items-center justify-between bg-slate-950/10">
        <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-cyan-600 rounded flex items-center justify-center text-white">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
            </div>
            <h2 className="font-bold uppercase tracking-wider font-mono text-sm">{t.matrixTitle}</h2>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-slate-500/20 rounded-full transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>

      <div className="p-4 space-y-4 flex-1 overflow-hidden flex flex-col">
        <div className="flex gap-2">
          <input 
            type="text" 
            value={newCharName}
            onChange={(e) => setNewCharName(e.target.value)}
            placeholder={t.characterPlaceholder}
            className={`flex-1 px-3 py-2 text-sm rounded border focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
            onKeyDown={(e) => e.key === 'Enter' && addCharacter()}
          />
          <button 
            onClick={addCharacter}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded shadow-lg shadow-cyan-900/20 transition-all active:scale-95"
          >
            {t.addCharacter}
          </button>
        </div>

        <div className="flex gap-2">
          <button 
            onClick={downloadCSV}
            className={`flex-1 py-2 text-[10px] font-bold rounded border transition-all flex items-center justify-center gap-2 ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 hover:text-slate-900'}`}
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            {t.downloadMatrix}
          </button>
          <label className={`flex-1 py-2 text-[10px] font-bold rounded border transition-all flex items-center justify-center gap-2 cursor-pointer ${theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 hover:text-slate-900'}`}>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            {t.uploadMatrix}
            <input type="file" accept=".csv" onChange={uploadCSV} className="hidden" />
          </label>
        </div>

        <div className="flex-1 overflow-auto border rounded border-slate-700/30 custom-scrollbar shadow-inner bg-black/5">
          <table className="w-full text-left border-collapse min-w-max">
            <thead className={`sticky top-0 z-20 ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}`}>
              <tr>
                <th className="p-3 border border-slate-700/30 w-12"></th>
                <th className="p-3 border border-slate-700/30 text-xs font-bold uppercase tracking-tighter min-w-[150px]">{t.specimens}</th>
                {characters.map(char => (
                  <th key={char} className="p-3 border border-slate-700/30 text-[10px] font-bold uppercase text-center relative group min-w-[100px]">
                    <div className="flex flex-col items-center gap-2">
                      <span className="truncate max-w-[120px]">{char}</span>
                      <button 
                        onClick={() => deleteCharacter(char)}
                        className="opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-400 transition-opacity p-1 hover:bg-red-500/10 rounded"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rowOrder.map((id, index) => {
                const s = species.find(sp => sp.id === id);
                if (!s) return null;
                return (
                  <tr 
                    key={id} 
                    draggable 
                    onDragStart={() => onDragStart(index)}
                    onDragOver={(e) => { e.preventDefault(); onDragOver(index); }}
                    onDragEnd={() => setDraggedIndex(null)}
                    className={`group hover:bg-cyan-500/10 transition-colors ${theme === 'dark' ? 'border-slate-800' : 'border-slate-100'} ${draggedIndex === index ? 'opacity-50 bg-cyan-500/20' : ''}`}
                  >
                    <td className="p-3 border border-slate-700/30 text-center cursor-grab active:cursor-grabbing text-slate-500 hover:text-cyan-500 transition-colors">
                      <svg className="w-4 h-4 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" /></svg>
                    </td>
                    <td className="p-3 border border-slate-700/30 text-xs font-medium font-mono">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-cyan-500/50"></div>
                        {s.code}
                      </div>
                    </td>
                    {characters.map(char => (
                      <td key={char} className="p-3 border border-slate-700/30 text-center">
                        <div className="flex justify-center">
                            <input 
                            type="checkbox" 
                            checked={matrix[id]?.[char] || false}
                            onChange={() => toggleCell(id, char)}
                            className="w-5 h-5 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500 cursor-pointer transition-all transform active:scale-125"
                            />
                        </div>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {characters.length === 0 && (
              <div className="p-12 text-center space-y-2">
                  <div className="text-slate-500 text-3xl opacity-20">📊</div>
                  <p className="text-xs text-slate-500 font-mono italic">Agrega caracteres para comenzar el mapeo</p>
              </div>
          )}
        </div>
      </div>
    </div>
  );
};
