import { Cargo, modes } from './cargo';
import { Combat, capacities } from './combat';
import { CARGO, QUOTA, MAX_STACK } from './config';
import { Controller, keys } from './motion';
import { dock } from './world';

export const $ = (id: string) => document.getElementById(id)!;
function write(id: string, value: string){
    if($(id).textContent !== value) $(id).textContent = value;
}

function prompt(cargo: Cargo){
    if(cargo.danger > 0.2) return 'Load slipping  /  Slow down';
    if(cargo.atDock && cargo.stack.length) return 'E   Deliver cargo';
    const item = cargo.near();
    if(item){
        if(cargo.stack.length >= MAX_STACK) return 'Pack full';
        if(cargo.mode && item.kind) return 'Hands full  /  F throw   Q unload';
        const data = CARGO[item.kind];
        return 'E   ' + data.name + '  +' + data.value * (item.damaged ? 0.5 : 1) + '  /  ' + modes[item.kind];
    }
    if(cargo.mode === 2) return 'F   Throw at half value     Q   Unload';
    if(cargo.atDock) return 'Delivery dock  /  Bring cargo here';
    return '';
}

export function hud(player: Controller, cargo: Cargo, combat: Combat, seconds: number){
    const time = Math.ceil(seconds);
    write('timer', Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0'));
    $('timer').style.color = time <= 20 ? '#ff825e' : '';
    write('quota', cargo.done + ' / ' + QUOTA);
    write('hp', String(combat.hp));
    ($('progress') as HTMLMeterElement).value = cargo.done;
    ($('life') as HTMLMeterElement).value = combat.hp;
    ($('balance') as HTMLMeterElement).value = 1 - cargo.danger;
    write('load', 'Tab   /   ' + cargo.stack.length + ' cargo   ' + cargo.weight + ' kg');
    $('bag').hidden = !keys.has('Tab');
    if(!$('bag').hidden){
        write('bag', modes[cargo.mode] + '  ·  ' + Math.round(100 * (1 - cargo.danger)) + '% stable\n' +
            cargo.stack.map(i => CARGO[i.kind].name + (i.damaged ? '  damaged' : '')).join('\n'));
    }
    const gun = combat.gun;
    const ammo = gun < 0 ? 'Hands occupied' : (combat.reload > 0 ? 'Reloading' : gun ? 'Sidearm' : 'Repeater') +
        ' &nbsp; <b>' + combat.ammo[gun] + '</b> / ' + capacities[gun];
    if($('ammo').innerHTML !== ammo) $('ammo').innerHTML = ammo;
    $('hit').hidden = combat.marker <= 0;
    $('hud').style.boxShadow = combat.invuln > 0.3 ? 'inset 0 0 100px #ff341577' : '';
    const delta = dock.clone().sub(player.position);
    const angle = Math.atan2(-delta.x, -delta.z) - player.yaw;
    const arrow = '↑↖←↙↓↘→↗'[(Math.round(angle * 4 / Math.PI) % 8 + 8) % 8];
    write('way', arrow + '  Dock  ' + Math.round(delta.length()) + ' m');
    write('prompt', prompt(cargo));
}
