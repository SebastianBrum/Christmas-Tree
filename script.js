const canvas = document.getElementById("tree");
const ctx = canvas.getContext("2d");

const totalRows = 22;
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

function getSpaces(row) {
  return totalRows - row - 1;
}

function decideCharacter(row, col) {
  return characters[Math.floor(Math.random() * characters.length)];
}

function generateTree() {
  for (let row = 0; row < totalRows; row++) {
    const width = 2 * row + 1;            // characters in this row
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

function drawTree() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let row = 0; row < totalRows; ++row) {
    const leftPad = getSpaces(row);
    const width = tree[row].length;

    for (let i = 0; i < width; ++i) {
      const column = leftPad + i;
      const x = column * charWidth;
      const y = row * lineHeight;

      ctx.fillText(tree[row][i], x, y);
    }
  }
}

generateTree();
drawTree();

// optional animation
setInterval(() => {
  rotateTree();
  drawTree();
}, 150);