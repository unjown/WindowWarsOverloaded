import { Vector3 } from 'three';
import { Combat } from './combat';
import { Controller, collide } from './motion';
import { MAX_ENEMIES } from './config';
import type { Role } from './variants';
import { sectors } from './objectives';

export class Encounters{
    wave = 0;
    delay = 0;
    constructor(private combat: Combat, private player: Controller, private random: () => number){}

    spawn(index: number, count: number, facility = false, roles: Role[] = []){
        const sign = index === 0 ? -1 : 1;
        const pads = facility ? [[-2, -3], [2, -4], [0, -6], [2, 2], [-2, 2], [1, 7], [-1, 7]] : index < 2 ? [[12, -6], [12, 6], [10, 0], [15, -4], [15, 4], [8, 6], [12, -2], [12, 2]]
            : [[0, 8], [3, 5], [-3, 5], [2, -5], [-2, -2], [2, 2], [-2, 8]];
        const enemies = this.combat.enemies;
        let spawned = 0;
        while(pads.length && spawned < count && enemies.length < MAX_ENEMIES){
            const [x, z] = pads.splice(Math.floor(this.random() * pads.length), 1)[0];
            const p = new Vector3(sign * x, 1.35, z);
            if(p.distanceTo(this.player.position) < 4.8 || collide(p, 0.8)) continue;
            if(enemies.some(e => e.mesh.position.distanceTo(p) < 2.4)) continue;
            const disrupt = index > 0 && spawned === 0;
            const ranged = !!this.combat.escort || disrupt || (this.wave + index > 0 && this.random() < 0.48);
            const role = roles[spawned] ?? (!facility && index < 2 && this.wave && !spawned ? 'crawler' : 'bug');
            this.combat.spawnEnemy(p.x, p.z, ranged, disrupt && role === 'bug', false, role);
            spawned++;
        }
        return spawned;
    }

    step(index: number, dt: number){
        if(this.combat.enemies.some(e => !e.optional)) return false;
        if(this.wave >= sectors[index].waves) return true;
        this.delay -= dt;
        if(this.delay <= 0 && this.spawn(index, index + 3)){
            this.wave++;
            this.delay = 3;
        }
        return false;
    }
}
