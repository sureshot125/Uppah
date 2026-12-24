// What stands along hills 5 and 6. places.js says how this works.
(function (root) {
    'use strict';
    const P = root.SnowPlaces;
    P.LEVELS[5] = { build(c, s) { return []; } };
    P.LEVELS[6] = { build(c, s) { return []; } };
})(typeof self !== 'undefined' ? self : this);
