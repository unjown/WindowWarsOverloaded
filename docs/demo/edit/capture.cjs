const fs = require('fs');
const path = require('path');
const {chromium} = require(
    process.env.PLAYWRIGHT_CORE || path.join(process.env.TEMP, 'fpscheck/node_modules/playwright-core')
);
const dir = 'unveo-out/.work/takes/';
const inserts = process.argv.includes('--inserts');
const cuts = inserts
    ? {10: [0, 50], 14: [0, 50], 56: [0, 50], 57: [0, 50], 85: [0, 50], 93: [0, 115], 94: [0, 95]}
    : process.argv.includes('--practice')
      ? {90: [0, 300], 91: [0, 200], 92: [0, 160]}
      : JSON.parse(
            process.env.CUTS ||
                '{"1":[0,30],"2":[0,80],"3":[0,25],"4":[0,60],"5":[0,60],"7":[0,125],"8":[0,80],"10":[0,80],"12":[0,80],"14":[0,80],"15":[0,80],"29":[0,90],"30":[0,70],"35":[0,80],"37":[0,90],"38":[0,90],"39":[0,90],"40":[0,33],"42":[0,75],"49":[0,61],"52":[0,80],"53":[0,22],"54":[0,115],"56":[0,90],"57":[0,90],"59":[0,34],"61":[0,75],"65":[0,80],"71":[0,55],"77":[0,33],"79":[0,75],"81":[0,27],"82":[0,30],"84":[0,31],"85":[0,130],"86":[0,155],"boot":true}'
        );
