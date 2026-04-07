import { Species, TreeLink } from './types';

export const generateNewickString = (speciesList: Species[], links: TreeLink[]): string => {
  // 1. Identify all nodes involved in the user's tree
  const childIds = new Set(links.map(l => l.childId));
  const parentIds = new Set(links.map(l => l.parentId));
  const allIds = new Set([...childIds, ...parentIds]);

  if (allIds.size === 0) return ";";

  // 2. Find roots (nodes that are parents but never children in the current link set)
  // Note: In a user-built tree, there might be multiple disconnected roots.
  const roots = [...parentIds].filter(id => !childIds.has(id));

  // If there are no parents at all (just scattered nodes), technically Newick doesn't apply well,
  // but if we have roots, we process them.
  
  if (roots.length === 0) {
    // Fallback for single node or weird cycles, just return first node
    return ";"; 
  }

  // Recursive function to build string
  const buildNode = (nodeId: string): string => {
    const children = links.filter(l => l.parentId === nodeId);
    const species = speciesList.find(s => s.id === nodeId);
    const name = species ? species.code : nodeId;

    if (children.length === 0) {
      return name;
    }

    const childrenStr = children.map(c => buildNode(c.childId)).join(',');
    return `(${childrenStr})${name}`;
  };

  // If multiple roots, we wrap them in a pseudo-root or just list them. 
  // Standard Newick implies one tree. We will output the first valid tree or a list.
  if (roots.length === 1) {
    return `${buildNode(roots[0])};`;
  } else {
    // Non-standard: represented as a polytomy at a null root
    return `(${roots.map(r => buildNode(r)).join(',')});`;
  }
};