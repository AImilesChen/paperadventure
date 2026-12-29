import {matchedGames,paths as familyPaths,games as familyGames} from '../shared/family-search.mjs';
import {makeClue,sheetPDF} from '../shared/clue-sheet.mjs';
import {guidesForFamilies} from '../shared/family-search.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { publicPages, pageFor } from '../shared/page-manifest.mjs';
import { publicCatalog } from '../shared/catalog.mjs';
import { publicRelease, publicReleaseData, readPublicRelease, htmlJson } from '../shared/public-release.mjs';
import { pageSchema } from '../shared/seo.mjs';
import { guides, guideOutcomes } from '../shared/guides.mjs';
import { siteIdentity } from '../shared/site-identity.mjs';
import { homeGamePlanning, homePrintPlan } from '../shared/home-game-planning.mjs';

test('Home printing plans balance every supported child count and count the adult guide only once', () => {
  for (const [theme, pages, guidePages, pieces] of [['dinosaur', 17, 18, 16], ['christmas', 16, 15, 12]]) {
    for (let children = 2; children <= 12; children++) {
      const teams = children <= 6 ? 1 : 2;
      for (const printGuide of [false, true]) {
        const result = homePrintPlan(theme, String(children), printGuide);
        assert.equal(result.teams.reduce((a, b) => a + b, 0), children);
        assert.equal(result.teams.length, teams);
        assert.ok(result.teams.every(n => n >= (teams === 1 ? 2 : 3) && n <= 6));
        assert.ok(Math.max(...result.teams) - Math.min(...result.teams) <= 1);
        assert.equal(result.playerCopies, teams);
        assert.equal(result.playerSheets, teams * pages);
        assert.equal(result.guideSheets, printGuide ? guidePages : 0);
        assert.equal(result.totalSheets, teams * pages + (printGuide ? guidePages : 0));
        assert.equal(result.pieces, teams * pieces);
      }
    }
  }
  assert.deepEqual(homePrintPlan('dinosaur', 7).teams, [4, 3]);
  assert.equal(homePrintPlan('dinosaur', 12, true).totalSheets, 52);
  assert.equal(homePrintPlan('christmas', 12, true).totalSheets, 47);
});

test('printing plans reject invalid inputs and editions with different printing rules', () => {
  for (const invalid of ['', ' ', '1', '13', '2.5', '2e0', '0x2', 'seven', 1, 13, 2.5, NaN, Infinity, null, undefined, {}, [], true]) {
    assert.equal(homePrintPlan('dinosaur', invalid), null, String(invalid));
  }
  for (const theme of ['celebration', 'space', 'forest', 'halloween', 'unknown', '__proto__']) assert.equal(homePrintPlan(theme, 4), null);
  assert.equal(homePrintPlan('christmas', 4, 'print'), null);
});

test('Home catalogue compares real gameplay and preparation without changing Classroom cards', async () => {
  const home = await read('/en/for-home/'), classroom = await read('/en/for-classroom/');
  assert.equal((home.match(/class="catalog-home-comparison"/g) || []).length, 6);
  for (const facts of Object.values(homeGamePlanning)) {
    assert.ok(home.includes(facts.play));
    assert.ok(home.includes(facts.prepare));
    assert.ok(home.includes(facts.occasion));
  }
  assert.match(home, /adult host, who can read aloud/);
  assert.match(home, /Host Guide separate/);
  assert.doesNotMatch(classroom, /catalog-home-comparison|Choosing for your group/);
});

