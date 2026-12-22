import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const geometries = new Map<string, THREE.BufferGeometry>(), materials = new Map<number, THREE.MeshStandardMaterial>();
export const colliders: { x: number, z: number, w: number, d: number }[] = [];
export function material(color: number){
    if(!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.1 }));
    return materials.get(color)!;
}
export function box(parent: THREE.Object3D, w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0){
    const key = `${w},${h},${d}`;
    if(!geometries.has(key)) geometries.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.2));
    const mesh = new THREE.Mesh(geometries.get(key), material(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}
export function cargoModel(parent: THREE.Object3D, size: number[], color: number){
    const [w, h, d] = size, group = new THREE.Group();
    box(group, w, h, d, color);
    box(group, w * 0.18, h + 0.04, d + 0.04, 0x253547);
    box(group, w * 0.3, 0.04, d * 0.4, 0xB8C5CF, w * 0.25, h / 2 + 0.02);
    parent.add(group);
    return group;
}
export function courier(){
    const g = new THREE.Group();
    for(const s of [-1, 1]){
        box(g, 0.25, 0.5, 0.35, 0x253547, s * 0.22, 0.25);
        box(g, 0.2, 0.6, 0.25, 0x527FA5, s * 0.52, 0.95);
        box(g, 0.1, 1.5, 0.1, 0xB8C5CF, s * 0.34, 1.2, -0.45);
    }
    box(g, 0.8, 0.75, 0.55, 0x527FA5, 0, 0.9);
    box(g, 0.65, 0.5, 0.6, 0xE9EDF0, 0, 1.55);
    box(g, 0.5, 0.18, 0.08, 0x253547, 0, 1.57, 0.31);
    box(g, 0.9, 0.1, 0.5, 0x253547, 0, 0.55, -0.45);
    const gun = box(g, 0.22, 0.25, 0.8, 0x253547, 0.55, 0.9, 0.4);
    const flash = box(g, 0.3, 0.3, 0.3, 0xFFE3A0, 0.55, 0.9, 0.95);
    return { g, gun, flash };
}
export function bug(ranged: boolean){
    const g = new THREE.Group();
    if(ranged){
        box(g, 1.1, 0.8, 0.25, 0xCD5157, 0, 1.2);
        box(g, 1.1, 0.2, 0.28, 0x253547, 0, 1.55);
        box(g, 0.15, 0.35, 0.05, 0xE9EDF0, 0, 1.2, 0.15);
        box(g, 0.2, 0.8, 0.2, 0x253547, 0, 0.4);
    }else{
        box(g, 0.8, 0.45, 1, 0xCD5157, 0, 0.55);
        box(g, 0.55, 0.35, 0.3, 0x253547, 0, 0.6, 0.6);
        for(const x of [-0.5, 0.5]) for(const z of [-0.35, 0, 0.35]) box(g, 0.3, 0.45, 0.1, 0x253547, x, 0.25, z);
    }
    return g;
}
export function buildArena(scene: THREE.Scene){
    box(scene, 32, 1, 24, 0xB8C5CF, 0, -0.5);
    for(let x = -12; x <= 12; x += 8) for(let z = -8; z <= 8; z += 8) box(scene, 7.8, 0.04, 7.8, 0xC5CFD7, x, 0.01, z);
    const solid = (x: number, z: number, w: number, h: number, d: number, color: number) => {
        box(scene, w, h, d, color, x, h / 2, z);
        colliders.push({ x, z, w, d });
    };
    solid(0, -12, 32, 2.2, 1, 0xE9EDF0); solid(0, 12, 32, 0.5, 1, 0x253547);
    solid(-16, 0, 1, 1.4, 23, 0xE9EDF0); solid(16, 0, 1, 1.4, 23, 0xE9EDF0);
    for(const [x, z] of [[-6, -4], [-6, 4], [5, 3]]){
        solid(x, z, 4, 0.5, 1.4, 0x253547);
        for(const o of [-1.2, 0, 1.2]) cargoModel(scene, [0.9, 0.7, 1], 0xB8C5CF).position.set(x + o, 0.87, z);
    }
    for(const x of [-12, -4, 4]){
        solid(x, -10.6, 1.8, 1, 1, 0x253547);
        box(scene, 1.6, 1.1, 0.15, 0xE9EDF0, x, 1.7, -10.8);
        box(scene, 1.3, 0.8, 0.05, 0x527FA5, x, 1.7, -10.7);
    }
    box(scene, 5, 0.08, 5, 0x399A82, 12, 0.04, -7);
    box(scene, 4, 0.1, 4, 0xE9EDF0, 12, 0.05, -7);
    for(const x of [9.8, 14.2]) box(scene, 0.5, 3, 0.5, 0x399A82, x, 1.5, -9);
    box(scene, 4.9, 0.5, 0.6, 0x399A82, 12, 3, -9);
}
