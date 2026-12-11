# Pelagic — Ocean Species Atlas

Proyecto React + Vite + Three.js + React Three Fiber. El dashboard es una reconstrucción modular del prototipo HTML entregado, con un visor 3D procedural e interactivo para cuatro especies.

## Requisitos
- Node.js 20.19+ (o versión compatible con Vite 6)
- npm

## Ejecutar
```bash
npm install
npm run dev
```
Abrir la URL local que muestra Vite (normalmente http://localhost:5173).

## Producción
```bash
npm run build
npm run preview
```

## Estructura
- `src/App.jsx`: dashboard y controles de la experiencia.
- `src/components/OceanScene.jsx`: escena, iluminación, partículas y controles orbitales.
- `src/components/SharkModel.jsx`: geometría procedural y animación de nado.
- `src/data/species.js`: parámetros morfológicos de cada especie.
- `public/models/`: carpeta preparada para incorporar modelos GLB/GLTF de alta fidelidad.

## Sobre el realismo
Los tiburones de esta versión son modelos procedurales educativos, con siluetas diferenciadas, coloración dorsal/ventral, aletas, ojos y hendiduras branquiales. No son escaneos anatómicos ni modelos fotogramétricos. Para lograr fotorrealismo de nivel cinematográfico, el siguiente salto es sustituir cada modelo procedural por un archivo `.glb` de alta calidad con texturas PBR (base color, roughness, normal y displacement), conservando la escena, controles y fichas de este proyecto. Coloca esos archivos en `public/models/` y se puede conectar un cargador GLTF por especie.

## Nota de datos
Las cifras del dashboard original se han presentado como valores ilustrativos/referenciales. No se afirma conexión a sensores, mediciones en vivo ni validación científica de probabilidades de avistamiento.
