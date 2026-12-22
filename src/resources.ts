import { Group, Vector3 } from 'three';
import { friendly } from './friendly';
import { beep } from './assets';
import { startingRam } from './campaign';
import { Controller, clear, keys } from './motion';
import { Cargo } from './cargo';
import { Combat } from './combat';

const assistants = ['Off', 'Free', 'Local', 'Premium'];
export class Resources{
    capacity = startingRam;
    parasites = 0;
    shutdownRam = 0;
    credits = 0;
    spent = 0;
    mode = 0;
    delegated = false;
    premium = 0;
    cooldown = 0;
    peak = false;
    drone = friendly('PROXY', '#c593ff');

    constructor(private player: Controller, private combat: Combat, private cargo: Cargo){
        this.drone.scale.setScalar(0.67);
    }

    get used(){
        return this.shutdownRam + this.combat.enemies.filter(e => !e.boss && e.hp > 0).length * 1.5 +
            this.cargo.stack.reduce((n, item) => n + item.kind, 0) + this.parasites * 2 + (this.mode === 2 ? 2 : 0);
    }

    toggle(mode: number){
        if(this.mode === mode) mode = 0;
        if(mode === 3){
            if(this.credits < 2) return;
            this.credits -= 2;
            this.spent += 2;
            this.premium = 20;
        }
        this.mode = mode;
        if(mode) this.delegated = true;
        beep(550 + mode * 80);
    }

    get label(){
        return assistants[this.mode] + (this.mode === 3 ? ' ' + Math.ceil(this.premium) + 's' : '');
    }

    step(dt: number, live: Group){
        const high = this.used >= this.capacity * 0.75;
        this.peak ||= high;
        const carryingBuild = this.cargo.stack.some(item => item.tag === 'Build');
        const rushing = carryingBuild ? keys.has('ShiftLeft') : this.player.velocity.length() > 5.5;
        if(high && this.cargo.weight && rushing && this.player.velocity.length() > 0.5) this.cargo.danger += dt * 2;
        if(this.mode === 3 && (this.premium -= dt) <= 0) this.mode = 0;
        if(this.combat.escort){
            this.drone.visible = true;
            if(!this.drone.parent) live.add(this.drone);
            this.drone.position.copy(this.combat.escort);
            this.drone.rotation.set(0, 0, 0);
            return;
        }
        this.drone.visible = !!this.mode;
        if(!this.mode) return;
        if(!this.drone.parent) live.add(this.drone);
        const p = this.player.position, yaw = this.player.yaw;
        this.drone.position.set(-Math.cos(yaw) * 1.2, 2.05, Math.sin(yaw) * 1.2).add(p);
        this.cooldown -= dt;
        if(this.cooldown > 0) return;
        const origin = new Vector3(p.x, p.y + 1.45, p.z);
        const target = this.combat.enemies.find(e => !e.shielded && e.mesh.position.distanceTo(p) < 16 && clear(origin, e.mesh.position));
        if(!target) return;
        this.drone.lookAt(target.mesh.position);
        target.hp -= this.mode === 3 ? 3 : 1;
        target.hit = 0.15;
        this.cooldown = [0, 1.6, 0.75, 0.42][this.mode];
        beep(890, 0.045, 0.025);
    }
}
