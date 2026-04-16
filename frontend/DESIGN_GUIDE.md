# Design Guide

Next.js + React + TypeScript + Tailwind. D3.js later for the graph.

Colors: `bg-gray-100` for page, `bg-white` for cards, `text-gray-900` / `text-gray-600` for text. Primary button is black.

Backend URL lives in `app/config.ts`. We use port 8000 because 8080 was taken by Docker Desktop on Windows.

TBD: LOOK INTO COLOR CODING...

Maybe like this:
One hue per candidate answer — assign each of the candidates a distinct color. Use it on the map pin, the answer card accent, and the root node of its KG.
