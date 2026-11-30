// Generate Subresource Integrity (SRI) hashes for framework files
//   node scripts/generate-sri.js
// Outputs: release/sri-hashes.json with SHA-384 hashes for all framework files
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');

function generateHashesForPackage(pkgDir) {
  const files = [
    'edgelit.css',
    'edgelit.js',
    'edgelit-elements.js',
    'edgelit-icons.js',
    'edgelit-icons-extended.js',
    'dist/tokens.css',
    'dist/accents.css',
    'dist/fallback.css'
  ];

  const hashes = {};
  for (const file of files) {
    const filePath = path.join(pkgDir, file);
    if (!fs.existsSync(filePath)) {
      console.warn(`Warning: ${file} not found in package, skipping`);
      continue;
    }
    const content = fs.readFileSync(filePath);
    const hash = crypto.createHash('sha384').update(content).digest('base64');
    hashes[file] = `sha384-${hash}`;
  }
  return hashes;
}

function generateHashes() {
  // Generate for source files (for development use)
  const files = [
    'edgelit.css',
    'edgelit.js',
    'edgelit-elements.js',
    'edgelit-icons.js',
    'edgelit-icons-extended.js',
    'dist/tokens.css',
    'dist/accents.css',
    'dist/fallback.css'
  ];

  const hashes = {};
  for (const file of files) {
    const filePath = path.join(root, file);
    if (!fs.existsSync(filePath)) {
      console.warn(`Warning: ${file} not found, skipping`);
      continue;
    }
    const content = fs.readFileSync(filePath);
    const hash = crypto.createHash('sha384').update(content).digest('base64');
    hashes[file] = `sha384-${hash}`;
  }
  return hashes;
}

// Only run if executed directly (not when required)
if (require.main === module) {
  const hashes = generateHashes();
  
  // Write to release directory
  const releaseDir = path.join(root, 'release');
  if (!fs.existsSync(releaseDir)) {
    fs.mkdirSync(releaseDir, { recursive: true });
  }
  
  const outputPath = path.join(releaseDir, 'sri-hashes.json');
  fs.writeFileSync(outputPath, JSON.stringify(hashes, null, 2) + '\n');
  console.log(`SRI hashes written to ${outputPath}`);
  console.log('\nUsage in HTML:');
  for (const [file, hash] of Object.entries(hashes)) {
    if (file.endsWith('.css')) {
      console.log(`<link rel="stylesheet" href="${file}" integrity="${hash}">`);
    } else if (file.endsWith('.js')) {
      console.log(`<script src="${file}" integrity="${hash}"></script>`);
    }
  }
}

module.exports = { generateHashes, generateHashesForPackage };