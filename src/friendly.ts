import * as T from 'three';
import { model } from './assets';

export function friendly(name: string, color: string){
    const bot = model('enemy-flying', 0.92, 0.84, 0.8);
    bot.traverse(node => {
        if(node.name.startsWith('blaster')) node.visible = false;
    });
    const rig = new T.Group();
    rig.position.copy(bot.position);
    rig.rotation.y = bot.rotation.y;
    const trim = new T.MeshBasicMaterial({ color });
    const badge = new T.Mesh(new T.TorusGeometry(0.45, 0.032, 8, 28), trim);
    badge.rotation.x = Math.PI / 2;
    badge.position.y = -0.38;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 192;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#091827';
    c.strokeStyle = color;
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.beginPath();
    c.roundRect(6, 6, 244, 180, 42);
    c.fill();
    c.stroke();
    for(const x of [78, 178]){
        c.beginPath();
        if(name === 'PROXY') c.arc(x, 88, 23, Math.PI, 2 * Math.PI);
        else if(name === 'PATCH' && x === 178){
            c.moveTo(x - 14, 82);
            c.lineTo(x + 14, 76);
        }else{
            c.moveTo(x, 63);
            c.lineTo(x, 88);
        }
        c.stroke();
        if(name === 'CACHE') c.strokeRect(x - 35, 45, 70, 60);
    }
    c.beginPath();
    c.arc(128, 104, 42, 0.24 * Math.PI, 0.76 * Math.PI);
    c.stroke();
    const face = new T.CanvasTexture(canvas);
    face.colorSpace = T.SRGBColorSpace;
    const screen = new T.Mesh(new T.PlaneGeometry(0.64, 0.48), new T.MeshBasicMaterial({ map: face, transparent: true }));
    screen.position.set(0, -0.09, 0.41);
    rig.add(badge, screen);
    if(name === 'PATCH' || name === 'CACHE'){
        const cap = new T.Mesh(new T.CylinderGeometry(0.29, 0.39, 0.14, 12), trim);
        cap.position.y = 0.26;
        rig.add(cap);
    }else{
        const halo = badge.clone();
        halo.position.y = 0.48;
        halo.scale.setScalar(0.62);
        rig.add(halo);
    }
    rig.add(bot);
    return rig;
}
