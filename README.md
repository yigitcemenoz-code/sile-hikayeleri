# Şile Hikâyeleri — FMV Işık University Şile Campus 3D Simulation

A browser-based third-person open-world 3D game set on the FMV Işık University Şile Campus.  
The campus map is generated from OpenStreetMap data, terrain elevation from Mapzen Terrain Tiles, and 3D models from CC0 assets. All in-game UI and character dialogues are kept in Turkish to preserve the authentic campus atmosphere.

## Project Concept & Overview
This project is a comprehensive content, gameplay, and visual fidelity expansion built on top of the **Şile Hikâyeleri** open-world campus simulation. While preserving the core OSM campus layout and elevation architecture, the project enriches daily campus life with timed missions, interactive student NPCs, a scenic terrace viewpoint, playable campus sports (basketball, football, tennis), vehicle lighting and synthesized audio systems, photo-referenced architectural detailing along the main entrance and boulevard, and original campus posters.

---

## Student Additions & Enhancements
*(In accordance with evaluation guidelines, all missions, characters, mechanics, visual upgrades, and assets added by me are detailed below.)*

### 1. New Timed Missions (`src/icerik/gorevler.ts`)
1. **Laboratuvar mesaisi:** Starts at the yellow ring in front of Bordo Yurt A. The player first stops by DMF to pick up the lab file (`ugrak` and `tasinan: 'dosya'`), then delivers it to the LMF laboratory building within 120 seconds (Reward: 4 AKTS).
2. **Aşıklar Tepesi manzarası:** Starts automatically upon completing the previous mission. The player must reach the sea-view lookout at Aşıklar Tepesi (`[102.4, -285.9]`) on the northeastern hillside within 135 seconds (Reward: 5 AKTS).
3. **Sergi hazırlığı:** Starts at Aşıklar Tepesi (`[102.4, -285.9]`). The player collects exhibition notes in front of Sosyal Merkez and delivers them to the three-pool plaza in front of the SFL building within 150 seconds (Reward: 5 AKTS).

### 2. Talking & Walking Student NPCs (`src/icerik/kisiler.ts`)
* **Yiğit (`male-a`):** Walks along the sidewalk near the Nizamiye entrance and gives a hint about picking up the lab file from DMF before the laboratory class in LMF.
* **Aral (`male-b`):** Walks in the LMF–AMF courtyard and directs the player toward the Black Sea view at Aşıklar Tepesi.
* **Ali Özgür (`male-c`):** Walks across the brick plaza in front of SFL and talks about the new exhibition posters displayed on the campus boards.

### 3. Aşıklar Tepesi Terrace & Interactive Benches (`src/dunya/AsiklarTepesi.tsx`, `src/oyun/Denetim.tsx`)
* Constructed a wooden viewpoint terrace overlooking the Black Sea with interactive benches (`E` to sit/stand) that smoothly pan the camera toward the horizon.

### 4. Interactive Campus Sports (`src/dunya/Toplar.tsx`, `src/oyun/Denetim.tsx`, `src/arayuz/Arayuz.tsx`, `src/durum.ts`)
* **Basketball:** Placed 3D backboards, rims, and nets at both ends of the basketball courts. Players can pick up the ball (`E`), dribble while walking/sprinting, and take an arced shot toward the nearest hoop (`E`) with backboard bounce physics (`BASKET!` banner + `+2 AKTS`).
* **Football (Soccer):** Added 3D goals with nets, physical post/net collisions, and elevation-aware goal detection (`GOL!` counter + `+2 AKTS`).
* **Tennis:** Added court nets with height-based ball physics so high shots clear the net while low shots rebound.

### 5. Vehicle Lighting, Procedural Horn & NPC Reactions (`src/oyun/Araba.tsx`, `src/oyun/ses.ts`, `src/oyun/Yayalar.tsx`, `src/oyun/Denetim.tsx`)
* **Working Lights:** Added nighttime `SpotLight` beams and subtle light cones (`N`), bright red brake lights (`S` / `Space`) with ground glow, and white reverse lights.
* **Synthesized Dual-Tone Horn (`C`):** Built a procedural dual-tone car horn via the Web Audio API (no external sound files) that flashes the headlights and makes nearby walking students jump out of the way.

### 6. Photo-Referenced Nizamiye & Entry Boulevard (`src/dunya/Nizamiye.tsx`, `src/dunya/GirisBulvari.tsx`)
* **Main Gate (Nizamiye):** Enhanced with a roof lightning rod, circular campus emblems on the brick wings, an updated white-eave security booth, an exterior landscaped median with shrubs, a double-arm street lamp that illuminates the gate in Night Mode (`N`), traffic cones, a "No Parking" sign, trimmed hedges, a diamond-patterned brick sidewalk, a bicycle rack, a campus map board, and a parked campus shuttle bus.
* **Entry Boulevard (DMF & SFL Junction):** Added the central red-brick road strip, manhole covers, an ivy-covered retaining wall with white flowering shrubs, conical cypress trees, white X-patterned upper railings, roadside benches and trash bins, illuminated vertical event poster stands, a "30" speed limit sign with planter, the SFL junction direction/map board, and a second campus shuttle bus.
* **OSM Road-Aligned Parallel Parking:** Implemented a shortest-path road-graph traversal so multi-colored parked sedans follow the real curve and elevation of the campus boulevard, using runtime canvas recoloring on the vehicle texture while automatically excluding areas outside the gate, side roads, and shuttle zones.

