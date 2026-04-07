import React, { useMemo } from 'react';
import { Species, GameVersion } from '../types';

interface CreatureProps {
  species: Species;
  version: GameVersion;
  size?: number;
  selected?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}

const Barcode: React.FC<{ dna: string, size: number }> = ({ dna, size }) => {
  const colors = dna.split('').map((char) => {
    if (char === 'A') return 'bg-rose-900';
    if (char === 'T') return 'bg-blue-900';
    if (char === 'C') return 'bg-emerald-900';
    if (char === 'G') return 'bg-yellow-900';
    return 'bg-slate-700';
  });

  return (
    <div className="flex flex-col gap-[1px] p-1 bg-black/50 border border-slate-700 rounded" style={{ width: size, height: size }}>
      {colors.map((colorClass, idx) => (
        <div key={idx} className={`w-full flex-1 ${colorClass} opacity-80`} />
      ))}
    </div>
  );
};

const PixelAlien: React.FC<{ species: Species, size: number }> = ({ species, size }) => {
  const { morphology } = species;
  
  const pixels = useMemo(() => {
    if (!morphology) return []; // Safety check

    const grid: number[][] = Array(12).fill(0).map(() => Array(6).fill(0));
    const setPixel = (r: number, c: number) => { if (r >= 0 && r < 12 && c >= 0 && c < 6) grid[r][c] = 1; }

    const bodyStart = 3;
    const bodyHeight = 5 + morphology.bodySegments; 
    
    for(let r = bodyStart; r < Math.min(12, bodyStart + bodyHeight); r++) {
        for(let c = 0; c < 3; c++) {
             if (morphology.pattern === 'striped' && r % 2 === 0) continue;
             if (morphology.pattern === 'spotted' && (r+c)%2 === 0) continue;
             setPixel(r, c);
        }
    }

    if (morphology.headShape === 'square') {
        for(let r=0; r<3; r++) for(let c=0; c<4; c++) setPixel(r,c);
    } else if (morphology.headShape === 'round') {
        setPixel(0,1); setPixel(0,2);
        setPixel(1,0); setPixel(1,1); setPixel(1,2); setPixel(1,3);
        setPixel(2,0); setPixel(2,1); setPixel(2,2); setPixel(2,3);
    } else if (morphology.headShape === 'triangle') {
        setPixel(0, 0); 
        setPixel(1, 0); setPixel(1, 1);
        setPixel(2, 0); setPixel(2, 1); setPixel(2, 2);
    }

    const legRow = Math.min(11, bodyStart + bodyHeight);
    if (morphology.legCount >= 2) { setPixel(legRow, 2); setPixel(legRow+1, 3); setPixel(legRow, 4); }
    if (morphology.legCount >= 4) { setPixel(legRow - 2, 4); setPixel(legRow - 1, 5); }
    if (morphology.legCount >= 6) { setPixel(4, 5); setPixel(5, 4); }

    if (morphology.hasTail) { setPixel(9, 4); setPixel(8, 5); setPixel(7, 5); }

    return grid;
  }, [morphology]);

  if (!morphology) return null;
  const pixelSize = size / 12;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible shape-rendering-crispEdges">
      <filter id="glow"><feGaussianBlur stdDeviation="2.5" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <g fill={morphology.color}>
        {pixels.map((row, r) => (
            row.map((active, c) => {
                if (!active) return null;
                const xLeft = (5 - c) * pixelSize;
                const xRight = (6 + c) * pixelSize;
                const y = r * pixelSize;
                return (<React.Fragment key={`${r}-${c}`}><rect x={xLeft} y={y} width={pixelSize} height={pixelSize} /><rect x={xRight} y={y} width={pixelSize} height={pixelSize} /></React.Fragment>)
            })
        ))}
      </g>
      <g fill="#ffffff"><rect x={(5-1)*pixelSize} y={1.5*pixelSize} width={pixelSize} height={pixelSize} /><rect x={(6+1)*pixelSize} y={1.5*pixelSize} width={pixelSize} height={pixelSize} /></g>
    </svg>
  );
};

export const Creature: React.FC<CreatureProps> = ({ species, version, size = 50, selected, onClick }) => {
  const isBarcodeMode = version === GameVersion.V4_METABARCODING;

  return (
    <div 
      className={`
        relative flex flex-col items-center justify-center p-2 rounded cursor-pointer transition-all duration-200
        ${selected 
            ? 'bg-slate-800 ring-2 ring-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.3)] z-50 scale-110' 
            : 'bg-slate-900/80 hover:bg-slate-800 border border-slate-700/50 shadow-sm hover:shadow-cyan-900/20'
        }
      `}
      style={{ width: size + 16, height: size + 32 }}
      onClick={onClick}
    >
      <div className="flex-1 flex items-center justify-center">
        {isBarcodeMode ? <Barcode dna={species.dnaSequence} size={size * 0.9} /> : <PixelAlien species={species} size={size} />}
      </div>
      
      <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded mt-2 border ${selected ? 'bg-cyan-950 text-cyan-300 border-cyan-700' : 'bg-slate-950 text-slate-500 border-slate-800'}`}>
        {species.code}
      </span>

      {species.timePeriod !== 0 && (
        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded bg-amber-900/90 text-[8px] font-bold text-amber-200 border border-amber-700 shadow-sm">
          T{Math.abs(species.timePeriod)}
        </span>
      )}
    </div>
  );
};