import * as THREE from 'three';
import { CARGO, QUOTA, DEADLINE, MAX_ENEMIES, MAX_STACK } from './config';
import { box, bug, buildArena, cargoModel, colliders, courier } from './world';

type Item = { kind: number, mesh: THREE.Group, v: THREE.Vector3, loose: boolean, lock: number, thrown: boolean, damaged: boolean };
type Enemy = { mesh: THREE.Group, ranged: boolean, hp: number, timer: number, wind: number, lunge: number, dir: THREE.Vector3, hit: number };
type Shot = { mesh: THREE.Mesh, v: THREE.Vector3, life: number, hostile: boolean };

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100), live = new THREE.Group();
scene.background = new THREE.Color(0x253547);
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-8, 18, 8); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 });
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x527FA5, 1.3), live);
buildArena(scene);
const player = courier();
scene.add(player.g);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const $ = (id: string) => document.getElementById(id)!;
let audio: AudioContext | undefined;
function beep(freq: number, length = 0.08, volume = 0.05){
    if(!audio) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = 'triangle'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + length);
}

let items: Item[] = [], stack: Item[] = [], enemies: Enemy[] = [], shots: Shot[] = [];
let state: 'title' | 'play' | 'pause' | 'over' = 'title';
let time = 0, hp = 100, done = 0, score = 0, cool = 0, dash = 0, dashCool = 0, invuln = 0, spawn = 0, restock = 0, danger = 0, shake = 0, firing = false;
const velocity = new THREE.Vector3(), aim = new THREE.Vector3(), lean = new THREE.Vector3(), leanV = new THREE.Vector3(), temp = new THREE.Vector3(), move = new THREE.Vector3();
const keys = new Set<string>(), mouse = new THREE.Vector2(), ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9);
const weight = () => stack.reduce((sum, i) => sum + CARGO[i.kind].weight, 0);

