import {guidesForFamilies} from './family-search.mjs';
import {guides} from './guides.mjs';

// Fixed editorial dates: change only after a substantive page revision.
const revisedGuides=new Set(['run-a-printable-adventure','organize-a-classroom-adventure','printable-birthday-party-adventures']);
export function editorialFor(path,locale='en'){
 const zhRevised=locale==='zh'&&(/\/guides\/(run-a-printable-adventure|organize-a-classroom-adventure|printable-birthday-party-adventures)\/$/.test(path)||/\/sudoku\/techniques\/(single-candidate|hidden-single|locked-candidates|naked-pair)\/$/.test(path));
 if(guidesForFamilies.some(([url])=>url===path))return {published:'2026-12-29',modified:'2026-12-29'};
 const guide=guides.find(g=>g.path===path);
 if(guide)return {published:guide.date,modified:zhRevised?'2026-11-22':revisedGuides.has(guide.slug)?'2026-11-13':guide.date};
 if(path==='/en/sudoku/how-to-play/')return {modified:'2026-11-10'};
 if(/^\/en\/sudoku\/techniques\/(single-candidate|hidden-single|locked-candidates|naked-pair)\/$/.test(path))return {published:'2026-11-10',modified:zhRevised?'2026-11-22':'2026-11-13'};
 return null;
}
export const publisherDetails=Object.freeze({
 description:'Printable story adventures for families and classrooms, online escape puzzles and progressive Sudoku.',
 email:'support@paperadventure.app',
 aboutPath:'/en/about/',
 contactPath:'/en/contact/',
 // Add only independently verified profiles belonging to this brand.
 profiles:[],
});
export const displayEditorialDate=(value,locale='en')=>new Intl.DateTimeFormat(locale==='zh'?'zh-CN':'en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
