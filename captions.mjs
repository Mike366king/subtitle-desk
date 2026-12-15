export function timestamp(raw) {
  const m=String(raw).trim().match(/^(?:(\d{1,4}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/);
  if(!m)throw new Error('时间格式应为 00:01:02.345。');
  return (Number(m[1]??0)*3600+Number(m[2])*60+Number(m[3]))*1000+Number(m[4]);
}
export function time(ms, comma=false) {
  if(!Number.isSafeInteger(ms)||ms<0||ms>=36_000_000_000)throw new Error('时间超出支持范围。');
  const pad=(v,n=2)=>String(v).padStart(n,'0');
  return pad(Math.floor(ms/3600000))+':'+pad(Math.floor(ms/60000)%60)+':'+pad(Math.floor(ms/1000)%60)+(comma?',':'.')+pad(ms%1000,3);
}
export function parse(raw) {
  const str=String(raw).replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').trim();
  if(!str)throw new Error('字幕文件为空。');
  const chunks=str.split(/\n[ \t]*\n+/);
  const web=/^WEBVTT(?:[ \t\n]|$)/.test(chunks[0]);
  if(web)chunks.shift();
  const cues=[];let skipped=0;
  for(const block of chunks) {
    const lines=block.split('\n');
    if(web && /^(NOTE(?:\s|$)|STYLE$|REGION$)/.test(lines[0])){skipped++;continue;}
    const i=lines.findIndex(l=>l.includes('-->'));
    const match=i>=0&&i<=1&&lines[i].trim().match(/^(\S+)\s+-->\s+(\S+)(?:[ \t]+(.*))?$/);
    if(!match||!lines.slice(i+1).join('').trim())throw new Error('第 '+(cues.length+1)+' 段无法识别。');
    cues.push({start:timestamp(match[1]),end:timestamp(match[2]),text:lines.slice(i+1).join('\n'),settings:web?(match[3]??''):''});
    if(cues.length>1200)throw new Error('最多 1200 段字幕。');
  }
  if(!cues.length)throw new Error('找不到字幕段。');
  return {cues,skipped};
}
export function issues(cues) {
  const issues=[];
  const add=(i,level,message)=>issues.push({i,level,message});
  let high=-1;
  for(const [i,c] of cues.entries()){
    if(!Number.isSafeInteger(c.start)||!Number.isSafeInteger(c.end)||c.start<0||c.end<=c.start)add(i,'error','结束时间必须晚于开始时间。');
    if(!c.text.trim()||c.text.includes('-->')||/\n[ \t]*\n/.test(c.text.trim()))add(i,'error','正文为空，或包含会破坏字幕格式的空行/时间箭头。');
    if(i&&c.start<cues[i-1].start)add(i,'error','开始时间没有按顺序排列。');
    if(c.start<high)add(i,'warning','与较早的字幕时间重叠。');
    high=Math.max(high,c.end);
    const duration=c.end-c.start;
    if(duration>0&&duration<800)add(i,'warning','持续时间低于 0.8 秒。');
    const visible=c.text.replace(/<[^>]*>/g,'');
    if(duration>0&&Array.from(visible.replace(/\s/g,'')).length*1000/duration>20)add(i,'warning','阅读速度超过每秒 20 个字符（参考值）。');
  }
  return issues;
}
export function shift(cues, milliseconds) {
  if(!Number.isSafeInteger(milliseconds))throw new Error('偏移量必须是整数毫秒。');
  const result=cues.map(c=>({...c,start:c.start+milliseconds,end:c.end+milliseconds}));
  for(const c of result){time(c.start);time(c.end);}
  return result;
}
export function serialize(cues, kind) {
  if(!['srt','vtt'].includes(kind))throw new Error('未知字幕格式。');
  if(!cues.length||issues(cues).some(x=>x.level==='error'))throw new Error('先修正字幕错误再导出。');
  const srt=kind==='srt';
  return (srt?'':'WEBVTT\n\n')+cues.map((c,i)=>(srt?String(i+1)+'\n':'')+time(c.start,srt)+' --> '+time(c.end,srt)+(!srt&&c.settings?' '+c.settings:'')+'\n'+c.text.trim()).join('\n\n')+'\n';
}
