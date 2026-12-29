// Public funnel actions only. Values come from catalog/UI enums, never user text.
export const conversionGoalNames = Object.freeze([
  'sudoku_board_switch', 'sudoku_board_play', 'sudoku_board_signin', 'sudoku_learning_click',
  'code_tool_click','finder_click','finder_filter','resource_game_open','resource_checkout_click',
  'home_sample_click', 'sample_click', 'paid_game_view', 'sample_download_success',
  'sample_browse_themes', 'product_checkout_click',
  'puzzle_select', 'puzzle_attempt', 'puzzle_solved', 'puzzle_hint_open', 'puzzle_pdf_download', 'puzzle_game_click',
  'escape_start_click', 'escape_game_start', 'escape_stage_complete', 'escape_hint_open', 'escape_game_complete', 'escape_pdf_download',
]);

export function conversionProperties(name, properties = {}) {
  if (!conversionGoalNames.includes(name)) return null;
  if(name==='code_tool_click'||name==='finder_click')return {};
  if(name==='finder_filter')return ['age','players','place','budget','prep'].includes(properties.filter)?{filter:properties.filter}:null;
  if(name==='resource_game_open'||name==='resource_checkout_click'){
    if(!['diy','party','duo','finder','code','sample','teacher','lighthouse','birthday_guide'].includes(properties.source))return null;
    const item=conversionProperties('paid_game_view',properties);
    return item?{...item,source:properties.source}:null;
  }
  if(name.startsWith('sudoku_')){
    if(name==='sudoku_learning_click')return ['techniques','rules','levels'].includes(properties.destination)?{destination:properties.destination}:null;
    return ['all','speed'].includes(properties.mode)?{mode:properties.mode}:null;
  }
  if (name.startsWith('escape_')) {
    if (properties.game !== 'sleeping-lighthouse') return null;
    const game = properties.game;
    if (name === 'escape_pdf_download') return ['A4', 'Letter'].includes(properties.paper) && ['players', 'guide', 'complete'].includes(properties.file) ? { game, paper: properties.paper, file: properties.file } : null;
    if (['escape_stage_complete', 'escape_hint_open'].includes(name) && !['journal', 'power', 'lens', 'finale'].includes(properties.stage)) return null;
    if (['escape_stage_complete', 'escape_game_complete'].includes(name) && !['none', 'hint', 'solution'].includes(properties.assistance)) return null;
    return { game, ...(['escape_stage_complete', 'escape_hint_open'].includes(name) ? { stage: properties.stage } : {}), ...(['escape_stage_complete', 'escape_game_complete'].includes(name) ? { assistance: properties.assistance } : {}) };
  }
  if (name.startsWith('puzzle_')) {
    if (name === 'puzzle_pdf_download') return ['A4', 'Letter'].includes(properties.paper) && ['players', 'guide'].includes(properties.file) ? { paper: properties.paper, file: properties.file } : null;
    if (name === 'puzzle_game_click') return ['home', 'classroom', 'space'].includes(properties.destination) ? { destination: properties.destination } : null;
    if (!['stamp-code', 'signal-shift', 'parcel-queue', 'shared-parcel', 'forest-trail', 'harbour-route'].includes(properties.puzzle)) return null;
    if (name === 'puzzle_solved') return ['none', 'hint', 'solution'].includes(properties.assistance) ? { puzzle: properties.puzzle, assistance: properties.assistance } : null;
    return { puzzle: properties.puzzle };
  }
  const setting = ['home', 'classroom'].includes(properties.setting) ? properties.setting : null;
  if (!setting) return null;
  if (name === 'sample_download_success') {
    if (!['A4', 'Letter'].includes(properties.paper)) return null;
    return { setting, paper: properties.paper };
  }
  // Theme identity is derived from the public catalog route, never arbitrary text.
  if (name === 'product_checkout_click' || name === 'paid_game_view') {
    if (!['dinosaur','space','forest','halloween','christmas','ocean','museum','library','weather','workshop','midnight-masquerade','thirteenth-hour','seventh-carriage','last-letter','fold-city'].includes(properties.theme)) return null;
    return { setting, theme: properties.theme };
  }
  return { setting };
}
