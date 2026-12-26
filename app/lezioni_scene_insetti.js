/* Schemi animati su gli insetti e gli acari: si aggiungono alle scene di app/lezioni_scene.js (stesse regole: viewBox 360 x 220, passi con data-p).
   I testi delle lezioni sono in configs/lezioni_insetti.yaml. */
(function (root) {
  'use strict';
  var B = (typeof module !== 'undefined' && module.exports) ? require('./lezioni_scene.js') : root.LezioniScene;
  var H = B.helpers, S = B.scene;
  var rect = H.rect, circ = H.circ, ell = H.ell, path = H.path, line = H.line, txt = H.txt, at = H.at, g = H.g, gm = H.gm, arrow = H.arrow, svg = H.svg;

})(typeof window !== 'undefined' ? window : this);
