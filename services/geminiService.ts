import { GoogleGenAI } from "@google/genai";
import { Species, TreeLink, GameVersion } from '../types';

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
};

export const getPhylogenyFeedback = async (
  version: GameVersion,
  userLinks: TreeLink[],
  speciesList: Species[],
  currentMessage: string
): Promise<string> => {
  const client = getClient();
  if (!client) return "Configura tu API Key para recibir consejos del Profesor IA.";

  // Construct a prompt describing the user's current tree attempt
  const treeDescription = userLinks.map(link => {
    const parent = speciesList.find(s => s.id === link.parentId)?.name || 'Unknown';
    const child = speciesList.find(s => s.id === link.childId)?.name || 'Unknown';
    return `${parent} -> ${child}`;
  }).join('\n');

  const speciesDescription = speciesList.map(s => 
    `ID: ${s.name}, Era: ${s.timePeriod}, Morfología: ${JSON.stringify(s.morphology)}, ADN: ${s.dnaSequence}`
  ).join('\n');

  const contextMap: Record<number, string> = {
    [GameVersion.V1_MORPHOLOGY]: "Céntrate en similitudes visuales compartidas (sinapomorfías).",
    [GameVersion.V2_FOSSILS]: "Considera el tiempo geológico. Los ancestros no pueden ser más jóvenes que los descendientes.",
    [GameVersion.V4_METABARCODING]: "Compara las secuencias de ADN simuladas."
  };

  const prompt = `
    Actúa como un profesor senior de biología evolutiva y paleontología.
    El estudiante está jugando un juego de reconstrucción filogenética.
    
    Contexto del Nivel: ${contextMap[version]}
    
    Estado actual del árbol del estudiante:
    ${treeDescription || "El estudiante aún no ha conectado ninguna especie."}

    Datos de las especies disponibles:
    ${speciesDescription}

    Mensaje actual del sistema: "${currentMessage}"

    Tarea:
    Proporciona una pista útil, educativa y alentadora (máximo 2 frases).
    No des la respuesta completa.
    Si el árbol está vacío, sugiere por dónde empezar (buscar el ancestro más simple o antiguo).
    Si hay errores obvios (ej: un fósil descendiendo de una especie moderna), señálalos gentilmente.
  `;

  try {
    const response = await client.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    return response.text || "Sigue intentando, observa bien las características.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "El profesor está ocupado (Error de conexión con IA).";
  }
};