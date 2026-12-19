const canvas = document.getElementById("tree");
const ctx = canvas.getContext("2d");

const totalRows = 50;
const totalCols = 2 * totalRows - 1;   // canvas width, in characters

const fontSize = 12;
const lineHeight = fontSize * 1.1;

const characters = ["@", "^", "#", "V", "W", "*", "M", "&", "P", "(", ")"];

// Tree shape
const treeWidth = 0.6;          // width of the tree relative to the canvas (1 = full width, lower = slimmer)

// 3D settings
const tilt = 0.2;               // camera looking down on the tree
const spinSpeed = 0.04;         // radians per frame (at the target frame rate)
const frameDelay = 50;          // target ms per frame (50 = 20fps, 33 = 30fps)
const minSquash = 0.35;         // how narrow characters get at the sides of the cone
const ringDensity = 1;          // characters per ring, 1 = normal (lower, e.g. 0.8, = faster)

// Spawn-in effect
const growTime = 3000;          // ms for the growth to sweep down the tree
const spawnJitter = 700;        // random extra delay per character, in ms
const whiteTime = 600;          // ms each character stays white before turning to its real colour
const growFromTop = true;       // false = grows upward from the bottom
const starDelay = 300;          // ms after the tree finishes before the star appears

// Presents
const presentCount = 10;         // how many presents fall
const presentDelay = 500;       // ms after the star has finished before the first one drops
const presentStagger = 350;     // ms between each present dropping
const presentGravity = 0.0022;  // px per ms squared (bigger = falls faster)
const presentBounce = 0.3;      // 0 = no bounce, 0.5 = very bouncy
const presentSizes = [7, 8, 9]; // cube sizes in characters (one is picked per present)
const presentRingScale = 0.82;  // size of the ring the presents orbit on (1 = canvas edge). Keep it above the tree's treeWidth
const presentRingJitter = 0.08; // random in/out variation in ring size
const presentDirection = 1;     // 1 = turns with the tree, -1 = reverses the presents only
const presentHues = [0, 210, 290, 140, 25, 330];

// Wrapping paper patterns: each returns the character for a given row and column
const presentPatterns = [
  (r, c) => ((r + c) % 2 ? "o" : "."),       // polka dots
  (r, c) => ((r + c) % 3 === 0 ? "/" : "'"), // diagonal stripes
  (r, c) => ((r + c) % 2 ? "#" : "+"),       // checkers
  (r, c) => ((r + c) % 2 ? "*" : "."),       // stars
];

// Light direction for the cubes (x = right, z = towards the viewer)
const lightX = -0.6;
const lightZ = 0.8;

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

// work out how much room the presents need below the tree
const treeBaseR = (totalRows - 0.5) * charWidth * treeWidth;           // radius of the tree's base, px
const presentRingR = (totalRows - 0.5) * charWidth * presentRingScale; // radius of the presents' ring, px
const cubeMax = Math.max(...presentSizes) * charWidth;
const presentRows = Math.ceil(((presentRingR * (1 + presentRingJitter) + cubeMax * 0.71 - treeBaseR) * tilt) / lineHeight) + 1;

// size the canvas, then set the font again (resizing resets it)
canvas.width = Math.ceil(charWidth * totalCols);
canvas.height = Math.ceil(lineHeight * (totalRows + starRows + 1 + presentRows));
ctx.imageSmoothingEnabled = false;

const centerX = (totalRows - 0.5) * charWidth;
const topOffset = starRows * lineHeight;
const treeBottom = topOffset + totalRows * lineHeight;

// ---- Sprite atlas: every character/colour/shade is drawn once up front ----

const nChars = characters.length;
const nHues = ornamentHues.length;
const ornamentDef = 2 * nChars;                 // ornaments follow leaves and tinsel
const starDef = ornamentDef + nHues;            // gold star
const whiteBase = starDef + 1;                  // white versions of each character
const whiteOrnament = whiteBase + nChars;       // white "o"
const whiteStar = whiteOrnament + 1;            // white star
const totalDefs = whiteStar + 1;

const spriteW = Math.ceil(charWidth) + 4;
const spriteH = Math.ceil(fontSize * 1.4);

function defChar(def) {
  if (def < nChars) return characters[def];
  if (def < 2 * nChars) return characters[def - nChars];
  if (def < starDef) return "o";
  if (def === starDef) return starChar;
  if (def < whiteOrnament) return characters[def - whiteBase];
  if (def === whiteOrnament) return "o";
  return starChar;
}

