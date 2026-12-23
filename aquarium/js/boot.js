/* boot.js — everything is loaded: open the last tank (or the demo) */
'use strict';
(function (A) {
  const G = A.G, hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { try { return G.sim ? { eco: G.sim.save(), starter: G.starter, speed: G.speed } : {}; } catch (e) { return {}; } });
  if (hot && hot.ready) hot.ready(d => G.boot(d || {})); else G.boot((hot && hot.data) || {});
})(window.AQ);
