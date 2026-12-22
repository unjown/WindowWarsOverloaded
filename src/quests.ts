import { Vector3 } from 'three';
import { campaign, guidance } from './campaign';
import type { Run } from './run';

export class Quests{
    done = new Set<string>();
    contract = false;
    pressure = false;
    sideTargets: Run['combat']['enemies'] = [];
    notice = '';
    remaining = 0;

    constructor(private run: Run){}

    say(line: string, duration = 5){
        this.notice = line;
        this.remaining = duration;
    }

    reward(name: string){
        if(this.done.has(name)) return;
        this.done.add(name);
        this.run.combat.score += 500;
        this.say(name + ' complete / +500');
    }

    get npc(){
        const { sector, player, deployed } = this.run;
        if(!sector && deployed) return '';
        const z = sector ? 6 : 13.35, x = sector ? 3 : 2.85;
        if(player.position.distanceTo(new Vector3(x, 0, z)) < 1.85) return 'PATCH';
        if(player.position.distanceTo(new Vector3(-x, 0, z)) < 1.85) return campaign[sector].guide;
        return '';
    }

    talk(){
        if(!this.npc) return false;
        if(this.npc === 'PATCH'){
            this.say('PATCH: One Last Feature / T to accept or abandon. Deliver one feature for +500 and a reroll. Two extra drones here only.', 9);
        }else this.say(guidance[this.run.sector], 8);
        return true;
    }

    toggle(){
        if(this.done.has('One Last Feature') || this.run.mission.overtime) return;
        if(!this.contract && this.npc !== 'PATCH') return;
        this.contract = !this.contract;
        this.say(this.contract ? 'PATCH: Deliver a Feature / +500 and reroll. Two extra drones. T to abandon.' : 'PATCH: Contract cancelled.');
        if(this.contract && this.run.sector && !this.pressure) this.startContract();
    }

    startContract(){
        const { cargo, sector, encounters, stage } = this.run;
        this.pressure = true;
        cargo.add(1, sector ? -5 : -12, sector ? 5 : -3, 'Feature');
        this.optionalSpawn(() => encounters.spawn(stage, 2, !!sector));
    }

    optionalSpawn(spawn: () => void){
        const enemies = this.run.combat.enemies;
        const index = enemies.length;
        spawn();
        for(const e of enemies.slice(index)) e.optional = true;
        return enemies.slice(index);
    }

    step(dt: number){
        this.remaining -= dt;
        const { player, sector, deployed, mission, encounters, stage, resources } = this.run;
        if(!deployed || mission.overtime) return;
        if(sector === 0 && stage === 0 && this.contract && !this.pressure && player.position.x < -7) this.startContract();
        if(sector > 1) return;
        const name = sector ? 'Task Manager' : 'Clean Workspace';
        if(this.done.has(name)) return;
        const p = player.position;
        if(!this.sideTargets.length && (sector ? p.x > 8 : p.x < -13 && p.z < -3)){
            this.sideTargets = this.optionalSpawn(() => encounters.spawn(sector ? 2 : 0, 2, !!sector));
            if(this.sideTargets.length) this.say(name + ' / clear two extra processes');
        }
        if(this.sideTargets.length && this.sideTargets.every(e => e.hp <= 0)){
            this.reward(name);
            if(sector) resources.capacity += 2;
            else this.run.rerolls++;
        }
    }

    delivery(tags: string[]){
        const { resources, sector, mission } = this.run;
        if(tags.includes('Feature') && this.contract){
            this.contract = false;
            this.reward('One Last Feature');
            this.run.rerolls++;
        }
        if(tags.includes('Documentation')) this.reward('Documentation Matters');
        if(tags.includes('Context')){
            this.reward('Context Recovery');
            resources.credits += 2;
        }
        if(tags.includes('Credit')) resources.credits += 3;
        if(sector === 1 && (mission.delivered.get('RAM') ?? 0) > 3) this.reward('Emergency Cleanup');
        if(sector === 2 && (mission.delivered.get('Signed') ?? 0) > 2) this.reward('Second Opinion');
    }
}
