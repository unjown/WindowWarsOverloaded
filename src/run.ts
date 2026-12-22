import { Operations } from './operations';
import { Group, Vector3 } from 'three';
import { beep } from './assets';
import { SystemCrash } from './boss';
import { Cargo } from './cargo';
import { Combat } from './combat';
import { DEADLINE } from './config';
import { Encounters } from './encounters';
import { Controller } from './motion';
import { campaign, extension, grade, guidance, record } from './campaign';
import { Resources } from './resources';
import { Quests } from './quests';
import { compiler, Objectives } from './objectives';
import { Build, Upgrade, upgrades } from './upgrades';

export class Run{
    sector = 0;
    operations = new Operations(this);
    transitioning = false;
    grade = 'F';
    resources: Resources;
    quests = new Quests(this);
    mission = new Objectives();

    get area(){
        return campaign[this.sector];
    }

    get final(){
        return this.sector === campaign.length - 1;
    }

    get collected(){
        return this.mission.delivered.get(this.area.cargo) ?? 0;
    }

    get ready(){
        return this.operations.ready;
    }

    beginBoss(){
        if(this.boss) return;
        this.mission.compiling = true;
        this.boss = new SystemCrash(this.combat, this.player, this.live, this.sector);
        if(this.sector === 1) this.operations.startEmergency();
        this.bonusTimer = 9;
    }

    get keyTag(){
        return this.sector === 2 ? 'Verified key' : 'Fuse';
    }

    get missionNumber(){
        if(!this.sector) return this.stage === 2 && this.mission.compiling ? 3 : Math.max(0, this.stage);
        if(this.sector === 1) return this.operations.shutdowns < 3 ? 0 : !this.ready ? 1 : this.boss ? 3 : 2;
        if(this.sector === 2) return !this.mission.delivered.has('Credit') ? 0 : this.operations.protectedTime < 12 ? 1 : this.boss ? 3 : 2;
        return !this.ready ? 0 : !this.boss ? 1 : this.buildReady ? 3 : 2;
    }

