import {paths as familyRoutes} from '../shared/family-search.mjs';
import { pageFor } from '../shared/page-manifest.mjs';
import {basePath} from '../shared/locale.mjs';
import { analyticsConfig } from './analytics-config.js';
import { isAnalyticsPage,isPublicSudokuPage } from './analytics-route.mjs';
import { conversionProperties } from './conversionEvents.mjs';

// Cookieless traffic measurement starts on eligible public pages unless opted out.
// Cookie analytics and recordings require a separate, current explicit grant.
const gaId = import.meta.env.VITE_GA4_ID?.trim() || analyticsConfig.ga4Id;
const clarityId = import.meta.env.VITE_CLARITY_ID?.trim() || analyticsConfig.clarityId;
const ahrefsKey = import.meta.env.VITE_AHREFS_KEY?.trim() || analyticsConfig.ahrefsKey;
const plausibleDomain = import.meta.env.VITE_PLAUSIBLE_DOMAIN?.trim() || analyticsConfig.plausibleDomain;
const released = import.meta.env.VITE_ANALYTICS_RELEASED === undefined
  ? analyticsConfig.released === true : import.meta.env.VITE_ANALYTICS_RELEASED === 'true';
export const enabledAnalyticsProviders = Object.freeze({
  ga4: released && /^G-[A-Z0-9]+$/.test(gaId),
  clarity: released && /^[a-z0-9]+$/i.test(clarityId),
  ahrefs: released && /^[A-Za-z0-9]+$/.test(ahrefsKey),
  plausible: released && plausibleDomain === 'paperadventure.app',
});
const consentKey = 'paw-analytics-choice-v3';
const basicChoiceKey = 'paw-basic-analytics-choice-v1';
const campaignRefs = new Set(['producthunt', 'phindex.si']);
const publicSectionHashes = new Map([
  ['/en/for-home/', '#home-games'],
  ['/en/escape-room-games/the-sleeping-lighthouse/', '#lighthouse-downloads'],
  ['/en/occasions/birthday/', '#birthday-games'],
  ['/en/occasions/christmas/', '#christmas-materials'],
  ['/en/occasions/halloween/', '#prepare'],
]);
let sessionChoice = null;
let sessionBasicChoice = null;
let basicStarted = false;
let enhancedStarted = false;
let lastPath = '';
let lastProductPath = '';
// Only the immediately preceding public resource is eligible. No stored identity or URL payload.
const resourcePages=new Map([
  [familyRoutes.diy,'diy'],[familyRoutes.party,'party'],[familyRoutes.duo,'duo'],
  [familyRoutes.finder,'finder'],[familyRoutes.code,'code'],
  ['/en/samples/home/','sample'],['/en/samples/classroom/','teacher'],
  ['/en/escape-room-games/the-sleeping-lighthouse/','lighthouse'],
  ['/en/guides/printable-birthday-party-adventures/','birthday_guide']
]);
let directResource;
function referringResource(){
  if(lastProductPath)return resourcePages.get(basePath(lastProductPath));
  if(!document.referrer)return;
  try{
    const ref=new URL(document.referrer);
    if(ref.origin===window.location.origin&&safeMeasurementUrl(ref))return resourcePages.get(basePath(ref.pathname));
  }catch{/* No usable referral. */}
}
const paidHome = ['dinosaur','forest','space','christmas','halloween'];
const paidClass = ['ocean','library','weather','workshop','museum'];
const mysteries = {
  'the-missing-seventh-carriage':'seventh-carriage',
  'the-midnight-masquerade':'midnight-masquerade',
  'the-clockmakers-thirteenth-hour':'thirteenth-hour',
  'the-last-letter-before-the-storm':'last-letter',
  'the-secret-of-fold-city':'fold-city',
};
function product(theme, setting) {
  if (!(setting === 'home' ? [...paidHome,...Object.values(mysteries)] :
        setting === 'classroom' ? paidClass : []).includes(theme)) return null;
  return {theme, setting};
}
function publicProduct(path) {
  const parts = basePath(path).split('/');
  if (parts[2] === 'themes' && parts.length === 6) return product(parts[3], parts[4]);
  if (parts[2] === 'escape-room-games' && parts.length === 5) return product(mysteries[parts[3]], 'home');
  return null;
}
// Never send order data, user-entered text or an assumed sale amount.
function commerce(name, item) {
  if (!item || !enhancedStarted || analyticsChoice() !== 'granted' ||
      !enabledAnalyticsProviders.ga4 || !analyticsLocationAllowed()) return;
  try {
    window.gtag?.('event', name, {
      items: [{item_id:item.theme+'_'+item.setting, item_name:item.theme, item_category:item.setting, quantity:1}],
      page_location:window.location.origin+window.location.pathname
    });
  } catch { /* Navigation must work even if a tracker throws. */ }
}