test('featured Home calculators render an accessible initial estimate and a static reference', async () => {
  for (const [theme, sheets, pieces] of [['dinosaur', 17, 16], ['christmas', 16, 12]]) {
    const html = await read(`/en/themes/${theme}/home/`);
    assert.match(html, /<label for="pack-children">Children/);
    assert.match(html, /aria-label="Number of children" type="number" min="2" max="12" step="1"/);
    assert.match(html, /adult excluded/);
    assert.match(html, /id="pack-calculator-title">Game printing calculator/);
    assert.match(html, /class="print-calculator-machine" aria-label="Game printing calculator" noValidate=""|class="print-calculator-machine" aria-label="Game printing calculator" novalidate=""/);
    for (let digit = 0; digit <= 9; digit++) assert.ok(html.includes(`aria-label="Enter ${digit}"`));
    for (const action of ['Clear number', 'Delete last digit', 'Calculate printing']) assert.ok(html.includes(`aria-label="${action}"`));
    assert.match(html, /type="radio"[^>]*aria-label="Read Host Guide on screen"[^>]*checked=""/);
    assert.match(html, /type="radio"[^>]*aria-label="Print one Host Guide"/);
    assert.match(html, /role="status" aria-live="polite" aria-atomic="true"/);
    assert.ok(html.includes(`<strong class="">${sheets}</strong><span>sheets</span>`));
    assert.ok(html.replaceAll('<!-- -->', '').includes(`${pieces} cut-out pieces`));
    assert.match(html, /1 team of 4/);
    assert.match(html, /See one- and two-team totals/);
    assert.match(html, /A4 or US Letter · single-sided/);
  }
});

const read = pathname => readFile(new URL('../dist/client' + pathname + 'index.html', import.meta.url), 'utf8');
const bootstrap = html => JSON.parse(html.match(/id="public-release-data">([^<]+)<\/script>/)[1]);
const schema = html => JSON.parse(html.match(/type="application\/ld\+json">([^<]+)<\/script>/)[1]);

test('custom search HTML describes ordering accurately without a false unavailable state', async () => {
  const html = await read('/en/create/'), data = bootstrap(html);
  assert.match(html, /<h1>Your idea\. Their next paper adventure\.<\/h1>/);
  assert.match(html, /After payment, review your personal plan before the game PDFs are made/);
  assert.match(html, /href="\/assets\/custom-paper-format-player-A4\.pdf"/);
  assert.match(html, /href="\/assets\/custom-paper-format-guide-A4\.pdf"/);
  assert.doesNotMatch(html, /The creator is temporarily unavailable/);
  assert.equal(html.includes('Custom checkout is currently unavailable'), data.runtime.checkout === false);
  const priced = data.runtime.checkout && data.catalog.offers.some(offer => ['custom_home','custom_classroom'].includes(offer.sku) && offer.saleEnabled);
  assert.equal(html.includes('class="custom-create-prices"'), Boolean(priced));
});

test('featured Home pages expose distinct file inventories, exact print totals and host handoffs', async () => {
  for (const [theme, player, guide, pieces] of [['dinosaur',17,18,16],['christmas',16,15,12]]) {
    const html = (await read(`/en/themes/${theme}/home/`)).replace(/<!--.*?-->/g, "");
    assert.match(html, /id="prepare-game"/);
    assert.ok(html.includes(`<strong>${player} Player pages</strong>`));
    assert.ok(html.includes(`${guide}-page Host Guide`));
    assert.ok(html.includes(`<strong>${pieces} loose pieces per team:</strong>`));
    const calculator = html.match(/<section id="prepare-game"[\s\S]*?<\/section>/)[0];
    const preparation = calculator + html.match(/<section class="theme-detail-section pack-preparation"[\s\S]*?<\/section>/)[0];
    assert.match(calculator, /pack-calculator-section/);
    assert.doesNotMatch(calculator, /Your adult preparation checklist|Table setup schematic/);
    for (const total of [player,player*2]) assert.ok(preparation.includes(`<td>${total}</td>`));
    assert.ok(preparation.includes(`Printing one Host Guide adds ${guide} sheets: ${player+guide} for one team or ${player*2+guide} for two`));
    assert.match(preparation, /Single-sided sheets with the Host Guide on screen/);
    assert.match(preparation, /Table setup schematic/);
    assert.match(preparation, /Actual size \/ 100%/);
    assert.match(preparation, theme==='dinosaur'?/private Host Guide/:/page 14/);
    assert.match(preparation, /two balanced teams of 3–6/);
    assert.match(html, /Selected blank materials from the game, not a view of every page/);
    assert.doesNotMatch(preparation, /minutes|playtested|play-tested|SUN &gt; FERN|Gift A is for OWL/);
    assert.equal((html.match(/id="theme-prep-heading"/g)||[]).length, 1);
  }
  const dinosaur = await read('/en/themes/dinosaur/home/');
  assert.match(dinosaur, /complete welcome stays in the private Host Guide/);
  assert.match(dinosaur, /fixed expedition, not a personalized birthday story/);
  const christmas = await read('/en/themes/christmas/home/');
  assert.match(christmas, /frame’s inner window/);
  assert.match(christmas, /No real gifts, tape or glue/);
  assert.match(await read('/en/occasions/christmas/'), /href="\/en\/themes\/christmas\/home\/#prepare-game"/);
});

