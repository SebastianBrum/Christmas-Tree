const canvas = document.getElementById("tree");
const ctx = canvas.getContext("2d");

const totalRows = 50;
const totalCols = 2 * totalRows - 1;   // widest row, in characters

const fontSize = 12;
const lineHeight = fontSize * 1.1;

const characters = ["@", "^", "#", "V", "W", "*", "M", "&", "P", "(", ")"];

// 3D settings
const tilt = 0.2;               // camera looking down on the tree
const spinSpeed = 0.04;         // radians per frame (at the target frame rate)
const frameDelay = 50;          // target ms per frame (50 = 20fps, 33 = 30fps)
const minSquash = 0.35;         // how narrow characters get at the sides of the cone
const ringDensity = 1;          // characters per ring, 1 = normal (lower, e.g. 0.8, = faster)

// Performance
const LEVELS = 10;              // shading/squash steps (lower = smaller atlas, more banding)

// The star
const starRadius = lineHeight * 3.5;
const starInnerRatio = 0.45;
const starPoints = 5;
const starChar = "*";
const starLayers = 3;
const starLayerGap = 0.8;
const starRows = Math.ceil(starRadius * 1.81 / lineHeight);

// The tinsel
const tinselTotal = 3;
const tinselTurns = 1.5;
const tinselThickness = 1.5;

// Ornaments
const ornamentChance = 0.025;
const ornamentHues = [0, 210, 290, 45];   // red, blue, purple, yellow

// font must be set before measuring
ctx.font = `${fontSize}px monospace`;
const charWidth = ctx.measureText("M").width;

// size the canvas, then set the font again (resizing resets it)
canvas.width = Math.ceil(charWidth * totalCols);
canvas.height = Math.ceil(lineHeight * (totalRows + starRows + 1));
ctx.imageSmoothingEnabled = false;

const centerX = (totalRows - 0.5) * charWidth;
const topOffset = starRows * lineHeight;

// ---- Sprite atlas: every character/colour/shade is drawn once up front ----

const nChars = characters.length;
const ornamentDef = 2 * nChars;                       // ornaments follow leaves and tinsel
const starDef = ornamentDef + ornamentHues.length;    // star is the last sprite
const totalDefs = starDef + 1;

const spriteW = Math.ceil(charWidth) + 4;
const spriteH = Math.ceil(fontSize * 1.4);

function defChar(def) {
  if (def < nChars) return characters[def];
  if (def < 2 * nChars) return characters[def - nChars];
  if (def < starDef) return "o";
  return starChar;
}

function defColor(def, z) {
  if (def < nChars) return `hsl(125, 65%, ${8 + 38 * z}%)`;
  if (def < 2 * nChars) return `hsl(48, 100%, ${30 + 35 * z}%)`;
  if (def < starDef) return `hsl(${ornamentHues[def - ornamentDef]}, 85%, ${30 + 30 * z}%)`;
  return `hsl(48, 100%, ${55 + 15 * z}%)`;
}

const atlas = document.createElement("canvas");
atlas.width = spriteW * LEVELS;
atlas.height = spriteH * totalDefs;
const actx = atlas.getContext("2d");
actx.font = `${fontSize}px monospace`;
actx.textAlign = "center";
actx.textBaseline = "top";

for (let def = 0; def < totalDefs; def++) {
  for (let level = 0; level < LEVELS; level++) {
    const z = 0.1 + (0.9 * level) / (LEVELS - 1);          // 0.1 (side) to 1 (front)
    const squash = minSquash + (1 - minSquash) * z;
    actx.setTransform(squash, 0, 0, 1, level * spriteW + spriteW / 2, def * spriteH);
    actx.fillStyle = defColor(def, z);
    actx.fillText(defChar(def), 0, 0);
  }
}

// ---- Build the tree as points on a cone ----

let spin = 0;

