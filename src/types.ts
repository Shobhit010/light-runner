import * as THREE from 'three';

export interface GameState {
  score: number;
  speed: number;
  isGameOver: boolean;
  isPaused: boolean;
  distance: number;
  highScore: number;
}

export const INITIAL_SPEED = 0.5;
export const MAX_SPEED = 2.5;
export const SPEED_INCREMENT = 0.0001;
export const PATH_WIDTH = 4;
export const SEGMENT_LENGTH = 10;
export const VISIBLE_SEGMENTS = 20;

export interface PathSegment {
  mesh: THREE.Mesh;
  type: 'straight' | 'left' | 'right' | 'up' | 'down';
  position: THREE.Vector3;
  rotation: THREE.Euler;
  obstacle?: THREE.Mesh;
}
