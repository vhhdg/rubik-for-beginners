import { useState, useEffect, useRef } from 'react';
import Confetti from 'react-confetti';
import { Cube, type RGB } from './Cube';
import './App.css';

interface DragState {
  startX: number;
  startY: number;
  face: string;
  cellX: number;
  cellY: number;
  axis?: 'X' | 'Y' | 'Z';
  index?: number;
  offset: number;
}

const formatTime = (timeInMs: number) => {
  const minutes = Math.floor(timeInMs / 60000);
  const seconds = Math.floor((timeInMs % 60000) / 1000);
  const centiseconds = Math.floor((timeInMs % 1000) / 10);
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${centiseconds.toString().padStart(2, '0')}`;
};

const SPEED_MAP = {
  slow: 800,
  medium: 400,
  fast: 100
};

let globalAudioCtx: AudioContext | null = null;

const playMechanicalClick = () => {
  try {
    if (!globalAudioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      globalAudioCtx = new AudioContextClass();
    }

    if (globalAudioCtx.state === 'suspended') {
        globalAudioCtx.resume();
    }

    const osc = globalAudioCtx.createOscillator();
    const gain = globalAudioCtx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(400, globalAudioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, globalAudioCtx.currentTime + 0.03);
    
    gain.gain.setValueAtTime(0.1, globalAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, globalAudioCtx.currentTime + 0.03);
    
    osc.connect(gain);
    gain.connect(globalAudioCtx.destination);
    
    osc.start();
    osc.stop(globalAudioCtx.currentTime + 0.03);
  } catch (e) {}
};

function App() {
  const [size, setSize] = useState(3);
  const [showHelp, setShowHelp] = useState(false); 
  const [moves, setMoves] = useState(0);
  
  const [cube, setCube] = useState(() => {
    const initialCube = new Cube(size);
    initialCube.shuffle(30);
    return initialCube;
  });
  
  const [, setTick] = useState(0); 
  const [dragInfo, setDragInfo] = useState<DragState | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSolved, setIsSolved] = useState(false);
  
  const [isOfficialScramble, setIsOfficialScramble] = useState(true);

  const [isAutoSolving, setIsAutoSolving] = useState(false);
  const autoSolveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [solveSpeed, setSolveSpeed] = useState<'slow' | 'medium' | 'fast'>('fast');

  const [bestScores, setBestScores] = useState<Record<number, number>>(() => {
    const saved = localStorage.getItem('rubikBestScores');
    return saved ? JSON.parse(saved) : {};
  });

  useEffect(() => {
    return () => {
      if (autoSolveIntervalRef.current) clearInterval(autoSolveIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    let animationId: number;
    if (isPlaying) {
      const updateTimer = () => {
        if (startTimeRef.current) {
          setElapsedTime(Date.now() - startTimeRef.current);
        }
        animationId = requestAnimationFrame(updateTimer);
      };
      animationId = requestAnimationFrame(updateTimer);
    }
    return () => cancelAnimationFrame(animationId);
  }, [isPlaying]);

  const resetGameEngine = (newCube: Cube, solvedStatus: boolean, isOfficial: boolean) => {
    if (autoSolveIntervalRef.current) clearInterval(autoSolveIntervalRef.current);
    setIsAutoSolving(false);
    
    setCube(newCube);
    setIsPlaying(false);
    setIsSolved(solvedStatus);
    setIsOfficialScramble(isOfficial); 
    setElapsedTime(0);
    setMoves(0);
    startTimeRef.current = null;
    setTick(t => t + 1);
  };

  const handleSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newSize = parseInt(e.target.value);
    if (isNaN(newSize)) return;
    setSize(newSize);
    const newCube = new Cube(newSize);
    newCube.shuffle(newSize * 10);
    resetGameEngine(newCube, false, true); 
  };

  const handleNewGame = () => {
    const newCube = new Cube(size);
    newCube.shuffle(size * 10);
    resetGameEngine(newCube, false, true); 
  };

  const handleResetCube = () => {
    resetGameEngine(new Cube(size), true, false); 
  };

  const handleAutoSolve = () => {
    if (cube.isSolved() || cube.moveHistory.length === 0 || isAutoSolving) return;
    
    setIsAutoSolving(true);
    setIsPlaying(false); 
    setIsOfficialScramble(false); 

    autoSolveIntervalRef.current = setInterval(() => {
      if (cube.moveHistory.length === 0 || cube.isSolved()) {
        if (autoSolveIntervalRef.current) clearInterval(autoSolveIntervalRef.current);
        setIsAutoSolving(false);
        setIsSolved(true);
        setTick(t => t + 1);
        return;
      }

      const lastMove = cube.moveHistory.pop();
      if (!lastMove) return;

      const inverseDir = lastMove.direction * -1;
      
      if (lastMove.type === 'row') cube.rotateRow(lastMove.index!, inverseDir, true, false);
      else if (lastMove.type === 'col') cube.rotateCol(lastMove.index!, inverseDir, true, false);
      else if (lastMove.type === 'z') cube.rotateZ(lastMove.index!, inverseDir, true, false);
      else if (lastMove.type === 'cubeX') cube.rotateCubeX(inverseDir, false);
      else if (lastMove.type === 'cubeY') cube.rotateCubeY(inverseDir, false);

      playMechanicalClick();
      setMoves(m => m + 1);
      setTick(t => t + 1);
    }, SPEED_MAP[solveSpeed]); 
  };

  const handleSetCenter = (face: string) => {
    if (isAutoSolving) return; 
    if (face === 'U') cube.rotateCubeX(1);   
    if (face === 'D') cube.rotateCubeX(-1);  
    if (face === 'L') cube.rotateCubeY(1);   
    if (face === 'R') cube.rotateCubeY(-1);  
    playMechanicalClick();
    setTick(t => t + 1);
  };

  const isCellActive = (face: string, x: number, y: number) => {
    if (!dragInfo || !dragInfo.axis || dragInfo.index === undefined) return false;
    const { axis, index } = dragInfo;
    const N = size;
    
    if (axis === 'X') {
      if (['F', 'U', 'D'].includes(face)) return x === index;
      if (face === 'L' && index === 0) return true; 
      if (face === 'R' && index === N - 1) return true; 
    }
    if (axis === 'Y') {
      if (['F', 'L', 'R'].includes(face)) return y === index;
      if (face === 'U' && index === 0) return true;
      if (face === 'D' && index === N - 1) return true;
    }
    if (axis === 'Z') {
      if (face === 'U') return y === N - 1 - index;
      if (face === 'D') return y === index;
      if (face === 'L') return x === N - 1 - index;
      if (face === 'R') return x === index;
      if (face === 'F' && (index === 0 || index === N - 1)) return true; 
    }
    return false;
  };

  const onPointerDown = (e: React.PointerEvent, face: string, cellX: number, cellY: number) => {
    if (isAutoSolving) return; 
    const target = e.target as Element; 
    if (target.setPointerCapture) target.setPointerCapture(e.pointerId); 
    
    setDragInfo({
      startX: e.clientX,
      startY: e.clientY,
      face: face,
      cellX: cellX,
      cellY: cellY,
      offset: 0
    });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragInfo || isAutoSolving) return; 

    const dx = e.clientX - dragInfo.startX;
    const dy = e.clientY - dragInfo.startY;
    const isHoriz = Math.abs(dx) > Math.abs(dy);

    if (!dragInfo.axis && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
      let axis: 'X' | 'Y' | 'Z' | undefined;
      let index = 0;

      if (isHoriz) {
        if (['F', 'L', 'R'].includes(dragInfo.face)) { axis = 'Y'; index = dragInfo.cellY; } 
        else if (dragInfo.face === 'U') { axis = 'Z'; index = size - 1 - dragInfo.cellY; } 
        else if (dragInfo.face === 'D') { axis = 'Z'; index = dragInfo.cellY; } 
      } else {
        if (['F', 'U', 'D'].includes(dragInfo.face)) { axis = 'X'; index = dragInfo.cellX; } 
        else if (dragInfo.face === 'L') { axis = 'Z'; index = size - 1 - dragInfo.cellX; } 
        else if (dragInfo.face === 'R') { axis = 'Z'; index = dragInfo.cellX; } 
      }
      
      if (axis) setDragInfo({ ...dragInfo, axis, index, offset: isHoriz ? dx : dy });
      return; 
    }

    if (dragInfo.axis) {
      let currentOffset = 0;
      if (dragInfo.axis === 'X') currentOffset = dy;
      else if (dragInfo.axis === 'Y') currentOffset = dx;
      else if (dragInfo.axis === 'Z') {
        if (dragInfo.face === 'U' || dragInfo.face === 'D') currentOffset = dx;
        else if (dragInfo.face === 'L' || dragInfo.face === 'R') currentOffset = dy;
      }
      
      setDragInfo(prev => ({ ...prev!, offset: currentOffset }));

      const threshold = 40;
      if (Math.abs(currentOffset) > threshold) {
        if (isSolved) {
            setIsSolved(false); 
        }

        if (isOfficialScramble && !isPlaying) {
            startTimeRef.current = Date.now() - elapsedTime;
            setIsPlaying(true);
        }

        if (dragInfo.axis === 'Y') {
          const dir = currentOffset > 0 ? 1 : -1;
          cube.rotateRow(dragInfo.index!, dir);
        } 
        else if (dragInfo.axis === 'X') {
          const dir = currentOffset > 0 ? 1 : -1;
          cube.rotateCol(dragInfo.index!, dir);
        } 
        else if (dragInfo.axis === 'Z') {
          let dir = 1;
          if (dragInfo.face === 'U') dir = currentOffset > 0 ? 1 : -1;
          else if (dragInfo.face === 'D') dir = currentOffset > 0 ? -1 : 1;
          else if (dragInfo.face === 'L') dir = currentOffset > 0 ? -1 : 1;
          else if (dragInfo.face === 'R') dir = currentOffset > 0 ? 1 : -1;
          cube.rotateZ(dragInfo.index!, dir);
        }

        playMechanicalClick();
        setMoves(m => m + 1);

        if (cube.isSolved()) {
            setIsPlaying(false);
            setIsSolved(true);
            
            if (isOfficialScramble) {
              const finalTime = Date.now() - startTimeRef.current!;
              setElapsedTime(finalTime); 
              startTimeRef.current = null;

              if (!bestScores[size] || finalTime < bestScores[size]) {
                  const newScores = { ...bestScores, [size]: finalTime };
                  setBestScores(newScores);
                  localStorage.setItem('rubikBestScores', JSON.stringify(newScores));
              }
              setIsOfficialScramble(false);
            }
        }

        setTick(t => t + 1);
        setDragInfo({ 
          ...dragInfo, 
          startX: e.clientX, 
          startY: e.clientY,
          offset: 0 
        });
      }
    }
  };

  const onPointerUp = () => setDragInfo(null);

  const renderFace = (matrix: RGB[][], positionClass: string, faceKey: string) => (
    <div className={`face-wrapper ${positionClass}`}>
      {faceKey !== 'F' && (
        <button 
          className={`set-center-btn btn-${positionClass}`}
          disabled={isAutoSolving} 
          style={{ opacity: isAutoSolving ? 0.3 : 1 }}
          onClick={() => handleSetCenter(faceKey)}
        >
          Set Center
        </button>
      )}

      <div 
        className="grid"
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}
      >
        {matrix.map((row, y) => 
          row.map((color, x) => {
            const isActive = isCellActive(faceKey, x, y);
            let transformStyle = '';
            
            if (isActive && dragInfo?.offset) {
              if (dragInfo.axis === 'Y') transformStyle = `translateX(${dragInfo.offset}px)`;
              else if (dragInfo.axis === 'X') transformStyle = `translateY(${dragInfo.offset}px)`;
              else if (dragInfo.axis === 'Z') {
                if (faceKey === 'U' || faceKey === 'D') transformStyle = `translateX(${dragInfo.offset}px)`;
                else if (faceKey === 'L' || faceKey === 'R') transformStyle = `translateY(${dragInfo.offset}px)`;
                else if (faceKey === 'F') transformStyle = `scale(0.9)`; 
              }
            }

            return (
              <div 
                key={`${y}-${x}`} 
                className="cell" 
                style={{ 
                  backgroundColor: `rgb(${color[0]}, ${color[1]}, ${color[2]})`,
                  transform: transformStyle,
                  zIndex: isActive ? 10 : 1, 
                }}
                onPointerDown={(e) => onPointerDown(e, faceKey, x, y)}
              />
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div 
      className="app-container"
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      {isSolved && elapsedTime > 0 && <Confetti recycle={false} numberOfPieces={500} gravity={0.15} />}

      <div className="header-container">
        <h1>Rubik For Beginners</h1>
        <button className="help-btn" onClick={() => setShowHelp(true)}>?</button>
      </div>

      <div className="stats-panel">
        <div className="stat-box">
          <span className="stat-label">Moves</span>
          <span className="stat-value">{moves}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Time</span>
          <span className={`stat-value ${isSolved && elapsedTime > 0 ? 'solved' : ''}`}>
            {formatTime(elapsedTime)}
          </span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Best {size}x{size}</span>
          <span className="stat-value">
            {bestScores[size] ? formatTime(bestScores[size]) : '--:--.--'}
          </span>
        </div>
      </div>
      
      <div className="controls">
        <label>Size:</label>
        <select 
          value={size} 
          onChange={handleSizeChange}
          disabled={isAutoSolving} 
          style={{ padding: '8px', fontSize: '15px', opacity: isAutoSolving ? 0.5 : 1 }}
        >
          {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => (
            <option key={n} value={n}>{n}x{n}</option>
          ))}
        </select>
        
        <label style={{ marginLeft: '5px' }}>Speed solve:</label>
        <select
          value={solveSpeed}
          onChange={(e) => setSolveSpeed(e.target.value as 'slow' | 'medium' | 'fast')}
          disabled={isAutoSolving}
          style={{ padding: '8px', fontSize: '15px', opacity: isAutoSolving ? 0.5 : 1 }}
        >
          <option value="slow">Slow</option>
          <option value="medium">Medium</option>
          <option value="fast">Fast</option>
        </select>

        <button onClick={handleNewGame} disabled={isAutoSolving} style={{ opacity: isAutoSolving ? 0.5 : 1 }}>New Scramble</button>
        <button onClick={handleResetCube} disabled={isAutoSolving} style={{ backgroundColor: '#0284c7', opacity: isAutoSolving ? 0.5 : 1 }}>Reset Cube</button>
        <button onClick={handleAutoSolve} disabled={isAutoSolving || cube.isSolved() || cube.moveHistory.length === 0} style={{ backgroundColor: '#8b5cf6', opacity: (isAutoSolving || cube.isSolved() || cube.moveHistory.length === 0) ? 0.5 : 1 }}>
          {isAutoSolving ? 'Fake Solving...' : 'Fake Auto Solve'}
        </button>
      </div>

      <div 
        className="game-board"
        style={{ '--cube-size': size } as React.CSSProperties}
      >
        {renderFace(cube.faces['U'], 'pos-U', 'U')}
        {renderFace(cube.faces['L'], 'pos-L', 'L')}
        {renderFace(cube.getBlendedFront(), 'pos-F', 'F')} 
        {renderFace(cube.faces['R'], 'pos-R', 'R')}
        {renderFace(cube.faces['D'], 'pos-D', 'D')}
      </div>
      
      <p style={{ color: '#a1a1aa', fontSize: '14px', marginTop: '20px', textAlign: 'center' }}>
        <em>* Press, hold, and drag directly on the cubes to twist rows or columns.</em>
      </p>

      {showHelp && (
        <div className="modal-overlay" onClick={() => setShowHelp(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Game Concept & Logic</h2>
            <p>
              This Rubik's cube game is specially designed for beginners, allowing you to see all faces of the cube simultaneously on a flat surface.
            </p>
            <p>
              However, due to 2D spatial limitations, the front face and the back face overlap in the center view. This causes their original colors to blend together seamlessly using an RGB average formula.
            </p>
            <button className="close-btn" onClick={() => setShowHelp(false)}>Got it!</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;