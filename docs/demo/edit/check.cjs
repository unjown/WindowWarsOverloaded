const path = require('path');
const {pathToFileURL} = require('url');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || path.join(process.env.TEMP, 'fpscheck/node_modules/playwright-core'));

(async()=>{
    const browser = await chromium.launch({channel: 'chrome'});
    try{
        const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
        await page.goto(pathToFileURL(path.resolve(__dirname, '../WindowWarsOverloaded-Demo.mp4')).href);
        await page.waitForFunction(()=>document.querySelector('video')?.readyState >= 2);
        const stats = await page.evaluate(async()=>{
            const video = document.querySelector('video');
            video.controls = false;
            video.muted = true;
            video.currentTime = 0;
            await video.play();
            await new Promise(resolve=>setTimeout(resolve, 1700));
            video.pause();
            return [video.duration, video.videoWidth, video.videoHeight, video.currentTime, video.webkitDecodedFrameCount, video.webkitAudioDecodedByteCount];
        });
        console.log(stats);
        if(stats[0] !== 88 || stats[1] !== 1920 || stats[2] !== 1080 || stats[3] < 1 || stats[4] < 25) throw Error('Playback failure');
        const checks = [6.3, 9, 12.2, 19, 23.1, 28.8, 33.3, 42.8, 48.1, 53.3, 58.2, 62, 69.9, 79.6, 80.85, 82, 86.4];
        for(const [i, time] of checks.entries()){
            await page.evaluate(t=>new Promise(resolve=>{
                const video = document.querySelector('video');
                video.onseeked = ()=>resolve();
                video.currentTime = t;
            }), time);
            await page.waitForTimeout(115);
            await page.screenshot({path: 'unveo-out/.work/check'+String(i+1).padStart(2,'0')+'.jpg', quality: 92});
        }
        console.log('Seek checks complete');
    }finally{
        await browser.close();
    }
})();

