import { Vector3 } from 'three';

export const sectors = [
    { name: '01 Storage', terminal: new Vector3(-6.5, 0, 0), tasks: [{ tag: 'File', count: 5 }], waves: 2 },
    { name: '02 Compute', terminal: new Vector3(6.5, 0, 0), tasks: [{ tag: 'Module', count: 2 }, { tag: 'Dependency', count: 2 }], waves: 3 },
    { name: '03 System Core', terminal: new Vector3(0, 0, -8.2), tasks: [{ tag: 'Build', count: 1 }], waves: 1 }
];
export const compiler = new Vector3(-3.3, 0, -5.75);
export const compileSeconds = 38;
export type Status = 'locked' | 'available' | 'active' | 'completed';

export class Objectives{
    status: Status[] = ['locked', 'locked', 'locked'];
    delivered = new Map<string, number>();
    index = 0;
    compiling = false;
    elapsed = 0;
    submitted = false;
    overtime = false;
    get current(){
        return sectors[this.index];
    }
    get fulfilled(){
        return this.current.tasks.every(task => (this.delivered.get(task.tag) ?? 0) >= task.count);
    }
    get summary(){
        return this.current.tasks.map(t => t.tag + ' ' + Math.min(this.delivered.get(t.tag) ?? 0, t.count) + '/' + t.count).join(' · ');
    }
    deliver(tags: string[]){
        for(const tag of tags) this.delivered.set(tag, (this.delivered.get(tag) ?? 0) + 1);
    }
}
