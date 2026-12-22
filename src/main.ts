import * as T from 'three';
import { enableAudio, load, sound } from './assets';
import { Cargo } from './cargo';
import { Combat } from './combat';
import { Run } from './run';
import { createGates } from './gates';
import { $, hud, showChoices } from './hud';
import { Controller, keys } from './motion';
import { View } from './view';
import { buildArena } from './world';

const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const canvas = renderer.domElement;
document.body.prepend(canvas);
const scene = new T.Scene(), live = new T.Group();
const camera = new T.PerspectiveCamera(76, 1, 0.04, 85);
const go = $('go') as HTMLButtonElement;
const sensitivity = $('sensitivity') as HTMLInputElement;
let view: View, player: Controller, cargo: Cargo, combat: Combat;
let state: 'title' | 'play' | 'pause' | 'over' | 'upgrade' = 'title';
let run: Run, gates: ReturnType<typeof createGates>;
let firing = false, pendingReset = true;

function resize(){
    renderer.setSize(innerWidth, innerHeight);
    for(const lens of [camera, view.camera]){
        lens.aspect = innerWidth / innerHeight;
        lens.updateProjectionMatrix();
    }
}

function reset(){
    live.clear();
    run = new Run(live);
    ({ player, cargo, combat } = run);
    gates(-1, 0);
    $('extra').hidden = true;
}

function menu(result?: string){
    firing = false;
    keys.clear();
    state = result ? 'over' : 'pause';
    $('menu').hidden = false;
    $('hud').hidden = true;
    $('restart').hidden = !!result;
    const submitted = run.mission.submitted;
    let best = 0;
    try{
        best = Number(localStorage.getItem('windowWarsBest')) || 0;
        if(result && combat.score > best){
            best = combat.score;
            localStorage.setItem('windowWarsBest', String(best));
        }
    }catch{}
    $('extra').hidden = !result || !submitted || run.mission.overtime;
    $('msg').textContent = (result || 'Paused') + '  /  ' + combat.score + ' points  /  Best ' + best +
        '\n' + (submitted ? 'Project submitted' : run.mission.current.name) + '  /  ' +
        ([...run.build.chosen].map(u => u.name).join(' + ') || 'Standard loadout') + '\nRun ' + run.seed.toString(16).toUpperCase();
    go.textContent = result ? 'Play again' : 'Resume';
    if(document.pointerLockElement) document.exitPointerLock();
}

function request(resetRun: boolean){
    enableAudio();
    pendingReset = resetRun;
    canvas.requestPointerLock()?.catch(lockError);
}

function lockError(){
    $('msg').textContent = 'Mouse capture failed. Click again after a moment, or open the game in its own tab.';
}

document.addEventListener('pointerlockerror', lockError);
document.addEventListener('pointerlockchange', () => {
    if(document.pointerLockElement === canvas){
        if(pendingReset) reset();
        state = 'play';
        $('menu').hidden = true;
        $('hud').hidden = false;
        go.blur();
    }else if(state === 'play') menu();
});
$('extra').onclick = () => {
    run.overtime();
    state = 'pause';
    $('extra').hidden = true;
    request(false);
};
go.onclick = () => request(state !== 'pause');
$('restart').onclick = () => request(true);
for(const input of document.querySelectorAll('input')){
    input.oninput = () => {
        input.nextElementSibling!.textContent = input.value;
        if(input.id === 'fov'){
            camera.fov = input.valueAsNumber;
            camera.updateProjectionMatrix();
        }
    };
}
addEventListener('blur', () => {
    if(state === 'play') menu();
});
addEventListener('mousemove', e => {
    if(state === 'play') player.look(e.movementX, e.movementY, sensitivity.valueAsNumber / 10000);
});
addEventListener('mousedown', e => {
    if(state === 'play' && !e.button){
        firing = true;
        syncCamera();
        combat.fire(camera);
    }
});
addEventListener('mouseup', () => firing = false);
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('keydown', e => {
    if(state !== 'play') return;
    if(['Tab', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if(e.repeat) return;
    if(e.code === 'KeyF') syncCamera();
    switch(e.code){
        case 'Escape': return menu();
        case 'Space': player.jumpBuffer = 0.13; break;
        case 'Digit1': combat.selected = 0; break;
        case 'Digit2': combat.selected = 1; break;
        case 'KeyR': combat.refill(); break;
        case 'KeyE': run.interact(); break;
        case 'KeyQ': {
            if(cargo.stack.length) combat.pulse();
            cargo.unload();
            break;
        }
        case 'KeyF': {
            const velocity = camera.getWorldDirection(new T.Vector3()).multiplyScalar(15);
            velocity.y += 3;
            cargo.release(velocity, true);
            break;
        }
    }
    combat.equip(cargo.mode);

});

function step(dt: number){
    gates(run.stage, dt, run.sealed);
    const falling = player.lift < -3;
    if(player.step(dt, cargo.weight * run.build.effect('light'))) sound('jump_a');
    if(falling && !player.position.y) sound('land', 0.2);
    cargo.step(dt, combat.enemies);
    combat.equip(cargo.mode);
    combat.step(dt, run.time);
    run.step(dt);
    if(run.choices.length){
        state = 'upgrade';
        firing = false;
        keys.clear();
        $('hud').hidden = true;
        document.exitPointerLock();
        showChoices(run, () => {
            state = 'pause';
            if(run.mission.submitted) menu('Mission complete');
            else{
                menu();
                request(false);
            }
        });
    }else if(combat.hp <= 0 || run.time <= 0){
        menu(run.mission.submitted ? 'Overtime complete' : combat.hp <= 0 ? 'Process terminated' : 'Deadline missed');
    }
}

function syncCamera(){
    camera.position.copy(player.position);
    camera.position.y += player.eye;
    camera.rotation.set(player.pitch + combat.kick * 0.012, player.yaw, 0, 'YXZ');
}

const tick = 1 / 90;
let last = performance.now(), accumulator = 0;
function frame(now: number){
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while(accumulator >= tick){
        if(state === 'play') step(tick);
        accumulator -= tick;
    }
    syncCamera();
    if(state === 'title'){
        camera.position.set(-3.6, 2.25, 7.8);
        camera.lookAt(2, 1.5, -3);
    }
    renderer.clear();
    renderer.render(scene, camera);
    if(state === 'play'){
        if(firing) combat.fire(camera);
        view.draw(renderer, player, combat, cargo.mode, run.build.effect('balance'));
        hud(run);
    }
}

load().then(() => {
    scene.add(live);
    buildArena(scene);
    gates = createGates();
    view = new View();
    reset();
    resize();
    addEventListener('resize', resize);
    go.disabled = false;
    go.textContent = 'Enter dispatch  →';
    renderer.setAnimationLoop(frame);
}).catch(error => {
    $('msg').textContent = 'Facility failed to load. Refresh to retry.';
    console.error(error);
});
