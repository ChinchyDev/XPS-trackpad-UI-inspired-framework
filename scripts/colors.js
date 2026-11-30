// Colour maths shared by the token build and the accent helper: OKLCH <-> hex, WCAG contrast, the accessibility gate, and accent derivation.
// The implementation lives in edgelit-color.js (repo root) — a dependency-free module the config CLI can also require().
// culori remains a devDependency as the parity-test oracle only (tests/color-parity.spec.js).
module.exports = require('../edgelit-color.js');
