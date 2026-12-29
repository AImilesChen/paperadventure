import {createContext, useContext, useEffect, useState} from 'react';
import {basePath, routeLocale} from '../../shared/locale.mjs';
import routes from './routes.json';
import './reading.css';

const sources = import.meta.glob(['./*.en.json', './*.zh.json'], {import: 'default'});
const cache = new Map();
const pending = new Map();
export const ReadingPath = createContext('');

export async function prepareReading(path) {
  const group = routes[basePath(path)];
  if (!group) return;
  const source = './' + group + '.' + routeLocale(path) + '.json';
  if (!pending.has(source)) {
    const load = sources[source]().then(entries => {
      for (const [key, blocks] of Object.entries(entries)) {
        cache.set(routeLocale(path) + key, blocks);
      }
    });
    pending.set(source, load);
    load.catch(() => pending.delete(source));
  }
  await pending.get(source);
}

// The server and the initial client render load the same localized text.
// Internal navigation may enter a new collection without a document load.
export function Reading() {
  const path = useContext(ReadingPath);
  const route = basePath(path);
  const key = routeLocale(path) + route;
  const blocks = cache.get(key);
  const [, refresh] = useState(0);
  useEffect(() => {
    if (blocks || !routes[route]) return;
    let active = true;
    prepareReading(path).then(() => {
      if (active && cache.has(key)) refresh(n => n + 1);
    }).catch(() => {});
    return () => { active = false; };
  }, [blocks, path, route, key]);
  if (!blocks) return null;
  return <div className="pa-reading">
    {blocks.map(({heading, paragraphs}) =>
      <section key={heading}>
        <h2>{heading}</h2>
        {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </section>
    )}
  </div>;
}
