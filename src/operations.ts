import { Vector3 } from 'three';
import { beep } from './assets';
import type { Run } from './run';
import type { Enemy } from './combat';
import { compiler } from './objectives';
import type { Role } from './variants';

export const stations = [
    { sector: 0, x: 11, z: 7.5, name: 'Scattergun', action: 'locker' },
    { sector: 1, x: -4, z: 2, name: 'Shutdown A', action: 'shutdown' },
    { sector: 1, x: 4, z: 2, name: 'Shutdown B', action: 'shutdown' },
    { sector: 1, x: 3, z: -5, name: 'Shutdown C', action: 'shutdown' },
    { sector: 1, x: 10, z: 1, name: 'Pulse Cannon', action: 'locker' },
    { sector: 2, x: 0, z: 3, name: 'Delegate', action: 'assist' },
    { sector: 2, x: 8, z: 4, name: 'Security', action: 'security' },
    { sector: 3, x: -6, z: 5, name: 'Supply', action: 'locker' }
] as const;

const encounters: Role[][] = [
    [], ['leech', 'firewall'], ['thief', 'support', 'turret'], ['firewall', 'crawler', 'bug']
];
const shutdownStations = stations.filter(s => s.action === 'shutdown');

export class Operations{
    used = new Set<string>();
    nodes: Enemy[] = [];
    turrets: Enemy[] = [];
    protectedTime = 0;
    defending = false;
    repaired = false;
    emergency = new Set(shutdownStations);
    extracting = false;

    constructor(private run: Run){}

    get remaining(){
        return this.run.combat.enemies.filter(e => !e.optional && e.hp > 0);
    }

    get shutdownGoal(): [string, Vector3] | undefined{
        if(this.run.sector !== 1 || !this.run.boss || !this.emergency.size) return;
        const station = [...this.emergency][0];
        return [station.name, new Vector3(station.x, 0, station.z)];
    }

    startEmergency(){
        for(const station of this.emergency) this.used.delete(station.name);
        this.run.resources.shutdownRam = this.emergency.size * 2;
        this.run.boss!.setProtection(this.emergency.size);
        this.run.quests.say('CACHE: Memory Leak restarted all three consoles. Shut them down with E.');
    }

    get shutdowns(){
        return this.turrets.filter(e => e.hp <= 0).length;
    }

    get secured(){
        return this.nodes.every(e => e.hp <= 0);
    }

    get station(){
        const { player, sector } = this.run;
        return stations.find(s => s.sector === sector && !this.used.has(s.name) &&
            Math.hypot(player.position.x - s.x, player.position.z - s.z) < 1.85);
    }

    get ready(){
        const { sector, collected, area } = this.run;
        if(sector === 1) return this.shutdowns === 3 && this.repaired;
        if(sector === 2) return this.protectedTime >= 12 && collected >= area.count;
        return this.secured && collected >= area.count;
    }

    start(){
        const { combat, cargo, sector, encounters: waves, area } = this.run;
        if(sector === 1){
            for(const [x, z] of [[-4, 0], [4, 0], [3, -7]]) this.turrets.push(combat.spawnEnemy(x, z, true, false, false, 'turret'));
            cargo.add(2, 0, 5, 'RAM');
            cargo.add(1, 9, 0, 'Spare RAM');
        }else if(sector === 2){
            cargo.add(1, -2, 1, 'Decoy');
            cargo.add(0, 8, 5, 'Context');
            for(const [x, z] of [[-2, -3], [2, -3], [8, 1]]) cargo.add(1, x, z, 'Signed');
        }else{
            cargo.add(1, -2, 4, area.cargo);
            cargo.add(2, 2, 1, area.cargo);
            for(const x of [-2, 2]) this.nodes.push(combat.spawnEnemy(x, -2, false, false, false, 'node'));
        }
        waves.spawn(2, encounters[sector].length, true, encounters[sector]);
    }

    get prompt(){
        const { sector, byCompiler, cargo, boss, mission } = this.run;
        if(this.shutdownGoal && this.station?.action === 'shutdown') return 'E   ' + this.station.name + ' / release 2 GB';
        if(boss || mission.overtime) return '';
        const station = this.station;
        if(station){
            if(station.action === 'assist' && !mission.delivered.has('Credit')) return 'Clear processes to recover credits';
            return 'E   ' + station.name;
        }
        if(sector === 2 && cargo.near()?.tag === 'Signed') return this.protectedTime < 12 ? 'Protect the assistant first' : 'E   Verify signed module';
        if(sector && byCompiler){
            if(sector === 1 && !this.repaired) return this.shutdowns < 3 ? 'Shut down all three processes' : 'E   Install heavy RAM / repair cooling';
            if(this.ready) return sector === 3 ? 'E   Repair upload link' : 'E   Start verification';
        }
        return '';
    }

