// What stands along hills 3 and 4. places.js says how this works.
(function (root) {
    'use strict';
    const P = root.SnowPlaces;
    P.LEVELS[3] = { build(c, s) { return []; } };
    P.LEVELS[4] = { build(c, s) { return []; } };
})(typeof self !== 'undefined' ? self : this);
