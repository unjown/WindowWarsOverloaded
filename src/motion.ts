import { Box3, Ray, Vector3 as Vec } from 'three';

export const solids: Box3[] = [];
export function solid(x: number, z: number, width: number, depth: number, height = 6){
    const box = new Box3(new Vec(x - width / 2, 0, z - depth / 2), new Vec(x + width / 2, height, z + depth / 2));
    solids.push(box);
    return box;
}

export function collide(p: Vec, radius: number){
    let touched = false;
    for(const { min, max } of solids){
        if(min.y > 0 || p.y >= max.y) continue;
        const dx = p.x - (min.x + max.x) / 2, dz = p.z - (min.z + max.z) / 2;
        const ox = (max.x - min.x) / 2 + radius - Math.abs(dx);
        const oz = (max.z - min.z) / 2 + radius - Math.abs(dz);
        if(ox <= 0 || oz <= 0) continue;
        if(ox < oz) p.x += (Math.sign(dx) || 1) * ox;
        else p.z += (Math.sign(dz) || 1) * oz;
        touched = true;
    }
    return touched;
}

const point = new Vec();
export function range(ray: Ray, padding = 0){
    let distance = Infinity;
    for(const box of solids){
        if(box.min.y > 0) continue;
        const bounds = padding ? box.clone().expandByScalar(padding) : box;
        if(ray.intersectBox(bounds, point)) distance = Math.min(distance, ray.origin.distanceTo(point));
    }
    return distance;
}

export function clear(a: Vec, b: Vec, padding = 0){
    return range(new Ray(a, b.clone().sub(a).normalize()), padding) >= a.distanceTo(b);
}

// Shared reverse breadth-first search from the courier's nearest open cell.
const cells: Vec[] = [];
const links = new Map<Vec, Vec[]>(), next = new Map<Vec, Vec>();
export function buildPaths(){
    cells.length = 0;
    links.clear();
    next.clear();
    destination = undefined;
    for(let x = -17; x <= 17; x++){
        for(let z = -11; z <= 11; z++){
            const cell = new Vec(x, 0, z);
            if(!collide(cell, 0.53)) cells.push(cell);
        }
    }
    for(const cell of cells) links.set(cell, cells.filter(v => v.distanceToSquared(cell) === 1));
}

function nearest(p: Vec){
    return cells.reduce((best, v) => p.distanceToSquared(v) < p.distanceToSquared(best) ? v : best);
}

let destination: Vec | undefined;
export function waypoint(p: Vec, goal: Vec){
    if(clear(p, goal, 0.45)) return goal;
    const root = nearest(goal);
    if(destination !== root){
        next.clear();
        destination = root;
        next.set(root, root);
        const queue = [root];
        for(const node of queue){
            for(const adjacent of links.get(node)!){
                if(next.has(adjacent)) continue;
                next.set(adjacent, node);
                queue.push(adjacent);
            }
        }
    }
    let target = nearest(p);
    if(!clear(p, target, 0.42)){
        const open = cells.filter(cell => cell.distanceToSquared(p) < 9 && clear(p, cell, 0.42));
        if(open.length) target = open.reduce((a, b) => a.distanceToSquared(p) < b.distanceToSquared(p) ? a : b);
    }
    for(let i = 0; i < 4; i++){
        const step = next.get(target);
        if(!step || !clear(p, step, 0.43)) break;
        target = step;
    }
    return target;
}

export const keys = new Set<string>();
export const up = new Vec(0, 1, 0);
export class Controller{
    position = new Vec(0, 0, 9);
    velocity = new Vec();
    lean = new Vec();
    leanV = new Vec();
    yaw = 0;
    pitch = -0.09;
    lift = 0;
    eye = 1.63;
    jumpBuffer = 0;
    stride = 0;
    sway = 0;

    look(dx: number, dy: number, sensitivity: number){
        this.yaw -= dx * sensitivity;
        this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch - dy * sensitivity));
        this.sway = Math.max(-0.035, Math.min(0.035, this.sway - dx * 0.0004));
    }

    step(dt: number, load: number){
        const crouch = keys.has('KeyC') || keys.has('ControlLeft');
        const speed = crouch ? 3 : keys.has('ShiftLeft') ? 10 / (1 + load * 0.035) : 6.6;
        const move = new Vec(+keys.has('KeyD') - +keys.has('KeyA'), 0, +keys.has('KeyS') - +keys.has('KeyW'));
        move.normalize().applyAxisAngle(up, this.yaw).multiplyScalar(speed / (1 + load * 0.045));
        const previous = this.velocity.clone();
        this.velocity.lerp(move, 1 - Math.exp(-dt * 20 / (1 + load * 0.07)));
        this.leanV.addScaledVector(previous.sub(this.velocity), 0.14 + load * 0.01);
        this.leanV.addScaledVector(this.lean, -30 * dt).multiplyScalar(Math.exp(-3 * dt));
        this.lean.addScaledVector(this.leanV, dt).clampLength(0, 0.8);
        const p = this.position;
        const jump = this.jumpBuffer > 0 && p.y === 0 && !crouch;
        if(jump){
            this.lift = 7;
            this.jumpBuffer = 0;
        }
        this.jumpBuffer -= dt;
        this.lift -= 22 * dt;
        p.y = Math.max(0, p.y + this.lift * dt);
        if(!p.y) this.lift = 0;
        p.addScaledVector(this.velocity, dt);
        collide(p, 0.4);
        this.eye += ((crouch ? 0.97 : 1.63) - this.eye) * (1 - Math.exp(-18 * dt));
        this.sway *= Math.exp(-10 * dt);
        if(!p.y) this.stride += this.velocity.length() * dt * 1.65;
        return jump;
    }
}
