const canvas = document.getElementById("tree");
const ctx = canvas.getContext("2d");

const totalRows = 50;
const totalCols = 2 * totalRows - 1;   // widest row, in characters

const fontSize = 12;
const lineHeight = fontSize * 1.1;

const characters = ["@", "^", "#", "V", "W", "*", "M", "&", "P", "(", ")"];

// font must be set before measuring
ctx.font = `${fontSize}px monospace`;
const charWidth = ctx.measureText("M").width;

// size the canvas, then set the font again (resizing resets it)
canvas.width = Math.ceil(charWidth * totalCols);
canvas.height = Math.ceil(lineHeight * totalRows);
ctx.font = `${fontSize}px monospace`;
ctx.textAlign = "left";
ctx.textBaseline = "top";

let tree = Array(totalRows).fill("");

// The tinsel
const tinselTotal = 5;                          // roughly how many strands are on the tree at once
const tinselThickness = 3;                    // thickness in rows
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

function drawTree() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let row = 0; row < totalRows; ++row) {
    const leftPad = getSpaces(row);
    const width = tree[row].length;

    for (let i = 0; i < width; ++i) {
      const column = leftPad + i;
      const x = column * charWidth;
      const y = row * lineHeight;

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