(async () => {
    const b = await chromium.launch({
        channel: 'chrome',
        args: ['--enable-unsafe-swiftshader', '--enable-gpu', '--ignore-gpu-blocklist']
    });
    try {
        const p = await b.newPage({viewport: {width: 1920, height: 1080}});
        p.on('pageerror', console.error);
        p.on('console', (m) => console.log(m.text()));
        const wait = (n) => p.waitForTimeout(n);
        const cdp = await p.context().newCDPSession(p);
        const shot = async (name) => {
            const file = dir + name + '.jpg';
            if(fs.existsSync(file)) return;
            fs.mkdirSync(path.dirname(file), {recursive: true});
            const frame = await cdp.send('Page.captureScreenshot', {
                format: 'jpeg',
                quality: 93,
                optimizeForSpeed: true
            });
            fs.writeFileSync(file, Buffer.from(frame.data, 'base64'));
        };
        await p.exposeFunction('saveFrame', shot);
        await p.route('https://unjown.github.io/WindowWarsOverloaded/**', async (route) => {
            const file =
                'dist/' +
                (new URL(route.request().url()).pathname.split('/WindowWarsOverloaded/')[1] || 'index.html');
            if(file.endsWith('.js')){
                await route.fulfill({
                    contentType: 'application/javascript',
                    body:
                        fs.readFileSync(file, 'utf8') +
                        ';\nwindow.qa={get data(){return {player:ub,combat:fb,cargo:db,state:pb,run:$,camera:ob}},step:e8,frame:o8,renderer:nb,reset:bb,keys:c4,syncCamera:n8,live:ab,get now(){return i8}};'
                });
            } else await route.fulfill({path: file});
        });
        await p.goto('https://unjown.github.io/WindowWarsOverloaded/');
        await p.waitForSelector('#go:enabled', {timeout: 15000});
        await wait(250);
        await p.evaluate(() => qa.renderer.setAnimationLoop(null));
        await shot('title');
        await p.click('#go');
        await wait(220);
        await p.evaluate(async (cuts) => {
            window.inserts = !!cuts[93];
            window.index = 0;
            window.snap = async (id, f) => {
                const range = cuts[id];
                if(range && f >= range[0] && f < range[1]){
                    qa.frame(qa.now);
                    await saveFrame((window.inserts ? 'detail' : '') + id + '/' + String(f).padStart(4, '0'));
                }
            };
        }, cuts);
        if(cuts.boot)
            await p.evaluate(async () => {
                for(let i = 0; i < 48; i++){
                    qa.frame(qa.now + 100);
                    await saveFrame('boot/' + String(i).padStart(4, '0'));
                }
            });
        await p.keyboard.press('Enter');
        await wait(330);
        await shot('dialogue');
        await p.click('#skipLines');
        await wait(350);
        await p.evaluate(() => {
            qa.data.run.randomState = 112;
            const key = (code) => {
                window.dispatchEvent(new KeyboardEvent('keydown', {code}));
                window.dispatchEvent(new KeyboardEvent('keyup', {code}));
            };
            const step = async (n, shoot = false, label = '') => {
                const id = n > 23 ? ++window.index : 0;
                if(id) console.log('segment', id, label || 'fight ' + n, qa.data.run.time);

                for(let j = 0; j < n && qa.data.state === 'play'; j++){
                    const {combat, player, camera} = qa.data;
                    if(shoot && combat.enemies.length){
                        const e = combat.enemies
                            .slice()
                            .sort(
                                (a, b) =>
                                    a.mesh.position.distanceTo(player.position) -
                                    b.mesh.position.distanceTo(player.position)
                            )[0];
                        const d = e.mesh.position.clone().sub(player.position);
                        d.y -= player.eye;
                        player.yaw = Math.atan2(-d.x, -d.z);
                        player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
                        qa.syncCamera();
                        combat.fire(camera);
                    }
                    qa.step(1 / 90);
                    if(id && j % 3 === 0) await snap(id, j / 3);
                }
            };
            const walk = async (x, z) => {
                const {player} = qa.data,
                    pos = player.position;
                window.lastWalk = 0;
                const id = ++window.index;
                console.log('walk', id, x, z);
                qa.keys.add('KeyW');
                for(let i = 0; i < 600 && qa.data.state === 'play'; i++){
                    if(Math.hypot(pos.x - x, pos.z - z) < 0.38) break;
                    player.yaw = Math.atan2(pos.x - x, pos.z - z);
                    player.pitch = window.inserts ? -0.34 : -0.08;
                    await step(1);
                    if(i % 3 === 0) await snap(id, window.lastWalk++);
                }
                qa.keys.clear();
                for(let j = 0; j < 23; j++){
                    await step(1);
                    if(j % 3 === 0) await snap(id, window.lastWalk++);
                }
                if(Math.hypot(pos.x - x, pos.z - z) > 0.9)
                    throw Error('blocked ' + pos.toArray() + ' to ' + x + ',' + z + ' state ' + qa.data.state);
            };
            const take = async (x, z) => {
                await walk(x, z);
                key('KeyE');
                await step(2);
                if(qa.data.state === 'play') await snap(window.index, window.lastWalk++);
            };
            const info = () => {
                const {player, run, combat, cargo, state} = qa.data;
                return [
                    state,
                    player.position.toArray(),
                    combat.hp,
                    run.time,
                    run.mission.summary,
                    run.mission.status,
                    cargo.stack.map((i) => i.tag),
                    combat.enemies.map((e) => e.mesh.position.toArray()),
                    run.cleared,
                    run.build.chosen.size
                ];
            };
            Object.assign(window, {key, step, walk, take, info, draw: () => qa.frame(qa.now)});
        });
        if(process.argv.includes('--practice')){
            await p.evaluate(async () => {
                const {player} = qa.data;
                const pan = async (id, frames, yaw, pitch, events = {}) => {
                    const start = player.yaw;
                    const tilt = player.pitch;
                    for(let frame = 0; frame < frames; frame++){
                        if(events[frame]) key(events[frame]);
                        const t = frame / (frames - 1);
                        const ease = t * t * (3 - 2 * t);
                        player.yaw = start + (yaw - start) * ease;
                        player.pitch = tilt + (pitch - tilt) * ease;
                        await step(3);
                        await snap(id, frame);
                    }
                    console.log(info());
                };
                await pan(90, 85, -1.16, -0.05, {32: 'Digit2', 65: 'Digit1'});
                await walk(2.2, 14.2);
                await pan(91, 107, -0.68, -0.06, {12: 'KeyE', 54: 'KeyT', 92: 'KeyT'});
                await walk(-1, 16);
                key('KeyE');
                await walk(-1.6, 15.3);
                player.yaw = 0.55;
                player.pitch = -0.61;
                await pan(92, 153, -0.72, -0.03, {15: 'KeyE', 89: 'KeyF'});
            });
            return;
        }
        console.log(
            await p.evaluate(async () => {
                await step(90);
                const safe = info();
                await take(0, 13.4);
                await step(75);
                await walk(0, 6);
                await walk(-8, 6);
                draw();
                return info();
            })
        );
        await shot('storage');
        console.log(
            await p.evaluate(async () => {
                await walk(-12, 6);
                await step(1350, true);
                await walk(-12, 0);
                await step(900, true);
                await walk(-12, -6);
                await step(400, true);
                await walk(-8, -6);
                await walk(-12, -6);
                await walk(-12, 0);
                await take(-7.4, 0);
                await step(300, true);
                return info();
            })
        );
        await shot('choice');
        const pick = async () => {
            await p.locator('#options button').first().click({timeout: 2000});
            await wait(300);
            if(await p.evaluate(() => qa.data.state === 'conversation')){
                await p.click('#skipLines');
                if(await p.evaluate(() => qa.data.state === 'conversation')) await p.click('#skipLines');
            }
            if(await p.evaluate(() => qa.data.state === 'pause')){
                await p.click('#go');
                await wait(350);
            }
        };
        await pick();
        console.log(
            await p.evaluate(async () => {
                await walk(-12, 0);
                await walk(-12, 6);
                await walk(12, 6);
                await step(1300, true);
                if(qa.data.state === 'play'){
                    await walk(12, 0);
                    await step(1400, true);
                }
                if(qa.data.state === 'play'){
                    await walk(12, -5);
                    await step(1200, true);
                }
                return info();
            })
        );
        await pick();
        console.log(
            await p.evaluate(async () => {
                await walk(12, -6);
                await take(-2, -5.6);
                qa.data.player.yaw = -2.85;
                qa.data.player.pitch = 0;
                draw();
                return info();
            })
        );
        await shot('boss');
        console.log(
            await p.evaluate(async () => {
                await step(590, true);
                if(!qa.data.run.boss.enemy.shielded) throw Error('shield');
                await take(2.2, -5.2);
                await take(-2, -5.6);
                if(!qa.data.run.boss.fused) throw Error('fuse');
                await step(3050, true);
                draw();
                return info();
            })
        );
        console.log(
            await p.evaluate(async () => {
                await take(-1.8, -5.6);
                await take(0, -7);
                draw();
                return info();
            })
        );
        await pick();
        for(let i = 1; i <= 3; i++){
            await p.click('#go', {timeout: 2200});
            await wait(360);
            console.log(
                await p.evaluate(async () => {
                    draw();
                    return [qa.data.run.area.name, qa.data.run.resources.used, qa.data.run.time];
                })
            );
            await shot('mission5' + i);
            console.log(
                await p.evaluate(async (i) => {
                    if(i === 1){
                        await take(-3, 3);
                        await step(1100, true);
                        await walk(0, 2);
                        await step(500, true);
                        await take(0, 5);
                        await walk(-1, 0);
                        await take(-2, -5.6);
                        {
                            const {run, combat} = qa.data;
                            const pressure = () => [
                                run.resources.shutdownRam,
                                run.boss.enemy.shielded,
                                run.boss.enemy.hp
                            ];
                            const stages = [pressure()];
                            await step(55, true);
                            stages.push(pressure());
                            for(const [x, z] of [
                                [-3, 1],
                                [3, 1],
                                [2, -5]
                            ]){
                                await take(x, z);
                                key('KeyE');
                                stages.push(pressure());
                            }
                            if(
                                stages.map((s) => s[0]).join() !== '6,6,4,2,0' ||
                                stages.slice(0, 4).some((s) => !s[1] || s[2] !== 62) ||
                                stages[4][1]
                            )
                                throw Error(JSON.stringify(stages));
                        }
                    } else if(i === 2){
                        await step(1000, true);
                        await walk(1.5, 5);
                        await step(450, true);
                        await take(0, 4.3);
                        await step(60, true);
                        draw();
                    }else{
                        await step(1400, true);
                        await take(-2, 4);
                        await take(0, -7);
                        await take(2, 1);
                        await take(0, -7);
                        await take(-2, -5.6);
                        await step(2);
                    }
                    return [info(), qa.data.run.operations.status, qa.data.run.boss?.enemy.hp];
                }, i)
            );
            await shot('task6' + i);
            console.log(
                await p.evaluate(async (i) => {
                    if(i === 2){
                        await step(1100, true);
                        if(window.inserts){
                            const {player} = qa.data;
                            const pan = async (id, count, from, to, pitch) => {
                                for(let i = 0; i < count; i++){
                                    const f = i / (count - 1);
                                    player.yaw = from + (to - from) * f * f * (3 - 2 * f);
                                    player.pitch = pitch;
                                    await step(3);
                                    await snap(id, i);
                                }
                            };
                            key('Digit4');
                            await pan(93, 105, 0.95, -0.4, -0.34);
                            await walk(1.6, 3);
                            await take(2, -3);
                            await walk(-2, -3);
                            await take(-2, -5.6);
                            await step(25, true);
                            await pan(94, 85, -1.03, -1.85, -0.32);
                            return info();
                        }
                        await walk(1.6, 3);
                        await take(2, -3);
                        await take(-2, -3);
                        await take(-2, -5.6);
                    }
                    if(!qa.data.run.boss) throw Error('no boss ' + qa.data.run.operations.status);
                    await step(95, true);
                    await walk(1.8, -5.5);
                    await step(220, true);
                    await walk(-1.8, -5.5);
                    await step(80, true);
                    draw();
                    return [qa.data.run.boss.enemy.hp, qa.data.combat.hp];
                }, i)
            );
            await shot('fight5' + i);
            if(inserts && i === 2) break;
            console.log(
                await p.evaluate(async (i) => {
                    if(i === 2){
                        await step(160, true);
                        await take(2.2, -5.2);
                        await take(-2, -5.6);
                    }
                    for(let j = 0; j < 29 && !(i === 3 && qa.data.run.buildReady) && qa.data.state === 'play'; j++){
                        const boss = qa.data.run.boss;
                        if(boss?.zone.visible && boss.zone.position.distanceTo(qa.data.player.position) < 2.5)
                            await walk(qa.data.player.position.x < 0 ? 1.85 : -1.85, -5.5);
                        await step(90, true);
                    }
                    if(i === 3){
                        await take(0, 8);
                        draw();
                        await take(0, -7);
                    }
                    draw();
                    return [info(), qa.data.run.grade];
                }, i)
            );
            await pick();
        }
        await shot('result6');
        console.log(
            await p.evaluate(() => [
                JSON.parse(localStorage.operationShip).wins,
                document.getElementById('msg').innerText
            ])
        );
    }finally{
        await b.close();
    }
})();
