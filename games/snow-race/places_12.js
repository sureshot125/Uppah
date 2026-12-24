// What stands along hills 1 and 2. places.js says how this works.
(function (root) {
    'use strict';
    const P = root.SnowPlaces;
    P.LEVELS[1] = { build(c, s) { return []; } };
    P.LEVELS[2] = { build(c, s) { return []; } };
})(typeof self !== 'undefined' ? self : this);
