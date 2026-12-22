import * as T from 'three';
import { crates, model } from './assets';
import { Controller } from './motion';
import { Combat } from './combat';

export class View{
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(62, 1, 0.01, 5);
    weapon = new T.Group();
    rifle = model('blaster-repeater', 0.195);
    pistol = model('blaster', 0.213);
    scatter = new T.Group();
    pulse = new T.Group();
    parcel = model(crates[1], 0.42, 0.32, 0.38);
    heavy = model(crates[2], 0.85, 0.48, 0.46);
    flash = new T.Mesh(new T.OctahedronGeometry(0.075), new T.MeshBasicMaterial({ color: 0xffe58a }));

    constructor(){
        const light = new T.DirectionalLight(0xffeace, 2.3);
        light.position.set(-3, 5, -1);
        this.rifle.rotation.y = this.pistol.rotation.y = Math.PI;
        for(const side of [-1, 1]){
            const barrel = model('blaster-repeater', 0.138);
            barrel.position.x = side * 0.069;
            barrel.rotation.y = Math.PI;
            this.scatter.add(barrel);
        }
        for(const z of [-0.18, -0.12, -0.06]){
            const coil = new T.Mesh(new T.TorusGeometry(0.096, 0.012, 6, 18), new T.MeshBasicMaterial({ color: 0x5aeaff }));
            coil.position.set(0, 0.036, z);
            this.pulse.add(coil);
        }
        this.weapon.add(this.rifle, this.pistol, this.flash, this.pulse, this.scatter);
        this.scene.add(this.weapon, this.parcel, this.heavy, light, new T.HemisphereLight(0xe7f6ff, 0x58627e, 1.25));
    }

    draw(renderer: T.WebGLRenderer, player: Controller, combat: Combat, mode: number, sway = 1){
        const bob = Math.sin(player.stride) * 0.009;
        const tilt = Math.sin(Math.max(0, combat.reload) * Math.PI / 1.05);
        const spread = Math.min(1, this.camera.aspect / 1.45);
        this.weapon.visible = mode !== 2;
        this.rifle.visible = combat.gun === 0 || combat.gun === 3;
        this.pistol.visible = combat.gun === 1;
        this.scatter.visible = combat.gun === 2;
        this.pulse.visible = combat.gun === 3;
        this.flash.material.color.setHex(combat.gun === 3 ? 0x62ffff : 0xffe58a);
        this.weapon.position.set(0.282 * spread + player.sway + bob, -0.212 + bob - tilt * 0.16, -0.565 + combat.kick * 0.06);
        this.weapon.rotation.set(combat.kick * 0.09 + tilt * 0.52, 0.29, -tilt * 0.85);
        this.flash.position.set(0, 0.055, combat.gun ? -0.23 : -0.27);
        this.flash.visible = combat.kick > 0.45;
        this.flash.rotation.z = combat.kick * 10;
        this.parcel.visible = mode === 1;
        this.heavy.visible = mode === 2;
        this.parcel.position.set(-0.43 * spread, -0.37 + bob, -0.68);
        this.heavy.position.set(player.sway, -0.48 + bob, -0.8);
        this.heavy.rotation.z = this.parcel.rotation.z = player.lean.x * 0.12 * sway;
        renderer.clearDepth();
        renderer.render(this.scene, this.camera);
    }
}
