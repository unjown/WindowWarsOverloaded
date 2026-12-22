import { Cargo, modes } from './cargo';
import { MAX_STACK } from './config';
import { keys } from './motion';
import { Run } from './run';
import { extension, sideGoals } from './campaign';
import { bossHealth } from './boss';

export const $ = (id: string) => document.getElementById(id)!;
function write(id: string, value: string){
    if($(id).textContent !== value) $(id).textContent = value;
}

function prompt(cargo: Cargo, overtime: boolean){
    if(cargo.danger > 0.2) return 'Load slipping  /  Slow down';
    if(cargo.atDock && cargo.stack.length) return 'E   Deliver cargo';
    const item = cargo.near();
    if(item){
        if(cargo.stack.length >= MAX_STACK) return 'Pack full';
        if(cargo.mode && item.kind) return 'Hands full  /  F throw   Q unload';
        return 'E   ' + item.tag + (item.tag === 'Feature' ? (overtime ? ' +500' : ' +500 & reroll') : '') + '  /  ' + modes[item.kind];
    }
    if(cargo.mode === 2) return 'F   Throw at half value     Q   Unload';
    if(cargo.atDock) return 'Delivery dock  /  Bring cargo here';
    return '';
}

function objective(run: Run){
    const { mission, combat } = run;
    if(!run.deployed) return 'Practice freely / E at door to deploy';
    if(mission.overtime) return 'Submitted / upload bonus features';
    if(run.sector && !run.boss){
        if(run.sector === 2 && !mission.delivered.has('Credit')) return 'Upload a credit package';
        if(run.sector === 2 && !run.resources.delegated) return 'Activate 3 Free / 4 Local / 5 Premium';
        if(!run.ready) return run.area.cargo + ' ' + run.collected + '/' + run.area.count + ' / ' + combat.enemies.filter(e => !e.optional).length + ' hostiles';
        return 'E at ' + ['', 'Restore', 'Verify', 'Deploy'][run.sector] + ' terminal';
    }
    if(mission.status[run.stage] === 'available') return 'Enter through the green gate';
    if(run.stage < 2){
        const wave = run.encounters.wave;
        return mission.summary + ' / ' + (run.cleared ? 'Clear' : 'Wave ' + wave + '/' + mission.current.waves + ' / ' + combat.enemies.length + ' left');
    }
    if(!mission.compiling) return 'E at compiler / defend within 9 m';
    if(run.boss?.alert) return run.boss.alert;
    if(run.boss?.enemy.shielded) return 'Install ' + run.keyTag + ' at terminal';
    if(run.buildReady) return run.final ? 'Submit final build' : 'Recover build / carry to dock';
    return 'Compile ' + Math.floor(mission.elapsed / run.area.seconds * 100) + '% / ' +
        (mission.elapsed >= run.area.seconds ? 'Defeat boss' : 'Stay within 9 m');
}

