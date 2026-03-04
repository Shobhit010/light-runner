import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'motion/react';
import { Play, RotateCcw, Zap, Play as PlayIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { GameState, INITIAL_SPEED, MAX_SPEED, SPEED_INCREMENT, PATH_WIDTH, SEGMENT_LENGTH, VISIBLE_SEGMENTS, PathSegment } from './types';
import { createPathSegment, createObstacle, createEnvironment } from './gameUtils';
import confetti from 'canvas-confetti';

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    speed: INITIAL_SPEED,
    isGameOver: false,
    isPaused: false,
    distance: 0,
    highScore: parseInt(localStorage.getItem('light-runner-highscore') || '0'),
  });
  const [gameStarted, setGameStarted] = useState(false);

  // Game Engine Refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const playerRef = useRef<THREE.Group | null>(null);
  const segmentsRef = useRef<PathSegment[]>([]);
  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const keysRef = useRef<{ [key: string]: boolean }>({});
  const mouseXRef = useRef(0);
  
  // Mutable game state for the loop
  const gameDataRef = useRef({
    score: 0,
    speed: INITIAL_SPEED,
    distance: 0,
    isGameOver: false,
    isPaused: false,
    lastSegmentZ: 0
  });

  const addSegment = useCallback((index: number) => {
    if (!sceneRef.current) return;
    
    // Calculate position based on lastSegmentZ
    const pos = new THREE.Vector3(0, 0, gameDataRef.current.lastSegmentZ);
    gameDataRef.current.lastSegmentZ -= SEGMENT_LENGTH;
    
    const rot = new THREE.Euler(0, 0, 0);
    const mesh = createPathSegment(pos, rot);
    sceneRef.current.add(mesh);

    let obstacle;
    if (index > 5 && Math.random() > 0.7) {
      const obsPos = pos.clone();
      obsPos.x = (Math.random() - 0.5) * (PATH_WIDTH - 1);
      obstacle = createObstacle(obsPos);
      sceneRef.current.add(obstacle);
    }

    segmentsRef.current.push({
      mesh,
      type: 'straight',
      position: pos.clone(),
      rotation: rot.clone(),
      obstacle
    });
  }, []);

  const initGame = useCallback(() => {
    if (!canvasRef.current) return;

    // Reset game data
    gameDataRef.current = {
      score: 0,
      speed: INITIAL_SPEED,
      distance: 0,
      isGameOver: false,
      isPaused: false,
      lastSegmentZ: 0
    };

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050505);
    sceneRef.current = scene;

    // Camera setup
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 3, 10);
    cameraRef.current = camera;

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({ 
      canvas: canvasRef.current,
      antialias: true 
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    rendererRef.current = renderer;

    // Player setup
    const playerGroup = new THREE.Group();
    const playerGeo = new THREE.BoxGeometry(0.8, 0.4, 1.2);
    const playerMat = new THREE.MeshStandardMaterial({ 
      color: 0x00f2ff, 
      emissive: 0x00f2ff, 
      emissiveIntensity: 5 
    });
    const playerMesh = new THREE.Mesh(playerGeo, playerMat);
    playerMesh.position.y = 0.2;
    playerGroup.add(playerMesh);

    // Add trail
    const trailGeo = new THREE.PlaneGeometry(0.6, 5);
    const trailMat = new THREE.MeshBasicMaterial({ 
      color: 0x00f2ff, 
      transparent: true, 
      opacity: 0.5,
      side: THREE.DoubleSide 
    });
    const trail = new THREE.Mesh(trailGeo, trailMat);
    trail.rotation.x = Math.PI / 2;
    trail.position.z = 3;
    trail.position.y = 0.05;
    playerGroup.add(trail);

    scene.add(playerGroup);
    playerRef.current = playerGroup;

    // Environment
    createEnvironment(scene);

    // Initial Path
    segmentsRef.current = [];
    for (let i = 0; i < VISIBLE_SEGMENTS; i++) {
      addSegment(i);
    }

    // Initial render
    renderer.render(scene, camera);

    // Event Listeners
    const handleResize = () => {
      if (!camera || !renderer) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.render(scene, camera);
    };

    const handleKeyDown = (e: KeyboardEvent) => { keysRef.current[e.code] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysRef.current[e.code] = false; };
    const handleMouseMove = (e: MouseEvent) => {
      mouseXRef.current = (e.clientX / window.innerWidth) * 2 - 1;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [addSegment]);

  const endGame = useCallback(() => {
    gameDataRef.current.isGameOver = true;
    setGameState(prev => {
      const newHighScore = Math.max(gameDataRef.current.score, prev.highScore);
      localStorage.setItem('light-runner-highscore', newHighScore.toString());
      if (gameDataRef.current.score > prev.highScore && gameDataRef.current.score > 0) {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#00f2ff', '#ff0055', '#ffffff']
        });
      }
      return { 
        ...prev, 
        isGameOver: true, 
        highScore: newHighScore,
        score: gameDataRef.current.score,
        speed: gameDataRef.current.speed,
        distance: gameDataRef.current.distance
      };
    });
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
  }, []);

  const update = useCallback(() => {
    if (gameDataRef.current.isGameOver || gameDataRef.current.isPaused) return;

    const currentTime = performance.now();
    const deltaTime = (currentTime - lastTimeRef.current) / 1000; // in seconds
    lastTimeRef.current = currentTime;

    // Cap delta time to avoid huge jumps after tab switching
    const delta = Math.min(deltaTime, 0.1);

    const player = playerRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;

    if (!player || !scene || !camera) return;

    // Player Movement (adjusted for delta)
    const moveStep = 15 * delta;
    let targetX = player.position.x;
    if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) targetX -= moveStep;
    if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) targetX += moveStep;
    
    // Mouse steering: direct mapping for better control
    const mouseTargetX = mouseXRef.current * (PATH_WIDTH / 2 - 0.5);
    targetX = THREE.MathUtils.lerp(targetX, mouseTargetX, 10 * delta);
    
    // Clamp player position
    player.position.x = THREE.MathUtils.clamp(targetX, -PATH_WIDTH/2 + 0.5, PATH_WIDTH/2 - 0.5);
    player.rotation.z = - (player.position.x - targetX) * 0.5;

    // Move everything else backwards to simulate forward motion
    // speed is LY/S, so speed * delta is movement this frame
    const moveZ = gameDataRef.current.speed * 60 * delta; // 60 is a multiplier to keep similar feel to previous frame-based speed
    
    // Iterate backwards to safely remove items if needed
    for (let i = segmentsRef.current.length - 1; i >= 0; i--) {
      const seg = segmentsRef.current[i];
      seg.mesh.position.z += moveZ;
      if (seg.obstacle) seg.obstacle.position.z += moveZ;

      // Collision detection
      if (seg.obstacle && Math.abs(seg.obstacle.position.z - player.position.z) < 1) {
        const dist = Math.abs(seg.obstacle.position.x - player.position.x);
        if (dist < 0.8) {
          endGame();
          return;
        }
      }

      // Recycle segments
      if (seg.mesh.position.z > 20) {
        scene.remove(seg.mesh);
        if (seg.obstacle) scene.remove(seg.obstacle);
        segmentsRef.current.splice(i, 1);
        addSegment(VISIBLE_SEGMENTS);
        
        gameDataRef.current.score += 1;
        gameDataRef.current.speed = Math.min(gameDataRef.current.speed + SPEED_INCREMENT, MAX_SPEED);
        gameDataRef.current.distance += SEGMENT_LENGTH;
      }
    }

    // Update React state every frame for smooth HUD
    setGameState(prev => ({
      ...prev,
      score: gameDataRef.current.score,
      speed: gameDataRef.current.speed,
      distance: gameDataRef.current.distance
    }));

    // Camera follow
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, player.position.x * 0.5, 0.05);
    camera.lookAt(0, 0, player.position.z - 10);

    rendererRef.current?.render(scene, camera);
    requestRef.current = requestAnimationFrame(update);
  }, [addSegment, endGame]);

  const startGame = () => {
    setGameStarted(true);
    gameDataRef.current.isGameOver = false;
    gameDataRef.current.score = 0;
    gameDataRef.current.speed = INITIAL_SPEED;
    gameDataRef.current.distance = 0;
    
    setGameState(prev => ({ ...prev, isGameOver: false, score: 0, speed: INITIAL_SPEED, distance: 0 }));
    lastTimeRef.current = performance.now();
    requestRef.current = requestAnimationFrame(update);
  };

  const resetGame = () => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    if (sceneRef.current) {
      while(sceneRef.current.children.length > 0){ 
        sceneRef.current.remove(sceneRef.current.children[0]); 
      }
    }
    segmentsRef.current = [];
    initGame();
    startGame();
  };

  useEffect(() => {
    const cleanup = initGame();
    return () => {
      if (cleanup) cleanup();
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [initGame]);

  // Start loop if game started
  useEffect(() => {
    if (gameStarted && !gameState.isGameOver && !gameState.isPaused) {
      requestRef.current = requestAnimationFrame(update);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameStarted, gameState.isGameOver, gameState.isPaused, update]);

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden font-sans text-white">
      {/* Game Canvas */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 w-full h-full z-0"
      />

      {/* Overlay UI */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-8">
        {/* Header */}
        <div className="flex justify-between items-start">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-col gap-1"
          >
            <h1 className="text-4xl font-black tracking-tighter italic uppercase text-transparent bg-clip-text bg-gradient-to-r from-[#00f2ff] to-[#ff0055]">
              Light Runner
            </h1>
            <div className="flex items-center gap-2 text-xs font-mono opacity-50 uppercase tracking-widest">
              <Zap size={12} className="text-[#00f2ff]" />
              System Active // Flow State
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-col items-end gap-2"
          >
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-4 min-w-[160px]">
              <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">High Score</div>
              <div className="text-2xl font-mono font-bold text-[#ff0055]">{gameState.highScore.toLocaleString()}</div>
            </div>
          </motion.div>
        </div>

        {/* HUD - Score & Speed */}
        <div className="flex justify-center items-end gap-12 pb-12">
          <div className="flex flex-col items-center">
            <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Velocity</div>
            <div className="text-4xl font-mono font-bold tabular-nums">
              {(gameState.speed * 100).toFixed(0)}<span className="text-sm opacity-30 ml-1">LY/S</span>
            </div>
            <div className="w-32 h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
              <motion.div 
                className="h-full bg-[#00f2ff]"
                style={{ width: `${(gameState.speed / MAX_SPEED) * 100}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Data Stream</div>
            <div className="text-6xl font-mono font-black tabular-nums text-[#00f2ff]">
              {gameState.score.toLocaleString()}
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Distance</div>
            <div className="text-4xl font-mono font-bold tabular-nums">
              {(gameState.distance / 1000).toFixed(1)}<span className="text-sm opacity-30 ml-1">KM</span>
            </div>
            <div className="w-32 h-1 bg-white/10 rounded-full mt-2" />
          </div>
        </div>
      </div>

      {/* Screens */}
      <AnimatePresence>
        {!gameStarted && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xl"
          >
            <div className="max-w-md w-full p-12 text-center">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2 }}
              >
                <h2 className="text-7xl font-black tracking-tighter italic uppercase mb-4 leading-none">
                  Ready to <br /> <span className="text-[#00f2ff]">Glide?</span>
                </h2>
                <p className="text-white/60 mb-12 text-lg leading-relaxed">
                  Navigate the luminous tracks of the digital void. Stay on the light, avoid the energy barriers.
                </p>
                
                <div className="grid grid-cols-2 gap-4 mb-12">
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col items-center gap-3">
                    <div className="flex gap-2">
                      <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center border border-white/20">
                        <ChevronLeft size={20} />
                      </div>
                      <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center border border-white/20">
                        <ChevronRight size={20} />
                      </div>
                    </div>
                    <span className="text-[10px] uppercase tracking-widest opacity-50">Steer</span>
                  </div>
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col items-center gap-3">
                    <div className="w-20 h-10 rounded-lg bg-white/10 flex items-center justify-center border border-white/20">
                      <span className="text-xs font-mono">MOUSE</span>
                    </div>
                    <span className="text-[10px] uppercase tracking-widest opacity-50">Precision</span>
                  </div>
                </div>

                <button 
                  onClick={startGame}
                  className="group relative w-full pointer-events-auto"
                >
                  <div className="absolute inset-0 bg-[#00f2ff] blur-2xl opacity-20 group-hover:opacity-40 transition-opacity" />
                  <div className="relative bg-[#00f2ff] text-black font-black uppercase tracking-widest py-6 rounded-2xl flex items-center justify-center gap-3 transition-transform active:scale-95">
                    <PlayIcon fill="black" size={24} />
                    Initiate Sequence
                  </div>
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}

        {gameState.isGameOver && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-[#ff0055]/20 backdrop-blur-2xl"
          >
            <div className="max-w-md w-full p-12 text-center bg-black/60 border border-white/10 rounded-[40px] shadow-2xl">
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
              >
                <div className="w-20 h-20 bg-[#ff0055] rounded-full flex items-center justify-center mx-auto mb-8 shadow-[0_0_40px_rgba(255,0,85,0.5)]">
                  <Zap size={40} fill="white" />
                </div>
                <h2 className="text-5xl font-black tracking-tighter italic uppercase mb-2">
                  System <span className="text-[#ff0055]">Crash</span>
                </h2>
                <p className="text-white/40 uppercase tracking-widest text-[10px] mb-12">Connection Terminated // Obstacle Impact</p>
                
                <div className="grid grid-cols-2 gap-4 mb-12">
                  <div className="bg-white/5 rounded-2xl p-6">
                    <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Final Score</div>
                    <div className="text-3xl font-mono font-bold">{gameState.score}</div>
                  </div>
                  <div className="bg-white/5 rounded-2xl p-6">
                    <div className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Best Run</div>
                    <div className="text-3xl font-mono font-bold text-[#ff0055]">{gameState.highScore}</div>
                  </div>
                </div>

                <button 
                  onClick={resetGame}
                  className="group relative w-full pointer-events-auto"
                >
                  <div className="absolute inset-0 bg-white blur-2xl opacity-10 group-hover:opacity-20 transition-opacity" />
                  <div className="relative bg-white text-black font-black uppercase tracking-widest py-6 rounded-2xl flex items-center justify-center gap-3 transition-transform active:scale-95">
                    <RotateCcw size={24} />
                    Reboot System
                  </div>
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Decorative Elements */}
      <div className="absolute inset-0 pointer-events-none border-[1px] border-white/5 m-4 rounded-[40px] z-20" />
      <div className="absolute top-1/2 left-8 -translate-y-1/2 flex flex-col gap-8 opacity-20 z-20">
        <div className="w-px h-32 bg-gradient-to-b from-transparent via-white to-transparent" />
        <div className="[writing-mode:vertical-rl] text-[10px] uppercase tracking-[0.5em] font-mono">
          Protocol: LR-99 // Neural Link Active
        </div>
        <div className="w-px h-32 bg-gradient-to-b from-transparent via-white to-transparent" />
      </div>
    </div>
  );
}
