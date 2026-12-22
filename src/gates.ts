import { MeshBasicMaterial } from 'three';
import { beep } from './assets';
import { buildPaths, solid } from './motion';
import { panel } from './world';

function door(index: number, x: number, z: number, horizontal = false, span = 5){
    const light = new MeshBasicMaterial();
    const w = horizontal ? span : 0.32, d = horizontal ? 0.32 : span;
    const box = solid(x, z, w, d);
    const slab = panel(x, 1.81, z, w, 3.62, d, 0x304153);
    const bands = [0.28, 2.7, 3.3].map(y => panel(x, y, z, w + 0.04, 0.085, d + 0.04, light));
    panel(x, 3.54, z, w + 0.12, 0.14, d + 0.12, light);
    let lift = 0, unlocked = false;
    return (stage: number, dt: number, sealed = false) => {
        const open = index === -1 ? stage === 0 && !sealed : stage >= index;
        if(unlocked !== open && dt) beep(open ? 824 : 240, 0.25);
        unlocked = open;
        light.color.setHex(open || (index === -1 && stage < 0) ? 0x54ffc7 : 0xffab35);
        const previous = lift;
        lift = open ? Math.min(4, lift + dt * 6) : 0;
        slab.position.y = 1.81 + lift;
        bands.forEach((mesh, i) => mesh.position.y = [0.28, 2.7, 3.3][i] + lift);
        box.min.y = lift === 4 ? 9 : 0;
        return (previous === 4) !== (lift === 4);
    };
}

export function createGates(){
    const doors = [door(-1, 0, 12.25, true, 4), door(0, -6, 6), door(1, 6, 6),
        door(2, -6, -6), door(2, 6, -6), door(2, 0, -3.55, true, 11.6)];
    return (stage: number, dt: number, sealed = false) => {
        if(doors.map(update => update(stage, dt, sealed)).some(Boolean) || !dt) buildPaths();
    };
}