function addItem(kind: number, x: number, z: number){
    const mesh = cargoModel(live, CARGO[kind].size, CARGO[kind].color);
    mesh.position.set(x, CARGO[kind].size[1] / 2, z);
    items.push({ kind, mesh, v: new THREE.Vector3(), loose: false, lock: 0, thrown: false, damaged: false });
}
function stockShelves(){
    [[-13, 7], [-11, 8], [-9, 6], [-2, 8], [0, 7]].forEach(p => addItem(0, p[0], p[1]));
    [[-12, -6], [2, -5], [9, 8]].forEach(p => addItem(1, p[0], p[1]));
    [[13, 7], [-13, 0]].forEach(p => addItem(2, p[0], p[1]));
}
function reset(){
    live.clear(); items = []; stack = []; enemies = []; shots = [];
    time = DEADLINE; hp = 100; done = score = cool = dash = dashCool = invuln = restock = danger = shake = 0; spawn = 6;
    velocity.set(0, 0, 0); lean.set(0, 0, 0); leanV.set(0, 0, 0); keys.clear(); firing = false;
    player.g.position.set(4, 0, -4);
    stockShelves();
}
function finish(won: boolean){
    state = 'over';
    $('msg').textContent = `${won ? 'Shipped. You met the deadline.' : hp <= 0 ? 'Process terminated.' : 'Deadline missed.'}\nDelivered ${done}/${QUOTA}. Score ${score}.`;
    $('go').textContent = 'Play again'; $('menu').hidden = false;
}
function collide(p: THREE.Vector3, r: number){
    let touched = false;
    for(const c of colliders){
        const dx = p.x - c.x, dz = p.z - c.z, ox = c.w / 2 + r - Math.abs(dx), oz = c.d / 2 + r - Math.abs(dz);
        if(ox > 0 && oz > 0){
            if(ox < oz) p.x += Math.sign(dx) * ox; else p.z += Math.sign(dz) * oz;
            touched = true;
        }
    }
    return touched;
}
function release(item: Item, vx: number, vy: number, vz: number){
    item.loose = true; item.lock = 1.5; item.v.set(vx, vy, vz);
    items.push(item);
}
function pickUp(item: Item){
    if(stack.length >= MAX_STACK) return;
    items.splice(items.indexOf(item), 1); stack.push(item);
    item.loose = item.thrown = false; leanV.x += 0.6; beep(440 + stack.length * 60);
}
function hurt(amount: number, from: THREE.Vector3){
    if(invuln > 0) return;
    hp -= amount; invuln = 0.6; shake = 0.25; beep(110, 0.25, 0.12);
    temp.copy(player.g.position).sub(from).setY(0).normalize();
    leanV.addScaledVector(temp, 2.5);
}
function interact(){
    const p = player.g.position;
    if(Math.hypot(p.x - 12, p.z + 7) < 3){
        if(!stack.length){ if(done >= QUOTA) finish(true); return; }
        const value = stack.reduce((sum, i) => sum + CARGO[i.kind].value * (i.damaged ? 0.5 : 1), 0);
        done += value; score += Math.round(value * 100 * (1 + 0.1 * (stack.length - 1)));
        stack.forEach(i => live.remove(i.mesh)); stack = [];
        [523, 659, 784].forEach((f, n) => setTimeout(() => beep(f, 0.3, 0.08), n * 90));
        return;
    }
    const near = items.find(i => i.mesh.position.distanceTo(p) < 1.8);
    if(near) pickUp(near);
}
function update(dt: number){
    const p = player.g.position, load = weight();
    time -= dt; cool -= dt; dash -= dt; dashCool -= dt; invuln -= dt; shake = Math.max(0, shake - dt);
    move.set(+keys.has('KeyD') - +keys.has('KeyA'), 0, +keys.has('KeyS') - +keys.has('KeyW')).normalize();
    temp.copy(velocity);
    if(dash <= 0) velocity.lerp(move.multiplyScalar(7.5 / (1 + load * 0.045)), 1 - Math.exp(-dt * 14 / (1 + load * 0.07)));
    temp.sub(velocity);
    leanV.addScaledVector(temp, 0.12 + stack.length * 0.025);
    leanV.addScaledVector(lean, -30 * dt).multiplyScalar(Math.exp(-3 * dt));
    lean.addScaledVector(leanV, dt).clampLength(0, 0.8);
    p.addScaledVector(velocity, dt); collide(p, 0.55);

    ray.setFromCamera(mouse, camera); ray.ray.intersectPlane(ground, aim);
    const heading = Math.atan2(aim.x - p.x, aim.z - p.z), fx = Math.sin(heading), fz = Math.cos(heading);
    player.g.rotation.y = heading;
    if(firing && cool <= 0){
        cool = 0.18;
        const mesh = box(live, 0.18, 0.18, 0.6, 0xFFE3A0, p.x + fx - fz * 0.55, 0.9, p.z + fz + fx * 0.55);
        mesh.rotation.y = heading;
        shots.push({ mesh, v: new THREE.Vector3(fx * 24, 0, fz * 24), life: 0.8, hostile: false });
        beep(220, 0.05);
    }
    player.gun.position.z = cool > 0.1 ? 0.28 : 0.4; player.flash.visible = cool > 0.13;

    let height = 1.35;
    stack.forEach(item => {
        const h = CARGO[item.kind].size[1], lift = height + h / 2 - 1;
        item.mesh.position.set(p.x - fx * 0.75 + lean.x * lift * 0.4, height + h / 2, p.z - fz * 0.75 + lean.z * lift * 0.4);
        item.mesh.rotation.set(lean.z * 0.3, heading, -lean.x * 0.3);
        height += h + 0.03;
    });
    const strain = lean.length() * (height - 1.35);
    danger = strain > 1.1 ? danger + dt : Math.max(0, danger - dt * 2);
    const top = stack[stack.length - 1];
    if(top && danger > 0){
        top.mesh.rotation.z += Math.sin(time * 40) * 0.15;
        if(danger > 0.8){ stack.pop(); release(top, lean.x * 8, 3, lean.z * 8); danger = 0; beep(150, 0.3, 0.1); }
    }

    for(const item of [...items]){
        item.lock -= dt;
        const m = item.mesh.position, rest = CARGO[item.kind].size[1] / 2;
        if(item.loose){
            item.v.y -= 20 * dt; m.addScaledVector(item.v, dt);
            if(collide(m, 0.4)) item.v.multiplyScalar(0.5);
            const target = item.thrown && enemies.find(e => Math.hypot(e.mesh.position.x - m.x, e.mesh.position.z - m.z) < 1.2);
            if(target){ target.hp -= CARGO[item.kind].weight * 2; target.hit = 0.2; item.thrown = false; item.v.multiplyScalar(0.2); beep(90, 0.3, 0.15); }
            if(m.y <= rest){ m.y = rest; item.loose = item.thrown = false; }
        }else if(CARGO[item.kind].auto && item.lock <= 0 && m.distanceTo(p) < 1.4) pickUp(item);
    }

    spawn -= dt;
    if(spawn <= 0 && enemies.length < MAX_ENEMIES){
        spawn = 1.8 + time / 50;
        const ranged = Math.random() < 0.35, mesh = bug(ranged);
        mesh.position.set(p.x > 0 ? -14 : 14, 0, Math.random() * 16 - 8);
        live.add(mesh);
        enemies.push({ mesh, ranged, hp: ranged ? 3 : 4, timer: 1.5, wind: 0, lunge: 0, dir: new THREE.Vector3(), hit: 0 });
    }
    for(const e of [...enemies]){
        const m = e.mesh.position, gap = m.distanceTo(p);
        e.timer -= dt; e.hit -= dt;
        e.mesh.scale.setScalar(e.hit > 0 ? 1.2 : 1);
        if(e.wind > 0){
            e.wind -= dt;
            e.mesh.position.y = Math.abs(Math.sin(e.wind * 25)) * 0.3;
            e.mesh.scale.y = 1.35;
            if(e.wind <= 0){
                m.y = 0;
                if(e.ranged){
                    const mesh = box(live, 0.4, 0.4, 0.4, 0xCD5157, m.x, 0.9, m.z);
                    shots.push({ mesh, v: e.dir.clone().multiplyScalar(9), life: 3, hostile: true });
                }else e.lunge = 0.35;
            }
        }else if(e.lunge > 0){
            e.lunge -= dt; m.addScaledVector(e.dir, 13 * dt);
        }else{
            e.dir.copy(p).sub(m).setY(0).normalize();
            e.mesh.rotation.y = Math.atan2(e.dir.x, e.dir.z);
            const step = e.ranged ? (gap > 10 ? 2.5 : gap < 6 ? -2 : 0) : 3.2;
            m.addScaledVector(e.dir, step * dt);
            if(e.timer <= 0 && gap < (e.ranged ? 13 : 3.5)){ e.wind = e.ranged ? 0.8 : 0.5; e.timer = e.ranged ? 3 : 2; beep(e.ranged ? 700 : 300, 0.15, 0.03); }
        }
        collide(m, 0.5);
        if(gap < 1.1 && e.lunge > 0) hurt(14, m);
        if(e.hp <= 0){ live.remove(e.mesh); enemies.splice(enemies.indexOf(e), 1); score += 50; beep(180, 0.15); }
    }
    for(const s of [...shots]){
        s.life -= dt; s.mesh.position.addScaledVector(s.v, dt);
        const m = s.mesh.position;
        if(collide(temp.copy(m), 0.1)) s.life = 0;
        else if(s.hostile){
            if(Math.hypot(m.x - p.x, m.z - p.z) < 0.7){ hurt(10, temp.copy(m).sub(s.v)); s.life = 0; }
        }else{
            const e = enemies.find(e => Math.hypot(m.x - e.mesh.position.x, m.z - e.mesh.position.z) < 0.8);
            if(e){ e.hp--; e.hit = 0.1; e.mesh.position.addScaledVector(s.v, 0.01); s.life = 0; beep(520, 0.04); }
        }
        if(s.life <= 0){ live.remove(s.mesh); shots.splice(shots.indexOf(s), 1); }
    }
    restock += dt;
    if(restock > 30){ restock = 0; if(items.length < 8) stockShelves(); }

    $('hud').textContent = `Health ${Math.max(0, Math.ceil(hp))}\nDeadline ${Math.ceil(time)}s\nProject ${done}/${QUOTA}\nCargo ${stack.length}/${MAX_STACK}, ${load} kg${danger ? '  (slipping!)' : ''}\nScore ${score}`;
    $('tip').textContent = done >= QUOTA ? 'Quota met. Keep hauling for score, or press E empty-handed at the green dock to finish.'
        : !stack.length && !done ? 'Walk over files. Press E next to larger cargo.'
        : !done ? 'Take it to the green dock and press E. F throws, Q drops everything.'
        : 'Taller stacks score more, sway more and slow you down. Space dashes.';
    if(hp <= 0) finish(false); else if(time <= 0) finish(done >= QUOTA);
}

