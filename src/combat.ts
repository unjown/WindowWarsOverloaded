import * as T from 'three';
import { model, sound, beep } from './assets';
import { Controller, clear, collide, range, waypoint } from './motion';
import { armored, configure, tactics, Role } from './variants';
import type { Cargo } from './cargo';
import { Build } from './upgrades';

export type Enemy = { role: Role, maxHp: number, special: number, accessory?: T.Mesh, optional?: boolean, shielded: boolean, boss: boolean, disrupt: boolean, stun: number, radius: number, mesh: T.Group, ranged: boolean, hp: number, timer: number, wind: number, lunge: number, dir: T.Vector3, hit: number, warning: T.Mesh };
type Shot = { disrupt: boolean, mesh: T.Mesh, v: T.Vector3, life: number };
const orb = new T.SphereGeometry(0.18, 10, 8);
const disruptorBand = new T.TorusGeometry(0.79, 0.045, 6, 24);
const red = new T.MeshBasicMaterial({ color: 0xff3415 });
const beam = new T.CylinderGeometry(0.009, 0.016, 1, 5);
const gold = new T.MeshBasicMaterial({ color: 0xffde85 });
export const capacities = [24, 10, 6, 12];

export class Combat{
    enemies: Enemy[] = [];
    shots: Shot[] = [];
    unlocked = new Set([0, 1]);
    escort?: T.Vector3;
    escortHp = 100;
    attached = 0;
    hp = 100;
    score = 0;
    kills = 0;
    invuln = 0;
    selected = 0;
    gun = 0;
    ammo = [...capacities];
    cooldown = 0;
    reload = 0;
    kick = 0;
    marker = 0;
    aimRotation = new T.Quaternion();
    tracer = new T.Mesh(beam, gold);
    pulseCooldown = 0;
    disrupted = false;

    get capacity(){
        return capacities.map(n => n * this.build.effect('mag'));
    }

    pulse(){
        const stun = this.build.effect('pulse', 0);
        if(!stun || this.pulseCooldown > 0) return;
        this.pulseCooldown = 12;
        beep(280, 0.45);
        for(const enemy of this.enemies){
            if(enemy.boss || enemy.mesh.position.distanceTo(this.player.position) > 7) continue;
            enemy.wind = enemy.lunge = 0;
            enemy.stun = stun;
        }
    }
    constructor(private live: T.Group, private player: Controller, private build: Build, private cargo: Cargo){
        live.add(this.tracer);
        this.tracer.visible = false;
    }

    spawnEnemy(x: number, z: number, ranged: boolean, disrupt = false, boss = false, role: Role = 'bug'){
        const mesh = new T.Group(), warning = new T.Mesh(orb, red);
        warning.position.y = 0.88;
        warning.visible = false;
        mesh.add(model('enemy-flying', 1.45, 1.26, 1.1), warning);
        mesh.position.set(x, 1.35, z);
        this.live.add(mesh);
        if(disrupt){
            const band = new T.Mesh(disruptorBand, gold);
            band.rotation.x = Math.PI / 2;
            mesh.add(band);
        }
        const enemy: Enemy = { role: 'bug', maxHp: 4, special: 0, shielded: false, disrupt, boss, stun: 0, radius: Math.hypot(1.45, 1.1) / 2, mesh, ranged, hp: ranged ? 3 : 4, timer: 1.5, wind: 0, lunge: 0, dir: new T.Vector3(), hit: 0, warning };
        configure(enemy, role);
        enemy.maxHp = enemy.hp;
        this.enemies.push(enemy);
        return enemy;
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
        if(this.gun < 0 || this.reload > 0 || this.ammo[this.gun] === this.capacity[this.gun]) return;
        this.reload = 1.05 * this.build.effect('reload');
        sound('weapon_change', 0.5, 0.7);
    }

