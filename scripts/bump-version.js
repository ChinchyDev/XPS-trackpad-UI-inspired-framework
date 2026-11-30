// Automated version management for EdgeLit
//   node scripts/bump-version.js patch|minor|major
// Updates package.json version and related files
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const packagePath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
const oldVersion = pkg.version;

const bumpType = process.argv[2];
if (!bumpType || !['patch', 'minor', 'major'].includes(bumpType)) {
  console.error('Usage: node scripts/bump-version.js patch|minor|major');
  process.exit(1);
}

// Parse current version
const [major, minor, patch] = oldVersion.split('.').map(Number);
let newMajor = major, newMinor = minor, newPatch = patch;

switch (bumpType) {
  case 'patch':
    newPatch++;
    break;
  case 'minor':
    newMinor++;
    newPatch = 0;
    break;
  case 'major':
    newMajor++;
    newMinor = 0;
    newPatch = 0;
    break;
}

const newVersion = `${newMajor}.${newMinor}.${newPatch}`;
pkg.version = newVersion;

// Write updated package.json
fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n');

// Update version in docs-src/README.md
const readmePath = path.join(root, 'docs-src', 'README.md');
if (fs.existsSync(readmePath)) {
  let readme = fs.readFileSync(readmePath, 'utf8');
  readme = readme.replace(/Version \d+\.\d+\.\d+\./, `Version ${newVersion}.`);
  fs.writeFileSync(readmePath, readme);
}

// Update version in docs-src/LICENSE.txt
const licensePath = path.join(root, 'docs-src', 'LICENSE.txt');
if (fs.existsSync(licensePath)) {
  let license = fs.readFileSync(licensePath, 'utf8');
  license = license.replace(/version \d+\.\d+\.\d+/, `version ${newVersion}`);
  fs.writeFileSync(licensePath, license);
}

console.log(`Version bumped from ${oldVersion} to ${newVersion}`);
console.log(`\nNext steps:`);
console.log(`1. Run npm run build:kit to regenerate agent-kit/DESIGN.md with new version`);
console.log(`2. Run npm run build:release to create new release zip`);
console.log(`3. Commit the changes with message: "Release ${newVersion}"`);