test('Christmas occasion explains the real paid workshop with preparation and a distinct free trial', async () => {
  const route = '/en/occasions/christmas/', html = await read(route);
  assert.match(html, /<h1>A printable Christmas adventure for kids/);
  assert.match(html, /Printable Christmas Games for Kids \| Paper Adventure Workshop/);
  assert.ok((await readFile(new URL('../dist/client/sitemap.xml', import.meta.url), 'utf8')).includes('https://paperadventure.app' + route));
  const missions = html.match(/<ol class="christmas-occasion-missions">([\s\S]*?)<\/ol>/)[1];
  assert.equal((missions.match(/<li>/g)||[]).length, 5);
  for (const name of ['gifts', 'frame', 'village']) assert.ok(html.includes(`href="/assets/christmas-home-en-${name}.jpg"`));
  assert.ok(html.includes('src="/assets/christmas-family-table-v1.jpg"'));
  assert.match(html, /illustrative scene/);
  assert.match(html, /Player Pack · 16 pages/);
  assert.match(html, /Host Guide · 15 pages/);
  for (const amount of ['16','32']) assert.ok(html.includes(`<td><strong>${amount}</strong></td>`));
  assert.match(html, /add 15 sheets once, making 31 sheets for one team or 47 for two/);
  assert.match(html, /The free option is Celebration Home: The Missing Birthday Chest, a separate birthday story/);
  assert.equal((html.match(/<details>/g)||[]).length, 6);
  const data = bootstrap(html), offer = data.catalog.offers.find(item => item.sku === 'ready_home');
  if (data.runtime.checkout && data.runtime.checkoutMode === 'live' && offer.saleEnabled) assert.ok(html.includes(`Paid Home game · US$${(offer.unitAmount/100).toFixed(2)} · one-time purchase`));
  const graph = schema(html)['@graph'];
  assert.ok(graph.find(item=>item['@type']==='WebPage'));
  const breadcrumbs = graph.find(item=>item['@type']==='BreadcrumbList');
  assert.equal(breadcrumbs.itemListElement[1].item,'https://paperadventure.app/en/for-home/');
  assert.equal(graph.find(item=>['Product','CollectionPage','ItemList','FAQPage'].includes(item['@type'])),undefined);
  assert.ok((await read('/en/')).includes(`href="${route}"`));
  assert.ok((await read('/en/themes/christmas/home/')).includes(`href="${route}"`));
});

