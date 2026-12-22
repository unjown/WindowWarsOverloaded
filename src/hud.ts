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
    if(run.sector && !run.boss) return run.operations.status;
    if(mission.status[run.stage] === 'available') return 'Enter through the green gate';
    if(run.stage < 2){
        const wave = run.encounters.wave;
        return (mission.summary || 'Clear Compute') + ' / ' + (run.cleared ? 'Clear' : 'Wave ' + wave + '/' + mission.current.waves + ' / ' + combat.enemies.length + ' left');
    }
    if(!mission.compiling) return 'E at compiler / defend within 9 m';
    if(run.boss?.alert) return run.boss.alert;
    if(run.operations.shutdownGoal) return 'Emergency shutdown ' + (3 - run.operations.emergency.size) + '/3 / shield active';
    if(run.boss?.enemy.shielded) return 'Install ' + run.keyTag + ' at terminal';
    if(run.final && run.buildReady) return run.cargo.stack.some(item => item.tag === 'Build') ? 'Extract / carry build to Submit' : 'Extract / recover build';
    if(run.buildReady) return 'Recover build / carry to dock';
    if(run.sector) return 'Defeat ' + run.area.boss;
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
    const ammo = gun < 0 ? 'Hands occupied' : (combat.reload > 0 ? 'Reloading' : ['Repeater', 'Sidearm', '6 Scattergun', '7 Pulse Cannon'][gun]) +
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
    if(run.sector !== 1 && run.boss?.enemy.shielded && cargo.mode){
        tip = cargo.stack.some(i => i.tag === run.keyTag) ? (run.byCompiler ? 'E   Install fuse' : 'Bring fuse to compiler') : 'Q   Free hands for fuse';
    }
    if(run.final && !run.boss && cargo.atDock && cargo.stack.length) tip = 'E   Assemble release';
    if(run.quests.npc && (!run.sector || !cargo.near())) tip = 'E   ' + run.quests.npc;
    if(cargo.near()?.tag === 'Decoy' && !cargo.atDock) tip = 'Unsigned decoy / skip';
    if(run.sector === 2 && run.boss?.enemy.shielded && cargo.mode){
        tip = cargo.stack.some(i => i.tag === run.keyTag) ? (run.byCompiler ? 'E   Verify key' : 'Return key to Verify') : 'Q   Free hands for key';
    }
    if(run.sector === 1 && cargo.atDock && cargo.stack.some(item => item.tag === 'RAM')) tip = 'Bring RAM to Cooling';
    if(run.operations.prompt) tip = run.operations.prompt;
    if(run.sector === 2 && cargo.near()?.tag === 'Signed' && run.operations.protectedTime >= 12) tip = 'E   Verify signed module';
    if(run.final && run.buildReady && !mission.submitted && cargo.atDock && cargo.stack.some(i => i.tag === 'Build')) tip = 'E   Submit completed build';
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
