const canvas = document.getElementById("tree");
const ctx = canvas.getContext("2d");

const totalRows = 50;
const totalCols = 2 * totalRows - 1;   // widest row, in characters

const fontSize = 12;
const lineHeight = fontSize * 1.1;

const characters = ["@", "^", "#", "V", "W", "*", "M", "&", "P", "(", ")"];

// The star
const starRadius = lineHeight * 3.5;                       // outer radius in pixels (size of the star)
const starInnerRatio = 0.45;                               // inner radius / outer radius (lower = pointier)
const starPoints = 5;
const starChar = "*";
const starColor = "gold";
const starRows = Math.ceil(starRadius * 1.81 / lineHeight); // rows needed above the tree

// font must be set before measuring
ctx.font = `${fontSize}px monospace`;
const charWidth = ctx.measureText("M").width;

// size the canvas (extra rows on top for the star), then set the font again
canvas.width = Math.ceil(charWidth * totalCols);
canvas.height = Math.ceil(lineHeight * (totalRows + starRows));
ctx.font = `${fontSize}px monospace`;
ctx.textAlign = "left";
ctx.textBaseline = "top";

let tree = Array(totalRows).fill("");

// The tinsel
const tinselTotal = 5;                          // roughly how many strands are on the tree at once
const tinselThickness = 2;                    // thickness in rows
const tinselSlope = 0.15;                       // rows dropped per column (0 = flat, bigger = steeper)
const tinselGap = totalRows / tinselTotal;      // vertical distance between strands
const tinselColor = "gold";

let tinselPhase = 0;

function getSpaces(row) {
  return totalRows - row - 1;
}

function decideCharacter(row, col) {
  return characters[Math.floor(Math.random() * characters.length)];
}

function generateTree() {
  for (let row = 0; row < totalRows; row++) {
    const width = 2 * row + 1;
    for (let i = 0; i < width; i++) {
      tree[row] += decideCharacter(row, i);
    }
  }
}

function rotateTree() {
  for (let i = 0; i < tree.length; ++i) {
    tree[i] = tree[i].slice(1) + tree[i][0];
  }
}

// column = screen column. Strands are straight lines: row = slope * column + offset
function isTinsel(row, column) {
  const m = (((row - tinselSlope * column - tinselPhase) % tinselGap) + tinselGap) % tinselGap;
  return m < tinselThickness;
}

// ---- Star generation ----

// Corner points of the star polygon, alternating outer and inner
function starPolygon(cx, cy) {
  const pts = [];
  for (let k = 0; k < starPoints * 2; k++) {
    const radius = k % 2 === 0 ? starRadius : starRadius * starInnerRatio;
    const angle = -Math.PI / 2 + (k * Math.PI) / starPoints;   // start pointing straight up
    pts.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return pts;
}

// Ray casting: is the point inside the polygon?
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

// Work out once which character cells are part of the star
function buildStar() {
  const cx = (totalRows - 1 + 0.5) * charWidth;   // centered over the tree's top character
  const cy = starRadius;                           // top point touches the top of the canvas
  const poly = starPolygon(cx, cy);

  const cells = [];
  for (let r = 0; r < starRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      // test the center of each character cell
      if (insidePolygon((c + 0.5) * charWidth, (r + 0.5) * lineHeight, poly)) {
        cells.push([r, c]);
      }
    }
  }
  return cells;
}

const starCells = buildStar();

function drawStar() {
  ctx.fillStyle = starColor;
  for (const [r, c] of starCells) {
    ctx.fillText(starChar, c * charWidth, r * lineHeight);
  }
}

function drawTree() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawStar();

  for (let row = 0; row < totalRows; ++row) {
    const leftPad = getSpaces(row);
    const width = tree[row].length;

    for (let i = 0; i < width; ++i) {
      const column = leftPad + i;
      const x = column * charWidth;
      const y = (row + starRows) * lineHeight;   // shifted down below the star

      ctx.fillStyle = isTinsel(row, column) ? tinselColor : "green";
      ctx.fillText(tree[row][i], x, y);
    }
  }
}

generateTree();
drawTree();

setInterval(() => {
  rotateTree();
  tinselPhase += tinselSlope;   // characters move 1 column left per tick, so the lines slide left too
  drawTree();
}, 150);