function angleDiff(a, b) {
  let d = (a - b) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function isTinselAt(row, count, angle) {
  const rowsPerTurn = totalRows / tinselTurns;
  const spiralAngle = (2 * Math.PI * row) / rowsPerTurn;
  const half = Math.max((Math.PI * tinselThickness) / rowsPerTurn, Math.PI / count);

  for (let k = 0; k < tinselTotal; k++) {
    const strandAngle = spiralAngle + (k * 2 * Math.PI) / tinselTotal;
    if (Math.abs(angleDiff(angle, strandAngle)) < half) return true;
  }
  return false;
}

const randInt = n => Math.floor(Math.random() * n);

// Everything that never changes is worked out once and stored in flat arrays
const tmp = { cos: [], sin: [], r: [], y: [], tilt: [], src: [] };

function generateTree() {
  for (let row = 0; row < totalRows; row++) {
    const R = row + 0.5;
    const count = Math.max(3, Math.round(2 * Math.PI * R * ringDensity));

    for (let n = 0; n < count; n++) {
      const angle = (n / count) * 2 * Math.PI;
      const tinsel = isTinselAt(row, count, angle);
      const ornament = !tinsel && Math.random() < ornamentChance;

      let def;
      if (tinsel) def = nChars + randInt(nChars);
      else if (ornament) def = ornamentDef + randInt(ornamentHues.length);
      else def = randInt(nChars);

      tmp.cos.push(Math.cos(angle));
      tmp.sin.push(Math.sin(angle));
      tmp.r.push(R * charWidth);
      tmp.y.push(topOffset + row * lineHeight);
      tmp.tilt.push(R * charWidth * tilt);
      tmp.src.push(def * spriteH);
    }
  }
}

generateTree();

const pointCount = tmp.cos.length;
const pCos = Float32Array.from(tmp.cos);
const pSin = Float32Array.from(tmp.sin);
const pR = Float32Array.from(tmp.r);
const pY = Float32Array.from(tmp.y);
const pTilt = Float32Array.from(tmp.tilt);
const pSrc = Uint16Array.from(tmp.src);

// ---- Star generation ----

function starPolygon(cx, cy) {
  const pts = [];
  for (let k = 0; k < starPoints * 2; k++) {
    const radius = k % 2 === 0 ? starRadius : starRadius * starInnerRatio;
    const angle = -Math.PI / 2 + (k * Math.PI) / starPoints;
    pts.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return pts;
}

function insidePolygon(x, y, poly) {
  let inside = false;
  for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
    const [xa, ya] = poly[a];
    const [xb, yb] = poly[b];
    if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) {
      inside = !inside;
    }
  }
  return inside;
}

function buildStar() {
  const poly = starPolygon(centerX, starRadius);
  const pts = [];

  for (let r = 0; r < starRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      const px = (c + 0.5) * charWidth;
      if (!insidePolygon(px, (r + 0.5) * lineHeight, poly)) continue;

      for (let layer = 0; layer < starLayers; layer++) {
        const lz = (layer - (starLayers - 1) / 2) * starLayerGap * charWidth;
        pts.push({ lx: px - centerX, y: r * lineHeight, lz, x: 0, depth: 0 });
      }
    }
  }
  return pts;
}

const starPts = buildStar();
const byDepth = (a, b) => a.depth - b.depth;

function drawStar() {
  const cosA = Math.cos(spin);
  const sinA = Math.sin(spin);

  for (const p of starPts) {
    p.x = centerX + p.lx * cosA + p.lz * sinA;
    p.depth = -p.lx * sinA + p.lz * cosA;   // bigger = closer to the viewer
  }
  starPts.sort(byDepth);                    // back to front, in place

  const level = Math.min(LEVELS - 1, (Math.abs(cosA) * LEVELS) | 0);
  const sx = level * spriteW;
  const sy = starDef * spriteH;
  const halfW = spriteW / 2;

  for (const p of starPts) {
    ctx.drawImage(atlas, sx, sy, spriteW, spriteH, Math.round(p.x - halfW), Math.round(p.y), spriteW, spriteH);
  }
}

// ---- Drawing ----

function drawTree() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawStar();

  // one trig call per frame instead of one per character
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  const halfW = spriteW / 2;

  for (let i = 0; i < pointCount; i++) {
    const z = pCos[i] * cs - pSin[i] * ss;     // cos(angle + spin)
    if (z <= 0.02) continue;                   // hidden behind the cone

    const s = pSin[i] * cs + pCos[i] * ss;     // sin(angle + spin)
    const x = centerX + pR[i] * s - halfW;
    const y = pY[i] + (z - 1) * pTilt[i];

    let level = (z * LEVELS) | 0;
    if (level >= LEVELS) level = LEVELS - 1;

    ctx.drawImage(atlas, level * spriteW, pSrc[i], spriteW, spriteH, (x + 0.5) | 0, (y + 0.5) | 0, spriteW, spriteH);
  }
}

// ---- Loop ----

let last = 0;

function frame(now) {
  requestAnimationFrame(frame);

  const dt = now - last;
  if (dt < frameDelay - 4) return;       // cap the frame rate (the -4 absorbs timing jitter)
  last = now;

  // spin by elapsed time, so the speed stays the same even if frames get dropped
  spin -= spinSpeed * Math.min(dt, 200) / frameDelay;
  if (spin < -2 * Math.PI) spin += 2 * Math.PI;
  drawTree();
}

drawTree();
requestAnimationFrame(frame);