### 7. Physical Collision Improvements (`src/oyun/carpisma.ts`, `src/oyun/Denetim.tsx`)
* **Walls & Landscaping:** Integrated perimeter/retaining walls, hedges, bushes, trees, street furniture, and sports structures into the 2D collision grid to prevent clipping.
* **Characters & Vehicles:** Added radius-based and bounding-polygon collisions for walking/talking students (`yayalar`), the drivable car, campus shuttle buses, and parallel parked vehicles, while preserving side-road clearances.

### 8. Original Campus Posters (`public/ogrenci/` and `src/icerik/afisler.ts`)
* Created 3 original illustrations (`afis-asiklar-tepesi.jpg`, `afis-kodlama.jpg`, `afis-kampus.jpg`) and mounted them on 3D poster boards across the campus.

---

## Visual Style & Asset Production
* **Visual Language:** Adopted a flat-vector and isometric illustration style that blends seamlessly with the game's low-poly, stylized 3D campus aesthetic.
* **Color Palette:** Inspired by the Black Sea coastline and campus architecture, featuring petrol blue/turquoise (`#0F172A`, `#38BDF8`), brick/amber (`#C2603B`, `#F59E0B`), and warm cream (`#F3EFE6`).
* **Typography:** Uses the open-licensed **Barlow Condensed** font (`SIL Open Font License 1.1`) across UI elements and signage.
* **Asset Creation Workflow:** All custom poster illustrations were generated from scratch using Google Flow with original prompts; no third-party copyrighted images, commercial brands, or real human faces were used. Environmental textures (sidewalk tiles, signage, road markings, shuttle graphics, recolored sedans) and sound effects are generated procedurally in-browser via HTML5 Canvas and the Web Audio API.

---

## Controls
| Key | Action |
| :--- | :--- |
| `W A S D` / Arrow Keys | Walk / Drive |
| `Shift` | Sprint |
| `Space` | Jump / Car Brake |
| `F` | Enter / Exit Car |
| `C` | Car Horn (while driving) |
| `E` | Sit on Bench / Pick Up & Shoot Basketball |
| `N` | Toggle Day / Night Mode |
| `K` | Mute / Unmute Audio |
| `M` | Toggle Campus Map |
| `H` | Help & Coordinates |

---

## Running & Building

```bash
npm run oyna          # start development server & open browser (http://localhost:5173)
npm run build         # production static build (dist/, relative paths for any GitHub Pages repo)
npm run preview       # preview production build locally
npm run build:kampus  # build with /kampus/ base path for the course site
```

### Regenerating Map & Terrain Data
```bash
npm run osm           # fetch raw map data from Overpass -> data/osm-raw.json
npm run dunya         # generate src/veri/kampus.json, update binalar.json, and rebuild terrain
npm run arazi         # rebuild terrain only -> src/veri/arazi.json
npm run plan          # render debug road plan -> test-ciktilari/plan.png
npm run harita        # render harita.png
```

### Manually Editable Configuration Files
* `ayarlar.json`: Main gate (Nizamiye) index, player spawn point, and mission timer settings.
* `binalar.json`: Building appearance presets, floor counts, entrances, edge-specific facades, architectural details, and map colors.
* `meydanlar.json`: Custom paved plazas (re-run `npm run arazi` after editing).
* `src/icerik/`: Data lists for missions, penguins, NPCs, posters, and custom buildings (see `AGENTS.md` and `OKU-BENI.md`).

---

## Technologies & Open-Licensed Credits
* **Technologies:** Vite, React 19, TypeScript, Three.js, `@react-three/fiber`, `@react-three/drei`, Zustand, Web Audio API.
* **Open-Licensed Assets & Data:** Map data from OpenStreetMap (`ODbL 1.0`), elevation data from Mapzen Terrain Tiles, character and vehicle models from Kenney (`CC0 1.0`), and typography from Google Fonts Barlow Condensed (`OFL 1.1`). Code is licensed under MIT (`LICENSE`); full attributions are listed in `CREDITS.md`.

## Links
* **Live Site:** [https://yigitcemenoz-code.github.io/sile-hikayeleri/](https://yigitcemenoz-code.github.io/sile-hikayeleri/)
* **Repository:** [https://github.com/yigitcemenoz-code/sile-hikayeleri](https://github.com/yigitcemenoz-code/sile-hikayeleri)
