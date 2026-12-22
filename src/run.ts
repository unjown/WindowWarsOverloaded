import { Group, Vector3 } from 'three';
import { beep } from './assets';
import { SystemCrash } from './boss';
import { Cargo } from './cargo';
import { Combat } from './combat';
import { DEADLINE } from './config';
import { Encounters } from './encounters';
import { Controller } from './motion';
import { compiler, compileSeconds, Objectives } from './objectives';
import { Build, Upgrade, upgrades } from './upgrades';

export class Run{
    mission = new Objectives();
    build = new Build();
    player = new Controller();
    cargo: Cargo;
    combat: Combat;
    encounters: Encounters;
    boss?: SystemCrash;
    choices: Upgrade[] = [];
    rerolls = 0;
    time = DEADLINE;
    deployed = false;
    sealed = false;
    cleared = false;
    bonusTimer = 0;
    readonly seed = crypto.getRandomValues(new Uint32Array(1))[0];
    private randomState = this.seed;
    private random = () => {
        this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
        return this.randomState / 4294967296;
    };

    constructor(private live: Group){
        this.player.position.set(0, 0, 18.6);
        this.cargo = new Cargo(live, this.player, this.build);
        this.combat = new Combat(live, this.player, this.build);
        this.encounters = new Encounters(this.combat, this.player, this.random);
        this.cargo.add(0, -1, 16);
        this.cargo.add(1, 1.5, 15);
        this.cargo.add(2, -2.1, 14.6);
    }

    get stage(){
        return this.deployed ? this.mission.index : -1;
    }

    get byCompiler(){
        return this.player.position.distanceTo(compiler) < 2.35;
    }

    get byDoor(){
        return Math.abs(this.player.position.x) < 2 && this.player.position.z < 14.3;
    }

    activate(){
        const { mission, cargo } = this;
        const i = mission.index;
        mission.status[i] = 'active';
        cargo.terminal.copy(mission.current.terminal);
        this.encounters = new Encounters(this.combat, this.player, this.random);
        this.cleared = false;
        if(i === 0){
            for(const [x, z] of [[-9, 6], [-12, 4], [-12, 0], [-12, -5], [-8, -6], [-15, 5]]) cargo.add(0, x, z);
        }else if(i === 1){
            cargo.add(1, 9, 6);
            cargo.add(1, 12, -5);
            cargo.add(2, 12, 3);
            cargo.add(2, 8, -6);
        }
        if(i < 2) cargo.add(1, i ? 15 : -15, this.random() < 0.5 ? -4 : 4, 'Feature');
        beep(640);
    }

    interact(){
        const { mission, cargo, combat } = this;
        if(!this.deployed && this.byDoor){
            cargo.clearPractice();
            this.deployed = true;
            mission.status[0] = 'available';
            return;
        }
        if(this.boss?.enemy.shielded && this.byCompiler){
            const fuse = cargo.stack.findIndex(item => item.tag === 'Fuse');
            if(fuse >= 0){
                cargo.stack.splice(fuse, 1);
                this.boss.enemy.shielded = false;
                this.boss.fused = true;
                beep(920, 0.35);
                return;
            }
        }
        if(this.stage === 2 && this.byCompiler && !mission.compiling && mission.status[2] === 'active'){
            mission.compiling = true;
            this.boss = new SystemCrash(combat, this.player, this.live);
            this.bonusTimer = 9;
            return;
        }
        if(cargo.atDock && cargo.stack.length){
            const tags = cargo.stack.map(item => item.tag);
            if(tags.includes('Fuse')) return;
            mission.deliver(tags);
            if(tags.includes('Feature')){
                this.rerolls++;
                combat.score += 500;
            }
        }
        combat.score += cargo.interact();
    }

    choose(upgrade: Upgrade){
        if(!this.choices.includes(upgrade)) return;
        this.build.chosen.add(upgrade);
        this.choices = [];
        this.combat.hp = Math.min(100, this.combat.hp + 25);
        if(this.mission.submitted) return;
        this.mission.index++;
        this.mission.status[this.stage] = 'available';
        this.cargo.terminal.set(100, 0, 100);
    }

    overtime(){
        if(!this.mission.submitted || this.mission.overtime) return;
        this.mission.overtime = true;
        this.bonusTimer = 0;
        this.time = 90;
    }