function defColor(def, z) {
  if (def < nChars) return `hsl(125, 65%, ${8 + 38 * z}%)`;
  if (def < 2 * nChars) return `hsl(48, 100%, ${30 + 35 * z}%)`;
  if (def < starDef) return `hsl(${ornamentHues[def - ornamentDef]}, 85%, ${30 + 30 * z}%)`;
  if (def === starDef) return `hsl(48, 100%, ${55 + 15 * z}%)`;
  return `hsl(0, 0%, ${75 + 25 * z}%)`;   // white spawn flash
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
const tmp = { cos: [], sin: [], r: [], y: [], tilt: [], src: [], white: [], spawn: [] };

function generateTree() {
  for (let row = 0; row < totalRows; row++) {
    const R = (row + 0.5) * treeWidth;                        // ring radius in characters
    const count = Math.max(3, Math.round(2 * Math.PI * R * ringDensity));

    // how far through the growth this row spawns (0 to 1)
    const progress = growFromTop ? row / (totalRows - 1) : 1 - row / (totalRows - 1);

    for (let n = 0; n < count; n++) {
      const angle = (n / count) * 2 * Math.PI;
      const tinsel = isTinselAt(row, count, angle);
      const ornament = !tinsel && Math.random() < ornamentChance;

      let def, white;
      if (tinsel) {
        const c = randInt(nChars);
        def = nChars + c;
        white = whiteBase + c;
      } else if (ornament) {
        def = ornamentDef + randInt(nHues);
        white = whiteOrnament;
      } else {
        const c = randInt(nChars);
        def = c;
        white = whiteBase + c;
      }

      tmp.cos.push(Math.cos(angle));
      tmp.sin.push(Math.sin(angle));
      tmp.r.push(R * charWidth);
      tmp.y.push(topOffset + row * lineHeight);
      tmp.tilt.push(R * charWidth * tilt);
      tmp.src.push(def * spriteH);
      tmp.white.push(white * spriteH);
      tmp.spawn.push(progress * growTime + Math.random() * spawnJitter);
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
const pWhite = Uint16Array.from(tmp.white);
const pSpawn = Float32Array.from(tmp.spawn);

// the star pops in once the tree has finished growing
const starSpawn = growTime + spawnJitter + starDelay;

// the presents start dropping once the star has finished its white flash
const presentsStart = starSpawn + whiteTime + presentDelay;

// ---- The tree's outline, used to hide presents that are behind it ----

const treeShape = new Path2D();
{
  const pad = charWidth / 2;
  const rowR = row => (row + 0.5) * charWidth * treeWidth;

  // the edge of the cone at a given row (where the ring is at its side, z = 0)
  const edgeX = row => rowR(row) + pad;
  const edgeY = row => topOffset + row * lineHeight - rowR(row) * tilt + lineHeight;

  treeShape.moveTo(centerX, topOffset);
  for (let row = 0; row < totalRows; row++) treeShape.lineTo(centerX + edgeX(row), edgeY(row));

  // curved bottom edge: the front of the base ring is the lowest point
  const steps = 24;
  for (let k = 0; k <= steps; k++) {
    const a = Math.PI / 2 - (Math.PI * k) / steps;
    treeShape.lineTo(centerX + (treeBaseR + pad) * Math.sin(a), treeBottom + (Math.cos(a) - 1) * treeBaseR * tilt);
  }

  for (let row = totalRows - 1; row >= 0; row--) treeShape.lineTo(centerX - edgeX(row), edgeY(row));
  treeShape.closePath();
}

// ---- Presents (3D cubes) ----

// Draws the textures for one cube once: a side face, a lid and an upright bow
function makePresent() {
  const cols = presentSizes[randInt(presentSizes.length)];   // cube size in characters
  const S = Math.round(cols * charWidth);                    // cube edge length in px
  const rows = Math.max(3, Math.floor(S / lineHeight));
  const colW = S / cols;
  const rowH = S / rows;

  const hue = presentHues[randInt(presentHues.length)];
  const ribbon = Math.random() < 0.5 ? "hsl(48, 100%, 65%)" : "hsl(0, 0%, 92%)";
  const pattern = presentPatterns[randInt(presentPatterns.length)];

  // ribbon runs down the middle: two columns wide on even sizes, one on odd sizes
  const ribbonCols = cols % 2 === 0 ? [cols / 2 - 1, cols / 2] : [(cols - 1) / 2];

  const make = (w, h) => {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const c = cv.getContext("2d");
    c.font = `${fontSize}px monospace`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    return [cv, c];
  };

  // side face (all four sides of the cube use this)
  const [sideImg, sc] = make(S, S);
  sc.fillStyle = `hsl(${hue}, 70%, 22%)`;         // dark backing so the face looks solid
  sc.fillRect(0, 0, S, S);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let ch = pattern(r, c);
      let color = `hsl(${hue}, 80%, 55%)`;

      if (r === 0) { ch = "="; color = `hsl(${hue}, 80%, 70%)`; }   // lid rim
      if (ribbonCols.includes(c)) { ch = r === 0 ? "H" : "|"; color = ribbon; }

      sc.fillStyle = color;
      sc.fillText(ch, (c + 0.5) * colW, (r + 0.5) * rowH);
    }
  }

  // lid (top face), with the ribbon crossing over it
  const [lidImg, lc] = make(S, S);
  lc.fillStyle = `hsl(${hue}, 80%, 62%)`;
  lc.fillRect(0, 0, S, S);
  lc.fillStyle = `hsl(${hue}, 80%, 45%)`;
  for (let r = 0; r < cols; r++) {
    for (let c = 0; c < cols; c++) {
      if ((r + c) % 2 === 0) lc.fillText("+", (c + 0.5) * colW, (r + 0.5) * colW);
    }
  }
  lc.fillStyle = ribbon;
  const bandW = colW * ribbonCols.length;
  lc.fillRect((S - bandW) / 2, 0, bandW, S);
  lc.fillRect(0, (S - bandW) / 2, S, bandW);

  // bow, drawn upright on top of the lid
  const bowW = Math.ceil(6 * charWidth) + 2;
  const bowH = Math.ceil(2 * lineHeight) + 2;
  const [bowImg, bc] = make(bowW, bowH);
  bc.fillStyle = ribbon;
  bc.fillText("(@^@)", bowW / 2, lineHeight * 0.5 + 1);
  bc.fillText("\\|/", bowW / 2, lineHeight * 1.5 + 1);

  return { sideImg, lidImg, bowImg, bowW, bowH, S };
}

// The presents stand on the same ground plane as the tree's base ring,
// so the ring is centred on the tree's trunk and sits outside the tree.
const groundCenter = treeBottom - treeBaseR * tilt;
const dropHeight = canvas.height;                                   // starts above the top of the canvas
const fallTime = Math.sqrt((2 * dropHeight) / presentGravity);

const presents = [];

function buildPresents() {
  // random drop order, so they don't fall strictly one after another around the ring
  const order = Array.from({ length: presentCount }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }

  const startAngle = Math.random() * 2 * Math.PI;

  for (let i = 0; i < presentCount; i++) {
    const p = makePresent();

    // evenly spaced around the tree, each with a little wobble
    p.angle = startAngle + (i / presentCount) * 2 * Math.PI + (Math.random() - 0.5) * 0.4;
    p.ring = presentRingR * (1 + (Math.random() - 0.5) * 2 * presentRingJitter);
    p.yaw = Math.random() * 2 * Math.PI;      // which way the cube is facing to start with
    p.start = presentsStart + order[i] * presentStagger + Math.random() * 200;

    // per-frame values, filled in by updatePresents
    p.on = false;
    p.z = 1;
    p.off = 0;

    presents.push(p);
  }
}

buildPresents();

// Height above the landing spot (0 = resting, negative = in the air): falls under gravity, then bounces
function presentOffset(t) {
  if (t < fallTime) return -dropHeight + 0.5 * presentGravity * t * t;

  t -= fallTime;
  let v = presentGravity * fallTime * presentBounce;   // speed leaving the ground
  for (let b = 0; b < 3; b++) {
    const dur = (2 * v) / presentGravity;
    if (t < dur) return -(v * t - 0.5 * presentGravity * t * t);
    t -= dur;
    v *= presentBounce;
  }
  return 0;
}

function updatePresents(elapsed) {
  for (const p of presents) {
    const t = elapsed - p.start;
    p.on = t >= 0;
    if (!p.on) continue;

    p.z = Math.cos(p.angle + presentDirection * spin);   // same maths as the tree: angle + spin
    p.off = presentOffset(t);
  }

  presents.sort((a, b) => a.z - b.z);       // farthest first, so nearer ones cover farther ones
}

// Draws one cube: the faces turned towards us, the lid, then the bow
function drawCube(p) {
  const a = p.angle + presentDirection * spin;
  const xc = centerX + p.ring * Math.sin(a);       // cube centre on the ground plane
  const zc = p.ring * Math.cos(a);

  // the cube turns with the tree (a rigid spin, so its yaw changes by the same angle)
  const th = p.yaw - presentDirection * spin;
  const c = Math.cos(th);
  const s = Math.sin(th);

  const S = p.S;
  const h = S / 2;
  const top = groundCenter + p.off - S;            // screen y of the cube's top edge, before depth

  // outward normals of the four sides (x, z)
  const normals = [[c, s], [-s, c], [-c, -s], [s, -c]];

  for (const [nx, nz] of normals) {
    if (nz <= 0.001) continue;                     // facing away from us

    // left-to-right direction along this face, as seen from outside
    const tx = nz;
    const tz = -nx;

    // top-left corner of the face
    const x = xc + h * nx - h * tx;
    const z = zc + h * nz - h * tz;

    ctx.setTransform(tx, tz * tilt, 0, 1, x, top + z * tilt);
    ctx.drawImage(p.sideImg, 0, 0);

    // darker when turned away from the light
    const lit = nx * lightX + nz * lightZ;
    ctx.fillStyle = `rgba(0,0,0,${0.5 - 0.4 * (lit * 0.5 + 0.5)})`;
    ctx.fillRect(0, 0, S, S);
  }

  // lid: a square lying flat, so it is skewed and squashed by the tilt
  const x0 = xc + h * (s - c);
  const z0 = zc - h * (s + c);
  ctx.setTransform(c, s * tilt, -s, c * tilt, x0, top + z0 * tilt);
  ctx.drawImage(p.lidImg, 0, 0);

  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // bow, upright on the middle of the lid
  const by = top + zc * tilt;
  ctx.drawImage(p.bowImg, Math.round(xc - p.bowW / 2), Math.round(by - p.bowH + 4));
}

// front = false draws the presents behind the tree, front = true draws those in front of it
function drawPresents(front) {
  ctx.imageSmoothingEnabled = true;     // smooth the skewed faces
  for (const p of presents) {
    if (!p.on || (p.z >= 0) !== front) continue;
    drawCube(p);
  }
  ctx.imageSmoothingEnabled = false;
}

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

function drawStar(elapsed) {
  const age = elapsed - starSpawn;
  if (age < 0) return;                      // not spawned yet

  const cosA = Math.cos(spin);
  const sinA = Math.sin(spin);

  for (const p of starPts) {
    p.x = centerX + p.lx * cosA + p.lz * sinA;
    p.depth = -p.lx * sinA + p.lz * cosA;   // bigger = closer to the viewer
  }
  starPts.sort(byDepth);                    // back to front, in place

  const level = Math.min(LEVELS - 1, (Math.abs(cosA) * LEVELS) | 0);
  const sx = level * spriteW;
  const sy = (age < whiteTime ? whiteStar : starDef) * spriteH;
  const halfW = spriteW / 2;

  for (const p of starPts) {
    ctx.drawImage(atlas, sx, sy, spriteW, spriteH, Math.round(p.x - halfW), Math.round(p.y), spriteW, spriteH);
  }
}

// ---- Drawing ----

function drawTree(elapsed) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. presents on the far side of the ring
  updatePresents(elapsed);
  drawPresents(false);

  // 2. cut out the tree's outline, so those presents are properly hidden behind the tree
  //    (only the parts poking out past its sides stay visible)
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  ctx.fill(treeShape);
  ctx.globalCompositeOperation = "source-over";

  // 3. star and tree
  drawStar(elapsed);

  // one trig call per frame instead of one per character
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  const halfW = spriteW / 2;

  for (let i = 0; i < pointCount; i++) {
    const age = elapsed - pSpawn[i];
    if (age < 0) continue;                     // hasn't spawned yet

    const z = pCos[i] * cs - pSin[i] * ss;     // cos(angle + spin)
    if (z <= 0.02) continue;                   // hidden behind the cone

    const s = pSin[i] * cs + pCos[i] * ss;     // sin(angle + spin)
    const x = centerX + pR[i] * s - halfW;
    const y = pY[i] + (z - 1) * pTilt[i];

    let level = (z * LEVELS) | 0;
    if (level >= LEVELS) level = LEVELS - 1;

    const sy = age < whiteTime ? pWhite[i] : pSrc[i];   // white flash, then real colour

    ctx.drawImage(atlas, level * spriteW, sy, spriteW, spriteH, (x + 0.5) | 0, (y + 0.5) | 0, spriteW, spriteH);
  }

  // 4. presents on the near side, drawn over the tree
  drawPresents(true);
}

// ---- Loop ----

let last = 0;
let startTime = performance.now();

function frame(now) {
  requestAnimationFrame(frame);

  const dt = now - last;
  if (dt < frameDelay - 4) return;       // cap the frame rate (the -4 absorbs timing jitter)
  last = now;

  // spin by elapsed time, so the speed stays the same even if frames get dropped
  spin -= spinSpeed * Math.min(dt, 200) / frameDelay;
  if (spin < -2 * Math.PI) spin += 2 * Math.PI;
  drawTree(now - startTime);
}

// tap or click the tree to replay the whole sequence (tree, star, then presents)
canvas.addEventListener("click", () => {
  startTime = performance.now();
});

drawTree(0);
requestAnimationFrame(frame);