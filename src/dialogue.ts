const colors: Record<string, string> = {
    C0DEX: '#69ffcd', CACHE: '#73caff', PROXY: '#cf9fff', PATCH: '#ffae59', Player: '#ffffff'
};

const panel = document.getElementById('conversation')!;
const next = document.getElementById('nextLine')!;
const skip = document.getElementById('skipLines')!;
let advance: () => void;

export function converse(title: string, text: string, complete: () => void){
    const lines = text.trim().split('\n');
    let cursor = 0;
    panel.hidden = false;
    function finish(){
        if(panel.hidden) return;
        panel.hidden = true;
        complete();
    }
    advance = () => {
        if(cursor === lines.length) return finish();
        const line = lines[cursor++];
        const split = line.indexOf(':');
        const speaker = line.slice(0, split);
        panel.style.setProperty('--voice', colors[speaker] ?? '#69ffcd');
        document.getElementById('context')!.textContent = title + '   /   ' + cursor + ' of ' + lines.length;
        document.getElementById('speaker')!.textContent = speaker;
        document.getElementById('line')!.textContent = line.slice(split + 1).trim();
        next.textContent = cursor === lines.length ? 'Continue' : 'Next';
    };
    next.onclick = advance;
    skip.onclick = finish;
    advance();
}

export function dialogueKey(event: KeyboardEvent){
    event.preventDefault();
    if(event.repeat) return;
    if(event.code === 'Escape') skip.click();
    else if(event.code === 'Space' || event.code === 'Enter') advance();
}
