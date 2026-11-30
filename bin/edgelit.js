#!/usr/bin/env node
'use strict';
// npm-bin shim for edgelit-init.js (repo root). The package stays private/ship-only;
// this exists so a future "bin"/publish flip is a one-line change. Users run:
//   node edgelit-init.js init|config|doctor
require('../edgelit-init.js').main();