test('birthday landing separates choosing a game from hosting and exposes truthful materials and offers', async () => {
  const route = '/en/occasions/birthday/', html = await read(route);
  assert.match(html, /<h1>Printable birthday adventure games for kids/);
  assert.match(html, /Printable Birthday Party Games for Kids \| Paper Adventure Workshop/);
  assert.ok((await readFile(new URL('../dist/client/sitemap.xml', import.meta.url), 'utf8')).includes('https://paperadventure.app' + route));
  assert.equal((html.match(/<details>/g) || []).length, 6);
  for (const id of ['birthday-games', 'birthday-preparation']) assert.ok(html.includes(`id="${id}"`));
  for (const asset of ['birthday-party-table-v1', 'celebration-home-detail-map', 'celebration-home-detail-record', 'celebration-home-detail-handout-cut']) assert.ok(html.includes(`/assets/${asset}.jpg`));
  assert.match(html, /illustrative scene/);
  assert.match(html, /10 Player \+ 1 finale = <strong>11/);
  assert.match(html, /20 Player \+ 1 finale = <strong>21/);
  assert.match(html, /Other themes have different counts/);
  assert.match(html, /existing fixed stories, not personalized birthday editions/);
  const data = bootstrap(html), offer = data.catalog.offers.find(item => item.sku === 'ready_home');
  if (data.runtime.checkout && data.runtime.checkoutMode === 'live' && offer.saleEnabled) assert.ok(html.includes(`US$${(offer.unitAmount / 100).toFixed(2)} · one-time purchase`));
  const graph = schema(html)['@graph'], list = graph.find(item => item['@type'] === 'ItemList');
  assert.equal(graph.find(item => item['@type'] === 'CollectionPage').mainEntity['@id'], list['@id']);
  assert.equal(list.numberOfItems, 3);
  for (const item of list.itemListElement) assert.ok(html.includes(`href="${new URL(item.url).pathname}"`));
  assert.equal(graph.find(item => ['Product', 'Article', 'FAQPage'].includes(item['@type'])), undefined);
  const birthdayGuide = await read('/en/guides/printable-birthday-party-adventures/');
  assert.match(birthdayGuide, /<h1>How to Host a Printable Birthday Adventure for Kids/);
  for (const source of ['/en/', '/en/for-home/', '/en/guides/printable-birthday-party-adventures/']) assert.ok((await read(source)).includes(`href="${route}"`), source);
  assert.ok(birthdayGuide.includes('href="' + route + '"'));
});

test('public content identifies the brand in its main content and keeps site names consistent', async () => {
  for (const page of publicPages.filter(page => page.indexable)) {
    const html = await read(page.path);
    const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0].replace(/<[^>]+>/g, ' ');
    assert.match(main, /Paper Adventure/i, `${page.path}: brand must be in content, beyond the header/footer`);
    assert.ok(html.includes(`<meta property="og:site_name" content="${siteIdentity.name}" />`), page.path);
    const graph = schema(html)['@graph'];
    assert.equal(graph.filter(item => item['@type'] === 'WebSite').length, 1, page.path);
    for (const type of ['WebSite', 'Organization']) {
      const identity = graph.find(item => item['@type'] === type);
      assert.equal(identity.name, siteIdentity.name, page.path);
      assert.equal(identity.alternateName, siteIdentity.alternateName, page.path);
    }
  }
});

test('all indexable HTML uses the same sanitized public bootstrap and schema builder as the client', async () => {
  for (const page of publicPages) {
    const html = await read(page.path);
    if (!page.indexable) { assert.doesNotMatch(html, /id="public-release-data"/); continue; }
    const data = bootstrap(html);
    const release = readPublicRelease({ getElementById: () => ({ textContent: JSON.stringify(data) }) });
    assert.deepEqual(schema(html), pageSchema(page, release), page.path);
    assert.ok(JSON.stringify(data).length < 5000, 'bootstrap should contain availability, not duplicate story text');
  }
  for (const route of ['/en/','/en/samples/home/','/en/samples/classroom/','/en/occasions/halloween/']) {
    assert.doesNotMatch(await read(route), /Layout preview|PDF not available|files are being prepared|planned catalog|Design preview/i, route);
  }
});

