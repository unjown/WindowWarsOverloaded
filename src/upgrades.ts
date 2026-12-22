export const upgrades = [
    { id: 'balance', name: 'Load Balancer', description: 'Halve cargo sway and strain.', value: 0.5 },
    { id: 'light', name: 'Lightweight Framework', description: 'Halve movement penalties from weight.', value: 0.5 },
    { id: 'clock', name: 'Overclock', description: 'Fire 25% faster.', value: 1.25 },
    { id: 'throw', name: 'Cargo Cannon', description: 'Double thrown cargo damage.', value: 2 },
    { id: 'heal', name: 'Garbage Collector', description: 'Recover 4 HP per defeated process.', value: 4 },
    { id: 'mag', name: 'Extended Magazine', description: 'Increase both magazine capacities by 50%.', value: 1.5 },
    { id: 'reload', name: 'Quick Reload', description: 'Reload 40% sooner.', value: 0.6 },
    { id: 'pulse', name: 'Emergency Protocol', description: 'Unload to stun nearby drones for 2 seconds. 12s cooldown.', value: 2 }
] as const;

export type Upgrade = typeof upgrades[number];
export class Build{
    chosen = new Set<Upgrade>();
    effect(id: Upgrade['id'], fallback = 1){
        return [...this.chosen].find(u => u.id === id)?.value ?? fallback;
    }

    draw(random: () => number){
        const pool = upgrades.filter(u => !this.chosen.has(u));
        return Array.from({ length: 3 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);
    }
}
