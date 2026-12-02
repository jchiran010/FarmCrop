# FARM TACTICIAN — 20-Level Strategy & Irrigation Arcade Game

> *"Choose your crops, plan your irrigation, manage your water wisely, and harvest before time runs out."*

---

## Game Concept

**FARM TACTICIAN** is a 20-level top-down 2D farming strategy and resource-management arcade game built in HTML5, CSS3, Vanilla JavaScript, and HTML5 Canvas with zero external dependencies.

Players progress across **5 Worlds (20 handcrafted levels)** — starting with basic Wheat plots and simple water channels, then expanding into multi-crop quotas, dry/loam/sandy soil management, rainstorms with Tank Valve control, heatwaves, leaking pipe repairs, crop rotation, and farm upgrades.

---

## Crops (6 Varieties)

| Crop | Cost | Water Need | Growth Time | Score | Coin Reward | Specialty |
| --- | --- | --- | --- | --- | --- | --- |
| 🌾 **Wheat** | 10 🪙 | 12 L | 8s | 35 pts | +22 🪙 | Low water, fast early cash |
| 🥕 **Carrot** | 18 🪙 | 22 L | 12s | 70 pts | +38 🪙 | Thrives in Sandy & Loam soil (+30% speed) |
| 🍅 **Tomato** | 24 🪙 | 28 L | 14s | 95 pts | +50 🪙 | Thrives in Fertile Loam soil (+32% speed) |
| 🌽 **Corn** | 30 🪙 | 36 L | 16s | 125 pts | +65 🪙 | High yield, high water demand |
| 🌻 **Sunflower** | 34 🪙 | 26 L | 15s | 145 pts | +72 🪙 | Drought & heat hardy (resists Sunny/Heatwave drain) |
| 🎃 **Pumpkin** | 45 🪙 | 50 L | 22s | 220 pts | +105 🪙 | Highest points per liter |

---

## 20-Level Progression Overview

### World 1 — Farming Basics
1. **First Harvest** *(Very Easy, 5×4)* — Tutorial, Wheat only, 175 pts & 5 harvests.
2. **Vegetable Garden** *(Easy, 5×4)* — Introduces Carrots & crop quotas (300 pts, 6 crops incl. 2 Carrots).
3. **Corn Valley** *(Easy, 6×4)* — Introduces Corn & longer growth planning (450 pts, 7 crops incl. 2 Corn).
4. **Smart Irrigation** *(Easy, 6×5)* — Introduces boulder routing & ≥55% water efficiency (540 pts, 8 crops).

### World 2 — Water Management
5. **Water Conservation** *(Medium, 6×5)* — Tight 195 L supply, ≥70% efficiency required (580 pts, 8 crops).
6. **Dry Land** *(Medium, 6×5)* — Introduces Dry Cracked Soil (`-25%` speed, faster drying) (600 pts, 8 crops).
7. **Crop Diversity** *(Medium, 6×5)* — Introduces Tomatoes & 4-crop combo quota (2 each of Wheat/Carrot/Tomato/Corn, 660 pts).
8. **Pipe Network** *(Medium, 7×5)* — Stone ridge splits farm into two sections; bridge & hit ≥68% efficiency (700 pts, 9 crops).

### World 3 — Weather Challenges
9. **Sunny Season** *(Medium, 7×5)* — Introduces Sunflowers & Sunny weather (`+25%` water use) (760 pts, 9 crops incl. 3 Sunflowers).
10. **Rainy Fields** *(Medium, 7×5)* — Rainfall hydrates crops naturally; close the **Tank Valve** during rain for ≥70% efficiency (740 pts, 9 crops).
11. **Heatwave** *(Medium-Hard, 7×5)* — Two Heatwaves (`+45%` water use); prioritize key crops (800 pts, 10 crops).
12. **Farm Expansion** *(Hard, 8×5)* — Dual Water Sources & Pumpkins on an expanded 8×5 grid (1050 pts, 12 crops incl. 2 Pumpkins).

### World 4 — Advanced Farming
13. **Budget Farmer** *(Hard, 7×5)* — Tight 85 🪙 starting coins + Farm Upgrades shop (880 pts, 10 crops).
14. **Leaking Pipes** *(Hard, 7×5)* — Pre-damaged leaking channels + ongoing leaks; repair ≥2 leaks (880 pts, 10 crops).
15. **Soil Management** *(Hard, 7×5)* — Sandy, Fertile Loam, and Dry soil zones with mixed crop quotas (920 pts, 10 crops).
16. **Crop Rotation** *(Hard, 7×5)* — Repeating the same crop on a plot causes `-40%` speed / `-25%` score; rotating gives `+15%` bonus (950 pts, 11 crops).