test('public bootstrap ignores unapproved API fields and safely restores its compact format', () => {
  const catalog = structuredClone(publicCatalog());
  catalog.secret = 'private-value'; catalog.themes[0].email = 'private@example.invalid'; catalog.offers[0].stripeSecret = 'private-key';
  const release = publicRelease({ status:'configured_runtime', checkoutMode:'test', checkout:false, sample:true, accessToken:'private-token', account:true }, catalog);
  const data = publicReleaseData(release);
  assert.doesNotMatch(JSON.stringify(data), /private-|private@|accessToken|stripeSecret|account/);
  assert.deepEqual(readPublicRelease({ getElementById:()=>({textContent:htmlJson(data)}) }), release);
  assert.equal(readPublicRelease({ getElementById:()=>({textContent:'invalid'}) }), null);
  assert.throws(() => publicRelease({status:'unavailable'}, catalog));
  catalog.offers[0].unitAmount = -1;
  assert.throws(() => publicRelease({status:'configured_runtime',checkoutMode:'live'}, catalog));
  assert.doesNotMatch(htmlJson({x:'</script><script>alert(1)</script>\u2028'}), /<|\u2028/);
});

test('product offers match real public price and availability without invented ratings or test sales', async () => {
  for (const page of publicPages.filter(page => /^\/en\/themes\/[^/]+\/(home|classroom)\/$/.test(page.path))) {
    const html = await read(page.path), graph = schema(html)['@graph'];
    const product = graph.find(item => item['@type'] === 'Product');
    if (!page.indexable) { assert.equal(product, undefined); continue; }
    const data = bootstrap(html), [, id, setting] = page.path.match(/^\/en\/themes\/([^/]+)\/(home|classroom)\/$/);
    const theme = data.catalog.themes.find(t => t.id === id), offer = data.catalog.offers.find(o => o.sku === 'ready_' + setting);
    assert.ok(product);
    assert.doesNotMatch(JSON.stringify(product), /aggregateRating|reviewCount|priceValidUntil/);
    const eligible = theme[setting].freeSample || (data.runtime.checkout && data.runtime.checkoutMode === 'live' && theme[setting].readyStatus === 'published' && offer.saleEnabled);
    assert.equal(Boolean(product.offers), eligible);
    if (eligible) assert.equal(product.offers.price, theme[setting].freeSample ? '0.00' : (offer.unitAmount / 100).toFixed(2));
  }
  const data = bootstrap(await read('/en/themes/dinosaur/home/'));
  data.runtime.checkoutMode = 'test';
  assert.equal(pageSchema(pageFor('/en/themes/dinosaur/home/'), readPublicRelease({getElementById:()=>({textContent:JSON.stringify(data)})}))['@graph'].find(item=>item['@type']==='Product').offers, undefined);
});

test('three original illustrated guides have navigation, real materials, article identity and working section anchors', async () => {
  const hub = await read('/en/guides/');
  for (const guide of guides) {
    assert.ok(hub.includes(`href="${guide.path}"`));
    const html = await read(guide.path);
    for (const [id] of guide.sections) { assert.ok(html.includes(`href="#${id}"`)); assert.ok(html.includes(`id="${id}"`)); }
    assert.ok((html.match(/<figure/g)||[]).length >= 1);
    const article = schema(html)['@graph'].find(item=>item['@type']==='Article');
    assert.equal(article.headline, guide.title);
    assert.equal(article.datePublished, '2026-10-28');
    assert.match(html.replace(/<[^>]+>/g,''), /By Paper Adventure Workshop/);
    assert.match(html, /href="\/en\/samples\/(home|classroom)\/"/);
    assert.doesNotMatch(html, /tested with \d|guaranteed|boosts? rankings/i);
  }
  const home = await read(guides[0].path), classroom = await read(guides[1].path);
  assert.match(home, /10 Player sheets \+ 1 finale sheet = 11|11 sheets total/);
  assert.match(home, /20 Player sheets \+ 1 finale sheet = 21/);
  assert.match(classroom, /5 crews of 6 \+ 1 crew of 5/);
  assert.match(classroom, /<td>54<\/td>/);
  assert.match(classroom, /four badge clue cards are information to share, separate from these job titles/);
});

