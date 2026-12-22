import { friendly } from './friendly';
import * as T from 'three';
import { model } from './assets';
import { stations } from './operations';
import { campaign } from './campaign';
import { buildPaths, solid, solids } from './motion';
import { floor, hall, panel, selectHall, sign } from './world';

function npc(name: string, color: string, x: number, z: number){
    const rig = friendly(name, color);
    rig.position.set(x, 1.55, z);
    rig.rotation.y = x > 0 ? -0.6 : 0.6;
    hall.add(rig);

    sign('E  /  ' + name, x, 2.35, z, 0, color, 1.44);
    solid(x, z, 0.85, 0.85);
}

function facility(i: number){
    const sector = campaign[i], color = sector.color;
    const accent = new T.MeshBasicMaterial({ color });
    const light = new T.MeshBasicMaterial({ color: 0xd6f4ff });
    const steel = 0x243344;
    floor();
    panel(0, 6, 0, 36, 0.3, 24, steel);
    function machine(name: string, x: number, z: number, w: number, h: number, d: number){
        const mesh = model(name, w, h, d);
        mesh.position.set(x, h / 2, z);
        mesh.traverse(node => node.castShadow = true);
        hall.add(mesh);
        solid(x, z, w, d);
    }
    for(const s of [-1, 1]){
        for(const [x, z, w, d] of [[s * 14.25, 0, 0.5, 22], [0, s * 11.25, 29, 0.5]]){
            solid(x, z, w, d);
            panel(x, 3, z, w, 6, d, 0x546679);
            for(const y of [0.7, 4.9]) panel(x, y, z, w + 0.1, 1.5, d + 0.1, steel);
            panel(x, 1.55, z, w + 0.12, 0.12, d + 0.12, accent);
        }
        for(const z of [-8, -3, 2, 7]){
            panel(s * 7, 5.42, z, 14, 0.36, 0.6, steel);
            panel(s * 3, 5.15, z, 0.45, 0.1, 4.25, light);
            panel(s * 11, 5.16, z, 0.34, 0.1, 4.25, accent);
            machine('structure_tall', s * 12.8, z, 1.8, 5.4, 1.8);
        }
        const lamp = new T.PointLight(color, 56, 11);
        lamp.position.set(s * 5, 3, -3);
        hall.add(lamp);
        panel(s * 1.92, 0.02, 0, 0.09, 0.03, 20, accent);
        if(i === 1){
            for(const z of [-5, 4]){
                machine('drill_structure', s * 7.5, z, 3, 5, 3);
                for(let j = 0; j < 12; j++) panel(s * 7.5, 0.45 + j * 0.31, z + 1.51, 2.8, 0.08, 0.14, j % 4 ? steel : accent);
            }
        }else if(i === 2){
            machine('containers_A', s * 6, 0, 2.6, 1.8, 7);
            for(const z of [-2, 0, 2]){
                const bot = friendly('PROXY', color);
                bot.position.set(s * 6, 2.65, z);
                bot.rotation.y = -s * Math.PI / 2;
                hall.add(bot);
                panel(s * 6, 1.86, z, 2.4, 0.09, 1.72, accent);
            }
            machine('cargodepot_A', s * 9, -8, 4, 3, 3);
        }else{
            for(const z of [-7, 0, 7]){
                machine('cargo_A_stacked', s * (z ? 9 : 6), z, 3.6, 2.6, 2.4);
                panel(s * 4, 3, z, 0.38, 6, 0.55, steel);
                panel(s * 4, 3, z + 0.3, 0.19, 5, 0.06, accent);
                solid(s * 4, z, 0.38, 0.55);
            }
        }
    }
    machine('cargodepot_A', 0, -9.7, 4.5, 3, 2.4);
    panel(0, 1.5, -8.47, 3, 1.4, 0.25, steel);
    sign(i === 3 ? 'ASSEMBLY / SUBMIT' : 'UPLOAD', 0, 1.62, -8.32, 0, '#60ffce', 2.7);
    sign(sector.name.toUpperCase(), 0, 3.86, -8.35, 0, color, 6.6);
    panel(-3.75, 1.2, -5.75, 0.65, 2.4, 2, steel);
    solid(-3.75, -5.75, 0.65, 2);
    sign(['', 'COOLING', 'VERIFY', 'DEPLOY'][i], -3.75, 2.65, -4.7, 0, color, 2.45);
    sign('E', -3.4, 1.45, -5.75, Math.PI / 2, color, 1.25);
    npc(sector.guide, i === 3 ? '#60ffce' : color, -3, 6);
    npc('PATCH', '#ffa245', 3, 6);
}

function fixtures(index: number){
    for(const station of stations.filter(s => s.sector === index)){
        const { x, z, name } = station;
        const color = station.action === 'shutdown' ? '#ffa047' : '#68ffcf';
        const body = model('containers_A', 1.1, 1.12, 0.68);
        body.position.set(x, 0.56, z);
        hall.add(body);
        panel(x, 1.22, z, 1.55, 0.48, 0.15, 0x132332);
        for(const side of [-1, 1]){
            sign(name.toUpperCase(), x, 1.22, z + side * 0.09, side === 1 ? 0 : Math.PI, color, 1.45);
        }
        solid(x, z, 1.1, 0.68, 1.46);
    }
}

export function facilities(scene: T.Scene){
    npc('C0DEX', campaign[0].color, -2.85, 13.35);
    npc('PATCH', '#ffa245', 2.85, 13.35);
    fixtures(0);
    const rooms = [{ group: hall, boxes: solids.slice() }];
    return (index: number) => {
        hall.visible = false;
        solids.length = 0;
        if(!rooms[index]){
            selectHall(new T.Group());
            scene.add(hall);
            facility(index);
            fixtures(index);
            rooms[index] = { group: hall, boxes: solids.slice() };
        }else{
            selectHall(rooms[index].group);
            solids.push(...rooms[index].boxes);
        }
        hall.visible = true;
        buildPaths();
    };
}
