import * as T from 'three';
import { beep } from './assets';
import { Combat, Enemy } from './combat';
import { Controller, up } from './motion';

const ring = new T.RingGeometry(2.35, 2.55, 48);
const warning = new T.MeshBasicMaterial({ color: 0xff4925, side: T.DoubleSide });
const caution = new T.MeshBasicMaterial({ color: 0xffbf39, side: T.DoubleSide });
const hot = new T.MeshBasicMaterial({ color: 0xff3924, transparent: true, opacity: 0.64 });
const disc = new T.CircleGeometry(1.55, 40);
const shield = new T.TorusGeometry(1.08, 0.037, 6, 40);
export const bossHealth = 62;

export class SystemCrash{
    enemy: Enemy;
    zone = new T.Mesh(ring, warning);
    timer = 2;
    pattern = 0;
    hazards: { mesh: T.Mesh, life: number }[] = [];
    private layers: T.Mesh[] = [];
    private siren?: T.PointLight;
    private alarmTime = 0;
    private laneTime = 0;
    private danger = new T.Mesh(disc, hot);
    leech = false;
    dropped = false;
    fused = false;
    aim = new T.Vector3();
    alert = '';

    constructor(private combat: Combat, private player: Controller, private live: T.Group, private sector = 0){
        this.fused = sector === 1 || sector === 3;
        this.enemy = combat.spawnEnemy(0, 1, true, false, true);
        const { mesh } = this.enemy;
        mesh.scale.setScalar(1.55);
        this.enemy.radius *= 1.55;
        this.enemy.hp = bossHealth;
        for(const angle of sector === 1 ? [-0.85, 0, 0.85] : [-0.55, 0.55]){
            const halo = new T.Mesh(shield, warning);
            halo.rotation.y = angle;
            mesh.add(halo);
            this.layers.push(halo);
        }
        this.zone.rotation.x = -Math.PI / 2;
        this.zone.visible = false;
        live.add(this.zone);
    }

    setProtection(count: number){
        this.enemy.shielded = count > 0;
        this.layers.forEach((layer, index) => layer.visible = index < count);
    }

    startExtraction(){
        this.siren = new T.PointLight(0xff321b, 0, 12);
        this.zone.material = caution;
        this.zone.scale.setScalar(0.64);
        this.danger.rotation.x = -Math.PI / 2;
        this.danger.visible = false;
        this.live.add(this.siren, this.danger);
        this.alert = '';
        beep(740, 0.32);
    }

    extractionStep(dt: number, carrying: boolean){
        if(!this.siren) return;
        this.alarmTime += dt;
        const pulse = Math.sin(this.alarmTime * Math.PI);
        this.siren.intensity = 115 + pulse * 88;
        this.siren.position.set(0, 3.8, this.player.position.z);
        if(this.alarmTime < 8 && this.alarmTime % 1 < dt) beep(pulse > 0 ? 620 : 820, 0.28, 0.04);
        if(!carrying) return;
        this.laneTime += dt;
        // One side at a time, with the opposite lane always open.
        const cycle = Math.floor(this.laneTime / 3.6);
        const age = this.laneTime % 3.6;
        const x = cycle % 2 ? -1.45 : 1.45;
        const z = cycle % 2 ? -2.2 : 2.2;
        this.zone.position.set(x, 0.07, z);
        this.danger.position.copy(this.zone.position);
        this.zone.visible = age < 1.35;
        this.danger.visible = age >= 1.35 && age < 3;
        if(this.danger.visible && this.player.position.distanceTo(this.danger.position) < 1.55){
            this.combat.hurt(6, this.danger.position);
        }
    }

    stopExtraction(){
        this.siren?.removeFromParent();
        this.danger.removeFromParent();
        this.zone.visible = false;
    }

    step(dt: number){
        const e = this.enemy, m = e.mesh.position, p = this.player.position;
        if(!this.fused && e.hp <= bossHealth / 2){
            e.hp = bossHealth / 2;
            e.shielded = true;
        }
        if(e.hp <= 0){
            for(const hazard of this.hazards) this.live.remove(hazard.mesh);
            this.hazards = [];
            this.zone.visible = false;
            this.alert = '';
            return;
        }
        for(const hazard of [...this.hazards]){
            hazard.life -= dt;
            if(hazard.life <= 0){
                this.live.remove(hazard.mesh);
                this.hazards.splice(this.hazards.indexOf(hazard), 1);
            }else if(hazard.life < 6 && hazard.mesh.position.distanceTo(p) < 2.25) this.combat.hurt(7, m);
        }
        this.timer -= dt;
        m.y = 1.8 + Math.sin(this.timer * 3) * 0.18;
        e.mesh.rotation.y = Math.atan2(p.x - m.x, p.z - m.z);
        if(this.timer <= 1.3 && !this.alert){
            this.aim.copy(p).setY(p.y + 1.2).sub(m).normalize();
            this.zone.position.set(p.x, 0.045, p.z);
            this.zone.visible = this.sector === 3 || this.pattern % 2 === 0;
            this.alert = this.zone.visible ? 'Exit red circle' : 'Volley · strafe';
            if(this.sector === 1 && this.zone.visible) this.alert = 'RAM parasite / move or purge with Q';
            e.warning.visible = true;
            beep(360, 0.32);
        }
        if(this.timer > 0) return;
        if(this.zone.visible){
            if(this.sector === 3){
                const mesh = this.zone.clone();
                mesh.scale.setScalar(0.92);
                this.live.add(mesh);
                this.hazards.push({ mesh, life: 6.8 });
            }
            if(Math.hypot(p.x - this.zone.position.x, p.z - this.zone.position.z) < 2.5){
                if(this.sector === 1) this.leech = true;
                this.combat.hurt(this.sector === 1 ? 10 : 18, m);
                this.combat.disrupted = true;
            }
        }else{
            for(let i = -2; i <= 2; i++) this.combat.shoot(m, this.aim.clone().applyAxisAngle(up, i * 0.19), i === 0);
        }
        e.warning.visible = this.zone.visible = false;
        this.alert = '';
        this.pattern++;
        this.timer = this.sector === 3 ? Math.max(1.85, 3 - this.pattern * 0.23) : e.hp < bossHealth / 2 ? 2.6 : 3.4;
    }
}
