import * as THREE from 'three';
import { PATH_WIDTH, SEGMENT_LENGTH } from './types';

export const createPathSegment = (pos: THREE.Vector3, rot: THREE.Euler, color: string = '#00f2ff') => {
  const geometry = new THREE.PlaneGeometry(PATH_WIDTH, SEGMENT_LENGTH);
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    emissive: new THREE.Color(color),
    emissiveIntensity: 4,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
  });
  
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(pos);
  mesh.rotation.copy(rot);
  mesh.rotateX(-Math.PI / 2);
  
  // Add glowing edges
  const edges = new THREE.EdgesGeometry(geometry);
  const lineMaterial = new THREE.LineBasicMaterial({ 
    color: 0xffffff,
    transparent: true,
    opacity: 0.8
  });
  const line = new THREE.LineSegments(edges, lineMaterial);
  mesh.add(line);

  // Add a subtle grid pattern to the path
  const gridGeom = new THREE.PlaneGeometry(PATH_WIDTH, SEGMENT_LENGTH, 4, 10);
  const gridMat = new THREE.MeshBasicMaterial({ color: 0x00f2ff, wireframe: true, transparent: true, opacity: 0.1 });
  const grid = new THREE.Mesh(gridGeom, gridMat);
  grid.position.y = 0.01;
  mesh.add(grid);

  return mesh;
};

export const createObstacle = (pos: THREE.Vector3) => {
  const type = Math.random();
  let geometry;
  if (type < 0.4) {
    geometry = new THREE.BoxGeometry(1.2, 3, 0.5);
  } else if (type < 0.7) {
    geometry = new THREE.TorusGeometry(0.8, 0.2, 16, 32);
  } else {
    geometry = new THREE.IcosahedronGeometry(0.8);
  }
  
  const material = new THREE.MeshStandardMaterial({
    color: 0xff0055,
    emissive: 0xff0055,
    emissiveIntensity: 8,
    metalness: 1,
    roughness: 0,
  });
  
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(pos);
  mesh.position.y += 1.5; 
  
  // Add a light to the obstacle for extra glow
  const light = new THREE.PointLight(0xff0055, 10, 5);
  mesh.add(light);
  
  return mesh;
};

export const createEnvironment = (scene: THREE.Scene) => {
  // Starfield / Grid
  const gridHelper = new THREE.GridHelper(1000, 100, 0x444444, 0x222222);
  gridHelper.position.y = -10;
  scene.add(gridHelper);
  
  // Ambient Light
  const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
  scene.add(ambientLight);
  
  // Directional Light
  const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
  directionalLight.position.set(10, 20, 10);
  scene.add(directionalLight);
};
