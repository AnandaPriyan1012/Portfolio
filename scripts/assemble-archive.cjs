// The archive player needs one seekable MP4. The 86 MB web cut is
// transported as four Git objects. Only the joined film is public.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const root = path.resolve(__dirname, '..');
const movie = path.join(root, 'underground', 'media', 'short-film.mp4');
const parts = ['01', '02', '03', '04'];
const expected = 'e24cb6c8d2c688bd31d86372d0a58b4455b8b55bd73d72571d8d995c7d2e3531';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

// A local build of selected-work already contains the verified file.
if (!fs.existsSync(movie) || hash(fs.readFileSync(movie)) !== expected) {
  const bytes = Buffer.concat(parts.map(n =>
    fs.readFileSync(path.join(root, 'film-parts', 'short-film.' + n))
  ));
  if (hash(bytes) !== expected) throw new Error('Short film is incomplete. Check all four parts.');
  fs.writeFileSync(movie, bytes);
}
if (hash(fs.readFileSync(movie)) !== expected) throw new Error('Short film failed verification.');
console.log('Short film verified, ready for the archive.');
