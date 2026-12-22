import * as T from 'three';
import { model } from './assets';
import { solid, buildPaths } from './motion';

export const dock = new T.Vector3(0, 0, -9);
const unit = new T.BoxGeometry();
const materials = new Map<number, T.Material>();
export let hall = new T.Group();
export function panel(x: number, y: number, z: number, w: number, h: number, d: number, finish: number | T.Material){
    if(typeof finish === 'number' && !materials.has(finish)) materials.set(finish, new T.MeshStandardMaterial({ color: finish }));
    const mesh = new T.Mesh(unit, typeof finish === 'number' ? materials.get(finish) : finish);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = y < 4 && h < 5;
    mesh.receiveShadow = true;
    hall.add(mesh);
    return mesh;
}

function paint(draw: (c: CanvasRenderingContext2D) => void, width = 512, height = 512){
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d')!);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
}

export function sign(label: string, x: number, y: number, z: number, yaw: number, color: string, width = 4){
    const map = paint(c => {
        c.fillStyle = color;
        c.fillRect(0, 0, 1024, 168);
        c.fillStyle = '#101c27';
        c.font = '1000 115px Arial';
        c.textAlign = 'center';
        c.fillText(label, 512, 126, 960);
    }, 1024, 168);
    const face = new T.Mesh(new T.PlaneGeometry(width, width * 0.164), new T.MeshBasicMaterial({ map }));
    face.position.set(x, y, z);
    face.rotation.y = yaw;
    hall.add(face);
}

