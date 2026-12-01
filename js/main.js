/**
 * main.js — Application entry point and 60fps requestAnimationFrame loop.
 */
(function (FT) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const sound = new FT.SoundManager();
    const game = new FT.FarmGame(sound);
    const ui = new FT.FarmUI(game);

    game.onStateChange = () => ui.syncAllOverlays();
    game.onHudSync = () => ui.syncHud();
    game.onAlert = (msg) => ui.showAlert(msg);

    // Expose safe debug/inspection handle without polluting gameplay
    window.farmTacticianApp = { game, ui };

    let lastTime = performance.now();

    function loop(now) {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      game.update(dt);
      ui.render();

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  });
})(window.FT = window.FT || {});
