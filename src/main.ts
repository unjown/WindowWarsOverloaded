import * as T from 'three';
import { enableAudio, load, sound } from './assets';
import { Cargo } from './cargo';
import { Combat } from './combat';
import { Run } from './run';
import { createGates } from './gates';
import { $, hud, showChoices } from './hud';
import { Controller, keys } from './motion';
import { View } from './view';
import { campaign, ending, intro, record } from './campaign';
import { converse, dialogueKey } from './dialogue';
import { facilities } from './facilities';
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
let state: 'title' | 'play' | 'pause' | 'over' | 'upgrade' | 'intro' | 'briefing' | 'conversation' = 'title';
let switchRoom: ReturnType<typeof facilities>, introTime = 0;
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
    switchRoom(0);
    run = new Run(live);
    ({ player, cargo, combat } = run);
    gates(-1, 0);
    if(record(0) && ($('sidearm') as HTMLInputElement).checked){
        combat.selected = 1;
        combat.equip(0);
    }
    $('extra').hidden = true;
}

function menu(result?: string){
    firing = false;
    keys.clear();
    state = result ? 'over' : 'pause';
    $('menu').classList.remove('brief');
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
        '\n' + (submitted ? 'Project submitted' : run.deployed ? run.area.name + ' / ' + run.area.missions[run.missionNumber] : 'Dispatch') + '  /  ' +
        ([...run.build.chosen].map(u => u.name).join(' + ') || 'Standard loadout') + '\nRun ' + run.seed.toString(16).toUpperCase();
    if(result){
        const title = ending(run.grade, run.final && run.buildReady, combat.hp <= 0, run.quests.done.size);
        $('msg').textContent = title + '\nGrade ' + run.grade + ' / ' + run.quests.done.size + ' optional quests\n' +
            $('msg').textContent;
        $('loadout').hidden = !record(run.sector);
    }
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
        if(pendingReset){
            reset();
            state = 'intro';
            introTime = 0;
            $('terminal').hidden = false;
        }else state = 'play';
        pendingReset = false;
        $('menu').hidden = true;
        $('hud').hidden = state !== 'play';
        go.blur();
    }else if(state === 'intro' || state === 'play'){
        $('terminal').hidden = true;
        menu();
    }
});
$('extra').onclick = () => {
    run.overtime();
    state = 'pause';
    $('extra').hidden = true;
    request(false);
};
go.onclick = () => {
    if(state === 'briefing'){
        run.travel();
        switchRoom(run.sector);
        state = 'pause';
    }
    request(state !== 'pause');
};

function conversation(title: string, text: string, done: () => void){
    state = 'conversation';
    firing = false;
    keys.clear();
    player.jumpBuffer = 0;
    $('hud').hidden = $('terminal').hidden = $('menu').hidden = true;
    if(document.pointerLockElement) document.exitPointerLock();
    converse(title, text, done);
}

function skipIntro(){
    conversation('Dispatch / Build Failed', campaign[0].opening, () => {
        menu();
        request(false);
    });
}

function completeSector(){
    conversation(run.area.name + ' complete', run.area.closing, () => {
        if(run.mission.submitted) return menu('Mission complete');
        const next = campaign[run.sector + 1];
        conversation(next.name + ' / ' + next.title, next.opening, () => {
            state = 'briefing';
            $('menu').classList.add('brief');
            $('menu').hidden = false;
            $('restart').hidden = true;
            $('msg').textContent = next.title + ' / ' + next.missions[0];
            go.textContent = 'Deploy / ' + next.name;
        });
    });
}

$('restart').onclick = () => request(true);
for(const input of document.querySelectorAll<HTMLInputElement>('input[type=range]')){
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
    if(state === 'conversation') return dialogueKey(e);
    if(e.repeat && (e.code === 'Space' || e.code === 'Enter')) return;
    if(state === 'intro'){
        e.preventDefault();
        if(!e.repeat) skipIntro();
        return;
    }
    if(state !== 'play') return;
    if(['Tab', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if(e.repeat) return;
    if(e.code === 'KeyF') syncCamera();
    switch(e.code){
        case 'Escape': return menu();
        case 'Enter': run.quests.remaining = 0; break;
        case 'KeyT': run.quests.toggle(); break;
        case 'Digit3':
        case 'Digit4':
        case 'Digit5': {
            if(run.sector >= 2 && (run.sector > 2 || run.mission.delivered.has('Credit'))) run.resources.toggle(Number(e.code.slice(-1)) - 2);
            break;
        }
        case 'Space': player.jumpBuffer = 0.13; break;
        case 'Digit6':
        case 'Digit7': {
            const weapon = Number(e.code.slice(-1)) - 4;
            if(combat.unlocked.has(weapon)) combat.selected = weapon;
            break;
        }
        case 'Digit1': combat.selected = 0; break;
        case 'Digit2': combat.selected = 1; break;
        case 'KeyR': combat.refill(); break;
        case 'KeyE': run.interact(); break;
        case 'KeyQ': {
            if(cargo.stack.length) combat.pulse();
            run.resources.parasites = 0;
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
    if(run.mission.submitted && run.choices.length) return showReward();
    if(!run.sector) gates(run.stage, dt, run.sealed);
    const falling = player.lift < -3;
    if(player.step(dt, cargo.weight * run.build.effect('light'))) sound('jump_a');
    if(falling && !player.position.y) sound('land', 0.2);
    cargo.step(dt, combat.enemies);
    combat.equip(cargo.mode);
    combat.step(dt, run.time);
    run.step(dt);
    if(run.choices.length) return showReward();
    if(combat.hp <= 0 || run.time <= 0){
        menu(run.mission.submitted ? 'Overtime complete' : combat.hp <= 0 ? 'Process terminated' : 'Deadline missed');
    }
}

function showReward(){
    state = 'upgrade';
    firing = false;
    keys.clear();
    $('hud').hidden = true;
    document.exitPointerLock();
    showChoices(run, () => {
        state = 'pause';
        if(run.mission.submitted || run.transitioning) completeSector();
        else{
            menu();
            request(false);
        }
    });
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
        if(state === 'intro'){
            introTime += tick;
            $('terminal').textContent = intro.slice(0, Math.floor(introTime * 64)) + '\n\n[ Any key to skip ]';
            if(introTime > 5) skipIntro();
        }else if(state === 'play') step(tick);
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
    switchRoom = facilities(scene);
    $('loadout').hidden = !record(0);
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