### World 5 — Master Farmer
17. **Extreme Drought** *(Very Hard, 8×5)* — Scarce 175 L water, Dry soil, Drip Pipes & Tanker upgrades, ≥70% efficiency (980 pts, 11 crops).
18. **Farm Emergency** *(Very Hard, 8×5)* — Combined Heatwaves + Pipe Leaks + tight 115 🪙 budget + ≥2 repairs (1050 pts, 11 crops).
19. **Master Strategist** *(Expert, 8×6)* — Large 8×6 farm, Rain + Heatwave cycle, Tank Valve, mixed soils, dual sources (1220 pts, 13 crops, ≥70% eff).
20. **ULTIMATE FARM CHALLENGE** *(Final Challenge, 8×6)* — Combines all 6 crops, dual sources, boulders, leaks, heatwaves, soil zones, crop rotation, and upgrades (1400 pts, 15 crops incl. 2 Pumpkins, 3 Corn, 3 Sunflowers, ≥2 repairs, ≥68% eff) to earn **MASTER FARMER**.

---

## Controls & Mechanics

- **Desktop:** Left-click to select crops/tools, plant, place/remove/repair channels, toggle Tank Valve, and 1-click harvest mature crops. Hover any tile to inspect soil, growth %, hydration %, and rotation history. Press `P` or `Esc` to pause.
- **Mobile / Touch:** Responsive layout with `touch-action: none` on the Canvas for tap-friendly gameplay.
- **Star Ratings (1–3 ★):** Earned per level based on objective completion, water efficiency, remaining time, and zero withered crops. Saved automatically in `localStorage`.

---

## Project Structure

```text
farm-tactician/
├── index.html
├── README.md
├── .gitignore
├── .nojekyll
├── css/
│   └── style.css
└── js/
    ├── crops.js       # 6 crops, 4 soil types, growth stages & upgrades
    ├── levels.js      # Central 20-level & 5-world configuration
    ├── audio.js       # Procedural Web Audio API sound effects
    ├── irrigation.js  # Multi-source 0-1 BFS irrigation & valve solver
    ├── farm.js        # FarmGrid state, soil zones, rotation & leaks
    ├── game.js        # State machine, weather, star ratings & localStorage save
    ├── ui.js          # Canvas 2D renderer, 20-level World Map & HUD controller
    └── main.js        # Entry point & requestAnimationFrame loop
```

---

## Level-Testing Checklist

- [x] Level 1 – First Harvest (Tutorial, Wheat-only, 175 pts / 5 crops)
- [x] Level 2 – Vegetable Garden (Carrots + quota)
- [x] Level 3 – Corn Valley (Corn + longer growth)
- [x] Level 4 – Smart Irrigation (Boulder routing + efficiency)
- [x] Level 5 – Water Conservation (Rationed water + ≥70% efficiency)
- [x] Level 6 – Dry Land (Dry Cracked Soil penalty)
- [x] Level 7 – Crop Diversity (Tomatoes + 4-crop combo quota)
- [x] Level 8 – Pipe Network (Two-section ridge + ≥68% efficiency)
- [x] Level 9 – Sunny Season (Sunflowers + +25% sunny demand)
- [x] Level 10 – Rainy Fields (Rainfall + Tank Valve open/close)
- [x] Level 11 – Heatwave (Heatwave surge events)
- [x] Level 12 – Farm Expansion (8×5 grid, dual sources, Pumpkins)
- [x] Level 13 – Budget Farmer (85 🪙 tight budget + Upgrades)
- [x] Level 14 – Leaking Pipes (Pre-damaged pipes + repair quota)
- [x] Level 15 – Soil Management (Sandy / Loam / Dry soil matching)
- [x] Level 16 – Crop Rotation (Repeat-crop fatigue & rotation bonus)
- [x] Level 17 – Extreme Drought (175 L water + Tanker refills)
- [x] Level 18 – Farm Emergency (Heatwave + Leaks combined)
- [x] Level 19 – Master Strategist (8×6 farm + Rain/Heatwave + mixed soils)
- [x] Level 20 – ULTIMATE FARM CHALLENGE (All mechanics + MASTER FARMER victory)
- [x] Locked levels blocked until prior level completed; completed levels replayable
- [x] Stars (1–3 ★), best scores, and progression persist across browser refresh (`localStorage`)
- [x] Desktop & mobile responsive UI with zero console errors

---

## Local Execution & GitHub Pages Deployment

### Run Locally
Open `index.html` directly in a browser, or run a local static server:
```bash
npx serve .
# or
python -m http.server 8080
```

### Deploy on GitHub Pages (`https://github.com/jchiran010/FarmCrop.git`)
1. Push `main` to GitHub:
   ```bash
   git push -u origin main
   ```
2. Open **Settings → Pages** in `jchiran010/FarmCrop`, set **Source** to **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.
3. Live URL: `https://jchiran010.github.io/FarmCrop/`