addEventListener('keydown', e => {
    if(e.code === 'Space') e.preventDefault();
    if(e.code === 'Escape' && !e.repeat && (state === 'play' || state === 'pause')){
        state = state === 'play' ? 'pause' : 'play';
        keys.clear(); firing = false;
        $('menu').hidden = state === 'play'; $('msg').textContent = 'Paused'; $('go').textContent = 'Resume';
    }
    if(state !== 'play') return;
    keys.add(e.code);
    if(e.repeat) return;
    const fx = Math.sin(player.g.rotation.y), fz = Math.cos(player.g.rotation.y);
    if(e.code === 'KeyE') interact();
    if(e.code === 'KeyF' && stack.length){
        const item = stack.pop()!;
        item.thrown = item.damaged = true;
        release(item, fx * 15, 4, fz * 15);
    }
    if(e.code === 'KeyQ'){
        stack.forEach((item, n) => release(item, -fx * 3 + (n % 3 - 1) * 2, 2, -fz * 3));
        stack = [];
    }
    if(e.code === 'Space' && dashCool <= 0){
        move.set(+keys.has('KeyD') - +keys.has('KeyA'), 0, +keys.has('KeyS') - +keys.has('KeyW'));
        if(!move.lengthSq()) move.set(fx, 0, fz);
        velocity.copy(move.normalize()).multiplyScalar(18);
        dash = invuln = 0.18; dashCool = 0.8 + weight() * 0.05; leanV.addScaledVector(move, -1.5); beep(330, 0.12);
    }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); firing = false; });
addEventListener('pointermove', e => mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2));
renderer.domElement.addEventListener('pointerdown', e => { if(e.button === 0) firing = true; });
addEventListener('pointerup', () => firing = false);
$('go').onclick = () => {
    audio ??= new AudioContext();
    if(state !== 'pause') reset();
    state = 'play'; $('menu').hidden = true; ($('go') as HTMLButtonElement).blur();
};

reset();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.033);
    if(state === 'play') update(dt);
    const p = player.g.position;
    camera.position.set(p.x + (Math.random() - 0.5) * shake, 21, p.z + 17);
    camera.lookAt(p.x, 1, p.z);
    renderer.render(scene, camera);
});