    fire(camera: T.PerspectiveCamera){
        if(this.gun < 0 || this.cooldown > 0 || this.reload > 0) return;
        if(!this.ammo[this.gun]) return this.refill();
        this.ammo[this.gun]--;
        this.cooldown = [0.105, 0.23, 0.62, 0.42][this.gun] / this.build.effect('clock');
        this.kick = 1;
        sound(this.gun === 1 ? 'blaster' : 'blaster_repeater', this.gun === 2 ? 0.65 : 0.32, [1, 1, 0.58, 1.55][this.gun]);
        this.aimRotation.copy(camera.quaternion);
        const direction = camera.getWorldDirection(new T.Vector3());
        if(this.gun === 2){
            for(let i = 0; i < 6; i++){
                const a = i * Math.PI / 3;
                const offset = new T.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(0.085).applyQuaternion(camera.quaternion);
                this.trace(new T.Ray(camera.position, offset.add(direction).normalize()), false);
            }
        }
        this.trace(new T.Ray(camera.position, direction), true);
    }

    private trace(ray: T.Ray, central: boolean){
        let distance = Math.min(40, range(ray)), victim: Enemy | undefined;
        const point = new T.Vector3();
        for(const e of this.enemies){
            if(!ray.intersectSphere(new T.Sphere(e.mesh.position, e.boss ? 1.24 : Math.min(e.radius * 0.8, 0.73)), point)) continue;
            const t = point.distanceTo(ray.origin);
            if(t >= distance) continue;
            distance = t;
            victim = e;
        }
        if(victim && !victim.shielded){
            if(this.gun === 3){
                for(const enemy of this.enemies){
                    if(enemy.boss || enemy.role === 'node' || enemy.mesh.position.distanceTo(victim.mesh.position) > 3.6) continue;
                    enemy.stun = 0.85;
                    enemy.wind = enemy.lunge = 0;
                    if(enemy.accessory) enemy.accessory.visible = false;
                }
            }
            victim.hp -= [1, 1.5, 0.95, 1.8][this.gun] * (armored(victim, ray.origin) ? 0.16 : 1);
            victim.hit = 0.14;
            this.marker = 0.12;
            sound('enemy_hurt', 0.22);
        }
        if(!central) return;
        const start = new T.Vector3(0.3, -0.22, -0.75).applyQuaternion(this.aimRotation).add(ray.origin);
        this.tracer.material.color.setHex(this.gun === 3 ? 0x60ffff : 0xffde85);
        const end = ray.at(distance, point);
        this.tracer.position.lerpVectors(start, end, 0.5);
        this.tracer.scale.y = start.distanceTo(end);
        this.tracer.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
        this.tracer.visible = true;
    }

    private separate(e: Enemy){
        const m = e.mesh.position, p = this.player.position;
        const margin = e.radius + 0.85;
        const offset = m.clone().sub(p).setY(0);
        if(offset.lengthSq() >= margin * margin) return;
        if(e.role === 'node' || e.role === 'turret'){
            if(!offset.lengthSq()) offset.z = 1;
            const height = p.y;
            p.copy(m).sub(offset.setLength(margin)).setY(height);
            collide(p, 0.4);
            if(Math.hypot(p.x - m.x, p.z - m.z) >= margin - 0.001) return;
        }
        // Search along the clearance circle when the direct push meets a wall.
        const angle = Math.atan2(offset.z, offset.x);
        for(let i = 0; i <= 32; i++){
            const a = angle + Math.ceil(i / 2) * (i % 2 ? -1 : 1) * Math.PI / 16;
            const candidate = new T.Vector3(p.x + margin * Math.cos(a), m.y, p.z + margin * Math.sin(a));
            if(!collide(candidate, 0.45) && clear(m, candidate)){
                m.copy(candidate);
                return;
            }
        }
        const height = p.y;
        if(!offset.lengthSq()) offset.x = 1;
        p.copy(m).sub(offset.setLength(margin)).setY(height);
        collide(p, 0.4);
    }