export function floor(){
    const map = paint(c => {
        c.fillStyle = '#414e5d';
        c.fillRect(0, 0, 3600, 2400);
        for(let i = 0; i < 125000; i++){
            c.fillStyle = i % 2 ? '#ffffff09' : '#00000012';
            c.fillRect(Math.random() * 3600, Math.random() * 2400, 2, 2);
        }
        for(const x of [600, 1800, 3000]){
            const tint = x === 600 ? '#ed8241' : x === 1800 ? '#59e7bd' : '#65b6ee';
            c.fillStyle = '#283442';
            c.fillRect(x - 165, 0, 330, 2400);
            for(const edge of [-166, 160]){
                c.fillStyle = tint;
                c.fillRect(x + edge, 0, 6, 2400);
                for(let y = 0; y < 2400; y += 35){
                    c.fillStyle = '#172430';
                    c.fillRect(x + edge - 12, y, 30, 6);
                }
            }
            for(const z of [600, 1800]){
                c.fillStyle = '#526272';
                c.fillRect(x - 600, z - 150, 1200, 300);
                c.fillStyle = tint;
                for(const offset of [-151, 145]) c.fillRect(x - 600, z + offset, 1200, 6);
                c.fillStyle = '#dae3df';
                c.font = '900 95px Arial';
                c.textAlign = 'center';
                c.fillText(x === 1800 ? 'SHIP' : x === 600 ? '01' : '02', x + 218, z + 45);
                for(const dy of [-90, -50]){
                    c.beginPath();
                    c.moveTo(x + 161, z + dy + 26);
                    c.lineTo(x + 218, z + dy);
                    c.lineTo(x + 275, z + dy + 26);
                    c.strokeStyle = tint;
                    c.lineWidth = 12;
                    c.stroke();
                }
            }
        }
        for(const x of [600, 1800, 3000]){
            for(const z of [300, 900, 1500, 2100]){
                const glow = c.createRadialGradient(x, z, 0, x, z, 510);
                glow.addColorStop(0, '#aeddff3d');
                glow.addColorStop(1, '#14182a55');
                c.fillStyle = glow;
                c.fillRect(x - 600, z - 300, 1200, 600);
            }
        }
        for(const x of [600, 1800, 3000]){
            for(const z of [600, 1800]){
                for(const s of [-1, 1]){
                    c.fillStyle = '#192635';
                    c.fillRect(x + s * 345 - 10, z - 136, 20, 272);
                    c.fillStyle = '#eeb452';
                    for(let j = 0; j < 12; j++) c.fillRect(x + s * 345 - 9, z - 130 + j * 22, 18, 11);
                }
            }
        }
    }, 3600, 2400);
    const ground = new T.Mesh(new T.PlaneGeometry(36, 24), new T.MeshStandardMaterial({ map }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    hall.add(ground);
}

export function buildArena(scene: T.Scene){
    scene.background = new T.Color(0x253647);
    scene.fog = new T.FogExp2(0x36485f, 0.026);
    const key = new T.DirectionalLight(0xfff1dc, 1.85);
    key.position.set(8, 26, 9);
    key.castShadow = true;
    Object.assign(key.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, far: 60 });
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.normalBias = 0.024;
    scene.add(hall, key, new T.HemisphereLight(0xe3f5ff, 0x7687a7, 1.05));
    floor();
    const steel = 0x233141, ivory = 0xb8c6cd;
    const strip = new T.MeshBasicMaterial({ color: 0xe2faff });
    const green = new T.MeshBasicMaterial({ color: 0x52ffbf });
    const rack = new T.MeshBasicMaterial({ map: paint(c => {
        c.fillStyle = '#101b26';
        c.fillRect(0, 0, 512, 512);
        for(let i = 0; i < 18; i++){
            const y = i * 28 + 6;
            c.fillStyle = '#344354';
            c.fillRect(14, y, 484, 23);
            c.fillStyle = '#14202d';
            for(let j = 0; j < 38; j++) c.fillRect(60 + j * 9, y + 4, 5, 14);
            for(let j = 0; j < 5; j++){
                c.fillStyle = Math.random() < 0.4 ? '#67ead5' : '#597186';
                c.fillRect(410 + j * 14, y + 8, 8, 6);
            }
            c.fillStyle = '#f59940';
            c.fillRect(22, y + 4, 12, 14);
        }
    }) });
    panel(0, 6, 0, 36, 0.25, 24, steel);
    function wall(x: number, z: number, w: number, d: number, tint: number){
        solid(x, z, w, d);
        panel(x, 3, z, w, 6, d, ivory);
        for(const [y, h, color] of [[0.58, 1.16, steel], [1.35, 0.3, tint], [4.9, 2.1, steel]]){
            panel(x, y, z, w + 0.05, h, d + 0.05, color);
        }
    }
    function prop(name: string, x: number, z: number, w: number, h: number, d: number){
        const object = model(name, w, h, d);
        object.position.set(x, h / 2, z);
        object.traverse(child => {
            child.castShadow = true;
            child.receiveShadow = true;
        });
        hall.add(object);
        solid(x, z, w, d, h);
    }
    const bulkhead = new T.MeshStandardMaterial({ map: paint(c => {
        c.fillStyle = '#778b9c';
        c.fillRect(0, 0, 512, 512);
        c.fillStyle = '#263446';
        c.fillRect(5, 115, 502, 306);
        c.fillStyle = '#b3c2c8';
        c.beginPath();
        for(const [x, y] of [[9, 119], [455, 119], [503, 167], [503, 417], [57, 417], [9, 369]]) c.lineTo(x, y);
        c.fill();
        c.fillStyle = '#4c6271';
        for(let i = 0; i < 10; i++) c.fillRect(48 + i * 15, 148, 9, 39);
        c.fillRect(380, 360, 97, 22);
        c.fillStyle = '#dae3e7';
        c.font = 'bold 16px monospace';
        c.fillText('WW   /   09', 382, 377, 91);
    }) });
    for(const s of [-1, 1]){
        for(let x = -16; x <= 16; x += 4){
            if(s > 0 && x === 0) continue;
            panel(x, 2.65, s * 11.96, 3.98, 2.27, 0.05, bulkhead);
            panel(x, 3.98, s * 11.87, 2.3, 0.08, 0.15, strip);
        }
        for(let z = -10; z <= 10; z += 4){
            panel(s * 17.96, 2.65, z, 0.05, 2.27, 3.98, bulkhead);
            panel(s * 17.87, 3.98, z, 0.15, 0.08, 2.3, strip);
        }
        const tint = s < 0 ? 0xee712b : 0x2284b9;
        if(s < 0) wall(0, -12.25, 36, 0.5, steel);
        wall(s * 10, 12.25, 16, 0.5, steel);
        wall(s * 4.25, 16, 0.5, 8, steel);
        wall(s * 18.25, 0, 0.5, 24, tint);
        wall(s * 6, 0, 0.6, 7, tint);
        prop('drill_structure', s * 15, 0, 4, 5.5, 5);
        for(const z of [-10.25, 10.25]) wall(s * 6, z, 0.6, 3.5, tint);
        for(const z of [-6, 6]){
            sign(s < 0 ? '01   /   STORAGE' : '02   /   COMPUTE', s * 12, 4.03, Math.sign(z) * 8.42, z < 0 ? 0 : Math.PI, s < 0 ? '#ffaa44' : '#79cdff', 5.8);
            panel(s * 6, 4.85, z, 0.9, 2.3, 5, steel);
            panel(s * 6, 3.7, z, 0.95, 0.08, 4.8, strip);
            sign(s < 0 ? '01   STORAGE' : '02   COMPUTE', s * 5.53, 4.25, z, -s * Math.PI / 2, s < 0 ? '#ffa344' : '#87d5ff');
            sign(z < 0 ? '03   CORE' : '00   TRANSIT', s * 6.47, 4.25, z, s * Math.PI / 2, '#60ffc4');
            if(s > 0){
                panel(13.9, 1.7, z / 2, 2, 3.4, 0.65, rack);
                solid(13.9, z / 2, 2, 0.65);
            }
            prop(s < 0 ? 'cargo_A_stacked' : 'containers_A', s * 9, z / 2, 2.8, 2.3, 2.6);
            prop('structure_tall', s * 16, z, 2, 4.5, 2);
        }
        for(const z of [-2, 0, 2]){
            panel(s * 5.02, 1.9, z, 1.45, 3.8, 1.95, rack);
            solid(s * 5.02, z, 1.45, 1.95);
            for(const y of [0.16, 3.7]) panel(s * 5, y, z, 1.58, 0.25, 1.98, steel);
            for(const side of [-1, 1]) panel(s * 4.27, 1.9, z + side * 0.92, 0.14, 3.6, 0.09, 0x52667c);
            panel(s * 4.19, 3.69, z, 0.04, 0.055, 1.25, strip);
        }
        for(const z of [-10, 10]){
            prop('cargo_A_stacked', s * 3.9, z, 2.5, 2.6, 2.4);
            prop('cargodepot_A', s * 12, z, 6, 3.5, 3);
        }
        for(const z of [-8.5, -3.5, 3.5, 8.5]){
            panel(s * 6, 2.65, z, 1.15, 5.3, 0.62, steel);
            panel(s * 6, 2.05, z, 1.18, 3, 0.46, tint);
            solid(s * 6, z, 1.15, 0.62);
        }
    }
    for(const x of [-12, 0, 12]){
        for(const z of [-9, -3, 3, 9]){
            panel(x, 5.29, z, 12, 0.42, 0.55, 0x455666);
            for(const offset of [-3, 3]){
                panel(x + offset, 5.02, z, 0.64, 0.21, 4.9, 0x101926);
                panel(x + offset, 4.9, z, 0.38, 0.05, 4.5, strip);
            }
        }
        for(const offset of [-1, 0, 1]){
            const pipe = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 24, 12), new T.MeshStandardMaterial({ color: offset ? 0x718292 : 0xd56d32 }));
            pipe.rotation.x = Math.PI / 2;
            pipe.position.set(x + offset * 0.39, 5.02, 0);
            hall.add(pipe);
        }
        const lamp = new T.PointLight(x < 0 ? 0xff8339 : x ? 0x54baff : 0x4affba, 42, 9);
        lamp.position.set(x, 2.9, x ? 0 : -7);
        hall.add(lamp);
    }
    prop('cargodepot_A', 0, -10, 4.8, 3, 3);
    for(const s of [-1, 1]){
        panel(s * 2.3, 1.75, -8.42, 0.16, 3.5, 0.17, green);
        const beacon = model('lights', 0.8, 2.2, 0.6);
        beacon.position.set(s * 2, 1.1, -8.6);
        hall.add(beacon);
    }
    sign('DELIVERY', 0, 3.45, -8.3, 0, '#5affbb', 4.8);
    wall(0, 20.25, 9, 0.5, steel);
    panel(0, -0.11, 16, 8, 0.22, 8, 0x354457);
    panel(0, 5, 16, 8, 0.3, 8, steel);
    panel(0, 4.3, 12.25, 4, 1.5, 0.5, steel);
    for(const s of [-1, 1]){
        panel(1.8 * s, 4.8, 16, 0.38, 0.07, 6, strip);
        panel(1.8 * s, 0.012, 16, 0.08, 0.02, 7, green);
        panel(s * 6.34, 1.4, 0, 0.12, 1.8, 3.5, steel);
        sign('UPLOAD', s * 6.42, 1.6, 0, s * Math.PI / 2, '#62ffbc', 3);
        sign('UPLOAD', s * 6.42, 3.1, 0, s * Math.PI / 2, '#62ffbc', 3);
    }
    sign('DEPLOY', 0, 4, 12.55, 0, '#62ffbc', 3);
    sign('01 STORAGE    /    02 COMPUTE    /    03 CORE', 0, 2.8, 19.92, Math.PI, '#c6deeb', 7);
    panel(-3.84, 1.6, 16, 0.25, 2.6, 4.8, steel);
    for(const [i, text] of ['DISPATCH', '01   Upload 5 files', '02   2 modules + 2 dependencies', '03   Compile and submit'].entries()){
        sign(text, -3.69, 2.55 - i * 0.61, 16, Math.PI / 2, i ? '#d1e5ef' : '#62ffbc', 3.55);
    }
    sign('1   /   2     ARMORY', 3.9, 2.62, 16, -Math.PI / 2, '#ffc45e', 3.4);
    for(const [i, name] of ['blaster-repeater', 'blaster'].entries()){
        const gun = model(name, 0.52);
        gun.position.set(3.57, 1.85 - i * 0.76, 16);
        hall.add(gun);
    }
    sign('03   SYSTEM CORE', 0, 4.23, -3.3, 0, '#99d9ff', 5);
    panel(0, 4.55, -3.6, 11.6, 1.9, 0.4, steel);
    panel(-3.7, 1.3, -5.75, 0.6, 2.6, 2.5, steel);
    solid(-3.7, -5.75, 0.6, 2.5);
    sign('COMPILE', -3.36, 1.65, -5.75, Math.PI / 2, '#62ffbc', 2.35);
    sign('COMPILE', -3.7, 2.85, -4.4, 0, '#62ffbc', 2.1);
    solid(0, -8.32, 2.45, 0.24, 2.1);
    panel(0, 1.46, -8.32, 2.45, 1.25, 0.24, steel);
    sign('↑  UPLOAD', 0, 1.56, -8.19, 0, '#62ffbc', 2.15);
    for(let i = 0; i < 9; i++) panel((i - 4) * 0.23, 1.14, -8.18, 0.17, 0.09, 0.05, green);
    buildPaths();
}


export function selectHall(group: T.Group){
    hall = group;
}
