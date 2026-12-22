import * as T from 'three';
import { beep } from './assets';
import { Combat, Enemy } from './combat';
import { Controller, up } from './motion';

const ring = new T.RingGeometry(2.35, 2.55, 48);
const warning = new T.MeshBasicMaterial({ color: 0xff4925, side: T.DoubleSide });
const shield = new T.TorusGeometry(1.08, 0.037, 6, 40);
export const bossHealth = 62;

export class SystemCrash{
    enemy: Enemy;
    zone = new T.Mesh(ring, warning);
    timer = 2;
    pattern = 0;
    fused = false;
    aim = new T.Vector3();
    alert = '';

    constructor(private combat: Combat, private player: Controller, live: T.Group){
        this.enemy = combat.spawnEnemy(0, 1, true, false, true);
        const { mesh } = this.enemy;
        mesh.scale.setScalar(1.55);
        this.enemy.radius *= 1.55;
        this.enemy.hp = bossHealth;
        for(const angle of [-0.55, 0.55]){
            const halo = new T.Mesh(shield, warning);
            halo.rotation.y = angle;
            mesh.add(halo);
        }
        this.zone.rotation.x = -Math.PI / 2;
        this.zone.visible = false;
        live.add(this.zone);
    }

    step(dt: number){
        const e = this.enemy, m = e.mesh.position, p = this.player.position;
        if(!this.fused && e.hp <= bossHealth / 2){
            e.hp = bossHealth / 2;
            e.shielded = true;
        }
        if(e.hp <= 0){
            this.zone.visible = false;
            this.alert = '';
            return;
        }
        this.timer -= dt;
        m.y = 1.8 + Math.sin(this.timer * 3) * 0.18;
        e.mesh.rotation.y = Math.atan2(p.x - m.x, p.z - m.z);
        if(this.timer <= 1.3 && !this.alert){
            this.aim.copy(p).setY(p.y + 1.2).sub(m).normalize();
            this.zone.position.set(p.x, 0.045, p.z);
            this.zone.visible = this.pattern % 2 === 0;
            this.alert = this.zone.visible ? 'Exit red circle' : 'Volley · strafe';
            e.warning.visible = true;
            beep(360, 0.32);
        }
        if(this.timer > 0) return;
        if(this.zone.visible){
            if(Math.hypot(p.x - this.zone.position.x, p.z - this.zone.position.z) < 2.5){
                this.combat.hurt(18, m);
                this.combat.disrupted = true;
            }
        }else{
            for(let i = -2; i <= 2; i++) this.combat.shoot(m, this.aim.clone().applyAxisAngle(up, i * 0.19), i === 0);
        }
        e.warning.visible = this.zone.visible = false;
        this.alert = '';
        this.pattern++;
        this.timer = e.hp < bossHealth / 2 ? 2.6 : 3.4;
    }
}
