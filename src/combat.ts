import * as T from 'three';
import { model, sound, beep } from './assets';
import { Controller, clear, collide, range, waypoint } from './motion';
import { MAX_ENEMIES } from './config';

type Enemy = { mesh: T.Group, ranged: boolean, hp: number, timer: number, wind: number, lunge: number, dir: T.Vector3, hit: number, warning: T.Mesh };
type Shot = { mesh: T.Mesh, v: T.Vector3, life: number };
const orb = new T.SphereGeometry(0.18, 10, 8);
const red = new T.MeshBasicMaterial({ color: 0xff3415 });
const beam = new T.CylinderGeometry(0.009, 0.016, 1, 5);
const gold = new T.MeshBasicMaterial({ color: 0xffde85 });
export const capacities = [24, 10];

export class Combat{
    enemies: Enemy[] = [];
    shots: Shot[] = [];
    hp = 100;
    score = 0;
    spawn = 5;
    invuln = 0;
    selected = 0;
    gun = 0;
    ammo = [...capacities];
    cooldown = 0;
    reload = 0;
    kick = 0;
    marker = 0;
    tracer = new T.Mesh(beam, gold);

    constructor(private live: T.Group, private player: Controller){
        live.add(this.tracer);
        this.tracer.visible = false;
        this.spawnEnemy(0, -4, true);
    }

    spawnEnemy(x: number, z: number, ranged: boolean){
        const mesh = new T.Group(), warning = new T.Mesh(orb, red);
        warning.position.y = 0.88;
        warning.visible = false;
        mesh.add(model('enemy-flying', 1.45, 1.26, 1.1), warning);
        mesh.position.set(x, 1.35, z);
        this.live.add(mesh);
        this.enemies.push({ mesh, ranged, hp: ranged ? 3 : 4, timer: 1.5, wind: 0, lunge: 0, dir: new T.Vector3(), hit: 0, warning });
    }

    equip(mode: number){
        const gun = mode === 2 ? -1 : mode || this.selected;
        if(gun === this.gun) return;
        this.gun = gun;
        this.reload = 0;
        this.cooldown = 0.2;
        sound('weapon_change');
    }

    refill(){
        if(this.gun < 0 || this.reload > 0 || this.ammo[this.gun] === capacities[this.gun]) return;
        this.reload = 1.05;
        sound('weapon_change', 0.5, 0.7);
    }

    fire(camera: T.PerspectiveCamera){
        if(this.gun < 0 || this.cooldown > 0 || this.reload > 0) return;
        if(!this.ammo[this.gun]) return this.refill();
        this.ammo[this.gun]--;
        this.cooldown = this.gun ? 0.23 : 0.105;
        this.kick = 1;
        sound(this.gun ? 'blaster' : 'blaster_repeater', 0.32, 0.94 + Math.random() * 0.1);
        const ray = new T.Ray(camera.position, camera.getWorldDirection(new T.Vector3()));
        let distance = Math.min(40, range(ray)), victim: Enemy | undefined;
        const point = new T.Vector3();
        for(const e of this.enemies){
            if(!ray.intersectSphere(new T.Sphere(e.mesh.position, 0.73), point)) continue;
            const t = point.distanceTo(ray.origin);
            if(t >= distance) continue;
            distance = t;
            victim = e;
        }
        if(victim){
            victim.hp -= this.gun ? 1.5 : 1;
            victim.hit = 0.14;
            this.marker = 0.12;
            sound('enemy_hurt', 0.22);
        }
        const start = new T.Vector3(0.3, -0.22, -0.75).applyQuaternion(camera.quaternion).add(ray.origin);
        const end = ray.at(distance, point);
        this.tracer.position.lerpVectors(start, end, 0.5);
        this.tracer.scale.y = start.distanceTo(end);
        this.tracer.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
        this.tracer.visible = true;
    }

