import {parse, time, timestamp, issues, shift, serialize} from './captions.mjs';
const e=id=>document.getElementById(id);
const notice=text=>e('status').textContent=text;
const history=[];
const original='WEBVTT\n\n00:00:00.000 --> 00:00:02.500\n先说结论：三分钟就能看懂。\n\n00:00:02.600 --> 00:00:05.800\n第一步，把画面和字幕对上。\n';
let cues=parse(original).cues, selected=0, videoURL;
function set(next,index=selected) {
  history.push(cues);if(history.length>40)history.shift();cues=next;selected=Math.min(index,cues.length-1);draw();caption();
}
function caption(){
  const t=e('video').currentTime*1000;
  e('caption').textContent=cues.filter(c=>c.start<=t&&c.end>t).map(c=>c.text.replace(/<[^>]*>/g,'')).join('\n');
}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.type='button';b.onclick=fn;return b;}
function draw(){
  const list=e('list'),dest=e('editor'), problems=issues(cues);
  list.replaceChildren();dest.replaceChildren();
  e('undo').disabled=!history.length;
  e('count').textContent=cues.length+' 段 · '+problems.filter(p=>p.level==='error').length+' 错误 · '+problems.filter(p=>p.level==='warning').length+' 提醒';
  const fragment=document.createDocumentFragment();
  cues.forEach((cue,i)=>{
    const row=document.createElement('div');row.className='item';
    const b=button(time(cue.start)+'  '+cue.text,()=>{selected=i;draw();});
    b.setAttribute('aria-pressed',String(i===selected));
    const jump=button('定位',()=>{if(e('video').readyState>=1)e('video').currentTime=Math.min(e('video').duration,cue.start/1000);else notice('先打开本地视频再定位。');});
    row.append(b,jump);fragment.append(row);
  });
  list.append(fragment);
  const cue=cues[selected];if(!cue)return;
  for(const p of problems.filter(p=>p.i===selected)){
    const msg=document.createElement('p');msg.className=p.level;msg.textContent=p.message;dest.append(msg);
  }
  const start=document.createElement('input'),end=document.createElement('input'),body=document.createElement('textarea');
  function label(text,input,value){const l=document.createElement('label');l.textContent=text;input.value=value;l.append(input);return l;}
  const dates=document.createElement('div');dates.className='dates';
  dates.append(label('开始',start,time(cue.start)),label('结束',end,time(cue.end)));
  dest.append(dates,label('字幕文字',body,cue.text),button('应用本段修改',()=>{
    try {const newCue={...cue,start:timestamp(start.value),end:timestamp(end.value),text:body.value.trim()};set(cues.map((c,i)=>i===selected?newCue:c));notice('已应用本段修改。');}
    catch(err){notice(err.message);}
  }),document.createTextNode(' '),button('删除本段',()=>{set(cues.filter((_,i)=>i!==selected));notice('已删除，可撤销。');}));
}
e('media').onchange=()=>{
  const f=e('media').files[0];if(!f)return;
  if(videoURL)URL.revokeObjectURL(videoURL);
  videoURL=URL.createObjectURL(f);e('video').src=videoURL;
  notice('已选择本地视频。');
};
e('video').ontimeupdate=caption;e('video').onseeked=caption;e('video').onerror=()=>notice('浏览器无法解码此视频；字幕仍可编辑。');
e('source').onchange=async()=>{
  const f=e('source').files[0];e('source').value='';
  if(!f)return;
  try {if(f.size>1024*1024)throw new Error('字幕文件超过 1 MB。');
    const from=parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));set(from.cues,0);
    notice(from.skipped?'已导入字幕；VTT 样式、区域和注释未导入。':'已导入 '+from.cues.length+' 段。');
  }catch(err){notice('未导入：'+err.message);}
};
e('shift').onsubmit=event=>{event.preventDefault();try{set(shift(cues,Number(e('delta').value)));notice('已调整全片时间。');}catch(err){notice(err.message);}};
e('undo').onclick=()=>{if(history.length){cues=history.pop();selected=Math.min(Math.max(0,selected),cues.length-1);draw();caption();notice('已撤销。');}};
e('add').onclick=()=>{if(cues.length>=1200){notice('最多 1200 段字幕。');return;}
  const start=Math.max(0,Math.round(e('video').currentTime*1000));
  const i=cues.findIndex(c=>c.start>start),n=i<0?cues.length:i;
  set([...cues.slice(0,n),{start,end:start+1800,text:'新字幕',settings:''},...cues.slice(n)],n);
};
for(const kind of ['srt','vtt'])e(kind).onclick=()=>{try{
  const blob=new Blob([serialize(cues,kind)],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='captions.'+kind;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notice('已生成 '+kind.toUpperCase()+'。关闭前请保存。');
}catch(err){notice(err.message);}};
draw();caption();