export function analyticsAvailable() {
  return Object.values(enabledAnalyticsProviders).some(Boolean);
}

export function analyticsProviderNames(group = 'all') {
  const names={ga4:'Google Analytics 4',clarity:'Microsoft Clarity',ahrefs:'Ahrefs Web Analytics',plausible:'Plausible'};
  return Object.entries(enabledAnalyticsProviders).filter(([name,enabled])=>enabled && !(typeof window!=='undefined'&&isPublicSudokuPage(window.location.pathname)&&['clarity','ahrefs'].includes(name)) && (group==='all'||(group==='basic'?['ahrefs','plausible']:['ga4','clarity']).includes(name))).map(([name])=>names[name]);
}

function safeMeasurementUrl(url) {
  // Ahrefs includes URL parameters. Only known non-personal campaign/setting
  // values are eligible; never send arbitrary tokens, emails or URL fragments.
  if(isPublicSudokuPage(url.pathname)){
    if(url.hash&&!new Set(['#ranking-rules','#ranking-join','#ranking-faq','#my-results','#speed-practice','#technique-single','#technique-hidden','#technique-locked','#technique-pair','#sd-levels-explained']).has(url.hash))return false;
    return [...url.searchParams].every(([key,value])=>key==='mode'?['all','speed'].includes(value):key==='level'?/^[1-9][0-9]{0,5}$/.test(value):key==='profile'?value==='1':/^utm_(source|medium|campaign|term|content|id)$/.test(key)&&/^[a-z0-9_-]{1,80}$/i.test(value));
  }
  if (url.hash && (
    url.origin !== 'https://paperadventure.app' ||
    (publicSectionHashes.get(basePath(url.pathname)) !== url.hash &&
     !(Object.values(familyRoutes).includes(basePath(url.pathname)) && /^#guide-(top|[0-5])$/.test(url.hash)) &&
     !(basePath(url.pathname)==='/en/escape-room-games/' && ['#compare-adventures','#paid-adventures'].includes(url.hash)) &&
     !(basePath(url.pathname)==='/en/escape-room-games/the-sleeping-lighthouse/' && url.hash==='#lighthouse-materials'))
  )) return false;
  return [...url.searchParams].every(([key,value])=>key==='setting'
    ? /^(home|classroom)$/.test(value)
    : key==='ref' ? url.searchParams.getAll('ref').length===1 && campaignRefs.has(value)
    : /^utm_(source|medium|campaign|term|content|id)$/.test(key)&&/^[a-z0-9_-]{1,80}$/i.test(value));
}

// Tab-scoped opt-out for manual QA. The control URLs themselves never load vendors.
function internalVisit() {
  const query = new URLSearchParams(window.location.search);
  const flag = query.get('paw_test');
  try {
    if (flag === '1') window.sessionStorage.setItem('paw-internal-test', '1');
    if (flag === '0') window.sessionStorage.removeItem('paw-internal-test');
    return flag !== null || window.sessionStorage.getItem('paw-internal-test') === '1';
  } catch { return flag !== null; }
}

export function analyticsLocationAllowed() {
  if(typeof window==='undefined'||window.location.origin!=='https://paperadventure.app'||internalVisit()||!isAnalyticsPage(window.location.pathname))return false;
  if(!safeMeasurementUrl(new URL(window.location.pathname+(window.location.search||'')+(window.location.hash||''),window.location.origin)))return false;
  // A private same-site page can leave its order/account URL in document.referrer.
  // Skip that document rather than passing a private referrer to a vendor.
  if(document.referrer){
    try {const previous=new URL(document.referrer);if(!safeMeasurementUrl(previous)||(previous.origin===window.location.origin&&previous.pathname!=='/'&&!isAnalyticsPage(previous.pathname)&&
        !(basePath(previous.pathname)===familyRoutes.code&&!previous.search&&!previous.hash)))return false;}
    catch {return false;}
  }
  return true;
}

export function basicAnalyticsAllowed() {
  try {const value=localStorage.getItem(basicChoiceKey);if(value==='granted'||value==='denied')return value==='granted';}
  catch { /* Fall back to the current document's preference. */ }
  return sessionBasicChoice !== 'denied';
}

export function analyticsChoice() {
  try {
    const value = localStorage.getItem(consentKey);
    if (value === 'granted' || value === 'denied') return value;
  } catch { /* Use this page's in-memory choice when storage is unavailable. */ }
  return sessionChoice;
}

export function saveAnalyticsChoice(value) {
  saveAnalyticsPreferences({basic:basicAnalyticsAllowed(),enhanced:value});
}

export function saveAnalyticsPreferences({basic,enhanced:value}) {
  if (value !== 'granted' && value !== 'denied') throw new Error('Invalid analytics choice');
  if(typeof basic!=='boolean')throw new Error('Invalid basic analytics choice');
  sessionChoice = value;
  sessionBasicChoice = basic ? 'granted' : 'denied';
  try { localStorage.setItem(consentKey, value); } catch { /* Session-only choice if storage is unavailable. */ }
  try { localStorage.setItem(basicChoiceKey, sessionBasicChoice); } catch { /* Session-only preference. */ }
  if ((!basic&&basicStarted)||(value==='denied'&&enhancedStarted)) {
    window.gtag?.('consent', 'update', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    window.clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
    window.location.reload(); // Persist first, then unload collectors already in this document.
    return;
  }
  startAnalytics();
}

function loadScript(src, attributes = {}) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  for (const [key, value] of Object.entries(attributes)) script.setAttribute(key, value);
  document.head.appendChild(script);
}

export function startAnalytics() {
  if (!analyticsAvailable() || !analyticsLocationAllowed()) return;
  if(!basicStarted&&basicAnalyticsAllowed()){
    basicStarted=true;
    if(enabledAnalyticsProviders.ahrefs&&!isPublicSudokuPage(window.location.pathname))loadScript('https://analytics.ahrefs.com/analytics.js', { 'data-key': ahrefsKey });
    if(enabledAnalyticsProviders.plausible){
      // Preserve actions made before the existing async tracker has loaded.
      window.plausible = window.plausible || function plausible() { (window.plausible.q = window.plausible.q || []).push(arguments); };
      loadScript(analyticsConfig.plausibleScript, { 'data-domain': plausibleDomain });
    }
  }
  if(enhancedStarted||analyticsChoice()!=='granted'){trackPageView();return;}
  enhancedStarted=true;
  if(enabledAnalyticsProviders.ga4){
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
    window.gtag('js', new Date());
    window.gtag('config', gaId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`);
  }
  if(enabledAnalyticsProviders.clarity&&!isPublicSudokuPage(window.location.pathname)){
    window.clarity = window.clarity || function clarity() { (window.clarity.q = window.clarity.q || []).push(arguments); };
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    loadScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`);
  }
  trackPageView();
}

export function trackPageView() {
  if (!analyticsLocationAllowed()) return;
  const path = window.location.pathname;
  const item = publicProduct(path);
  if (lastProductPath !== path) {
    directResource=item ? referringResource() : undefined;
    lastProductPath = path;
    if (directResource) trackConversionEvent('resource_game_open',{...item,source:directResource});
    if (item) trackConversionEvent('paid_game_view',item);
  }
  if (!enhancedStarted || analyticsChoice()!=='granted' || !enabledAnalyticsProviders.ga4 || !analyticsLocationAllowed()) return;
  const page = window.location.pathname;
  if (page === lastPath) return;
  const previous = lastPath ? `${window.location.origin}${lastPath}` : document.referrer;
  lastPath = page;
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  const source = params.get('utm_source') || (campaignRefs.has(ref) ? ref : null);
  window.gtag('event', 'page_view', {
    ...(source ? {campaign_source:source} : {}),
    ...(params.get('utm_medium') || ref ? {campaign_medium:params.get('utm_medium') || 'referral'} : {}),
    ...(params.get('utm_campaign') ? {campaign_name:params.get('utm_campaign')} : {}),
    page_title: pageFor(page)?.title || document.title,
    page_location: `${window.location.origin}${page}`,
    page_referrer: previous,
  });
  commerce('view_item',item);
}

export function trackEvent(name, properties = {}) {
  if (!enhancedStarted || analyticsChoice()!=='granted' || !analyticsLocationAllowed() || !/^[a-z][a-z0-9_]{1,39}$/.test(name)) return;
  if(isPublicSudokuPage(window.location.pathname)){const permitted=name.startsWith('sudoku_')&&conversionProperties(name,properties);if(!permitted)return;properties=permitted;}
  const safe = Object.fromEntries(Object.entries(properties).filter(([key, value]) =>
    /^[a-z_]+$/.test(key) && typeof value === 'string' && /^[a-z0-9_-]{1,40}$/i.test(value)));
  if(enabledAnalyticsProviders.ga4)window.gtag?.('event', name, { ...safe, page_path: window.location.pathname });
  if(enabledAnalyticsProviders.clarity&&!isPublicSudokuPage(window.location.pathname))window.clarity?.('event', name);
}

export function wireAnalyticsEvents() {
  if (typeof window === 'undefined') return;
  window.addEventListener('popstate', trackPageView);
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const anchor = target.closest('a[href]');
    if(isPublicSudokuPage(window.location.pathname)){
      const action=target.closest('[data-sudoku-event]');
      const mode=new URLSearchParams(window.location.search).get('mode')==='speed'?'speed':'all';
      if(action){trackConversionEvent(action.getAttribute('data-sudoku-event'),{mode:action.getAttribute('data-board-mode')||mode});return;}
      if(anchor){const u=new URL(anchor.href,window.location.origin);const destination={'/en/sudoku/techniques/':'techniques','/en/sudoku/how-to-play/':'rules','/en/sudoku/levels/':'levels'}[basePath(u.pathname)];if(u.origin===window.location.origin&&destination)trackConversionEvent('sudoku_learning_click',{destination});}
    }
    if (anchor) {
      const url = new URL(anchor.href, window.location.origin);
      if (url.origin !== window.location.origin) return;
      const current = basePath(window.location.pathname);
      const setting = url.searchParams.get('setting');
      const destinationPath=basePath(url.pathname);
      if(destinationPath===familyRoutes.code)trackConversionEvent('code_tool_click');
      if(destinationPath===familyRoutes.finder)trackConversionEvent('finder_click');
      if (/^\/en\/samples\/(home|classroom)\/$/.test(destinationPath)) {
        const sample = {setting: destinationPath.split('/')[3]};
        trackConversionEvent('sample_click',sample);
        if (anchor.closest('.home-funnel')) trackConversionEvent('home_sample_click',sample);
      } else if (anchor.closest('.sample-download-page') && ['/en/for-home/','/en/for-classroom/'].includes(destinationPath)) {
        trackConversionEvent('sample_browse_themes', { setting: destinationPath === '/en/for-home/' ? 'home' : 'classroom' });
      } else if (destinationPath === '/en/checkout/' && url.searchParams.get('kind') === 'ready') {
        const item = product(url.searchParams.get('theme'), setting);
        if (item) {
          trackConversionEvent('product_checkout_click',item);
          const source=resourcePages.get(current) ||
            (lastProductPath===window.location.pathname&&publicProduct(current)?.theme===item.theme ? directResource : null);
          if(source)trackConversionEvent('resource_checkout_click',{...item,source});
          commerce('begin_checkout',item);
        }
      }
      if (anchor.closest('.hero') && destinationPath === '/en/create/') trackEvent('hero_cta_click', { location: 'hero' });
      else if (anchor.closest('.theme-card, .product-theme-card') && destinationPath.startsWith('/en/themes/')) trackEvent('theme_open', { theme: destinationPath.split('/')[3] || 'unknown' });
      else if (destinationPath === '/en/pricing/') trackEvent('pricing_open', { location: current === '/en/' ? 'home' : 'other' });
      else if (destinationPath.startsWith('/en/checkout/')) trackEvent('checkout_preview_open');
      return;
    }
    const button = target.closest('button');
    if (button?.closest('.faq-item') && button.getAttribute('aria-expanded') === 'false') trackEvent('faq_open');
  }, { capture: true });
}

export function trackConversionEvent(name, properties = {}) {
  const safe = conversionProperties(name, properties);
  if (!safe || !analyticsLocationAllowed()) return;
  // Independent preferences: declining cookies does not disable opted-in basic
  // measurement; opting out of basic does not enable it through enhanced consent.
  try {
    if (basicStarted && enabledAnalyticsProviders.plausible && basicAnalyticsAllowed()) window.plausible?.(name, { props: safe });
  } catch { /* Measurement must never interrupt navigation or file delivery. */ }
  try { trackEvent(name, safe); } catch { /* Optional enhanced measurement. */ }
}
