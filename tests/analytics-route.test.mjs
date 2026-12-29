import test from 'node:test';
import assert from 'node:assert/strict';
import { crossesAnalyticsBoundary, isAnalyticsPage,isPublicSudokuPage } from '../src/analytics-route.mjs';

test('analytics stays on public information pages and off private flows', () => {
  for (const route of ['/en/', '/en/themes/', '/en/themes/celebration/', '/en/pricing/', '/en/help/']) assert.equal(isAnalyticsPage(route), true, route);
  for (const route of ['/en/create/', '/en/checkout/', '/en/orders/demo/', '/en/orders/order-secret/', '/en/my-adventures/', '/en/account/', '/en/help/recover/', '/en/help/report/', '/en/unknown/']) assert.equal(isAnalyticsPage(route), false, route);
  assert.equal(crossesAnalyticsBoundary('/en/pricing/', '/en/checkout/'), true);
  assert.equal(crossesAnalyticsBoundary('/en/orders/order-secret/', '/en/themes/'), true);
  assert.equal(crossesAnalyticsBoundary('/en/themes/', '/en/pricing/'), false);
  for(const route of ['/en/sudoku/leaderboard/','/en/sudoku/levels/','/en/sudoku/how-to-play/','/en/sudoku/techniques/'])assert.equal(isAnalyticsPage(route),true);
  for(const route of ['/en/sudoku/','/en/sudoku/play/','/en/sudoku/private/'])assert.equal(isAnalyticsPage(route),false);
  assert.equal(crossesAnalyticsBoundary('/en/themes/','/en/sudoku/leaderboard/'),true,'unload recording scripts when entering Sudoku public pages');
  assert.equal(crossesAnalyticsBoundary('/en/sudoku/levels/','/en/sudoku/leaderboard/'),false);
});