export function hud(run: Run){
    const { player, cargo, combat, mission } = run;
    const time = Math.max(0, Math.ceil(run.time));
    write('timer', run.deployed ? Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0') : 'SAFE');
    $('timer').style.color = time <= 20 ? '#ff825e' : '';
    write('sector', run.deployed ? String(run.sector + 1).padStart(2, '0') + ' ' + run.area.name + ' / ' + run.area.missions[run.missionNumber] : 'Dispatch / Build Failed');
    const r = run.resources;
    $('dialogue').hidden = run.quests.remaining <= 0;
    write('dialogue', run.quests.notice + '\n[Enter] Dismiss');
    $('resources').hidden = !run.sector;
    write('resources', 'RAM ' + r.used + '/' + r.capacity + ' GB' + (r.parasites ? ' / Q purge' : '') +
        (run.sector >= 2 ? '\nAI ' + r.label + ' / ' + r.credits + ' credits' : ''));
    $('resources').style.color = r.used >= r.capacity * 0.75 ? '#ffb65b' : '';
    $('optional').hidden = !keys.has('Tab') && !run.quests.contract;
    write('optional', (run.quests.contract ? 'One Last Feature / T abandon\n' : '') +
        (keys.has('Tab') ? run.area.optional.map(name => (run.quests.done.has(name) ? '+ ' + name : sideGoals[name])).join('\n') : ''));
    write('quota', objective(run));
    const hp = run.boss?.enemy.hp ?? 0;
    $('boss').hidden = hp <= 0;
    write('boss', run.area.boss + '  ' + Math.ceil(hp) + ' / ' + bossHealth);
    write('hp', String(combat.hp));
    ($('life') as HTMLMeterElement).value = combat.hp;
    ($('balance') as HTMLMeterElement).value = 1 - cargo.danger;
    write('load', 'Tab   /   ' + cargo.stack.length + ' cargo   ' + cargo.weight + ' kg');
    $('bag').hidden = !keys.has('Tab');
    if(!$('bag').hidden){
        write('bag', modes[cargo.mode] + '  ·  ' + Math.round(100 * (1 - cargo.danger)) + '% stable\n' +
            cargo.stack.map(i => i.tag + (i.damaged ? '  damaged' : '')).join('\n'));
    }
    const gun = combat.gun;
    const ammo = gun < 0 ? 'Hands occupied' : (combat.reload > 0 ? 'Reloading' : gun ? 'Sidearm' : 'Repeater') +
        ' &nbsp; <b>' + combat.ammo[gun] + '</b> / ' + combat.capacity[gun];
    if($('ammo').innerHTML !== ammo) $('ammo').innerHTML = ammo;
    $('hit').hidden = combat.marker <= 0;
    $('hud').style.boxShadow = combat.invuln > 0.3 ? 'inset 0 0 100px #ff341577' : '';
    const [label, goal] = run.destination;
    const delta = goal.clone().sub(player.position);
    const angle = Math.atan2(-delta.x, -delta.z) - player.yaw;
    const arrow = '↑↖←↙↓↘→↗'[(Math.round(angle * 4 / Math.PI) % 8 + 8) % 8];
    write('way', arrow + '  ' + label + '  ' + Math.round(delta.length()) + ' m');
    let tip = prompt(cargo, mission.overtime);
    if(!run.deployed){
        if(run.byDoor) tip = 'E   Deploy / practice cargo stays here';
        else if(player.position.x < -2.4) tip = 'Clear each sector and upload its cargo';
        else if(player.position.x > 2.4) tip = '1   Repeater    2   Sidearm';
    }else if(run.stage === 2 && run.byCompiler && !mission.compiling && (!run.sector || run.ready)) tip = ['E   Begin compilation', 'E   Restore memory', 'E   Verify modules', 'E   Start deployment'][run.sector];
    else if(run.stage < 2 && run.cleared && !tip && !cargo.weight && !mission.fulfilled) tip = 'Gold rings mark cargo / E to collect';
    if(run.boss?.enemy.shielded && cargo.mode){
        tip = cargo.stack.some(i => i.tag === run.keyTag) ? (run.byCompiler ? 'E   Install fuse' : 'Bring fuse to compiler') : 'Q   Free hands for fuse';
    }
    if(run.final && !run.boss && cargo.atDock && cargo.stack.length) tip = 'E   Assemble release';
    if(run.quests.npc) tip = 'E   ' + run.quests.npc;
    if(cargo.near()?.tag === 'Decoy' && !cargo.atDock) tip = 'Unsigned decoy / skip';
    if(run.sector === 2 && run.boss?.enemy.shielded && cargo.mode){
        tip = cargo.stack.some(i => i.tag === run.keyTag) ? (run.byCompiler ? 'E   Verify key' : 'Return key to Verify') : 'Q   Free hands for key';
    }
    write('prompt', tip);
}

export function showChoices(run: Run, resume: () => void){
    $('upgrade').hidden = false;
    write('reward', (run.transitioning || run.final ? run.area.name : run.area.missions[run.stage]) + ' cleared / +25 HP' + (run.transitioning ? ' / +' + extension + 's' : ''));
    $('options').replaceChildren();
    for(const upgrade of run.choices){
        const button = document.createElement('button');
        button.textContent = upgrade.name;
        const detail = document.createElement('small');
        detail.textContent = upgrade.description;
        button.append(detail);
        button.onclick = () => {
            if(!run.choices.includes(upgrade)) return;
            run.choose(upgrade);
            $('upgrade').hidden = true;
            resume();
        };
        $('options').append(button);
    }
    $('reroll').hidden = !run.rerolls;
    $('reroll').onclick = () => {
        run.reroll();
        showChoices(run, resume);
    };
}
