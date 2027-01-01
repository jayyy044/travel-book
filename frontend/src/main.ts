import '@fontsource/jersey-25/400.css';
import '@fontsource/overpass/400.css';
import '@fontsource/overpass/600.css';
import '@fontsource/overpass/800.css';
import '@fontsource/newsreader/400-italic.css';
import './style.css';
import { load } from './app.ts';
import { warn } from './dom.ts';

load().catch((e) => {
  console.error(e);
  warn('The map could not load. Check your connection and reload.');
});
