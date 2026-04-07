import React from 'react';
import { Environment } from '../types';

interface EnvProps {
  env: Environment;
  onDragStart: (e: React.DragEvent, id: string) => void;
}

export const EnvironmentCard: React.FC<EnvProps> = ({ env, onDragStart }) => {
  let styles = 'bg-slate-800 border-slate-600 text-slate-300';
  
  if (env.type === 'aquatic') styles = 'bg-slate-900 border-cyan-800 text-cyan-200 shadow-[inset_0_0_10px_rgba(22,78,99,0.3)]';
  if (env.type === 'forest') styles = 'bg-slate-900 border-emerald-800 text-emerald-200 shadow-[inset_0_0_10px_rgba(6,78,59,0.3)]';
  if (env.type === 'desert') styles = 'bg-slate-900 border-amber-800 text-amber-200 shadow-[inset_0_0_10px_rgba(120,53,15,0.3)]';
  if (env.type === 'tundra') styles = 'bg-slate-900 border-indigo-800 text-indigo-200 shadow-[inset_0_0_10px_rgba(49,46,129,0.3)]';

  return (
    <div 
      draggable
      onDragStart={(e) => onDragStart(e, env.id)}
      className={`p-3 rounded border ${styles} shadow-sm cursor-grab active:cursor-grabbing w-full mb-2 text-sm transition-all hover:brightness-110`}
    >
      <h4 className="font-bold font-mono text-xs uppercase tracking-wider opacity-90">{env.name}</h4>
      <p className="text-[10px] opacity-70 leading-tight mt-1">{env.description}</p>
    </div>
  );
};