test('released analytics separates cookieless statistics from consent-based measurement', async t => {
  const {createServer}=await import('vite');
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'silent'});
  const previous=Object.fromEntries(['window','document','localStorage'].map(key=>[key,globalThis[key]]));
  const grant={'paw-analytics-choice-v3':'granted'},optout={'paw-basic-analytics-choice-v1':'denied'};
  let fixture=0;
  async function browser({pathname='/en/',origin='https://paperadventure.app',search='',hash='',referrer='',saved={},storageBlocked=false}={}){
    const scripts=[],storage=new Map(Object.entries(saved));let reloads=0;
    globalThis.window={location:{pathname,origin,search,hash,reload(){reloads++;}}};
    globalThis.document={referrer,title:'Public page',createElement(){return {attributes:{},setAttribute(key,value){this.attributes[key]=value;}};},head:{appendChild(script){scripts.push(script);}}};
    globalThis.localStorage={getItem(key){if(storageBlocked)throw Error('Storage blocked');return storage.get(key)||null;},setItem(key,value){if(storageBlocked)throw Error('Storage blocked');storage.set(key,value);}};
    const analytics=await vite.ssrLoadModule('/src/analytics.js?consent-fixture='+ ++fixture);
    return {analytics,scripts,storage,reloads:()=>reloads};
  }
  const sources=f=>f.scripts.map(script=>script.src);
  const assertBasic=f=>{
    assert.deepEqual(sources(f),['https://analytics.ahrefs.com/analytics.js','https://plausible.shipsolo.io/js/script.js']);
    assert.equal(f.scripts[0].attributes['data-key'],'ByrV8jZLbS8h7R1DqVCbJw');
    assert.equal(f.scripts[1].attributes['data-domain'],'paperadventure.app');
    assert.ok(f.scripts.every(script=>script.async));
    assert.equal(window.gtag,undefined);assert.equal(window.clarity,undefined);
  };
  try{
    await t.test('basic scripts start before any choice; old grants never start cookie analytics',async()=>{
      for(const saved of [{},{'paw-analytics-choice-v2':'granted','paw-ahrefs-choice-v1':'granted'}]){
        const f=await browser({saved});
        assert.deepEqual({...f.analytics.enabledAnalyticsProviders},{ga4:true,clarity:true,ahrefs:true,plausible:true});
        assert.equal(f.analytics.analyticsChoice(),null);f.analytics.startAnalytics();assertBasic(f);
        assert.deepEqual([...f.analytics.analyticsProviderNames('enhanced')],['Google Analytics 4','Microsoft Clarity']);
      }
    });
    await t.test('public Sudoku has canonical limited measurement, no recordings or Ahrefs, and honors both preferences',async()=>{
      const f=await browser({pathname:'/en/sudoku/leaderboard/',search:'?mode=speed&level=201&profile=1',hash:'#my-results',saved:grant});
      f.analytics.startAnalytics();
      assert.deepEqual(sources(f),['https://plausible.shipsolo.io/js/script.js','https://www.googletagmanager.com/gtag/js?id=G-0KQ8D1T7XJ']);
      assert.equal(window.clarity,undefined);
      f.analytics.trackConversionEvent('sudoku_board_play',{mode:'speed',nickname:'Alice',level:'201',balance:'15'});
      assert.deepEqual(Array.from(window.plausible.q[0]),['sudoku_board_play',{props:{mode:'speed'}}]);
      const view=window.dataLayer.find(args=>args[1]==='page_view');assert.equal(view[2].page_location,'https://paperadventure.app/en/sudoku/leaderboard/');
      const n=window.dataLayer.length;f.analytics.trackPageView();assert.equal(window.dataLayer.length,n,'polling and mode changes do not duplicate page views');
      f.analytics.trackEvent('theme_open',{nickname:'Alice'});assert.equal(window.dataLayer.length,n);
      f.analytics.trackConversionEvent('sudoku_board_switch',{mode:'private-name'});assert.equal(window.dataLayer.length,n);
      for(const search of ['?mode=speed&token=private','?level=alice','?mode=private','?profile=secret']){const bad=await browser({pathname:'/en/sudoku/leaderboard/',search,saved:grant});bad.analytics.startAnalytics();assert.equal(bad.scripts.length,0);}
      const fromGame=await browser({pathname:'/en/sudoku/leaderboard/',referrer:'https://paperadventure.app/en/sudoku/play/?level=1',saved:grant});fromGame.analytics.startAnalytics();assert.equal(fromGame.scripts.length,0);
      const denied=await browser({pathname:'/en/sudoku/levels/',saved:{...optout,'paw-analytics-choice-v3':'denied'}});denied.analytics.startAnalytics();assert.equal(denied.scripts.length,0);
    });
    await t.test('a current grant adds exactly GA4 and Clarity without duplicating basic scripts',async()=>{
      const f=await browser();f.analytics.startAnalytics();f.analytics.saveAnalyticsChoice('granted');
      assert.equal(f.scripts.length,4);
      assert.ok(sources(f).includes('https://www.googletagmanager.com/gtag/js?id=G-0KQ8D1T7XJ'));
      assert.ok(sources(f).includes('https://www.clarity.ms/tag/yu1afz86dr'));
      assert.equal(f.storage.get('paw-analytics-choice-v3'),'granted');
      f.analytics.startAnalytics();f.analytics.trackPageView();assert.equal(f.scripts.length,4);
      const commands=window.dataLayer.map(args=>Array.from(args));
      assert.equal(commands.filter(args=>args[0]==='event'&&args[1]==='page_view').length,1);
      assert.ok(commands.some(args=>args[0]==='config'&&args[2].allow_google_signals===false));
      assert.ok(commands.some(args=>args[0]==='consent'&&args[1]==='default'&&args[2].ad_storage==='denied'));
      assert.ok(window.clarity.q.some(args=>args[0]==='consentv2'&&args[1].ad_Storage==='denied'));
    });
    await t.test('declining enhanced leaves basic active and does not reload unnecessarily',async()=>{
      const f=await browser();f.analytics.startAnalytics();f.analytics.saveAnalyticsChoice('denied');assertBasic(f);assert.equal(f.reloads(),0);
      const after=await browser({saved:{'paw-analytics-choice-v3':'denied'}});after.analytics.startAnalytics();assertBasic(after);
    });
    await t.test('withdrawal persists denial, sends denied signals and unloads enhanced collectors',async()=>{
      const f=await browser({saved:grant});f.analytics.startAnalytics();assert.equal(f.scripts.length,4);
      f.analytics.saveAnalyticsChoice('denied');assert.equal(f.storage.get('paw-analytics-choice-v3'),'denied');assert.equal(f.reloads(),1);
      assert.equal(window.dataLayer.at(-1)[2].analytics_storage,'denied');assert.equal(window.clarity.q.at(-1)[1].analytics_Storage,'denied');
      const count=window.dataLayer.length;f.analytics.trackEvent('theme_open');assert.equal(window.dataLayer.length,count);
      const after=await browser({saved:Object.fromEntries(f.storage)});after.analytics.startAnalytics();assertBasic(after);
    });
    await t.test('basic opt-out is independent, persisted before reload, and can disable all four',async()=>{
      const f=await browser();f.analytics.startAnalytics();f.analytics.saveAnalyticsPreferences({basic:false,enhanced:'denied'});
      assert.equal(f.storage.get('paw-basic-analytics-choice-v1'),'denied');assert.equal(f.reloads(),1);
      const after=await browser({saved:Object.fromEntries(f.storage)});after.analytics.startAnalytics();assert.equal(after.scripts.length,0);
      after.analytics.saveAnalyticsPreferences({basic:false,enhanced:'granted'});assert.equal(after.scripts.length,2);
      assert.ok(sources(after).every(src=>!src.includes('ahrefs')&&!src.includes('plausible')));
    });
    await t.test('no collector starts on private, unknown or admin routes even with a grant',async()=>{
      for(const pathname of ['/en/create/','/en/checkout/','/en/orders/private-order/','/en/my-adventures/','/en/account/','/en/help/report/','/en/help/recover/','/admin/','/api/v1/auth/session','/en/not-a-page/']){
        const f=await browser({pathname,saved:grant});assert.equal(f.analytics.analyticsLocationAllowed(),false,pathname);f.analytics.startAnalytics();assert.equal(f.scripts.length,0,pathname);
      }
    });
    await t.test('preview aliases and local development never send production analytics',async()=>{
      for(const origin of ['http://127.0.0.1:5416','https://preview.paperadventure.app','https://untrusted.example']){
        const f=await browser({origin,saved:grant});f.analytics.startAnalytics();assert.equal(f.scripts.length,0,origin);
      }
    });
    await t.test('private referrers, tokens and arbitrary URL parameters cannot reach vendors',async()=>{
      for(const options of [
        {referrer:'https://paperadventure.app/en/orders/private-order/?token=private'},
        {referrer:'https://paperadventure.app/en/pricing/?email=private@example.com'},
        {search:'?token=private'},{search:'?email=private@example.com'},
        {search:'?utm_source=private%40example.com'},{hash:'#private-token'}
      ]){const f=await browser({...options,saved:grant});f.analytics.startAnalytics();assert.equal(f.scripts.length,0,JSON.stringify(options));}
      for(const referrer of ['https://paperadventure.app/','https://paperadventure.app/en/pricing/','https://www.producthunt.com/products/paper-adventure-workshop']){
        const f=await browser({referrer,search:'?utm_source=producthunt&utm_medium=referral',saved:grant});f.analytics.startAnalytics();assert.equal(f.scripts.length,4);
      }
      const hunt=await browser({search:'?ref=producthunt',referrer:'https://www.producthunt.com/',saved:grant});hunt.analytics.startAnalytics();assert.equal(hunt.scripts.length,4);
      const unknown=await browser({search:'?ref=private-identifier',saved:grant});unknown.analytics.startAnalytics();assert.equal(unknown.scripts.length,0);
    });
    await t.test('consented visitors can be recorded on known public section links', async () => {
      for (const [pathname, hash] of [
        ['/en/occasions/birthday/', '#birthday-games'],
        ['/en/occasions/christmas/', '#christmas-materials'],
        ['/zh/occasions/halloween/', '#prepare'],
      ]) {
        const f = await browser({ pathname, hash });
        f.analytics.startAnalytics();
        assertBasic(f);
        f.analytics.saveAnalyticsChoice('granted');
        assert.ok(sources(f).includes('https://www.clarity.ms/tag/yu1afz86dr'));
        const blocked = await browser({ pathname, hash, search: '?token=private', saved: grant });
        blocked.analytics.startAnalytics();
        assert.deepEqual(sources(blocked), []);
      }
      const unrelated = await browser({ pathname: '/en/pricing/', hash: '#prepare', saved: grant });
      unrelated.analytics.startAnalytics();
      assert.deepEqual(sources(unrelated), []);
    });
    await t.test('custom events reject free text and use canonical page URLs',async()=>{
      const f=await browser({saved:grant,search:'?utm_source=producthunt'});f.analytics.startAnalytics();
      f.analytics.trackEvent('theme_open',{theme:'dinosaur',email:'private@example.com',idea:'a private story',url:'https://private.example'});
      const event=Array.from(window.dataLayer.at(-1));assert.deepEqual(event.slice(0,2),['event','theme_open']);assert.deepEqual(event[2],{theme:'dinosaur',page_path:'/en/'});
      const view=window.dataLayer.find(args=>args[1]==='page_view');assert.equal(view[2].page_location,'https://paperadventure.app/en/');
    });
    await t.test('reviewed referral IDs and section links work without collecting arbitrary identifiers',async()=>{
      for(const [pathname,hash] of [['/en/for-home/','#home-games'],['/zh/escape-room-games/','#compare-adventures'],['/en/escape-room-games/the-sleeping-lighthouse/','#lighthouse-downloads']]){
        const f=await browser({pathname,hash,search:'?ref=phindex.si',saved:grant});
        f.analytics.startAnalytics();
        const page=window.dataLayer.find(c=>c[1]==='page_view')[2];
        assert.equal(page.campaign_source,'phindex.si');
        assert.equal(page.campaign_medium,'referral');
        assert.equal(page.page_location,'https://paperadventure.app'+pathname);
      }
      for(const search of ['?ref=phindex.si&ref=producthunt','?ref=phindex.si&email=private','?ref=phindex.si.evil']){
        const f=await browser({search,saved:grant}); f.analytics.startAnalytics();assert.equal(f.scripts.length,0);
      }
    });
    await t.test('QA opt-out survives same-tab navigation and never grants consent',async()=>{
      const f=await browser({search:'?paw_test=1',saved:grant});
      const session=new Map();
      window.sessionStorage={getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)};
      f.analytics.startAnalytics();window.location.search='';f.analytics.startAnalytics();assert.equal(f.scripts.length,0);
      window.location.search='?paw_test=0';f.analytics.startAnalytics();assert.equal(f.scripts.length,0);
      window.location.search='';f.analytics.startAnalytics();assert.equal(f.scripts.length,4);
    });
    await t.test('paid landing views and checkout intents use only known items, with no private IDs or fake sales',async()=>{
      const f=await browser({pathname:'/zh/themes/dinosaur/home/',saved:grant});
      let listener;
      window.addEventListener=()=>{};
      document.addEventListener=(name,fn)=>{if(name==='click')listener=fn;};
      f.analytics.wireAnalyticsEvents();f.analytics.startAnalytics();f.analytics.trackPageView();
      const events=n=>window.dataLayer.filter(c=>c[0]==='event'&&c[1]===n);
      assert.equal(events('view_item').length,1);
      assert.equal(events('view_item')[0][2].items[0].item_id,'dinosaur_home');
      window.location.pathname='/en/escape-room-games/the-last-letter-before-the-storm/';
      f.analytics.trackPageView();assert.equal(events('view_item').length,2);
      const prevElement=globalThis.Element;
      try{
        globalThis.Element=class {closest(sel){return sel==='a[href]'?this:null;}};
        const click=href=>listener({target:Object.assign(new Element(),{href})});
        click('/en/checkout/?kind=ready&theme=private-id&setting=home');
        click('/en/checkout/?kind=ready&theme=last-letter&setting=classroom');
        assert.equal(events('begin_checkout').length,0);
        click('/en/checkout/?kind=ready&theme=last-letter&setting=home');
        assert.equal(events('begin_checkout').length,1);
        assert.equal(events('product_checkout_click').length,1);
        assert.equal(events('begin_checkout')[0][2].items[0].item_id,'last-letter_home');
        click('/zh/samples/home/');
        assert.equal(events('sample_click').length,1);
        assert.equal(events('purchase').length,0);
        assert.ok(!JSON.stringify(window.dataLayer).includes('private-id'));
      }finally{if(prevElement===undefined)delete globalThis.Element;else globalThis.Element=prevElement;}
    });
    await t.test('code tool has no collectors and clean resource referrals retain only immediate product context',async()=>{
      const onTool=await browser({pathname:'/zh/tools/secret-code-generator/',saved:grant});
      onTool.analytics.startAnalytics();
      assert.equal(onTool.scripts.length,0);
      const unsafe=await browser({pathname:'/en/escape-room-finder/',saved:grant,referrer:'https://paperadventure.app/en/tools/secret-code-generator/?message=secret'});
      unsafe.analytics.startAnalytics();
      assert.equal(unsafe.scripts.length,0);
      const f=await browser({pathname:'/en/escape-room-games/the-last-letter-before-the-storm/',saved:grant,referrer:'https://paperadventure.app/en/escape-room-finder/'});
      let listen;
      document.addEventListener=(name,handler)=>{if(name==='click')listen=handler;};
      window.addEventListener=()=>{};
      f.analytics.wireAnalyticsEvents();f.analytics.startAnalytics();f.analytics.trackPageView();
      const hits=name=>window.dataLayer.filter(c=>c[1]===name);
      assert.equal(hits('resource_game_open').length,1);
      assert.equal(hits('resource_game_open')[0][2].source,'finder');
      f.analytics.trackConversionEvent('finder_filter',{filter:'players',message:'never-send-this'});
      f.analytics.trackConversionEvent('finder_filter',{filter:'never-send-this'});
      assert.equal(hits('finder_filter').length,1);
      const previous=globalThis.Element;
      try{
        globalThis.Element=class {closest(sel){return sel==='a[href]'?this:null;}};
        const buy=()=>listen({target:Object.assign(new Element(),{href:'/en/checkout/?kind=ready&theme=last-letter&setting=home'})});
        buy();assert.equal(hits('resource_checkout_click')[0][2].source,'finder');
        window.location.pathname='/en/';f.analytics.trackPageView();
        window.location.pathname='/en/escape-room-games/the-last-letter-before-the-storm/';f.analytics.trackPageView();buy();
        assert.equal(hits('resource_checkout_click').length,1);
        assert.equal(hits('resource_game_open').length,1);
        assert.equal(hits('purchase').length,0);
        assert.ok(!JSON.stringify(window.dataLayer).includes('never-send-this'));
      }finally{if(previous===undefined)delete globalThis.Element;else globalThis.Element=previous;}
    });
    await t.test('only public family contents anchors are accepted and the code editor stays private',async()=>{
      for(const [pathname,hash,accept] of [
        ['/en/escape-room-finder/','#guide-0',true],
        ['/zh/guides/diy-escape-room-for-kids/','#guide-5',true],
        ['/en/guides/two-player-printable-escape-rooms/','#guide-top',true],
        ['/en/escape-room-finder/','#guide-private',false],
        ['/en/escape-room-finder/','#guide-6',false],
        ['/en/','#guide-1',false],
        ['/en/tools/secret-code-generator/','#guide-1',false]
      ]){
        const f=await browser({pathname,hash,saved:grant});f.analytics.startAnalytics();
        assert.equal(f.scripts.length>0,accept,pathname+hash);
      }
    });
    await t.test('public conversions reach Plausible without enhanced consent and keep only known dimensions',async()=>{
      const f=await browser({pathname:'/en/samples/home/'});f.analytics.startAnalytics();
      f.analytics.trackConversionEvent('sample_download_success',{setting:'home',paper:'A4',email:'private@example.com',order_id:'private-order',text:'private'});
      assert.deepEqual(Array.from(window.plausible.q[0]),['sample_download_success',{props:{setting:'home',paper:'A4'}}]);
      assert.equal(window.gtag,undefined);
      f.analytics.trackConversionEvent('unknown_event',{setting:'home'});
      f.analytics.trackConversionEvent('sample_download_success',{setting:'home',paper:'private'});
      f.analytics.trackConversionEvent('product_checkout_click',{setting:'home',theme:'private-customer-id'});
      assert.equal(window.plausible.q.length,1);
      f.analytics.saveAnalyticsChoice('denied');
      f.analytics.trackConversionEvent('sample_browse_themes',{setting:'home'});
      assert.equal(window.plausible.q.length,2);
    });
    await t.test('basic opt-out and private locations cannot send conversion events',async()=>{
      const f=await browser({saved:{...grant,...optout}});f.analytics.startAnalytics();
      f.analytics.trackConversionEvent('home_sample_click',{setting:'home'});
      assert.equal(window.plausible,undefined);
      assert.ok(window.dataLayer.some(args=>args[1]==='home_sample_click'));
      window.location.pathname='/en/checkout/';
      const count=window.dataLayer.length;
      f.analytics.trackConversionEvent('product_checkout_click',{setting:'home',theme:'dinosaur'});
      assert.equal(window.dataLayer.length,count);
      const privatePage=await browser({pathname:'/en/orders/private/',saved:grant});privatePage.analytics.startAnalytics();
      privatePage.analytics.trackConversionEvent('sample_download_success',{setting:'home',paper:'A4'});
      assert.equal(window.plausible,undefined);assert.equal(window.gtag,undefined);
    });
    await t.test('a blocked collector cannot interrupt a conversion action',async()=>{
      const f=await browser();f.analytics.startAnalytics();window.plausible=()=>{throw Error('Collector blocked');};
      assert.doesNotThrow(()=>f.analytics.trackConversionEvent('sample_download_success',{setting:'home',paper:'Letter'}));
    });
    await t.test('unavailable storage keeps both preferences for the current document',async()=>{
      const f=await browser({storageBlocked:true});f.analytics.startAnalytics();assertBasic(f);
      f.analytics.saveAnalyticsPreferences({basic:false,enhanced:'denied'});assert.equal(f.analytics.basicAnalyticsAllowed(),false);assert.equal(f.analytics.analyticsChoice(),'denied');assert.equal(f.reloads(),1);
    });
    await t.test('invalid preferences cannot implicitly enable collection',async()=>{
      const f=await browser({saved:optout});assert.throws(()=>f.analytics.saveAnalyticsChoice('yes'),/Invalid analytics choice/);
      assert.throws(()=>f.analytics.saveAnalyticsPreferences({basic:'yes',enhanced:'granted'}),/Invalid basic/);f.analytics.startAnalytics();assert.equal(f.scripts.length,0);
    });
  }finally{
    for(const [key,value]of Object.entries(previous)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
    await vite.close();
  }
});
