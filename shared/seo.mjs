import {pageFor} from './page-manifest.mjs';
import {guidesForFamilies} from './family-search.mjs';
import {basePath,routeLocale,localePath,htmlLanguage} from './locale.mjs';
import {translate} from './locale-text.mjs';
import {localizedProduct} from './seo-localization.mjs';
import {editorialFor,publisherDetails} from './editorial.mjs';
import { themes } from './catalog.mjs';
import { guides, guideFor } from './guides.mjs';
import { siteIdentity } from './site-identity.mjs';
import { freePuzzles, puzzlePath } from './free-puzzles.mjs';
import { lighthouse, lighthouseArt } from './lighthouse-game.mjs';
import {pageSearchImage} from './search-images.mjs';

function englishPageSchema(page, release, origin = 'https://paperadventure.app') {
  const url = origin + page.path;
  const publisher = { '@type': 'Organization', '@id': origin + '/#publisher', ...siteIdentity, url: origin + '/en/', logo: origin + '/icon-512.png',description:publisherDetails.description,email:publisherDetails.email,contactPoint:{'@type':'ContactPoint',contactType:'customer support',email:publisherDetails.email,url:origin+publisherDetails.contactPath,availableLanguage:'English'},...(publisherDetails.profiles.length?{sameAs:publisherDetails.profiles}:{}),subjectOf:{'@id':origin+publisherDetails.aboutPath+'#page'} };
  const graph = [{ '@type': 'WebPage', '@id': url + '#page', name: page.title, description: page.description, url, isPartOf: { '@id': origin + '/#website' } }, { '@type': 'WebSite', '@id': origin + '/#website', ...siteIdentity, url: origin + '/en/', publisher: { '@id': publisher['@id'] } }, publisher];
  const picture=pageSearchImage(page,origin);
  if(page.path==='/en/occasions/halloween/')graph[0].dateModified='2026-11-26';
  if(picture.preferred)graph[0].primaryImageOfPage={'@type':'ImageObject',url:picture.url,width:picture.width,height:picture.height};
  if(page.path==='/en/about/'){graph[0]['@type']='AboutPage';graph[0].mainEntity={'@id':publisher['@id']};}
  if(page.path==='/en/contact/'){graph[0]['@type']='ContactPage';graph[0].about={'@id':publisher['@id']};}
  if (!page.indexable) return { '@context': 'https://schema.org', '@graph': graph };
  const crumbs = [{ name: 'Home', url: origin + '/en/' }];
  const family=guidesForFamilies.find(([url])=>url===page.path);
  const guide = guideFor(page.path) || (family && {...page,image:family[1],date:'2026-12-29'});
  if (page.path === '/en/sudoku/how-to-play/') {
    crumbs.push({name:'Sudoku',url:origin+'/en/sudoku/'});
    graph.push({'@type':'Article','@id':url+'#article',headline:page.title,description:page.description,author:{'@id':publisher['@id']},publisher:{'@id':publisher['@id']},mainEntityOfPage:{'@id':url+'#page'},inLanguage:'en',isAccessibleForFree:true});
  }
  if (page.path.startsWith('/en/sudoku/techniques/')) {
    crumbs.push({name:'Sudoku',url:origin+'/en/sudoku/'});
    if(page.path==='/en/sudoku/techniques/') {
      graph[0]['@type']='CollectionPage';
      graph.push({'@type':'ItemList',name:'Sudoku solving tutorials',itemListElement:[['single-candidate','Single candidate'],['hidden-single','Hidden single'],['locked-candidates','Locked candidates'],['naked-pair','Naked pair']].map(([slug,name],i)=>({'@type':'ListItem',position:i+1,name,url:url+slug+'/'}))});
    } else {
      crumbs.push({name:'Solving techniques',url:origin+'/en/sudoku/techniques/'});
      graph.push({'@type':'Article','@id':url+'#article',headline:page.title,description:page.description,author:{'@id':publisher['@id']},publisher:{'@id':publisher['@id']},mainEntityOfPage:{'@id':url+'#page'},inLanguage:'en',isAccessibleForFree:true});
    }
  }
  if (page.path === lighthouse.hub) {
    graph[0]['@type'] = 'CollectionPage';
    graph[0].mainEntity = { '@id': url + '#adventures' };
    graph.push({ '@type': 'ItemList', '@id': url + '#adventures', name: 'Complete printable escape adventures', numberOfItems: 1, itemListElement: [{ '@type': 'ListItem', position: 1, name: lighthouse.title, url: origin + lighthouse.path }] });
  }
  if (page.path === lighthouse.path) {
    crumbs.push({ name: 'Escape adventures', url: origin + lighthouse.hub });
    graph[0].image = origin + lighthouseArt.cover;
    graph[0].about = { '@type': 'Game', name: lighthouse.title, description: page.description, numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 6 }, inLanguage: 'en', isAccessibleForFree: true };
  }
  if (page.path === puzzlePath) {
    graph[0]['@type'] = 'CollectionPage';
    graph[0].mainEntity = { '@id': url + '#puzzles' };
    graph.push({ '@type': 'ItemList', '@id': url + '#puzzles', name: 'Six free escape-room-style puzzles for kids', numberOfItems: freePuzzles.length, itemListElement: freePuzzles.map((puzzle, index) => ({ '@type': 'ListItem', position: index + 1, name: puzzle.title, url: url + '#' + puzzle.id })) });
  }
  if (page.path === '/en/guides/') {
    graph[0]['@type'] = 'CollectionPage';
    graph[0].mainEntity = { '@id': url + '#guides' };
    const allGuides=[...guides,...guidesForFamilies.map(([path])=>({...pageFor(localePath(path,page.locale||'en')),path}))];
    graph.push({ '@type': 'ItemList', '@id': url + '#guides', name: 'Printable adventure game guides', numberOfItems: allGuides.length, itemListElement: allGuides.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.title, url: origin + item.path })) });
  }
  if (page.path === '/en/occasions/birthday/') {
    graph[0]['@type'] = 'CollectionPage';
    graph[0].mainEntity = { '@id': url + '#games' };
    graph.push({ '@type': 'ItemList', '@id': url + '#games', name: 'Home adventure games for birthday gatherings', numberOfItems: 3, itemListElement: ['celebration', 'dinosaur', 'space'].map((id, index) => ({ '@type': 'ListItem', position: index + 1, name: themes.find(item => item.id === id).story.home.title, url: origin + (id === 'celebration' ? '/en/samples/home/' : `/en/themes/${id}/home/`) })) });
    crumbs.push({ name: 'Home adventures', url: origin + '/en/for-home/' });
  }
  if (['/en/occasions/christmas/','/en/occasions/halloween/'].includes(page.path)) crumbs.push({ name: 'Home adventures', url: origin + '/en/for-home/' });
  if (page.path.startsWith('/en/guides/') && guide) crumbs.push({ name: 'Guides', url: origin + '/en/guides/' });
  const match = page.path.match(/^\/en\/themes\/([^/]+)\/(home|classroom)\/$/);
  if (match) {
    const [, id, setting] = match;
    const theme = themes.find(item => item.id === id);
    const live = release?.catalog?.themes.find(item => item.id === id);
    if (theme?.availableSettings.includes(setting)) {
      const story = theme.story[setting];
      const offer = release?.catalog?.offers.find(item => item.sku === 'ready_' + setting);
      const free = release?.catalog?.freeSampleThemeId === id && live?.[setting].freeSample;
      const sale = live?.[setting].readyStatus === 'published' && release?.runtime.checkout && release.runtime.checkoutMode === 'live' && offer?.saleEnabled;
      graph.push({ '@type': 'Product', '@id': url + '#product', name: story.title + (setting === 'home' ? ' · Home' : ' · Classroom'), description: story.goal, image: origin + (story.image || theme.image), url, sku: story.code, brand: { '@type': 'Brand', name: publisher.name }, ...(free || sale ? { offers: { '@type': 'Offer', url, price: free ? '0.00' : (offer.unitAmount / 100).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock', seller: { '@id': publisher['@id'] } } } : {}) });
      crumbs.push({ name: setting === 'home' ? 'Home adventures' : 'Classroom adventures', url: origin + (setting === 'home' ? '/en/for-home/' : '/en/for-classroom/') });
    }
  }
  if (guide) graph.push({ '@type': 'Article', '@id': url + '#article', headline: guide.title, description: guide.description, image: [origin + guide.image], datePublished: guide.date, dateModified: guide.date, author: { '@id': publisher['@id'] }, publisher: { '@id': publisher['@id'] }, mainEntityOfPage: { '@id': url + '#page' }, inLanguage: 'en' });
  if (page.path !== '/en/') {
    crumbs.push({ name: page.path==='/en/occasions/halloween/'?'Halloween activities':page.title, url });
    graph.push({ '@type': 'BreadcrumbList', itemListElement: crumbs.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })) });
  }
  const editorial=editorialFor(page.path,page.locale||'en');
  if(editorial)for(const entity of graph.filter(e=>e['@type']==='Article'))Object.assign(entity,{...(editorial.published?{datePublished:editorial.published}:{}),dateModified:editorial.modified,author:{'@id':publisher['@id'],name:siteIdentity.name,url:origin+publisherDetails.aboutPath+'#how-we-make-it'}});
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function pageSchema(page,release,origin='https://paperadventure.app'){
 const locale=page.locale||routeLocale(page.path),schema=englishPageSchema({...page,path:basePath(page.path)},release,origin);
 if(locale==='en')return schema;
 const display=new Set(['name','headline','description','caption']);
 function walk(value,key=''){
  if(Array.isArray(value))return value.map(item=>walk(item,key));
  if(value&&typeof value==='object'){
   const result=Object.fromEntries(Object.entries(value).map(([k,v])=>[k,walk(v,k)]));
   if(['WebPage','AboutPage','ContactPage','CollectionPage','Article'].includes(result['@type']))result.inLanguage=htmlLanguage(locale);
   if(result['@type']==='Article'){result.headline=page.title;result.description=page.description;}
   return result['@type']==='Product'?localizedProduct(result,locale):result;
  }
  if(typeof value!=='string')return value;
  if(['url','@id','item'].includes(key)&&value.startsWith(origin+'/en/'))return origin+localePath(value.slice(origin.length),locale);
  return display.has(key)?translate(value,locale):value;
 }
 const result=walk(schema);
 if(basePath(page.path)==='/en/occasions/halloween/'){const crumbs=result['@graph'].find(x=>x['@type']==='BreadcrumbList');if(crumbs)crumbs.itemListElement.forEach((item,i)=>{item.name=['首页','家庭活动','万圣节活动'][i];});}
 return result;
}
