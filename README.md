# FARM TACTICIAN

**2D Strategy & Resource Management Arcade Game**

> *"Choose your crops, plan your irrigation, manage your water wisely, and harvest before time runs out."*

---

## Game Concept

**FARM TACTICIAN** is a fast-paced, top-down 2D farming strategy arcade game designed for college arcade and world-record events. Players manage a limited water tank, farm budget, and grid-based irrigation network to grow and harvest crops against the clock.

Every drop matters: longer irrigation channels consume upkeep water, disconnected plots pause and eventually wither, and Level 2 introduces pipe leaks, rocky terrain, and intense heatwaves.

---

## Objective

Complete both farm stages by reaching the target **Harvest Score** and **Harvest Count** before the 120-second timer expires:

- **Level 1 — GREEN VALLEY (Beginner Farm):**
  - Target Score: **600 points**
  - Target Harvests: **8 crops**
  - Starting Water: **280 L** | Starting Budget: **110 Coins**
  - Available Crops: Wheat, Carrot, Corn

- **Level 2 — DROUGHT SURVIVAL (Drought Challenge):**
  - Target Score: **850 points**
  - Target Harvests: **10 crops**
  - Starting Water: **215 L** | Starting Budget: **125 Coins**
  - Available Crops: Wheat, Carrot, Corn, Pumpkin
  - Features rocky obstacles, random pipe leaks, two Heatwaves (+45% water demand), and tactical Upgrades.

---

## Gameplay

1. **Inspect & Select a Crop:** Choose a crop in the bottom dock and inspect its coin cost, water requirement, growth duration, and harvest reward in the Inspector panel.
2. **Plant on Empty Soil:** Click or tap any empty plowed soil tile to plant seeds.
3. **Plan Your Irrigation Pattern:** Select the **Channel** tool and place connected channels from the **Water Tank / Water Source**. Each channel irrigates its 4 orthogonal neighbors (North, South, East, West).
4. **Monitor Water Status:** Keep plots **Green** for 100% growth speed, avoid **Yellow** slowdowns, and fix **Red** disconnections before crops wither.
5. **Harvest Ripe Crops:** Click or tap any glowing mature crop to collect points and coins, then reinvest into higher-value crops or Level 2 upgrades.

---

## Controls

### Desktop
- **Left Click:** Select crops/tools, plant seeds, place channels, repair leaks, and 1-click harvest mature crops.
- **Hover:** Inspect live growth %, hydration %, and water status on any tile.
- **P / Esc:** Pause or resume gameplay.

### Mobile / Touch
- **Tap:** Full touch support across all HUD buttons, crop dock, upgrades, and farm grid plots (`touch-action: none` prevents accidental scrolling).

---

## Crop Details

| Crop | Seed Cost | Total Water | Growth Time | Harvest Score | Coin Reward |
| --- | --- | --- | --- | --- | --- |
| 🌾 **Wheat** | 10 🪙 | 12 L | 8 s | 35 pts | +22 🪙 |
| 🥕 **Carrot** | 18 🪙 | 22 L | 12 s | 70 pts | +38 🪙 |
| 🌽 **Corn** | 30 🪙 | 36 L | 16 s | 125 pts | +65 🪙 |
| 🎃 **Pumpkin** *(Lvl 2)* | 45 🪙 | 50 L | 22 s | 220 pts | +105 🪙 |

> **Freshness Bonus:** Crops kept under **Green** optimal irrigation for at least 70% of their growth earn **+15% bonus harvest points**.

---

## Irrigation System

Water flows from the **Main Water Tank** into the grid's **Water Source** and through orthogonally connected **Irrigation Channels** (solved in real time using 0-1 BFS).

- 🔵 **Blue Channel:** Connected to the Water Tank and actively flowing.
- 🟢 **Green Plot:** Sufficiently irrigated — growing at 100% speed.
- 🟡 **Yellow Plot:** Needs more water (e.g., low hydration or downstream of a pipe leak) — slowed growth.
- 🔴 **Red Plot / Channel:** Water unavailable or irrigation disconnected — growth paused; prolonged drought causes crop withering.

### Level 2 Drought Upgrades
- 💧 **Drip Pipes** *(45 / 65 🪙)*: Reduces water consumption by 20% per level (max Lv. 2).
- ⚡ **Bio Boost** *(45 / 65 🪙)*: Increases crop growth speed by +25% per level (max Lv. 2).
- 🛡️ **Pipe Sealant** *(40 🪙)*: Immediately repairs all active leaks and prevents future leaks.
- 🚰 **Water Tanker** *(50 / 65 🪙)*: Emergency +55 L water refill (max 2 uses).

---

## Scoring

Final score on level completion includes:
- **Crop Harvest Points:** Base crop score + 15% Green-irrigation freshness bonus.
- **Time Bonus:** `+3 pts` per second remaining.
- **Water Efficiency Bonus:** `+1.5 pts` per remaining liter + `+1.5 pts` per efficiency percentage point.
- **Objective Completion Bonus:** `+150 pts` (Level 1) / `+250 pts` (Level 2).
- **Penalties:** `-25 pts` per withered crop, leak waste penalty, and `-10 pts` per unharvested mature crop on timeout.

High scores, best harvest counts, best water efficiency, and Level 2 unlock state are persisted locally via `localStorage`.

---

## Project Structure

```text
farm-tactician/
├── index.html
├── README.md
├── .gitignore
├── css/
│   └── style.css
└── js/
    ├── crops.js       # Crop specs, level configs, and upgrade definitions
    ├── audio.js       # Procedural Web Audio API sound effects
    ├── irrigation.js  # 0-1 BFS irrigation connectivity & pressure solver
    ├── farm.js        # FarmGrid state & tile mutations
    ├── game.js        # State machine, simulation, resources, scoring & persistence
    ├── ui.js          # HTML5 Canvas 2D renderer & DOM HUD/overlay controller
    └── main.js        # Entry point & requestAnimationFrame loop
```

---

## Installation & Local Execution

No build step, backend, or internet connection is required.

1. Clone or download the repository:
   ```bash
   git clone https://github.com/<your-username>/farm-tactician.git
   cd farm-tactician
   ```
2. **Option A — Direct Browser Launch:** Open `index.html` directly in any modern browser.
3. **Option B — Local Static Server (recommended):**
   ```bash
   npx serve .
   # or
   python -m http.server 8080
   ```
   Then visit `http://localhost:8080` (or the printed URL).

---

## GitHub Repository Setup & GitHub Pages Deployment

1. Create a new empty repository named **`farm-tactician`** on GitHub.
2. Push your local repository:
   ```bash
   git remote add origin https://github.com/<your-username>/farm-tactician.git
   git branch -M main
   git push -u origin main
   ```
3. Enable **GitHub Pages**:
   - Open your repository on GitHub and go to **Settings → Pages**.
   - Under **Build and deployment**, set **Source** to **Deploy from a branch**.
   - Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
   - Your game will be live at `https://<your-username>.github.io/farm-tactician/`.
