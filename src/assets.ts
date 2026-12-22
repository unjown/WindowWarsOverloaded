import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const library = new Map<string, T.Group>();
export const crates = ['cargo_A', 'cargo_B', 'cargo_B_packed'];
export async function load(){
    const loader = new GLTFLoader();
    const names = ['blaster-repeater', 'blaster', 'enemy-flying', ...crates, 'cargo_A_stacked', 'containers_A', 'drill_structure', 'cargodepot_A', 'structure_tall', 'lights'];
    await Promise.all(names.map(async (name, index) => {
        const { scene } = await loader.loadAsync('./' + name + (index < 3 ? '.glb' : '.gltf'));
        const bounds = new T.Box3().setFromObject(scene);
        scene.position.sub(bounds.getCenter(new T.Vector3()));
        const pivot = new T.Group();
        scene.traverse(child => child.castShadow = true);
        pivot.add(scene);
        pivot.userData.size = bounds.getSize(new T.Vector3()).toArray();
        library.set(name, pivot);
    }));
}

export function model(name: string, width: number, height?: number, depth?: number){
    const object = library.get(name)!.clone();
    const [w, h, d] = object.userData.size;
    object.scale.set(width / w, height ? height / h : width / w, depth ? depth / d : width / w);
    return object;
}

let audio: AudioContext;
const clips = new Map<string, AudioBuffer>();
export function enableAudio(){
    if(audio) return audio.resume();
    audio = new AudioContext();
    for(const name of ['blaster_repeater', 'blaster', 'enemy_attack', 'enemy_destroy', 'enemy_hurt', 'jump_a', 'land', 'weapon_change']){
        fetch('./' + name + '.ogg').then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b)).then(b => clips.set(name, b)).catch(() => {});
    }
}

export function sound(name: string, volume = 0.35, pitch = 1){
    const clip = clips.get(name);
    if(!clip) return;
    const source = audio.createBufferSource(), gain = audio.createGain();
    source.buffer = clip;
    source.playbackRate.value = pitch;
    gain.gain.value = volume;
    source.connect(gain).connect(audio.destination);
    source.start();
}

export function beep(freq: number, length = 0.08, volume = 0.05){
    if(!audio) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + length);
}
