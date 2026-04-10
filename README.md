# CHRONO.GEN - Laboratorio Avanzado de Reconstrucción Filogenética

**CHRONO.GEN** es una plataforma educativa e interactiva diseñada para la enseñanza y exploración de los principios fundamentales de la **Biología Evolutiva** y la **Sistemática Filogenética**. El software permite a los estudiantes actuar como investigadores en tres laboratorios distintos, enfrentándose a los retos reales de reconstruir la historia de la vida.

---

## 🧬 Conceptos Biológicos Fundamentales

El juego implementa conceptos clave de la biología evolutiva moderna:

### 1. Filogenia y Cladística
La filogenia es la historia del linaje de una especie. El juego utiliza el método **cladístico**, donde los organismos se agrupan basándose en **sinapomorfías** (caracteres derivados compartidos). Los usuarios deben identificar estos grupos y representarlos mediante **Nodos Hipotéticos**, que simbolizan al **Ancestro Común Más Reciente (LCA)**.

### 2. Grupos Monofiléticos
Un objetivo central es la identificación de clados o grupos monofiléticos (un ancestro y todos sus descendientes). El sistema de validación penaliza la creación de grupos parafiléticos o polifiléticos, obligando al estudiante a pensar en términos de linajes completos.

### 3. El Principio de Parsimonia
En biología, la explicación más simple suele ser la más probable. El juego incluye una herramienta de **Parsimonia** que ayuda a simplificar el árbol eliminando intermediarios innecesarios, reflejando la búsqueda científica de la hipótesis evolutiva más económica (la que requiere menos cambios evolutivos).

### 4. Registro Fósil y Tiempo Profundo
A diferencia de la morfología pura, el laboratorio de fósiles introduce la dimensión temporal. Aquí se exploran conceptos de **estratigrafía** y **cronología**, donde la posición de un espécimen en el eje vertical (T-1 a T-5) dicta su antigüedad y sus posibles relaciones de ancestría directa.

### 5. Evolución Molecular y Reloj Molecular
El laboratorio molecular simula el análisis de secuencias de ADN. La similitud en los patrones genéticos (códigos de barras) sirve como proxy para la distancia evolutiva, permitiendo a los estudiantes entender cómo las mutaciones acumuladas a lo largo del tiempo permiten reconstruir parentescos incluso cuando la morfología es engañosa (evitando errores por **homoplasia** o convergencia).

---

## 🎮 Conceptos del Juego y Modos

### Los 3 Laboratorios de Investigación
- **Morfología (V1)**: Enfoque en caracteres físicos. Ideal para aprender los fundamentos de la cladística.
- **Fósiles (V2)**: Enfoque en el registro paleontológico. Introduce la restricción de que un ancestro debe ser cronológicamente anterior a su descendiente.
- **Molecular (V4)**: Enfoque en datos genéticos. Ofrece la visión más precisa pero abstracta de la evolución.

### Niveles de Dificultad
- **Fácil**: Pocas especies, relaciones directas y claras.
- **Medio**: Mayor número de especies y presencia de ancestros comunes más complejos.
- **Difícil**: Gran densidad de especímenes, requiriendo un uso intensivo de nodos hipotéticos y una organización espacial meticulosa.

---

## 🕹️ Cómo Jugar: Guía del Investigador

### 1. Preparación del Lienzo
- Selecciona especímenes de la barra lateral y haz clic en la pizarra para ubicarlos.
- Puedes usar **"Enviar todo a la pizarra"** para una configuración rápida.

### 2. Construcción del Árbol
- **Crear Ancestros**: Usa el botón "Parsimonia" o haz clic en el lienzo (en ciertos modos) para generar nodos que unan ramas.
- **Vincular**: Haz clic en el **Ancestro** y luego en el **Descendiente** para trazar una rama. Una flecha en el punto medio indicará la dirección del flujo evolutivo.
- **Selección Múltiple**: Mantén `Shift` o `Ctrl` para seleccionar varios nodos. Puedes arrastrarlos en conjunto para organizar grupos enteros.

### 3. Herramientas de Optimización
- **Organizar Árbol**: Alinea automáticamente los nodos respetando la jerarquía y la cronología (los ancestros siempre debajo de los descendientes).
- **Parsimonia**: Elimina automáticamente nodos hipotéticos que no aportan información (intermediarios con un solo descendiente).
- **Zoom Independiente**: Ajusta el eje X e Y por separado para expandir ramas densas o comprimir líneas de tiempo largas sin distorsionar los iconos de los organismos.

### 4. Matriz de Caracteres (Herramienta de Mapeo)
- Accede a la **Matriz de Caracteres** desde la barra superior para organizar tus observaciones.
- **Mapeo de Rasgos**: Agrega columnas para diferentes caracteres morfológicos y marca su presencia (1) o ausencia (0) en cada espécimen.
- **Identificación por Códigos**: La matriz utiliza los códigos de 3 letras de cada organismo para facilitar la correspondencia con los nodos de la pizarra.
- **Reorganización**: Arrastra las filas para agrupar especies con caracteres similares antes de construir tu árbol.
- **Exportación/Importación**: Descarga tu matriz en formato **CSV** para guardarla externamente o súbela para restaurar tu trabajo.

### 5. Validación y Descubrimiento
- Pulsa **"Validar"** para comprobar tus hipótesis.
- Las ramas correctas se iluminarán en **verde**, las erróneas en **rojo**.
- Al resolver el árbol completo correctamente, habrás completado la investigación "hasta encontrar nueva evidencia".

---

## 🛠️ Especificaciones Técnicas

### Stack Tecnológico
- **Lenguaje**: TypeScript (Type-safe).
- **Framework**: React 18 con Vite.
- **Estilos**: Tailwind CSS (Utility-first).
- **Animaciones**: Framer Motion para transiciones fluidas y feedback visual.

### Arquitectura de Renderizado
- **Híbrido SVG/DOM**: Las conexiones se renderizan mediante un plano SVG dinámico, mientras que los organismos son elementos DOM con transformaciones CSS de alto rendimiento.
- **Compensación de Aspecto**: Algoritmo personalizado que recalcula la escala de los nodos en tiempo real para mantener un ratio 1:1 independientemente del zoom asimétrico de la pizarra.

### Algoritmos de Grafos
- **Layout Jerárquico**: Implementación de un algoritmo de posicionamiento basado en el ancho de subárboles y niveles de profundidad cronológica.
- **Validación de Topología**: Motor de reglas que verifica la integridad del grafo (evita ciclos, múltiples padres y anacronismos).

---

**Desarrollado por Rafik Neme**  
*Para el curso de Biología Evolutiva - Universidad del Norte*