    step(dt: number){
        const { mission, combat, cargo, player } = this;
        if(!this.deployed || this.choices.length) return;
        this.time -= dt;
        if(player.position.z < 11.3) this.sealed = true;
        if(combat.disrupted){
            if(cargo.weight) cargo.danger = Math.min(0.98, cargo.danger + 0.58);
            combat.disrupted = false;
        }
        const i = this.stage;
        if(mission.overtime){
            this.bonusTimer -= dt;
            if(this.bonusTimer <= 0){
                this.encounters.spawn(2, 5);
                if(cargo.items.filter(item => item.tag === 'Feature').length < 4){
                    cargo.add(1, this.random() < 0.5 ? -2 : 2, 1 + this.random() * 6, 'Feature');
                }
                this.bonusTimer = 7;
            }
            return;
        }
        if(mission.status[i] === 'available'){
            const p = player.position;
            if(i === 0 ? p.x < -6.7 : i === 1 ? p.x > 6.7 : p.z < -4 && Math.abs(p.x) < 5) this.activate();
        }
        if(mission.status[i] !== 'active') return;
        if(i < 2) this.cleared = this.encounters.step(i, dt);
        else if(this.boss){
            const wasShielded = this.boss.enemy.shielded;
            this.boss.step(dt);
            if(!wasShielded && this.boss.enemy.shielded){
                cargo.add(1, 2.2, -5.2, 'Fuse');
                beep(180, 0.4);
            }
            this.bonusTimer -= dt;
            if(this.bonusTimer <= 0 && mission.elapsed < compileSeconds){
                this.encounters.spawn(2, 2);
                this.bonusTimer = 10;
            }
            if(player.position.distanceTo(compiler) <= 9) mission.elapsed = Math.min(compileSeconds, mission.elapsed + dt);
            if(!this.cleared && mission.elapsed >= compileSeconds && this.boss.enemy.hp <= 0){
                this.cleared = true;
                cargo.add(2, -1.8, -5.6, 'Build');
                beep(840);
            }
        }
        if(!this.cleared || !mission.fulfilled) return;
        mission.status[i] = 'completed';
        mission.submitted = i === 2;
        combat.score += 500;
        this.choices = this.build.draw(this.random);
        beep(920, 0.3);
    }

    reroll(){
        if(!this.rerolls || !this.choices.length) return;
        this.rerolls--;
        const previous = this.choices;
        this.choices = this.build.draw(this.random);
        if(this.choices.every(u => previous.includes(u))){
            const fresh = upgrades.find(u => !this.build.chosen.has(u) && !previous.includes(u));
            if(fresh) this.choices[0] = fresh;
        }
    }

    get destination(): [string, Vector3]{
        const { mission, cargo } = this;
        if(!this.deployed) return ['Deploy', new Vector3(0, 0, 12)];
        if(mission.status[this.stage] === 'available'){
            const p = this.player.position;
            if(this.stage === 1 && p.x < -6.7) return ['Exit', new Vector3(-6, 0, 6)];
            if(this.stage === 2 && Math.abs(p.x) > 6.7) return ['Core', new Vector3(Math.sign(p.x) * 6, 0, -6)];
            return ['Enter', this.stage === 2 ? compiler : new Vector3(this.stage ? 7 : -7, 0, 6)];
        }
        if(this.boss?.enemy.shielded){
            const fuse = cargo.items.find(item => item.tag === 'Fuse');
            return fuse ? ['Fuse', fuse.mesh.position] : ['Insert', compiler];
        }
        if(this.stage === 2 && !this.cleared) return ['Compile', compiler];
        if(mission.overtime && !cargo.mode){
            const feature = cargo.items.find(item => item.tag === 'Feature');
            if(feature) return ['Feature', feature.mesh.position];
        }
        if(!cargo.stack.length && !mission.overtime){
            const item = cargo.items.find(item => mission.current.tasks.some(t => t.tag === item.tag && (mission.delivered.get(t.tag) ?? 0) < t.count));
            if(item) return [item.tag, item.mesh.position];
            const enemy = this.combat.enemies[0];
            if(enemy) return ['Hostile', enemy.mesh.position];
        }
        return [this.stage === 2 ? 'Submit' : 'Upload', cargo.terminal];
    }
}