    hurt(amount: number, from: T.Vector3){
        if(this.invuln > 0) return;
        this.hp = Math.max(0, this.hp - amount);
        this.invuln = 0.6;
        beep(110, 0.25, 0.12);
        this.player.leanV.addScaledVector(this.player.position.clone().sub(from).setY(0).normalize(), 2.5);
    }

    step(dt: number, time: number){
        this.invuln -= dt;
        this.cooldown -= dt;
        this.marker -= dt;
        this.kick *= Math.exp(-17 * dt);
        if(this.kick < 0.5) this.tracer.visible = false;
        if(this.reload > 0){
            this.reload -= dt;
            if(this.reload <= 0){
                this.ammo[this.gun] = capacities[this.gun];
                sound('weapon_change');
            }
        }
        const p = this.player.position;
        const target = p.clone();
        target.y += this.player.eye * 0.8;
        this.spawn -= dt;
        if(this.spawn <= 0 && this.enemies.length < MAX_ENEMIES){
            this.spawn = 1.8 + time / 50;
            this.spawnEnemy(p.x > 0 ? -12 : 12, Math.random() > 0.5 ? 6 : -6, Math.random() < 0.4);
        }
        for(const e of [...this.enemies]){
            if(e.hp <= 0){
                this.live.remove(e.mesh);
                this.enemies.splice(this.enemies.indexOf(e), 1);
                this.score += 50;
                sound('enemy_destroy');
                continue;
            }
            const m = e.mesh.position, gap = m.distanceTo(target);
            e.timer -= dt;
            e.hit -= dt;
            e.mesh.rotation.z = Math.max(0, e.hit) * 2;
            e.warning.visible = e.wind > 0;
            if(e.wind > 0){
                e.wind -= dt;
                e.warning.scale.setScalar(1.8 - e.wind * 1.5);
                if(e.wind <= 0){
                    if(e.ranged){
                        const mesh = new T.Mesh(orb, red);
                        mesh.position.copy(m);
                        this.live.add(mesh);
                        this.shots.push({ mesh, v: e.dir.clone().multiplyScalar(9), life: 3 });
                    }else e.lunge = 0.35;
                }
            }else if(e.lunge > 0){
                e.lunge -= dt;
                m.addScaledVector(e.dir, 13 * dt);
                if(gap < 1.1 && clear(m, target)) this.hurt(14, m);
            }else{
                const visible = clear(m, target);
                const goal = waypoint(m, p);
                e.dir.copy(goal).sub(m).setY(0).normalize();
                e.mesh.rotation.y = Math.atan2(e.dir.x, e.dir.z);
                if(!visible || gap > (e.ranged ? 9 : 1.8)) m.addScaledVector(e.dir, (e.ranged ? 2.5 : 3.2) * dt);
                if(visible && e.timer <= 0 && gap < (e.ranged ? 15 : 3.5)){
                    e.wind = e.ranged ? 0.8 : 0.5;
                    e.timer = e.ranged ? 3 : 2;
                    if(e.ranged) e.dir.copy(target).sub(m).normalize();
                    sound('enemy_attack', 0.27, e.ranged ? 1 : 0.7);
                }
            }
            m.y = 1.35 + Math.sin(time * 4 + m.x) * 0.09;
            for(const other of this.enemies){
                if(other === e) continue;
                const offset = m.clone().sub(other.mesh.position).setY(0);
                const distance = offset.length();
                if(distance < 1.45) m.addScaledVector(offset.normalize(), (1.45 - distance) * dt * 4);
            }
            collide(m, 0.45);
        }
        for(const s of [...this.shots]){
            s.life -= dt;
            const m = s.mesh.position.addScaledVector(s.v, dt);
            if(collide(m, 0.1) || m.y < 0) s.life = 0;
            else if(Math.hypot(m.x - p.x, m.z - p.z) < 0.56 && m.y >= p.y && m.y < p.y + this.player.eye + 0.17){
                this.hurt(10, m);
                s.life = 0;
            }
            if(s.life <= 0){
                this.live.remove(s.mesh);
                this.shots.splice(this.shots.indexOf(s), 1);
            }
        }
    }
}
