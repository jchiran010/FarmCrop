/**
 * irrigation.js — Graph-based irrigation network solver (multi-source 0-1 BFS).
 * Determines water connectivity, pipe junction masks, flow distances, and leak pressure drops.
 */
(function (FT) {
  'use strict';

  const DIRS = [
    { key: 'n', dc: 0, dr: -1 },
    { key: 'e', dc: 1, dr: 0 },
    { key: 's', dc: 0, dr: 1 },
    { key: 'w', dc: -1, dr: 0 }
  ];

  function solveNetwork(tiles, cols, rows, sourcesInput, tankWater, valveOpen = true) {
    const sources = Array.isArray(sourcesInput) ? sourcesInput : [sourcesInput];
    const hasWater = tankWater > 0.01 && valveOpen;

    // Reset connectivity metadata on all tiles
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = tiles[r][c];
        t.connected = false;
        t.flowDist = Infinity;
        t.leaksOnPath = Infinity;
        t.reducedPressure = false;
        t.mask = { n: false, e: false, s: false, w: false };
      }
    }

    // Build visual pipe masks for channels and sources regardless of tank water
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = tiles[r][c];
        if (t.type !== 'channel' && t.type !== 'source') continue;
        for (const d of DIRS) {
          const nc = c + d.dc;
          const nr = r + d.dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
            const nt = tiles[nr][nc];
            if (nt.type === 'channel' || nt.type === 'source' || nt.type === 'crop') {
              t.mask[d.key] = true;
            }
          }
        }
      }
    }

    // Multi-source 0-1 BFS through channel tiles to minimize leaks along path
    const deque = [];
    for (const src of sources) {
      if (!src || src.row < 0 || src.row >= rows || src.col < 0 || src.col >= cols) continue;
      const srcTile = tiles[src.row][src.col];
      srcTile.flowDist = 0;
      srcTile.leaksOnPath = 0;
      srcTile.connected = hasWater;
      deque.push({ col: src.col, row: src.row });
    }

    while (deque.length > 0) {
      const curr = deque.shift();
      const currTile = tiles[curr.row][curr.col];

      for (const d of DIRS) {
        const nc = curr.col + d.dc;
        const nr = curr.row + d.dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;

        const nextTile = tiles[nr][nc];
        if (nextTile.type !== 'channel') continue;

        const nextLeaks = currTile.leaksOnPath + (nextTile.leaking ? 1 : 0);
        const nextDist = currTile.flowDist + 1;

        if (
          nextLeaks < nextTile.leaksOnPath ||
          (nextLeaks === nextTile.leaksOnPath && nextDist < nextTile.flowDist)
        ) {
          nextTile.leaksOnPath = nextLeaks;
          nextTile.flowDist = nextDist;
          nextTile.connected = hasWater;
          nextTile.reducedPressure = hasWater && nextLeaks > 0;

          if (nextTile.leaking) {
            deque.push({ col: nc, row: nr });
          } else {
            deque.unshift({ col: nc, row: nr });
          }
        }
      }
    }

    // Propagate water availability to crop plots orthogonally adjacent to any source or connected channel
    let connectedChannels = 0;
    let leakingChannels = 0;
    let irrigatedCrops = 0;
    let dryCrops = 0;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = tiles[r][c];
        if (t.type === 'channel') {
          if (t.flowDist < Infinity) {
            if (hasWater) connectedChannels++;
            if (t.leaking) leakingChannels++;
          }
        } else if (t.type === 'crop' && !t.withered) {
          let bestLeaks = Infinity;
          let bestDist = Infinity;

          for (const d of DIRS) {
            const nc = c + d.dc;
            const nr = r + d.dr;
            if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
            const feeder = tiles[nr][nc];
            if (
              (feeder.type === 'source' || feeder.type === 'channel') &&
              feeder.flowDist < Infinity
            ) {
              if (
                feeder.leaksOnPath < bestLeaks ||
                (feeder.leaksOnPath === bestLeaks && feeder.flowDist < bestDist)
              ) {
                bestLeaks = feeder.leaksOnPath;
                bestDist = feeder.flowDist;
              }
            }
          }

          if (hasWater && bestDist < Infinity) {
            t.connected = true;
            t.flowDist = bestDist + 1;
            t.leaksOnPath = bestLeaks;
            t.reducedPressure = bestLeaks > 0;
            irrigatedCrops++;
          } else {
            t.connected = false;
            t.reducedPressure = false;
            dryCrops++;
          }
        }
      }
    }

    return {
      hasWater,
      connectedChannels,
      leakingChannels,
      irrigatedCrops,
      dryCrops
    };
  }

  FT.Irrigation = {
    DIRS,
    solveNetwork
  };
})(window.FT = window.FT || {});
