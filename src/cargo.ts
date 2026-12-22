import type { Enemy } from './combat';
import { Group, Mesh, MeshBasicMaterial, RingGeometry, Vector3 as Vec } from 'three';
import { CARGO, MAX_STACK } from './config';
import { beep, crates, model } from './assets';
import { Controller, clear, collide } from './motion';
import { Build } from './upgrades';

type Item = { carrier?: Enemy, tag: string, home: Vec, age: number, kind: number, mesh: Group, v: Vec, lock: number, thrown: boolean, damaged: boolean };
const ring = new RingGeometry(0.69, 0.73, 40, 1, 0, 1.34);
const signal = new MeshBasicMaterial({ color: 0xffc455 });
const falseSignal = new MeshBasicMaterial({ color: 0xff4545 });
const bonus = new MeshBasicMaterial({ color: 0x62ffbc });
export const modes = ['Backpack', 'Sidearm only', 'Both hands'];
export class Cargo{
    items: Item[] = [];
    stack: Item[] = [];
    danger = 0;
    terminal = new Vec(100, 0, 100);

    constructor(private live: Group, private player: Controller, private build: Build){}

    add(kind: number, x: number, z: number, tag = CARGO[kind].name){
        const [w, h, d] = CARGO[kind].size;
        const mesh = new Group();
        mesh.add(model(crates[kind], w, h, d));
        for(let i = 0; i < 4; i++){
            const arc = new Mesh(ring, tag === 'Decoy' ? falseSignal : ['Signed', 'Verified key', 'Feature'].includes(tag) ? bonus : signal);
            arc.rotation.set(-Math.PI / 2, 0, i * Math.PI / 2);
            arc.scale.setScalar(w + 0.11);
            arc.position.y = 0.012 - h / 2;
            mesh.add(arc);
        }
        mesh.position.set(x, h / 2, z);
        this.live.add(mesh);
        this.items.push({ tag, home: mesh.position.clone(), age: 0, kind, mesh, v: new Vec(), lock: 0, thrown: false, damaged: false });
    }

    clearPractice(){
        for(const item of this.items) this.live.remove(item.mesh);
        this.items = [];
        this.stack = [];
        this.danger = 0;
    }

    get weight(){
        return this.stack.reduce((sum, i) => sum + CARGO[i.kind].weight, 0);
    }

    get mode(){
        return this.stack.find(i => i.kind)?.kind ?? 0;
    }

    get atDock(){
        return this.player.position.distanceTo(this.terminal) < 2.25;
    }

    near(){
        const p = this.player.position;
        return this.items.filter(i => !i.carrier && i.lock <= 0 && i.mesh.position.distanceTo(p) < 2.15 && clear(p, i.mesh.position))
            .sort((a, b) => a.mesh.position.distanceTo(p) - b.mesh.position.distanceTo(p))[0];
    }

    pickUp(item: Item){
        if(item.tag === 'Decoy'){
            beep(110, 0.25);
            return;
        }
        if(this.stack.length >= MAX_STACK || (item.kind && this.mode)) return;
        this.items.splice(this.items.indexOf(item), 1);
        if(item.kind) this.stack.push(item);
        else this.stack.unshift(item);
        this.live.remove(item.mesh);
        this.player.leanV.x += 0.6;
        beep(440 + this.stack.length * 60);
    }

    interact(){
        if(this.atDock && this.stack.length){
            const value = this.stack.reduce((sum, i) => sum + CARGO[i.kind].value * (i.damaged ? 0.5 : 1), 0);

            const score = Math.round(value * 100 * (1 + 0.1 * (this.stack.length - 1)));
            this.stack = [];
            this.danger = 0;
            [523, 659, 784].forEach((f, n) => setTimeout(() => beep(f, 0.3, 0.08), n * 90));
            return score;
        }
        const item = this.near();
        if(item) this.pickUp(item);
        return 0;
    }

    release(velocity: Vec, thrown = false){
        const item = this.stack.pop();
        if(!item) return;
        item.thrown = thrown;
        item.damaged ||= thrown;
        item.lock = 0.65;
        item.age = 0;
        item.v.copy(velocity);
        item.mesh.position.copy(this.player.position).y += this.player.eye * 0.82;
        this.live.add(item.mesh);
        this.items.push(item);
        this.danger = 0;
        beep(170);
    }

    unload(){
        while(this.stack.length){
            const angle = this.stack.length * 2.4;
            this.release(new Vec(Math.cos(angle) * 3, 2, Math.sin(angle) * 3));
        }
    }

    step(dt: number, enemies: Enemy[]){
        const { position, lean, velocity } = this.player;
        const strain = lean.length() * this.weight * 0.3 + velocity.length() * this.weight * 0.024;
        this.danger = Math.max(0, this.danger + dt * (strain > 1 ? this.build.effect('balance') : -1.6 / (1 + this.weight * 0.1)));
        if(this.danger >= 1){
            this.release(lean.clone().multiplyScalar(8).setY(3));
            beep(120, 0.3);
        }
        for(const item of [...this.items]){
            item.lock -= dt;
            item.age += dt;
            if(item.carrier){
                if(item.carrier.hp > 0 && item.age < 12){
                    item.mesh.position.copy(item.carrier.mesh.position).y = 0.58;
                    continue;
                }
                item.carrier = undefined;
                item.age = 19;
            }
            if(item.age > 18 && item.mesh.position.distanceToSquared(item.home) > 0.01){
                item.mesh.position.copy(item.home);
                item.v.setScalar(0);
                item.thrown = false;
                for(const arc of item.mesh.children.slice(1)) arc.visible = true;
            }
            const p = item.mesh.position, rest = CARGO[item.kind].size[1] / 2;
            if(item.v.lengthSq()){
                for(const arc of item.mesh.children.slice(1)) arc.visible = false;
                item.v.y -= 20 * dt;
                p.addScaledVector(item.v, dt);
                if(p.y > 5.4){
                    p.y = 5.4;
                    item.v.y *= -0.4;
                }
                const y = p.y;
                p.y = 0;
                if(collide(p, 0.39)){
                    item.v.x *= -0.25;
                    item.v.z *= -0.25;
                }
                p.y = y;
                const target = item.thrown && enemies.find(e => !e.shielded && e.mesh.position.distanceTo(p) < 1.2);
                if(target){
                    if(target.role === 'firewall'){
                        target.stun = item.kind === 2 ? 2.5 : 1;
                        target.wind = target.lunge = 0;
                        target.accessory!.visible = false;
                    }
                    target.hp -= CARGO[item.kind].weight * 2 * this.build.effect('throw');
                    target.hit = 0.2;
                    item.thrown = false;
                    item.v.multiplyScalar(0.2);
                    beep(90, 0.3, 0.15);
                }
                if(p.y <= rest){
                    p.y = rest;
                    for(const arc of item.mesh.children.slice(1)) arc.visible = true;
                    item.v.setScalar(0);
                    item.thrown = false;
                }
            }else if(CARGO[item.kind].auto && item.lock <= 0 && p.distanceTo(position) < 1.4 && clear(position, p)){
                this.pickUp(item);
            }
        }
    }
}