    shoot(origin: T.Vector3, direction: T.Vector3, disrupt = false){
        const mesh = new T.Mesh(orb, disrupt ? gold : red);
        mesh.position.copy(origin);
        this.live.add(mesh);
        this.shots.push({ mesh, disrupt, v: direction.clone().multiplyScalar(9), life: 3 });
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
                this.ammo[this.gun] = this.capacity[this.gun];
                sound('weapon_change');
            }
        }
        const p = this.player.position;
        const target = p.clone();
        target.y += this.player.eye * 0.8;
        this.pulseCooldown -= dt;
        for(const e of [...this.enemies]){
            if(e.hp <= 0){
                this.live.remove(e.mesh);
                this.enemies.splice(this.enemies.indexOf(e), 1);
                this.kills++;
                this.score += e.boss ? 1000 : 50;
                if(this.hp > 0) this.hp = Math.min(100, this.hp + this.build.effect('heal', 0));
                sound('enemy_destroy');
                continue;
            }
            const m = e.mesh.position;
            if(e.role === 'node'){
                this.separate(e);
                continue;
            }
            const aim = this.escort && e.ranged ? this.escort : target;
            const gap = m.distanceTo(aim);
            e.stun -= dt;
            if(e.stun > 0){
                e.warning.visible = false;
                e.mesh.rotation.z = 0.4;
            }
            if(e.stun > 0 || e.boss){
                this.separate(e);
                continue;
            }
            e.timer -= dt;
            e.hit -= dt;
            e.mesh.rotation.z = Math.max(0, e.hit) * 2;
            e.warning.visible = e.wind > 0;
            if(tactics(e, this.enemies, this.cargo, dt)){
                collide(m, 0.45);
                this.separate(e);
                continue;
            }
            if(e.wind > 0){
                e.wind -= dt;
                e.warning.scale.setScalar(1.8 - e.wind * 1.5);
                if(e.wind <= 0){
                    if(e.ranged){
                        this.shoot(m, e.dir, e.disrupt);
                    }else e.lunge = 0.35;
                }
            }else if(e.lunge > 0){
                e.lunge -= dt;
                m.addScaledVector(e.dir, 13 * dt);
                if(gap < e.radius + 1.22 && clear(m, target)){
                    if(e.role === 'leech'){
                        this.attached++;
                        e.hp = 0;
                    }else this.hurt(e.role === 'crawler' ? 9 : 14, m);
                    e.lunge = 0;
                }
            }else{
                const visible = clear(m, aim);
                const goal = e.role === 'turret' ? aim : waypoint(m, p);
                e.dir.copy(goal).sub(m).setY(0).normalize();
                e.mesh.rotation.y = Math.atan2(e.dir.x, e.dir.z);
                const speed = e.role === 'crawler' || e.role === 'leech' ? 5.4 : e.ranged ? 2.5 : 3.2;
                if(e.role !== 'turret' && (!visible || gap > (e.ranged ? 9 : 1.8))) m.addScaledVector(e.dir, speed * dt);
                if(visible && e.timer <= 0 && gap < (e.ranged ? 15 : 3.5)){
                    e.wind = e.ranged ? 0.8 : 0.5;
                    e.timer = e.ranged ? 3 : 2;
                    if(e.ranged) e.dir.copy(aim).sub(m).normalize();
                    sound('enemy_attack', 0.27, e.ranged ? 1 : 0.7);
                }
            }
            if(e.role === 'turret'){
                this.separate(e);
                continue;
            }
            m.y = (e.role === 'crawler' ? 0.45 : e.role === 'leech' ? 0.78 : 1.35) + Math.sin(time * 4 + m.x) * 0.09;
            for(const other of this.enemies){
                if(other === e) continue;
                const offset = m.clone().sub(other.mesh.position).setY(0);
                const distance = offset.length();
                if(distance < 1.45) m.addScaledVector(offset.normalize(), (1.45 - distance) * dt * 4);
            }
            collide(m, 0.45);
            this.separate(e);
        }
        for(const s of [...this.shots]){
            s.life -= dt;
            const m = s.mesh.position.addScaledVector(s.v, dt);
            if(collide(m, 0.1) || m.y < 0) s.life = 0;
            else if(this.escort && m.distanceTo(this.escort) < 0.65){
                this.escortHp = Math.max(0, this.escortHp - 18);
                s.life = 0;
            }else if(Math.hypot(m.x - p.x, m.z - p.z) < 0.56 && m.y >= p.y && m.y < p.y + this.player.eye + 0.17){
                if(s.disrupt && this.invuln <= 0) this.disrupted = true;
                const forward = new T.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
                const block = this.cargo.mode && forward.dot(s.v.clone().normalize()) < -0.45;
                this.hurt(block ? (this.cargo.mode === 2 ? 2 : 4) : s.disrupt ? 6 : 10, m);
                s.life = 0;
            }
            if(s.life <= 0){
                this.live.remove(s.mesh);
                this.shots.splice(this.shots.indexOf(s), 1);
            }
        }
    }
}