    interact(){
        const { combat, cargo, mission, resources, sector, quests } = this.run;
        const station = this.station;
        if(station){
            if(station.action === 'shutdown'){
                if(this.run.boss && this.emergency.delete(station)){
                    resources.shutdownRam = this.emergency.size * 2;
                    this.run.boss.setProtection(this.emergency.size);
                    quests.say(this.emergency.size ? station.name + ' offline / 2 GB freed' : 'Memory Leak exposed / open fire');
                }else{
                    this.turrets[shutdownStations.indexOf(station)].hp = 0;
                    quests.say(station.name + ' / process stopped');
                }
            }else if(station.action === 'assist'){
                if(!mission.delivered.has('Credit')) return true;
                if(!resources.mode) resources.toggle(1);
                this.defending = true;
                combat.escortHp = 100;
                combat.escort = new Vector3(0, 2.05, 3);
                this.run.encounters.spawn(2, 3, true, ['turret', 'turret', 'support']);
            }else if(station.action === 'security'){
                for(const enemy of combat.enemies) if(!enemy.boss) enemy.stun = 6;
                quests.say('Security override / drones frozen for 6s');
            }else{
                combat.hp = Math.min(100, combat.hp + 25);
                combat.ammo = combat.capacity;
                if(sector < 2){
                    const slot = sector + 2;
                    combat.unlocked.add(slot);
                    combat.selected = slot;
                    quests.say(station.name + ' online / press ' + (slot + 4));
                }else quests.say('Supply / restored 25 HP and ammunition');
            }
            this.used.add(station.name);
            beep(780);
            return true;
        }
        if(this.run.boss && this.run.sector !== 2) return false;
        if(sector === 2){
            const item = cargo.near();
            if(item?.tag === 'Signed'){
                if(this.protectedTime >= 12){
                    cargo.items.splice(cargo.items.indexOf(item), 1);
                    item.mesh.removeFromParent();
                    mission.deliver(['Signed']);
                    quests.delivery(['Signed']);
                    combat.score += 300;
                    beep(900);
                }
                return true;
            }
        }
        if(this.run.boss || !this.run.byCompiler || !sector) return false;
        if(sector === 1 && !this.repaired && this.shutdowns === 3){
            const index = cargo.stack.findIndex(item => item.tag === 'RAM');
            if(index < 0) return false;
            cargo.stack.splice(index, 1);
            mission.deliver(['RAM']);
            this.repaired = true;
        }
        if(!this.ready || sector === 2) return false;
        this.run.beginBoss();
        beep(740);
        return true;
    }

    step(dt: number){
        const { combat, sector, mission, resources, quests } = this.run;
        if(combat.attached){
            resources.parasites = Math.min(2, resources.parasites + combat.attached);
            combat.attached = 0;
            quests.say('Memory Leech attached / Q to purge');
        }
        if(sector === 2 && !mission.delivered.has('Credit') && !this.remaining.length){
            mission.deliver(['Credit']);
            resources.credits += 3;
            quests.say('Recovered 3 credits / E at Delegate');
        }
        if(this.defending){
            if(combat.escortHp <= 0){
                this.used.delete('Delegate');
                this.defending = false;
                this.protectedTime = 0;
                combat.escort = undefined;
                quests.say('Drone offline / restart at Delegate');
            }else{
                const previous = this.protectedTime;
                this.protectedTime += dt;
                if(previous < 5 && this.protectedTime >= 5){
                    this.run.encounters.spawn(2, 2, true, ['turret', 'turret']);
                }
                if(this.protectedTime >= 12){
                    this.defending = false;
                    combat.escort = undefined;
                    quests.say('Assistant secured / E on teal modules');
                }
            }
        }
        if(this.run.final && !mission.submitted && !this.extracting && this.run.cargo.stack.some(i => i.tag === 'Build')){
            this.extracting = true;
            this.run.encounters.spawn(2, 3, true, ['crawler', 'bug', 'leech']);
            quests.say('Extract now / carry the build to Submit');
        }
    }

    get status(){
        const { sector, mission, combat, collected, area } = this.run;
        if(sector === 1){
            if(this.shutdowns < 3) return 'Shutdown or destroy turrets ' + this.shutdowns + '/3';
            return 'Carry heavy RAM to Cooling';
        }
        if(sector === 2){
            if(!mission.delivered.has('Credit')) return 'Clear processes / ' + this.remaining.length + ' left';
            if(this.defending) return 'Protect drone ' + combat.escortHp + ' HP / ' + Math.ceil(12 - this.protectedTime) + 's';
            if(this.protectedTime < 12) return 'E at Delegate / defend the drone';
            if(!this.ready) return 'Verify teal modules ' + collected + '/' + area.count;
            return 'E at Verify';
        }
        if(!this.secured) return 'Destroy linked nodes ' + this.nodes.filter(n => n.hp <= 0).length + '/2';
        return this.ready ? 'Repair upload link at Deploy' : 'Assemble ' + collected + '/' + area.count;
    }

    get goal(): [string, Vector3] | undefined{
        const { sector, mission, cargo } = this.run;
        if(this.ready) return ['Terminal', compiler];
        if(sector === 1){
            const i = this.turrets.findIndex(e => e.hp > 0);
            if(i >= 0){
                const s = shutdownStations[i];
                return [s.name, new Vector3(s.x, 0, s.z)];
            }
            if(cargo.stack.some(item => item.tag === 'RAM')) return ['Cooling', compiler];
        }
        if(sector === 2){
            if(!mission.delivered.has('Credit') && this.remaining.length) return ['Hostile', this.remaining[0].mesh.position];
            if(this.protectedTime < 12) return ['Delegate', new Vector3(0, 0, 3)];
        }
        const node = this.nodes.find(e => e.hp > 0);
        if(node) return ['Node', node.mesh.position];
    }
}
