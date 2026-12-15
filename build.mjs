import {readFileSync,writeFileSync} from 'node:fs';
const p=(n)=>new URL(n,import.meta.url),r=(n)=>readFileSync(p(n),'utf8');
const script=r('captions.mjs').replace(/^export /gm,'')+'\n'+r('app.mjs').replace(/^import .* from '\.\/captions\.mjs';\r?\n/,'');
const style=r('style.css'),html=r('index.html');
const tags='<link rel="stylesheet" href="./style.css"><script type="module" src="./app.mjs"></script>';
if(/<\/script/i.test(script)||/<\/style/i.test(style)||!html.includes(tags))throw new Error('Unsafe bundle input');
writeFileSync(p('SubtitleDesk.html'),html.replace(tags,()=>'<style>'+style+'</style><script type="module">'+script+'</script>'));