    get buildReady(){
        return !!this.boss && this.boss.enemy.hp <= 0 && this.mission.elapsed >= this.area.seconds;
    }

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
        this.combat = new Combat(live, this.player, this.build, this.cargo);
        this.encounters = new Encounters(this.combat, this.player, this.random);
        this.resources = new Resources(this.player, this.combat, this.cargo);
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
        if(!i) cargo.add(0, -14.8, -5.5, 'Documentation');
        if(i === 1) cargo.add(1, 15, this.random() < 0.5 ? -4 : 4, 'Feature');
        beep(640);
    }

    interact(){
        const { mission, cargo, combat } = this;
        if(this.operations.interact() || ((!this.sector || !cargo.near()) && this.quests.talk())) return;
        if(!this.deployed && this.byDoor){
            this.quests.say('C0DEX: Remember: we need a working project, not a perfect one.');
            cargo.clearPractice();
            this.deployed = true;
            mission.status[0] = 'available';
            return;
        }
        if(this.sector !== 1 && this.boss?.enemy.shielded && this.byCompiler){
            const fuse = cargo.stack.findIndex(item => item.tag === this.keyTag);
            if(fuse >= 0){
                cargo.stack.splice(fuse, 1);
                this.boss.enemy.shielded = false;
                this.boss.fused = true;
                beep(920, 0.35);
                return;
            }
        }
        if((!this.sector || this.ready) && this.stage === 2 && this.byCompiler && !mission.compiling && mission.status[2] === 'active'){
            if(!this.sector || this.sector === 2) this.beginBoss();
            return;
        }
        if(cargo.atDock && cargo.stack.length){
            const tags = cargo.stack.map(item => item.tag);
            if(tags.includes(this.keyTag)) return;
            if(this.sector === 1 && tags.includes('RAM')){
                this.quests.say('Install the RAM at Cooling');
                return;
            }
            mission.deliver(tags);
            this.quests.delivery(tags);
            if(tags.includes('Feature') && (mission.overtime || !this.quests.pressure)){
                this.rerolls++;
                combat.score += 500;
            }
        }
        combat.score += cargo.interact();
        if(this.final && this.buildReady && mission.fulfilled && !mission.submitted){
            this.boss?.stopExtraction();
            this.completeStage();
        }
    }

    choose(upgrade: Upgrade){
        if(!this.choices.includes(upgrade)) return;
        this.build.chosen.add(upgrade);
        this.choices = [];
        this.combat.hp = Math.min(100, this.combat.hp + 25);
        if(this.mission.submitted || this.transitioning) return;
        this.mission.index++;
        this.mission.status[this.stage] = 'available';
        this.cargo.terminal.set(100, 0, 100);
    }

    travel(){
        if(!this.transitioning || this.choices.length) return;
        this.transitioning = false;
        this.sector++;
        record(this.sector);
        this.mission = new Objectives();
        this.mission.index = 2;
        this.mission.status[2] = 'active';
        this.boss = undefined;
        this.cleared = false;
        this.resources.peak = false;
        this.resources.parasites = 0;
        this.resources.shutdownRam = 0;
        this.quests.sideTargets = [];
        this.quests.contract = this.quests.pressure = false;
        this.live.clear();
        this.combat.enemies = [];
        this.combat.shots = [];
        this.combat.tracer.visible = false;
        this.live.add(this.combat.tracer);
        this.cargo.clearPractice();
        this.cargo.terminal.copy(this.mission.current.terminal);
        this.player.position.set(0, 0, 9);
        this.player.velocity.setScalar(0);
        this.player.yaw = this.player.lift = 0;
        this.player.pitch = -0.09;
        this.combat.equip(0);
        this.operations = new Operations(this);
        this.operations.start();
        this.quests.say(guidance[this.sector], 7);
    }

    overtime(){
        if(!this.mission.submitted || this.mission.overtime) return;
        this.mission.overtime = true;
        this.bonusTimer = 0;
        this.time = 90;
    }

    step(dt: number){
        const { mission, combat, cargo, player } = this;
        this.quests.step(dt);
        if(!this.deployed || this.choices.length || this.transitioning) return;
        if(combat.hp <= 0) return;
        if(this.sector){
            this.operations.step(dt);
            this.resources.step(dt, this.live);
        }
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
                this.encounters.spawn(2, 5, true);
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
        else if(this.sector && !this.boss){
            if(!this.cleared && !combat.enemies.some(e => !e.optional)){
                this.cleared = true;
                if(this.sector === 1 && this.resources.peak) this.quests.reward('Keep Everything Open');

            }
            return;
        }else if(this.boss){
            const wasShielded = this.boss.enemy.shielded;
            if(this.final && this.boss.dropped){
                this.boss.extractionStep(dt, this.operations.extracting);
                return;
            }
            this.boss.step(dt);
            if(this.boss.leech){
                this.resources.parasites = Math.min(2, this.resources.parasites + 1);
                this.boss.leech = false;
            }
            if(!wasShielded && this.boss.enemy.shielded){
                cargo.add(1, 2.2, -5.2, this.keyTag);
                if(this.sector === 2) cargo.add(1, 0, -4, 'Decoy');
                beep(180, 0.4);
            }
            this.bonusTimer -= dt;
            if(this.bonusTimer <= 0 && mission.elapsed < this.area.seconds){
                this.encounters.spawn(2, 2, !!this.sector, [(['crawler', 'leech', 'support', 'firewall'] as const)[this.sector]]);
                this.bonusTimer = 10;
            }
            if(player.position.distanceTo(compiler) <= 9) mission.elapsed = Math.min(this.area.seconds, mission.elapsed + dt);
            if(this.buildReady && !this.boss.dropped){
                if(this.final){
                    this.time = Math.max(40, this.time);
                    this.boss.startExtraction();
                    this.quests.say('C0DEX: Build ready at the entrance. Take it to Submit. Avoid amber circles before they turn red.');
                }
                this.boss.dropped = true;
                this.cleared = true;
                if(!this.sector || this.final) cargo.add(2, this.final ? 0 : -1.8, this.final ? 8 : -5.6, 'Build');
                else mission.deliver(['Build']);
                beep(840);
            }
        }
        if(this.cleared && mission.fulfilled) this.completeStage();
    }

    private completeStage(){
        const { mission, combat } = this;
        const i = this.stage;
        if(mission.status[i] !== 'active') return;
        mission.status[i] = 'completed';
        if(i === 2){
            if(this.sector === 2 && !this.resources.spent) this.quests.reward('Free Tier Only');
            mission.submitted = this.final;
            this.transitioning = !this.final;
            record(this.sector, true, this.final);
            if(this.final){
                this.grade = grade(this.time, this.quests.done.size, this.resources.spent, combat.hp, combat.score);
                combat.score += Math.ceil(this.time) * 10;
            }else this.time += extension;
        }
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
        const shutdown = this.operations.shutdownGoal;
        if(shutdown) return shutdown;
        if(this.boss?.enemy.shielded){
            const fuse = cargo.items.find(item => item.tag === this.keyTag);
            return fuse ? [this.keyTag, fuse.mesh.position] : ['Insert', compiler];
        }
        if(this.final && this.buildReady && !mission.submitted){
            const build = cargo.items.find(item => item.tag === 'Build');
            return build ? ['Build', build.mesh.position] : ['Submit', cargo.terminal];
        }
        if(this.sector && !this.boss){
            const goal = this.operations.goal;
            if(goal) return goal;
            if(cargo.stack.length) return [this.final ? 'Assemble' : 'Upload', cargo.terminal];
            const tag = this.sector === 2 && !mission.delivered.has('Credit') ? 'Credit' : this.area.cargo;
            const next = cargo.items.find(item => item.tag === tag);
            if(next && (this.collected < this.area.count || tag === 'Credit')) return [tag, next.mesh.position];
            const enemy = this.combat.enemies.find(e => !e.optional);
            if(enemy) return ['Hostile', enemy.mesh.position];
        }
        if(!this.sector && this.stage === 1 && this.combat.enemies.length){
            const target = this.combat.enemies.find(e => !e.optional);
            if(target) return ['Hostile', target.mesh.position];
        }
        if(this.sector && this.boss && !this.buildReady) return ['Boss', this.boss.enemy.mesh.position];
        if(this.stage === 2 && !this.buildReady) return [['Compile', 'Restore', 'Verify', 'Deploy'][this.sector], compiler];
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
        return [this.final ? 'Submit' : 'Upload', cargo.terminal];
    }
}