test('guide hub connects its collection schema to actual articles and exposes useful preparation content in HTML', async () => {
  const html = await read('/en/guides/');
  const graph = schema(html)['@graph'];
  const collection = graph.find(item => item['@type'] === 'CollectionPage');
  const list = graph.find(item => item['@type'] === 'ItemList');
  assert.equal(collection.mainEntity['@id'], list['@id']);
  const allGuides=[...guides,...guidesForFamilies.map(([path])=>pageFor(path))];
  assert.equal(list.numberOfItems, allGuides.length);
  assert.deepEqual(list.itemListElement.map(item => [item.position, item.name, item.url]), allGuides.map((guide, i) => [i + 1, guide.title, 'https://paperadventure.app' + guide.path]));
  assert.equal(graph.find(item => item['@type'] === 'Article' || item['@type'] === 'FAQPage'), undefined);
  assert.match(html, /<h1>Printable Adventure Game Guides for Parents &amp; Teachers/);
  for (const id of ['choose-setting','read-guides','see-materials','prepare-to-play','guide-questions']) {
    assert.ok(html.includes(`href="#${id}"`), id);
    assert.ok(html.includes(`id="${id}"`), id);
  }
  for (const outcomes of Object.values(guideOutcomes)) for (const outcome of outcomes) assert.ok(html.includes(outcome), outcome);
  assert.match(html, /<caption>Choosing a setup for the free Celebration games, ages 6–12/);
  assert.equal((html.match(/<tr><th scope="row">/g)||[]).length, 3);
  assert.match(html, /One Home team: 11 sheets/);
  assert.match(html, /24 pupils in four crews: 36 sheets/);
  assert.match(html, /Read Guide pages 1–11 on screen/);
  assert.match(html, /read the nine-page Teacher Guide on screen/i);
  assert.equal((html.match(/<details>/g)||[]).length, 6);
  for (const image of ['handout-cut','handout-share']) assert.ok(html.includes(`href="/assets/celebration-home-detail-${image}.jpg"`));
  assert.ok(html.includes('href="/en/help/print/"'));
  assert.ok(html.includes('href="/en/help/start/"'));
  for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const url = new URL(href.replaceAll('&amp;','&'), 'https://paperadventure.app/en/guides/');
    if (url.origin !== 'https://paperadventure.app' || !url.hash) continue;
    const target = url.pathname === '/en/guides/' ? html : await read(url.pathname);
    assert.ok(target.includes(`id="${url.hash.slice(1)}"`), href);
  }
});

test('family search pages expose localized preparation, comparison and next steps before hydration', async () => {
  for (const lang of ['en','zh']) {
    const games = '/' + lang + '/escape-room-games/';
    for (const [slug, destination, en, zh] of [
      ['for-home/', games+'the-last-letter-before-the-storm/', '10 player sheets', '10张玩家材料'],
      ['occasions/birthday/', games+'the-midnight-masquerade/', 'Hosting older detectives?', '想给大孩子安排推理游戏？'],
      ['escape-room-games/', games+'the-sleeping-lighthouse/', 'Compare age, group size, price and setup', '对比年龄、人数、价格与准备要求'],
      ['escape-room-games/the-sleeping-lighthouse/', games+'the-clockmakers-thirteenth-hour/', 'Get free PDFs and guide', '领取免费 PDF 和指南'],
      ['escape-room-puzzles/', games+'the-sleeping-lighthouse/', 'Print six puzzles and the adult guide', '打印六道谜题和成人指南'],
    ]) {
      const path = '/' + lang + '/' + slug;
      const html = await read(path);
      const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0];
      assert.ok(main?.includes(lang === 'en' ? en : zh), path);
      assert.ok(main.includes('href="' + destination + '"'), path);
      assert.ok(html.includes('rel="canonical" href="https://paperadventure.app' + path + '"'), path);
    }
  }
});

