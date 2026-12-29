import { escapeProducts } from './escape-products.mjs';
import { lighthouse, lighthouseArt } from './lighthouse-game.mjs';

export const paths = Object.freeze({
  "diy": "/en/guides/diy-escape-room-for-kids/",
  "party": "/en/guides/escape-room-birthday-party-at-home/",
  "duo": "/en/guides/two-player-printable-escape-rooms/",
  "finder": "/en/escape-room-finder/",
  "code": "/en/tools/secret-code-generator/"
});
export const guidesForFamilies = [
  [paths.diy, lighthouseArt.desk],
  [paths.party, '/assets/celebration-home-v0.1.jpg'],
  [paths.duo, lighthouseArt.lens],
];
const fit = {
  'seventh-carriage':[5,'optional','失踪的第七节车厢','Compare witness stories and trace a rail route. An adult prepares the materials.','比对证词，追踪列车路线。请成人准备材料。'],
  'midnight-masquerade':[6,'optional','午夜假面舞会','Share private evidence. Best with 3–6 investigators. Two can play with an adult host.','交换各自掌握的线索。推荐3–6人，也支持2名玩家，另需成人主持。'],
  'thirteenth-hour':[5,'optional','钟表匠的第十三小时','Revisit a changing clock wall with an adult host.','与成人主持人一起反复调查变化的钟墙。'],
  'last-letter':[6,'none','暴风雨前的最后一封信','Choose a route and deliver a sealed letter. An adult host releases each sheet.','选择路线，递送密封信件。成人主持人依次发放线索纸。'],
  'fold-city':[4,'craft','折纸城的秘密','Rotate streets and fold a shared map with adult supervision. Bring scissors and glue.','转动街区，折叠共用地图。需剪刀、胶棒和成人监督。']
};
export const games = escapeProducts.map(g=>{
  const [max,prep,zh,enNote,zhNote]=fit[g.id];
  return {...g,max,prep,zh,enNote,zhNote,minAge:9,paid:true};
});
const beacon={...lighthouse,image:lighthouseArt.cover,zh:'沉睡的灯塔',minAge:7,max:6,prep:'cut',
 enNote:'Restore the beacon with a paper lens. An adult cuts the pieces. Print seven player sheets per team.',
 zhNote:'转动纸透镜点亮灯塔。每队打印7张玩家材料，由成人裁剪。'};
const birthday={id:'birthday',path:'/en/samples/home/',title:'The Missing Birthday Chest',zh:'失踪的生日宝箱',
 image:'/assets/celebration-home-v0.1.jpg',minAge:6,max:12,prep:'cut',
 enNote:'A birthday adventure with an adult host. Use one team for 2–6 or two for 7–12. Cut and sort before the party.',
 zhNote:'生日主题合作冒险，另需成人主持。2–6人一队，7–12人分两队，提前裁剪分装。'};
const classroom={id:'classroom',path:'/en/samples/classroom/',title:'The Adventure Club’s First Badge',zh:'冒险俱乐部的第一枚徽章',
 image:'/assets/celebration-classroom-v0.1.jpg',minAge:6,max:35,prep:'cut',
 enNote:'A separate classroom adventure. Divide pupils into crews of 2–6 and prepare a set for each crew.',
 zhNote:'课堂专用合作冒险。每组2–6名学生，各准备一套材料。'};
export const catalog=[beacon,...games,birthday,classroom];
export const byId=Object.fromEntries(catalog.map(g=>[g.id,g]));
export function matchedGames({age,players,place,budget,prep}) {
  if (!Number.isInteger(age)||age<6||age>12||!Number.isInteger(players)||players<2||players>35||
      !['home','party','class'].includes(place)||!['all','free','paid'].includes(budget)||!['any','no-cut','simple'].includes(prep)) return [];
  return catalog.filter(g=>{
    if(age<g.minAge || players>g.max) return false;
    if(place==='class' ? ![classroom,beacon].includes(g) : g===classroom) return false;
    if(budget==='free' && g.paid || budget==='paid' && !g.paid) return false;
    if(prep==='no-cut' && !['none','optional'].includes(g.prep)) return false;
    return prep!=='simple'||g.prep!=='craft';
  }).sort((a,b)=>Number(b===(place==='party'?birthday:place==='class'?classroom:beacon))-Number(a===(place==='party'?birthday:place==='class'?classroom:beacon))||
    Number(b.prep==='none')-Number(a.prep==='none'));
}

