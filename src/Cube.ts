export type RGB = [number, number, number];
export type FaceName = 'U' | 'D' | 'F' | 'B' | 'L' | 'R';

export type MoveType = 'row' | 'col' | 'z' | 'cubeX' | 'cubeY';
export interface Move {
    type: MoveType;
    index?: number;
    direction: number;
}

const COLORS: Record<FaceName, RGB> = {
    U: [255, 255, 255], 
    D: [255, 255, 0],   
    F: [0, 255, 0],     
    B: [0, 0, 255],     
    L: [255, 165, 0],   
    R: [255, 0, 0]      
};

export class Cube {
    size: number;
    faces: Record<string, RGB[][]> = {};
    moveHistory: Move[] = [];

    constructor(size: number = 3) {
        this.size = size;
        this.initCube();
    }

    initCube() {
        const faceNames: FaceName[] = ['U', 'D', 'F', 'B', 'L', 'R'];
        for (let face of faceNames) {
            this.faces[face] = Array.from({ length: this.size }, () =>
                Array.from({ length: this.size }, () => [...COLORS[face]] as RGB)
            );
        }
    }

    isSolved(): boolean {
        const faceNames: FaceName[] = ['U', 'D', 'F', 'B', 'L', 'R'];
        for (let face of faceNames) {
            const matrix = this.faces[face];
            const firstColor = matrix[0][0]; 
            for (let y = 0; y < this.size; y++) {
                for (let x = 0; x < this.size; x++) {
                    const color = matrix[y][x];
                    if (color[0] !== firstColor[0] || color[1] !== firstColor[1] || color[2] !== firstColor[2]) {
                        return false; 
                    }
                }
            }
        }
        return true;
    }

    static blendRGB(color1: RGB, color2: RGB): RGB {
        return [
            Math.round((color1[0] + color2[0]) / 2),
            Math.round((color1[1] + color2[1]) / 2),
            Math.round((color1[2] + color2[2]) / 2)
        ];
    }