test('family finder respects household licences, prep modes and exact size limits',()=>{
  const find=opts=>matchedGames({place:'home',players:4,age:9,budget:'all',prep:'any',...opts}).map(g=>g.id);
  assert.deepEqual(find({place:'class',players:35}),['classroom']);
  assert.deepEqual(find({place:'class',budget:'paid'}),[]);
  assert.deepEqual(find({place:'party',age:6,players:12}),['birthday']);
  assert.deepEqual(find({budget:'paid',players:6,prep:'no-cut'}),['last-letter','midnight-masquerade']);
  assert.deepEqual(find({age:8,budget:'paid'}),[]);
  assert.equal(find({age:7,players:5})[0],'sleeping-lighthouse');
  assert.ok(!find({prep:'simple'}).includes('fold-city'));
  for(const players of [0,1,4.5,36,NaN])assert.deepEqual(find({players}),[]);
  for(const game of familyGames){
    assert.ok(find({players:game.max}).includes(game.id));
    assert.ok(!find({players:game.max+1}).includes(game.id));
  }
});
test('printable code worksheets use separate player and host sheets with a valid cross-reference table',()=>{
  for(const bad of ['', '   ', '123', '北京', 'hi\nthere', 'x'.repeat(81)])assert.equal(makeClue(bad,'shift'),null);
  assert.deepEqual(makeClue('aZ','shift',3).rows,[['D','C']]);
  assert.deepEqual(makeClue('book  a!','numbers').rows,[['2','15','15','11','/','1','!']]);
  for(const mode of ['shift','numbers'])for(const paper of ['A4','Letter']){
    const clue=makeClue('Z'.repeat(80),mode,25);
    assert.equal(clue.rows.length,5);
    const doc=new TextDecoder().decode(sheetPDF(clue,paper));
    const parts=doc.split('endstream');
    assert.match(parts[0],/PLAYER/);assert.doesNotMatch(parts[0],/Answer key/);
    assert.match(parts[1],/Answer key/);assert.match(parts[1],/HOST/);
    assert.ok(doc.includes(paper==='A4'?'595 842':'612 792'));
    const offset=Number(doc.split('startxref\n')[1].split('\n')[0]);
    assert.equal(doc.slice(offset,offset+4),'xref');
  }
});
test('family resources are indexable, language matched and connect each paid game from five or more sources',async()=>{
  for(const lang of ['en','zh']){
    const local=path=>path.replace('/en/','/'+lang+'/');
    const sources=new Map(familyGames.map(g=>[local(g.path),new Set()]));
    for(const page of publicPages.filter(p=>p.indexable&&p.locale===lang)){
      const doc=await read(page.path);
      const main=doc.match(/<main\b[\s\S]*?<\/main>/)?.[0]||'';
      for(const [target,links] of sources)if(target!==page.path&&main.includes('href="'+target+'"'))links.add(page.path);
    }
    for(const [path,links] of sources)assert.ok(links.size>=5,path+' links '+links.size);
    for(const [key,url] of Object.entries(familyPaths)){
      const p=local(url),html=await read(p);
      assert.equal(pageFor(p).indexable,true);
      const main=html.match(/<main\b[\s\S]*?<\/main>/)?.[0]||'';
      assert.equal((main.match(/<h1>/g)||[]).length,1,p);
      assert.ok(!main.includes(lang==='zh'?'href="/en/':'href="/zh/'),p);
      if(key==='party')assert.ok(main.includes(lang==='zh'?'<td>25</td><td>43</td>':'<td>21</td><td>32</td>'));
      if(key==='code')assert.ok(main.includes('A1Z26'));
      if(key==='finder')assert.equal((main.match(/<select/g)||[]).length,5);
    }
  }
});

