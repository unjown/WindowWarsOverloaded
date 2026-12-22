import * as T from 'three';
import type { Enemy } from './combat';
import type { Cargo } from './cargo';
import { clear, waypoint } from './motion';

export type Role = 'bug' | 'crawler' | 'firewall' | 'leech' | 'turret' | 'support' | 'thief' | 'node';
const plate = new T.BoxGeometry();
const ring = new T.TorusGeometry(0.58, 0.065, 6, 24);
const disk = new T.CylinderGeometry(0.46, 0.66, 0.85, 8);
const casing = new T.MeshStandardMaterial({ color: 0x405064 });
const colors = {
    bug: 0xff612a, crawler: 0xff6538, firewall: 0xff9935, leech: 0xd788ff,
    turret: 0xe74235, support: 0x7dff75, thief: 0xffcf42, node: 0xff472c
};
const barrier = new T.MeshBasicMaterial({ color: 0xff9935, transparent: true, opacity: 0.48 });
const paints = new Map<Role, T.MeshBasicMaterial>();

export function configure(e: Enemy, role: Role){
    e.role = role;
    if(role === 'bug') return;
    const body = e.mesh.children[0];
    if(!paints.has(role)) paints.set(role, new T.MeshBasicMaterial({ color: colors[role] }));
    const paint = paints.get(role);
    function part(geometry: T.BufferGeometry, x: number, y: number, z: number){
        const mesh = new T.Mesh(geometry, paint);
        mesh.position.set(x, y, z);
        e.mesh.add(mesh);
        return mesh;
    }
    e.ranged = ['turret', 'support'].includes(role);
    if(role === 'crawler' || role === 'leech'){
        e.hp = 2;
        e.radius = 0.63;
        body.scale.multiplyScalar(0.65);
        body.scale.y *= 0.74;
        e.warning.position.y = 0.53;
        for(const side of [-1, 1]){
            const leg = part(plate, side * 0.42, -0.12, 0);
            leg.scale.set(0.11, 0.36, 0.62);
            leg.rotation.z = side * 0.55;
        }
        if(role === 'leech') part(ring, 0, 0, 0).rotation.x = Math.PI / 2;
    }else if(role === 'firewall'){
        e.hp = 5;
        const screen = part(plate, 0, 0, 0.62);
        screen.scale.set(1.34, 1.08, 0.06);
        screen.material = barrier;

        e.accessory = screen;
        e.radius = 1;
    }else if(role === 'turret' || role === 'node'){
        e.hp = role === 'node' ? 5 : 3;
        const base = new T.Mesh(disk, casing);
        base.position.y = -0.86;
        e.mesh.add(base);
        part(ring, 0, -1.12, 0).rotation.x = Math.PI / 2;
        if(role === 'node'){
            body.visible = false;
            for(const y of [-0.3, 0, 0.3]) part(ring, 0, y, 0).rotation.x = Math.PI / 2;
            part(plate, 0, 0, 0).scale.set(0.36, 1.05, 0.36);
        }
    }else if(role === 'support'){
        for(const a of [0, Math.PI / 2]) part(plate, 0, 0.86, 0).scale.set(a ? 0.18 : 0.65, a ? 0.65 : 0.18, 0.15);
        e.accessory = part(plate, 0, 0, 0);
        e.accessory.visible = false;
    }else if(role === 'thief'){
        for(const side of [-1, 1]) part(plate, side * 0.58, 0.55, 0).scale.set(0.18, 0.75, 0.28);
    }
}

export function armored(e: Enemy, origin: T.Vector3){
    if(e.role !== 'firewall' || !e.accessory?.visible || e.stun > 0) return false;
    const facing = new T.Vector3(Math.sin(e.mesh.rotation.y), 0, Math.cos(e.mesh.rotation.y));
    return origin.clone().sub(e.mesh.position).normalize().dot(facing) > 0.35;
}

export function tactics(e: Enemy, enemies: Enemy[], cargo: Cargo, dt: number){
    const p = e.mesh.position;
    e.special -= dt;
    if(e.role === 'firewall') e.accessory!.visible = e.wind <= 0 && e.lunge <= 0 && e.timer < 1.2 && e.stun <= 0;
    if(e.role === 'support'){
        const link = e.accessory!;
        link.visible = e.special > 2;
        if(e.special <= 0){
            const ally = enemies.find(a => a !== e && !a.boss && a.hp > 0 && a.hp < a.maxHp && p.distanceTo(a.mesh.position) < 8 && clear(p, a.mesh.position));
            if(ally){
                ally.hp = Math.min(ally.maxHp, ally.hp + 1);
                link.position.copy(e.mesh.worldToLocal(ally.mesh.position.clone())).multiplyScalar(0.5);
                link.scale.set(0.06, 0.06, link.position.length() * 2);
                link.lookAt(ally.mesh.position);
                e.special = 2.5;
            }
        }
    }
    if(e.role !== 'thief') return false;
    const loot = cargo.items.find(item => item.carrier === e);
    const target = loot ?? cargo.items.find(item => !item.carrier && !item.v.lengthSq() && item.tag !== 'Decoy' && p.distanceTo(item.mesh.position) < 12);
    if(!target) return false;
    if(!loot && p.distanceTo(target.mesh.position) < 1.65 && clear(p, target.mesh.position)){
        target.carrier = e;
        target.age = 0;
    }
    const goal = loot ? new T.Vector3(1, 0, -7) : target.mesh.position;
    const dir = waypoint(p, goal).clone().sub(p).setY(0);
    if(dir.length() > 0.3){
        e.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        p.addScaledVector(dir.normalize(), dt * 3.1);
    }
    return true;
}