    getBlendedFront(): RGB[][] {
        const N = this.size;
        let blended: RGB[][] = Array.from({ length: N }, () => Array(N).fill([0, 0, 0]));
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                const fColor = this.faces['F'][y][x];
                const bColor = this.faces['B'][y][N - 1 - x];
                blended[y][x] = Cube.blendRGB(fColor, bColor);
            }
        }
        return blended;
    }

    rotateMatrix(matrix: RGB[][], clockwise: boolean = true): RGB[][] {
        const N = this.size;
        let result: RGB[][] = Array.from({ length: N }, () => Array(N).fill([0, 0, 0]));
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                if (clockwise) result[x][N - 1 - y] = matrix[y][x];
                else result[N - 1 - x][y] = matrix[y][x];
            }
        }
        return result;
    }

    rotateRow(rowIndex: number, direction: number = 1, rotateSides: boolean = true, record: boolean = true) {
        const N = this.size;
        const rowF = [...this.faces['F'][rowIndex]];
        const rowR = [...this.faces['R'][rowIndex]];
        const rowB = [...this.faces['B'][rowIndex]];
        const rowL = [...this.faces['L'][rowIndex]];

        if (direction === 1) { 
            this.faces['F'][rowIndex] = rowL;
            this.faces['R'][rowIndex] = rowF;
            this.faces['B'][rowIndex] = rowR;
            this.faces['L'][rowIndex] = rowB;
        } else { 
            this.faces['F'][rowIndex] = rowR;
            this.faces['L'][rowIndex] = rowF;
            this.faces['B'][rowIndex] = rowL;
            this.faces['R'][rowIndex] = rowB;
        }

        if (rotateSides) {
            if (rowIndex === 0) this.faces['U'] = this.rotateMatrix(this.faces['U'], direction === -1);
            else if (rowIndex === N - 1) this.faces['D'] = this.rotateMatrix(this.faces['D'], direction === 1);
        }

        if (record) this.moveHistory.push({ type: 'row', index: rowIndex, direction });
    }

    rotateCol(colIndex: number, direction: number = 1, rotateSides: boolean = true, record: boolean = true) {
        const N = this.size;
        let colU: RGB[] = [], colF: RGB[] = [], colD: RGB[] = [], colB: RGB[] = [];

        for (let i = 0; i < N; i++) {
            colU.push(this.faces['U'][i][colIndex]);
            colF.push(this.faces['F'][i][colIndex]);
            colD.push(this.faces['D'][i][colIndex]);
            colB.push(this.faces['B'][N - 1 - i][N - 1 - colIndex]);
        }

        for (let i = 0; i < N; i++) {
            if (direction === 1) { 
                this.faces['F'][i][colIndex] = colU[i];
                this.faces['D'][i][colIndex] = colF[i];
                this.faces['B'][N - 1 - i][N - 1 - colIndex] = colD[i];
                this.faces['U'][i][colIndex] = colB[i];
            } else { 
                this.faces['F'][i][colIndex] = colD[i];
                this.faces['U'][i][colIndex] = colF[i];
                this.faces['B'][N - 1 - i][N - 1 - colIndex] = colU[i];
                this.faces['D'][i][colIndex] = colB[i];
            }
        }

        if (rotateSides) {
            if (colIndex === 0) this.faces['L'] = this.rotateMatrix(this.faces['L'], direction === 1);
            else if (colIndex === N - 1) this.faces['R'] = this.rotateMatrix(this.faces['R'], direction === -1);
        }

        if (record) this.moveHistory.push({ type: 'col', index: colIndex, direction });
    }

    rotateZ(zIndex: number, direction: number = 1, rotateSides: boolean = true, record: boolean = true) {
        const N = this.size;
        let arrU = [], arrR = [], arrD = [], arrL = [];

        for (let i = 0; i < N; i++) {
            arrU.push(this.faces['U'][N - 1 - zIndex][i]);
            arrR.push(this.faces['R'][i][zIndex]);
            arrD.push(this.faces['D'][zIndex][N - 1 - i]);
            arrL.push(this.faces['L'][N - 1 - i][N - 1 - zIndex]);
        }

        for (let i = 0; i < N; i++) {
            if (direction === 1) { 
                this.faces['R'][i][zIndex] = arrU[i];
                this.faces['D'][zIndex][N - 1 - i] = arrR[i];
                this.faces['L'][N - 1 - i][N - 1 - zIndex] = arrD[i];
                this.faces['U'][N - 1 - zIndex][i] = arrL[i];
            } else { 
                this.faces['L'][N - 1 - i][N - 1 - zIndex] = arrU[i];
                this.faces['U'][N - 1 - zIndex][i] = arrR[i];
                this.faces['R'][i][zIndex] = arrD[i];
                this.faces['D'][zIndex][N - 1 - i] = arrL[i];
            }
        }

        if (rotateSides) {
            if (zIndex === 0) this.faces['F'] = this.rotateMatrix(this.faces['F'], direction === 1);
            else if (zIndex === N - 1) this.faces['B'] = this.rotateMatrix(this.faces['B'], direction === -1);
        }

        if (record) this.moveHistory.push({ type: 'z', index: zIndex, direction });
    }

    rotateCubeX(direction: number, record: boolean = true) {
        for (let i = 0; i < this.size; i++) {
            this.rotateCol(i, direction, false, false); 
        }
        if (direction === 1) {
            this.faces['L'] = this.rotateMatrix(this.faces['L'], true);
            this.faces['R'] = this.rotateMatrix(this.faces['R'], false);
        } else {
            this.faces['L'] = this.rotateMatrix(this.faces['L'], false);
            this.faces['R'] = this.rotateMatrix(this.faces['R'], true);
        }
        if (record) this.moveHistory.push({ type: 'cubeX', direction });
    }

    rotateCubeY(direction: number, record: boolean = true) {
        for (let i = 0; i < this.size; i++) {
            this.rotateRow(i, direction, false, false); 
        }
        if (direction === 1) {
            this.faces['U'] = this.rotateMatrix(this.faces['U'], false);
            this.faces['D'] = this.rotateMatrix(this.faces['D'], true);
        } else {
            this.faces['U'] = this.rotateMatrix(this.faces['U'], true);
            this.faces['D'] = this.rotateMatrix(this.faces['D'], false);
        }
        if (record) this.moveHistory.push({ type: 'cubeY', direction });
    }

    shuffle(moves: number = 30) {
        this.moveHistory = []; 
        for (let i = 0; i < moves; i++) {
            const axis = Math.floor(Math.random() * 3);
            const index = Math.floor(Math.random() * this.size);
            const direction = Math.random() > 0.5 ? 1 : -1;
            
            if (axis === 0) this.rotateRow(index, direction);
            else if (axis === 1) this.rotateCol(index, direction);
            else this.rotateZ(index, direction);
        }
    }
}