test('the five reading menus and full localized instructions are present before JavaScript loads', async()=>{
  for(const locale of ['en','zh']){
    const copy=JSON.parse(await readFile(new URL('../src/familyReading.'+locale+'.json',import.meta.url),'utf8'));
    for(const [kind,url] of Object.entries(familyPaths)){
      const path=url.replace('/en/','/'+locale+'/');
      const html=await read(path);
      const main=html.match(/<main\b[\s\S]*?<\/main>/)?.[0]||'';
      const sections=copy[kind].sections;
      assert.equal(sections.length,5,path);
      assert.equal(copy[kind].menu.length,6,path);
      for(const id of ['top',0,1,2,3,4,5]){
        assert.ok(main.includes('href="#guide-'+id+'"'),path);
        assert.equal(main.split('id="guide-'+id+'"').length,2,path);
      }
      const visible=main.replaceAll('&#x27;',"'").replaceAll('&amp;','&').replaceAll('&quot;','"');
      for(const section of sections){
        assert.ok(visible.includes(section.title),path);
        assert.ok(section.paragraphs.length>=2,path);
        for(const p of section.paragraphs)assert.ok(visible.includes(p),path);
      }
      if(kind==='code'||kind==='finder')assert.ok(main.indexOf('class="fw-studio')<main.indexOf('id="guide-top"'),path);
      const paragraphs=Array.from(main.replace(/<nav\b[\s\S]*?<\/nav>|<div class="fw-studio[\s\S]*?<\/section>\s*<\/div>/g,'').matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g),m=>m[1].replace(/<[^>]*>/g,' ')).join(' ');
      const words=paragraphs.match(locale==='zh'?/[\u4e00-\u9fff]/g:/[a-zA-Z]+(?:[’'-][a-zA-Z]+)*/g)||[];
      assert.ok(words.length>=(locale==='zh'?800:kind==='code'||kind==='finder'?900:1100),path+' prose count '+words.length);
    }
  }
});

test('localized planning notes appear once on the intended public pages and stay out of other routes', async()=>{
  const load = async name=>JSON.parse(await readFile(new URL('../src/reading/'+name+'.json',import.meta.url),'utf8'));
  const routes = await load('routes');
  const lessons = /^(?:\/en\/(?:guides|occasions|how-it-works|sudoku\/techniques|help\/(?:start|print))\/)/;
  const copies = {};
  const revised = new Set();
  const paragraphs = new Set();
  for(const page of publicPages){
    const path = page.path, base = path.replace(/^\/zh\//,'/en/');
    const locale = path.startsWith('/zh/')?'zh':'en';
    const group = routes[base];
    const html = await read(path);
    const main = html.match(/<main\b[\s\S]*?<\/main>/)?.[0] || '';
    assert.equal(html.split('class="pa-reading"').length-1, group?1:0, path);
    if(!group) continue;
    assert.ok(page.indexable, path);
    revised.add(path);
    const copy = copies[group] ??= await Promise.all(['en','zh'].map(lang=>load(group+'.'+lang)));
    const blocks = copy[locale==='en'?0:1][base];
    assert.ok(blocks.length>0,path);
    assert.deepEqual(copy[0][base].map(b=>b.paragraphs.length),copy[1][base].map(b=>b.paragraphs.length),path);
    const visible=main.replaceAll('&#x27;',"'").replaceAll('&amp;','&').replaceAll('&quot;','"');
    for(const {heading,paragraphs:body} of blocks){
      assert.ok(visible.includes('<h2>'+heading+'</h2>'),path);
      for(const line of body){
        assert.ok(visible.includes('<p>'+line+'</p>'),path);
        assert.ok(!paragraphs.has(line),path+' repeats a paragraph');
        paragraphs.add(line);
      }
    }
    if(locale==='en'){
      const prose=Array.from(visible.replace(/<nav\b[\s\S]*?<\/nav>/g,'').matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g),m=>m[1].replace(/<[^>]*>/g,' ')).join(' ');
      const count=(prose.match(/[a-zA-Z]+(?:[’'-][a-zA-Z]+)*/g)||[]).length;
      assert.ok(count>=(lessons.test(path)?1000:800),path+' prose count '+count);
    }
  }
  assert.equal(revised.size,2*Object.keys(routes).length);
});
