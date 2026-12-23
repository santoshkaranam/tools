/**
 * Copies the GIF recordings from demos/ (the single source of truth, shown on
 * GitHub) into public/demos/ so the site can serve them. public/demos is
 * git-ignored to avoid committing the same ~8 MB twice.
 */
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const src = join(process.cwd(), 'demos');
const dest = join(process.cwd(), 'public', 'demos');
mkdirSync(dest, { recursive: true });

const gifs = readdirSync(src).filter((f) => f.endsWith('.gif'));
gifs.forEach((f) => copyFileSync(join(src, f), join(dest, f)));
console.log(`demos: copied ${gifs.length} GIFs → public/demos/`);
