import {useEffect,useState} from 'react';
import {basePath,routeLocale} from '../shared/locale.mjs';
import {ArrowRight, Printer, DownloadSimple, Key, Compass, ArrowCounterClockwise} from '@phosphor-icons/react';
import {currentLocale, localHref} from './i18n/index.mjs';
import {paths, guidesForFamilies, matchedGames, byId} from '../shared/family-search.mjs';
import {makeClue,sheetPDF} from '../shared/clue-sheet.mjs';
import {trackConversionEvent} from './analytics.js';
import {articles} from './familyArticles.mjs';
import './familyWorkshop.css';

const say=(en,zh)=>currentLocale()==='zh'?zh:en;
const labels={
  diy:['Make a three-clue escape room','三道谜题自制密室'],
  party:['Plan a birthday escape room','筹备密室生日派对'],
  duo:['Choose a two-player game','挑选双人游戏'],
  code:['Make a secret message','制作可打印暗号'],
  finder:['Find a game for your group','按人数和年龄选游戏'],
  puzzles:['Try six free puzzles','试试六道免费谜题'],
  hub:['Compare all six escape rooms','对比六款密室游戏'],
  classroomHub:['Explore classroom activities','浏览课堂活动']
};
const extra={hub:'/en/escape-room-games/',puzzles:'/en/escape-room-puzzles/',classroomHub:'/en/for-classroom/'};
const prepText={none:['No cutting','无需裁剪'],optional:['No-cut option','可选免裁剪'],cut:['Cut and sort','裁剪分装'],craft:['Cut, fold and glue','裁剪、折叠和粘贴']};
function cost(g){return g.paid?say('Paid household game','付费家庭版'):say('Free','免费');}
export function NextStories({items,heading}){
  return <nav className="fw-next" aria-label={say('More activities','延伸活动')}>
    <h2>{heading||say('What would you like to try next?','下一步想试什么？')}</h2>
    <div>{items.map(id=>{
      const g=byId[id];
      return <a key={id} href={localHref(g?.path||paths[id]||extra[id])}>
        <span>{g?<><small>{cost(g)} · {say('Ages','适龄')} {g.minAge}{g.paid?'+':'–12'} · {say(...prepText[g.prep])}</small>{say(g.title,g.zh)}</>:say(...labels[id])}</span>
        <ArrowRight size={20} aria-hidden="true"/>
      </a>;
    })}</div>
  </nav>;
}
function Intro({title,description,icon:Icon}){
  return <header className="fw-intro"><div className="fw-mark"><Icon size={25} weight="duotone"/>Paper Adventure · {say('Print & play','打印即玩')}</div>
    <h1>{title}</h1><p>{description}</p></header>;
}
// Include all editorial text in the static HTML, but only fetch the active language
// on one of the five family pages. Other routes share just the small link cards.
const editions={};
export async function prepareFamilyReading(path){
  if(!Object.values(paths).includes(basePath(path)))return;
  const lang=routeLocale(path);
  if(!editions[lang]){
    const module=lang==='zh' ? await import('./familyReading.zh.json') : await import('./familyReading.en.json');
    editions[lang]=module.default;
  }
  return editions[lang];
}
function ReadingMenu({reading}){
  if(!reading)return null;
  return <nav className="fw-index" id="guide-top" aria-label={say('On this page','本页目录')}>
    <strong>{say('On this page','本页目录')}</strong>
    <ul>{reading.menu.map((label,i)=><li key={label}>
      <a href={'#guide-'+i}>{label}</a>
    </li>)}</ul>
  </nav>;
}
function ReadingSections({reading}){
  if(!reading)return null;
  return <div className="fw-reading fw-notes">
    {reading.sections.map(({title,paragraphs,target,label},i)=>
      <section key={title} id={'guide-'+(i+1)} tabIndex={-1}>
        <h2>{title}</h2>
        {paragraphs.map((text,j)=><p key={j}>{text}</p>)}
        {target&&<a href={localHref(paths[target]||byId[target]?.path||extra[target])}>{label} →</a>}
      </section>)}
    <a href="#guide-top">{say('Back to contents','返回目录')} ↑</a>
  </div>;
}
function Article({kind,reading}){
  const a=articles[kind],image=guidesForFamilies.find(([url])=>url===paths[kind])[1];
  return <article>
    <div className="fw-cover"><div><a href={localHref('/en/guides/')}>{say('All guides','全部攻略')}</a>
      <h1>{say(...a.title)}</h1><p>{say(...a.intro)}</p>
      <small><a href={localHref("/en/about/#how-we-make-it")}>Paper Adventure Workshop</a> · <time dateTime="2026-12-29">{say('29 December 2026','2026年12月29日')}</time></small>
    </div><img src={image} alt={say(...a.alt)}/></div>
    <ReadingMenu reading={reading}/>
    <div id="guide-0" className="fw-reading">{a.steps.map(([en,zh,body,cn,example],i)=>
      <section key={en}><span className="fw-step" aria-hidden="true">0{i+1}</span>
        <h2>{say(en,zh)}</h2><p>{say(body,cn)}</p>
        {example&&<pre>{example}</pre>}
        {kind==='party'&&i===1&&<table><caption>{say('Birthday Chest • single-sided sheets','生日宝箱 · 单面打印张数')}</caption>
          <thead><tr>{[say('Kids','孩子'),say('Teams','分队'),say('Guide on screen','屏幕看指南'),say('Guide printed','打印指南')].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
          <tbody>{[6,8,10,12].map(n=>{const teams=n===6?1:2,sheets=teams*say(10,12);return [n,n===6?'6':(n/2)+' + '+(n/2),sheets+1,sheets+say(12,19)];}).map(([n,...rest])=><tr key={n}><th scope="row">{n}</th>{rest.map(v=><td key={v}>{v}</td>)}</tr>)}</tbody>
        </table>}
      </section>)}
      {a.answer&&<details><summary>{say('Host only • reveal the solution','仅供主持人 · 展开答案')}</summary><p>{say(...a.answer)}</p></details>}

    </div>
    <ReadingSections reading={reading}/>
    <div className="fw-reading"><p>{say(...a.choices)}</p></div>
    <NextStories items={a.items} heading={say('Games and materials for this plan','这份方案用到的游戏和材料')}/>
  </article>;
}

function Field({label,value,options,onChange}){
  return <label className="fw-field">{label}<select value={value} onChange={e=>onChange(e.target.value)}>
    {options.map(([v,en,cn])=><option key={v} value={v}>{say(en,cn)}</option>)}
  </select></label>;
}
const defaults={age:9,players:4,place:'home',budget:'all',prep:'any'};
function Finder({reading}){
  const [filters,set]=useState(defaults);
  const matches=matchedGames(filters);
  const change=k=>v=>{
    const next={...filters,[k]:['age','players'].includes(k)?Number(v):v};
    set(next);
    trackConversionEvent('finder_filter',{filter:k});
  };
  return <>
    <Intro icon={Compass} title={say('Find a printable escape room','挑选可打印的密室游戏')}
      description={say('Choose for the youngest player, ages 6–12. Compare English escape rooms and story games. The free birthday and classroom packs also offer Chinese editions. Leave the adult host out of your player count.','按最小玩家的年龄挑选，适合6–12岁。密室材料为英文，免费生日和课堂故事也提供中文版本，成人主持人不计入玩家人数。')}/>
    <div className="fw-studio fw-filter">
      <aside className="fw-panel">
        <h2>{say('Your group','玩家情况')}</h2>
        <Field label={say('Youngest age','最小年龄')} value={filters.age} onChange={change('age')} options={Array.from({length:7},(_,i)=>[i+6,String(i+6),(i+6)+'岁'])}/>
        <Field label={say('Players','玩家人数')} value={filters.players} onChange={change('players')} options={Array.from({length:34},(_,i)=>[i+2,String(i+2),(i+2)+'人'])}/>
        <Field label={say('Setting','使用场景')} value={filters.place} onChange={change('place')} options={[['home','Family at home','家庭'],['party','Private birthday','家庭生日派对'],['class','Classroom','课堂']]}/>
        <Field label={say('Preparation','准备方式')} value={filters.prep} onChange={change('prep')} options={[['any','Any supplies','不限'],['no-cut','No scissors','不用剪刀'],['simple','No glue','不用胶水']]}/>
        <Field label={say('Budget','预算')} value={filters.budget} onChange={change('budget')} options={[['all','Free and paid','免费和付费'],['free','Free only','只看免费'],['paid','Paid only','只看付费']]}/>
        <button type="button" className="fw-reset" onClick={()=>set(defaults)}><ArrowCounterClockwise/>{say('Reset filters','恢复默认条件')}</button>
      </aside>
      <section><h2 aria-live="polite">{say(matches.length+' matching '+(matches.length===1?'game':'games'),'符合条件的游戏共'+matches.length+'款')}</h2>
        <p>{say('Paid mysteries are for private household play. For classes, the lighthouse is listed for one team only.','付费密室限私人家庭使用。课堂筛选中的灯塔按单队人数计算。')}</p>
        {!matches.length&&<div className="fw-panel"><h3>{say('Try another setup','尝试调整条件')}</h3><p>
          {filters.place==='class'&&filters.budget==='paid'?say('The five paid mysteries are household editions. Browse classroom games for teacher licences.','五款付费密室均为家庭版，请在课堂游戏中查看教师授权。'):
           filters.players>12&&filters.place!=='class'?say('The largest home activity here supports 12 children. Try a classroom activity for a larger group.','家庭活动最多支持12人。更大团体可查看课堂活动。'):
           say('Try allowing scissors or including free games. Keep the age and group limits that fit your players.','可以允许裁剪或包含免费游戏。请保留符合实际情况的年龄和人数。')}</p>
          <a href={localHref(filters.place==='class'||filters.players>12?extra.classroomHub:extra.puzzles)}>{say('See other activities','查看其他活动')} →</a></div>}
        {matches.map(g=><a className="fw-result" key={g.id} href={localHref(g.path)}>
          <img src={g.image} alt="" loading="lazy"/>
          <div><small>{cost(g)} · {say('Ages','年龄')} {g.minAge}{g.paid?'+':'–12'} · 2–{g.max} {say('players','人')} · {say(...prepText[g.prep])}</small>
          <h3>{say(g.title,g.zh)}</h3><p>{say(g.enNote,g.zhNote)}</p>
          <strong>{g.paid?say('View the game','查看游戏'):say('Get free materials','领取免费材料')} →</strong></div></a>)}
      </section>
    </div>
    <ReadingMenu reading={reading}/>
    <div className="fw-reading fw-quick" id="guide-0">
      <h2>{say('Which escape room kit works for a rainy day?','下雨天在家玩哪种密室？')}</h2>
      <p>{say('If you have paper and a pencil but no scissors, choose No scissors. The letter mystery needs no cutting. Three other paid games offer alternative print plans without cutting. If the family enjoys crafts, allow all supplies to include the folding city.','只有纸笔时选“不用剪刀”。信件谜案无需裁剪，另外三款付费游戏可选免裁剪方案。喜欢手工的家庭可以选“不限”，把折纸城也包括进来。')}</p>
      <h2>{say('What can a class of 24 play for free?','24人的班级能免费玩什么？')}</h2>
      <p>{say('Choose Classroom and 24 players. For the First Badge activity, arrange four crews of six or six crews of four. The first arrangement uses fewer printed sets. The second gives each pupil more turns handling pieces.','选择课堂和24人。玩第一枚徽章时可分四组，每组六人，或者六组，每组四人。前者打印份数少，后者让每位学生有更多动手机会。')}</p>
    </div>
    <ReadingSections reading={reading}/>
    <NextStories items={['duo','party','code','hub']}/>
  </>;
}

const example='LOOK UNDER THE BLUE BOOK';
function CodeMaker({reading}){
  const [text,setText]=useState(example),[mode,setMode]=useState('shift'),[shift,setShift]=useState(3);
  const [size,setSize]=useState('A4'),[reveal,setReveal]=useState(false),[error,setError]=useState(false);
  const clue=makeClue(text,mode,shift);
  function download(){
    try{
      setError(false);
      const file=new Blob([sheetPDF(clue,size)],{type:'application/pdf'});
      const url=URL.createObjectURL(file);
      const a=document.createElement('a');
      a.href=url;a.download='paper-adventure-code-'+size+'.pdf';
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch{setError(true);}
  }
  return <>
    <Intro icon={Key} title={say('Secret code generator for kids','儿童暗号生成器')}
      description={say('Turn a clue into a printable secret message. Get a player sheet and a separate answer key, free and ready for A4 or US Letter.','将一句英文线索变成可打印的暗号。免费生成玩家谜题和单独的答案页，可选A4或美式信纸。')}/>
    <div className="fw-studio">
      <div className="fw-panel">
        <label className="fw-field">{say('Secret message','秘密消息')}
          <textarea data-clarity-mask="true" autoComplete="off" spellCheck={false} maxLength={80} rows={3} value={text}
            aria-invalid={!clue} aria-describedby="fw-help" onChange={e=>{setText(e.target.value);setReveal(false);}}/></label>
        <small id="fw-help">{text.length}/80 · {say("English A–Z, spaces and . , ! ? ' - only. Repeated spaces collapse.","仅限英文字母、空格和 . , ! ? ' - 。连续空格合并。")}</small>
        {!clue&&<p role="alert">{say('Write at least one letter and remove unsupported characters.','请至少输入一个英文字母，并去掉不支持的字符。')}</p>}
        <button className="fw-reset" onClick={()=>{setText(text?'':example);setReveal(false);}}>{text?say('Clear message','清空消息'):say('Use an example','载入示例')}</button>
        <Field label={say('Code type','暗号类型')} value={mode} onChange={setMode} options={[['shift','Caesar cipher','字母移位'],['numbers','Number code (A1Z26)','数字暗号（A1Z26）']]}/>
        {mode==='shift'&&<Field label={say('Alphabet shift','字母移动位数')} value={shift} onChange={v=>setShift(Number(v))} options={Array.from({length:25},(_,i)=>[i+1,'+'+(i+1)+'   A → '+String.fromCharCode(66+i),'+'+(i+1)+'   A → '+String.fromCharCode(66+i)])}/>}
        <Field label={say('PDF paper size','PDF 纸张')} value={size} onChange={setSize} options={[['A4','A4','A4'],['Letter','US Letter','美式信纸']]}/>
        <button disabled={!clue} onClick={download} className="fw-button"><DownloadSimple size={20}/>{say('Download PDF','下载 PDF')}</button>
        <button disabled={!clue} className="fw-button fw-light" onClick={()=>window.print()}><Printer size={20}/>{say('Print player sheet','打印玩家谜题')}</button>
        {error&&<p role="alert">{say('PDF unavailable. Try Print and choose Save as PDF.','PDF 生成失败，可尝试打印并另存为 PDF。')}</p>}
        <small>{say('Made in this tab. The message stays on this device. Use pretend clues only.','在本标签页内生成，消息不上传。请只填写虚构的线索。')}</small>
      </div>
      <section className="fw-paper" data-clarity-mask="true">
        <small>Paper Adventure · {say('Player sheet','玩家谜题')}</small>
        <h2>{say('Read the secret message','读出暗号')}</h2>
        {clue&&<><p>{say('Match the bottom row to the letter above it. A slash means a space. Copy punctuation as it is.','在下排找到暗号，写出上排对应的字母。斜线表示空格，标点照抄。')}</p>
          {[0,13].map(start=><div key={start} className="fw-key">{clue.key.slice(start,start+13).map((v,i)=><span key={i}>{String.fromCharCode(start+i+65)}<b>{v}</b></span>)}</div>)}
          <div className="fw-secret">{clue.rows.flat().map((v,i)=><b key={i}>{v}</b>)}</div>
          <div className="fw-only-screen"><button className="fw-reset" aria-expanded={reveal} onClick={()=>setReveal(!reveal)}>{reveal?say('Hide solution','隐藏答案'):say('Show solution','查看答案')}</button>
          {reveal&&<p>{clue.message}</p>}</div></>}
      </section>
    </div>
    <ReadingMenu reading={reading}/>
    <div className="fw-reading fw-quick" id="guide-0">
      <h2>{say('Which printable decoder chart should I use?','选哪种解码对照表？')}</h2>
      <p>{say('For a first secret code worksheet, use numbers. Ask one child to say a number and a partner to point to the matching letter. For a birthday scavenger hunt, change the shift for each envelope. Keep the right chart with its clue so players can solve it independently.','第一次玩暗号练习纸可用数字。一名孩子读数，搭档找出对应的字母。办生日寻宝活动时，每个信封可以用不同移位数，请将对应的表与线索放在一起。')}</p>
      <h2>{say('Make a printable treasure hunt','制作可打印寻宝游戏')}</h2>
      <p>{say('For a first number puzzle, choose A1Z26. The code 2 15 15 11 spells BOOK. Place a second clue inside a book. For a Caesar cipher with a shift of three, A becomes D and Z wraps to C. Give the key to one partner and the message to another.','初次尝试可选 A1Z26，数字 2 15 15 11 拼出 BOOK（书）。把下一条线索放进书里。移位三格时 A 变为 D，Z 绕回 C。可以让一位玩家拿对照表，另一位读暗号。')}</p>
      <p>{say('Print page one of the PDF for players. Keep page two for the host. Both PDF pages use English instructions. This activity is for games only.','PDF 第1页给玩家，第2页由主持人保管。PDF 使用英文说明。仅用于游戏。')}</p></div>
    <ReadingSections reading={reading}/>
    <NextStories items={['diy','finder','seventh-carriage','thirteenth-hour']}/>
  </>;
}
export function FamilyWorkshop({kind}){
  const lang=currentLocale();
  const [edition,changeEdition]=useState(()=>editions[lang]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(edition)return;
    let active=true;
    prepareFamilyReading(localHref(paths[kind])).then(data=>{
      if(active)changeEdition(data);
    }).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[edition,kind,lang]);
  const reading=edition?.[kind];
  return <main className={'fw-page fw-'+kind}>
    {kind==='code'?<CodeMaker reading={reading}/>:kind==='finder'?<Finder reading={reading}/>:<Article kind={kind} reading={reading}/>}
    {failed&&<a href={localHref(paths[kind])}>{say('Reload the full guide','重新加载完整指南')}</a>}
  </main>;
}
