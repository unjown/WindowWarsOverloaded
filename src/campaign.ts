export const extension = 120;
export const startingRam = 8;
export const intro = `$ npm run build

Compiling project...
Resolving dependencies...
Processing AI-generated changes...

ERROR: SYSTEM MEMORY EXHAUSTED
BUILD FAILED

Submission deadline approaching.
Emergency recovery protocol initiated.`;

export const campaign = [
    {
        name: 'Workspace', title: 'Recover Your Work', guide: 'C0DEX', color: '#60ffce',
        missions: ['Lost Files', 'Missing Dependencies', 'Build Attempt', 'Critical Error'],
        boss: 'System Crash', seconds: 38, cargo: '', count: 0,
        optional: ['Documentation Matters', 'Clean Workspace', 'One Last Feature'],
        opening: `C0DEX: You're awake. Excellent. We have a situation.
C0DEX: Your last build failed, your project files are scattered, and your submission deadline is approaching.
Player: Can we restart the computer?
C0DEX: Technically, you're inside it. I'd advise against that.
C0DEX: Grab your equipment. We're going to recover your project one sector at a time.`,
        closing: `C0DEX: We have a build. Unfortunately, your computer barely has enough memory to run it.
C0DEX: Next stop: the Memory Bank. Let's find out what's eating your RAM.`
    },
    {
        name: 'Memory Bank', title: 'Not Responding', guide: 'CACHE', color: '#55bcff',
        missions: ['Background Activity', 'Memory Recovery', 'Resource Optimization', 'Memory Leak'],
        boss: 'Memory Leak', seconds: 22, cargo: 'RAM', count: 3,
        optional: ['Task Manager', 'Emergency Cleanup', 'Keep Everything Open'],
        opening: `CACHE: Welcome to the Memory Bank. Please ignore the alarm. It's been doing that all morning.
CACHE: Your available memory is disappearing faster than I can recover it.
C0DEX: Close unnecessary processes, recover the memory modules, and try not to terminate anything important.`,
        closing: `CACHE: Memory restored. Amazing what happens when you stop running everything simultaneously.
C0DEX: We can process the project now. Let's get some assistance.`
    },
    {
        name: 'AI Processing Center', title: 'Rate Limited', guide: 'PROXY', color: '#c593ff',
        missions: ['Out of Credits', 'Delegate', 'Trust but Verify', 'Hallucination Engine'],
        boss: 'Hallucination Engine', seconds: 20, cargo: 'Signed', count: 2,
        optional: ['Free Tier Only', 'Context Recovery', 'Second Opinion'],
        opening: `PROXY: Welcome! I have generated several solutions to your problem.
C0DEX: How many of them work?
PROXY: That's what the verification department is for.
C0DEX: Of course it is.`,
        closing: `PROXY: All generated outputs have passed verification.
C0DEX: Great. Now let's make sure they actually work together.
C0DEX: Compatibility checks passed. We can proceed to deployment.`
    },
    {
        name: 'Deployment Core', title: 'Ship It', guide: 'C0DEX', color: '#ff644e',
        missions: ['Release Candidate', 'Deployment Failure', 'The Deadline', 'Ship It'],
        boss: 'The Deadline', seconds: 25, cargo: 'Release', count: 2, optional: [],
        opening: `C0DEX: This is it. The final upload terminal.
C0DEX: We have enough to submit. Anything else is optional.
PATCH: Technically, there's still time for—
C0DEX: Don't.`,
        closing: `C0DEX: Build verified. Upload complete. Submission accepted.
C0DEX: You did it. And you didn't even need all those extra features.`
    }
];

export const sideGoals: Record<string, string> = {
    'Documentation Matters': 'Upload docs in rear Storage',
    'Clean Workspace': 'Clear rear Storage / reroll',
    'One Last Feature': 'Ask PATCH before deploying',
    'Task Manager': 'Clear east aisle / +2 GB',
    'Emergency Cleanup': 'Deliver a fourth RAM module',
    'Keep Everything Open': 'Clear processes after peak load',
    'Free Tier Only': 'Clear without spending credits',
    'Context Recovery': 'Upload east aisle context / +2 credits',
    'Second Opinion': 'Verify a third signed module'
};

export const guidance = [
    'C0DEX: Upload files in Storage, then haul modules and dependencies in Compute.',
    'CACHE: At 75% RAM, sprinting strains your load. Kill processes or unload with Q.',
    'PROXY: 3 Free, 4 Local (2 GB), 5 Premium (2 credits / 20s). Press again to stop. Verify teal Signed modules only.',
    'C0DEX: Assemble two release components, defend deployment, then carry the build to Submit.'
];

const grading = { base: 44, time: 24, extras: 14, efficiency: 8, performance: 14, s: 90, a: 78, b: 63 };
export function grade(time: number, optional: number, spent: number, hp: number, score: number){
    const total = grading.base + Math.min(grading.time, time / 6) + Math.min(grading.extras, optional * 4)
        + Math.max(0, grading.efficiency - spent) + Math.min(grading.performance, hp / 15 + score / 1500);
    return total >= grading.s ? 'S' : total >= grading.a ? 'A' : total >= grading.b ? 'B' : 'C';
}

export function ending(result: string, ready: boolean, dead: boolean, extras: number){
    if(result !== 'F'){
        return extras >= 4 && ['S', 'A'].includes(result)
            ? 'Against All Odds\nC0DEX: You completed the project, handled the failures, and still had time for improvements. Impressive.'
            : "Shipped It\nC0DEX: It works. It's submitted. That's a victory.";
    }
    if(dead) return "System Overloaded\nC0DEX: Too many problems at once. Let's recover and try again.";
    return ready ? "Almost Perfect\nC0DEX: The build was ready. The submission wasn't. Next time, ship first." : 'Deadline missed / Build incomplete';
}

export function record(index: number, completed = false, won = false){
    try{
        const data = JSON.parse(localStorage.getItem('operationShip') || '{}');
        data.reached = Math.max(data.reached || 0, index + 1);
        data.missions = campaign.slice(0, data.reached).flatMap(area => area.missions);
        data.logs = [...new Set([...(data.logs || []), completed ? campaign[index].closing : campaign[index].opening])];
        data.wins = (data.wins || 0) + Number(won);
        if(data.wins) data.loadout = 'Sidearm start';
        localStorage.setItem('operationShip', JSON.stringify(data));
        return data.wins;
    }catch{
        return 0;
    }
}
