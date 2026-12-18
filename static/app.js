"use strict";
const $ = id => document.getElementById(id);
const pad = i => String(i).padStart(2,"0");
const presets = [
  ["连续冲突","sequence",...Array.from({length:12},(_,i)=>i+1)],
  ["多人冲突","plaza",2],["嬉戏打闹","plaza",10],["拥抱","street",2],
  ["双人舞","street",4],["武术表演","street",7],["临界样本","street",14],
  ["🌧 雨中冲突","weather",3],["雨中拥抱","weather",2],["雨中表演","weather",7],
  ["❄ 雪中冲突","weather",11],["打雪仗","weather",12],["雪中双人舞","weather",13]
];
let frames=[], selected=0, center=0, centers=[], busy=false, labels=[], source="", batch="";
const records = JSON.parse(localStorage.getItem("conflictReviews") || "[]");
const weatherNames={normal:"常规",rain:"雨天",snow:"雪天",uncertain:"天气不确定"};
const mode=()=>$("weatherMode").value;
function applyMode(frame){
  const key=mode()==="auto"?frame.weather:mode();
  frame.applied=key==="uncertain"?"normal":key;
  frame.scores=frame.variants[frame.applied];
}
$("weatherMode").onchange=()=>{
  frames.forEach(applyMode);
  locate(selected);
};
const limit=()=>Number($("limit").value);
const risk=i=>frames[i].scores[0]>=limit();
const reviewOf=i=>records.find(r=>r.batch===batch && r.frame===i+1 && r.limit===limit() && r.mode===mode());
const say=(id,s)=>$(id).textContent=s;
const active=()=>!busy && frames.length>0;
function message(title,desc) {
  $("content").replaceChildren();
  const h=document.createElement("h2"), p=document.createElement("p");
  h.textContent=title;p.textContent=desc;$("content").append(h,p);
  if(!$("dialog").open)$("dialog").showModal();
}
async function load(files, preset=-1){
  if(busy || !files.length)return;
  if(files.length>60 || files.some(f=>f.size>16*1024*1024) || files.reduce((t,f)=>t+f.size,0)>160*1024*1024)
    return message("图片过多","最多 60 张，每张 16 MB，整组限 160 MB。");
  busy=true; document.body.classList.add("busy"); $("wait").hidden=false;
  $("pick").disabled=true;$("weatherMode").disabled=true;
  const next=[];
  try{
    for(const item of files){
      say("wait","本机分析　"+(next.length+1)+" / "+files.length);
      const file=typeof item==="string" ? await (await fetch(item)).blob() : item;
      const fd=new FormData();fd.append("file",file,"frame");
      const res=await fetch("/api/analyze",{method:"POST",body:fd});
      const r=await res.json();if(!res.ok)throw Error("第 "+(next.length+1)+" 张："+r.detail);
      next.push({...r,file,url:URL.createObjectURL(file)});
    }
    frames.forEach(f=>URL.revokeObjectURL(f.url));
    frames=next;batch=crypto.randomUUID().slice(0,8);
    source=preset<0?"本地导入":presets[preset][0]+" · AI 演练";
    frames.forEach(applyMode);
    document.querySelectorAll("[data-sample]").forEach(el=>el.classList.toggle("active",Number(el.dataset.sample)===preset));
    locate();
  }catch(e){
    next.forEach(f=>URL.revokeObjectURL(f.url));message("分析未完成",e.message);
  }finally{
    busy=false;document.body.classList.remove("busy");$("wait").hidden=true;$("pick").disabled=false;$("weatherMode").disabled=false;
  }
}
function locate(keep){
  say("value",limit());say("current",limit());
  if(!frames.length)return;
  centers=frames.map((_,i)=>i).filter(i=>risk(i)&&(!i||!risk(i-1)));
  const options=centers.map((i,j)=>new Option("提示 "+(j+1)+" · 第 "+(i+1)+" 张",i));
  if(!options.length)options.push(new Option("未触发 · 浏览图片",0));
  $("events").replaceChildren(...options);
  if(Number.isInteger(keep)){
    center=keep;
    while(center>0 && risk(center) && risk(center-1) && keep-center<5)center--;
    show(keep);
  }else{
    center=centers[0]??0;show(center);
  }
}
function show(i){
  if(!frames[i])return;
  selected=i;
  const f=frames[i],hot=risk(i),top=f.scores.indexOf(Math.max(...f.scores));
  const manual = $("events").querySelector("[data-manual]");
  if(manual)manual.remove();
  if(!centers.includes(center) && (centers.length || center!==0)){
    const opt=new Option("手动中心 · 第 "+(center+1)+" 张",center);
    opt.dataset.manual="1";$("events").append(opt);
  }
  $("events").value=String(center);
  const score=f.weather_scores[f.weather];
  say("weatherLabel",score==null?"天气不确定":"识别为"+weatherNames[f.weather]+" · "+score.toFixed(1)+" 分");
  const applied=f.applied==="normal"?"使用原图":weatherNames[f.applied]+"模式";
  const original=f.variants.normal[0].toFixed(1);
  say("weatherCompare",applied+"　冲突分 "+original+(f.applied==="normal"?"":" → "+f.scores[0].toFixed(1)));
  say("source",source);say("num",pad(i+1)+" / "+pad(frames.length));
  $("prev").disabled=!i;$("next").disabled=i===frames.length-1;
  $("photo").src=f.url;say("tag","第 "+pad(i+1)+" 张　·　"+(i===center?"中心帧":i<center?"中心前 "+(center-i):"中心后 "+(i-center)));
  say("caption",frames.length===1?"单张判断 · 无法推断前后动作":"连续图片 · 点击下方抓拍切换");
  const level=hot?"alert":top===0?"observing":"normal";
  const color=hot?"#f87171":top===0?"#fbbf24":"#34d399";
  $("verdict").className="alert-banner level-"+level;
  $("stage").style.setProperty("--indicator",color);
  $("score").style.color=color;
  say("score",f.scores[0].toFixed(1)+" 分");
  say("status",hot?"已提示":"未触发");
  $("status").className="tag-badge "+(hot?"red":top===0?"amber":"pass");
  say("action",labels[top]);
  say("match","匹配 "+f.scores[top].toFixed(1)+" 分");
  say("sceneLabel",hot?"疑似冲突":top===0?"未达阈值":labels[top]);
  say("time",f.total_ms.toFixed(1)+" ms");
  $("time").style.color=f.total_ms<=1000?"#6ee7b7":"#fbbf24";
  say("headline",hot?"疑似激烈肢体冲突 · 待复核":top===0?"接近冲突特征 · 未达阈值":"更像"+labels[top]+" · 未触发");
  say("note","冲突匹配 "+f.scores[0].toFixed(1)+" 分，"+(hot?"达到":"低于")+" "+limit()+" 分阈值。"+(hot?"请结合前后画面判断。":"仍需留意遮挡与动作相似的情况。"));
  $("bars").replaceChildren();
  f.scores.forEach((v,j)=>{
    const el=document.createElement("div");el.className="meter";
    el.innerHTML="<span>"+labels[j]+"</span><i><em style='width:"+v+"%;background:"+(j===0?"#fb7185":j===top?"#34d399":"#60a5fa")+"'></em></i><b>"+v.toFixed(1)+"</b>";
    $("bars").append(el);
  });
  const record=reviewOf(i);
  if(record)say("headline","人工复核 · "+record.decision);

  const before=Math.min(center,5),after=Math.min(frames.length-center-1,5);
  say("count",(before+after+1)+" / 11 张");
  say("group","前 "+before+" 张　/　中心 1 张　/　后 "+after+" 张");
  say("missing",before===5&&after===5?"抓拍完整 · 共 11 张，按原始顺序排列":"缺少前 "+(5-before)+" 张、后 "+(5-after)+" 张 · 仅导出现有图片");
  say("home","回到中心帧");$("strip").replaceChildren();
  $("home").hidden=$("recenter").hidden=i===center;
  $("strip").classList.toggle("single",frames.length===1);
  function gap(title,hint){
    const el=document.createElement("div");el.className="gap";
    el.innerHTML="<b>"+title+"</b><div>"+hint+"</div>";
    $("strip").append(el);
  }
  if(frames.length===1)gap("缺少前 5 张","当前只导入了一张静态图片");
  for(let j=center-5;j<=center+5;j++){
    if(frames.length===1 && j!==center)continue;
    const tile=document.createElement("button");
    tile.className="tile"+(j===i?" active":"")+(frames[j]&&risk(j)?" risk":"");
    if(frames[j]){
      const img=document.createElement("img");img.src=frames[j].url;img.alt="第 "+(j+1)+" 张";
      tile.append(img);tile.onclick=()=>show(j);
    }else{tile.disabled=true;tile.innerHTML='<div class="empty">暂无</div>';}
    tile.append(j===center?"中心帧":j<center?"前 "+(center-j):"后 "+(j-center));
    $("strip").append(tile);
  }
  if(frames.length===1)gap("缺少后 5 张","可一次导入同一场景的连续截图");
  const strip=$("strip"), tile=strip.querySelector(".active");
  if(tile && strip.scrollWidth>strip.clientWidth){
    strip.scrollLeft=tile.offsetLeft+(tile.offsetWidth-strip.clientWidth)/2;
  }
}
function step(n){
  const i=selected+n;if(!active()||!frames[i])return;
  if(Math.abs(i-center)>5){center=i;$("events").selectedIndex=-1;}
  show(i);
}
$("prev").onclick=()=>step(-1);$("next").onclick=()=>step(1);
$("home").onclick=()=>show(center);
$("recenter").onclick=()=>{center=selected;$("events").selectedIndex=-1;show(center);};
$("events").onchange=e=>{center=Number(e.target.value);show(center);};
$("limit").oninput=locate;$("reset").onclick=()=>{$("limit").value=60;locate();};
$("large").onclick=$("photo").onclick=()=>{
  if(!active())return;
  const img=new Image();img.src=frames[selected].url;
  $("content").replaceChildren(img);$("dialog").showModal();
};
function refreshReviews(){
  say("nlog",records.length);
  $("recent").replaceChildren();
  for(const r of records.slice(0,2)){
    const row=document.createElement("div");
    row.className="review-item";
    row.textContent=r.time+" · "+r.source+" · 第 "+r.frame+" 张 · "+r.decision;
    $("recent").append(row);
  }
}
for(const button of document.querySelectorAll("[data-review]")){
  button.onclick=()=>{
    if(!active())return;
    const i=selected;
    records.unshift({batch,source,mode:mode(),weather:frames[i].weather,frame:i+1,score:frames[i].scores[0],limit:limit(),decision:button.dataset.review,time:new Date().toLocaleString("zh-CN")});
    records.splice(200);
    localStorage.setItem("conflictReviews",JSON.stringify(records));
    refreshReviews();
    show(i);
  };
}
$("log").onclick=()=>{
  message("人工复核记录",records.length?"本机最近 200 条 · 不含图片和身份信息":"暂无记录");
  for(const r of records){
    const p=document.createElement("p");
    p.textContent=r.time+"　"+r.decision+" · "+r.source+" #"+r.batch+"　第 "+r.frame+" 张，冲突分 "+r.score+" / 阈值 "+r.limit;
    $("content").append(p);
  }
};
$("export").onclick=async()=>{
  if(!active())return;
  const fd=new FormData(),start=Math.max(center-5,0),name=batch+"-"+pad(center+1);
  const subset=frames.slice(start,center+6);
  subset.forEach(f=>fd.append("files",f.file,"frame"));
  fd.append("center",center);fd.append("total",frames.length);
  fd.append("report",JSON.stringify({batch,source,weatherMode:mode(),threshold:limit(),classes:labels,frames:subset.map((f,j)=>({index:start+j+1,weather:f.weather,weatherScores:f.weather_scores,applied:f.applied,originalScore:f.variants.normal[0],scores:f.scores,alert:risk(start+j),review:reviewOf(start+j)||null}))}));
  $("export").disabled=true;
  try{
    const res=await fetch("/api/export",{method:"POST",body:fd});if(!res.ok)throw Error("抓拍包生成失败");
    const a=document.createElement("a");a.href=URL.createObjectURL(await res.blob());
    a.download="review-"+name+".zip";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }catch(e){message("导出失败",e.message);}finally{$("export").disabled=false;}
};
$("pick").onclick=()=>$("upload").click();
function upload(files){
  load(Array.from(files).sort((a,b)=>a.name.localeCompare(b.name,"zh-CN",{numeric:true})));
}
$("upload").onchange=e=>{upload(e.target.files);e.target.value="";};
document.ondragover=e=>e.preventDefault();
document.ondrop=e=>{e.preventDefault();if(!$("dialog").open)upload(e.dataTransfer.files);};
document.onkeydown=e=>{
  if($("dialog").open||["INPUT","SELECT"].includes(e.target.tagName))return;
  if(e.key==="ArrowLeft")step(-1);if(e.key==="ArrowRight")step(1);
};
async function init(){
  const status=await(await fetch("/api/status")).json();labels=status.labels;
  say("device",status.device.toUpperCase());refreshReviews();
  presets.forEach(([title,group,...ids],i)=>{
    const b=document.createElement("button");b.textContent=title;b.className="btn sm";
    b.onclick=()=>load(ids.map(id=>"/sample_data/"+group+"/"+pad(id)+".png"),i);
    b.dataset.sample=i;
    $(group==="weather"?"weatherScenes":"scenes").append(b);
  });
  $("scenes").firstChild.click();
}
init().catch(e=>message("启动失败",e.message));
