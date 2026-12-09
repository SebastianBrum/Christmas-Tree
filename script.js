const display = document.getElementById("tree");

let displayTree = "";
const totalRows = 23;
const totalCols = totalRows * 2 - 1;

let tree = Array(totalRows).fill([""])

const characters = ["@", "^", "#", "V", "W", "*"]

function buildTree(){
    for (let row = 0; row < totalRows; row++){
        const totalSpaces = getSpaces(row);
        for (let column = totalSpaces; column < (totalCols - totalSpaces); column++){
            const character = decideCharacter(row, column);
            tree[row] += character;
        }
    }
}

function addSpaces(){
    for (let i = 0; i < totalRows; ++i){
        let rowSpaces = getSpaces(i);
        displayTree += " ".repeat(rowSpaces);
        displayTree += tree[i];
        displayTree += "\n";
    }
}

function decideCharacter(row, col){
    const characterPos = (row + col) % (characters.length)
    return characters[characterPos]
}

function getSpaces(row){
    return totalRows - row - 1
}

function rotateTree(){
    for (let i = 0; i < tree.length; ++i){
        let temp = tree[i].slice(1, tree[i].length);
        let newRow = temp + tree[i][0];

        tree[i] = newRow;
    }
}

buildTree();
addSpaces();

setInterval((() => {
    displayTree = "";
    rotateTree();
    addSpaces();
    display.textContent = displayTree;
}), 250)