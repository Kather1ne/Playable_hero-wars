// Every file dropped into /assets is picked up automatically and inlined
// into the build. Key = path inside /assets without extension:
//   assets/hero.png          -> 'hero'
//   assets/ui/button.png     -> 'ui/button'
//   assets/hero.webp + hero.json (TexturePacker JSON Hash) -> atlas 'hero'
//   assets/sfx/tap.mp3       -> audio 'sfx/tap'
// Atlas JSON may carry extra fields (animations, anchor, castPoints, fps);
// read them with atlasData(key).

const urls = import.meta.glob('../assets/**/*.{png,jpg,jpeg,webp,mp3,ogg,m4a}', {
  eager: true,
  query: '?url',
  import: 'default',
});
const jsons = import.meta.glob('../assets/**/*.json', { eager: true, import: 'default' });

const byKey = new Map();
function add(path, ext, value) {
  const rel = path.replace(/^\.\.\/assets\//, '');
  const key = rel.slice(0, -(ext.length + 1));
  if (!byKey.has(key)) byKey.set(key, {});
  byKey.get(key)[ext] = value;
}
for (const [path, url] of Object.entries(urls)) add(path, path.split('.').pop().toLowerCase(), url);
for (const [path, data] of Object.entries(jsons)) add(path, 'json', data);

/** Queue every asset on a Phaser loader. */
export function queueAssets(load) {
  for (const [key, f] of byKey) {
    if (key === 'art') continue; // manifest, imported directly by art.js
    const image = f.png || f.webp || f.jpg || f.jpeg;
    if (image && f.json) load.atlas(key, image, f.json);
    else if (image) load.image(key, image);
    else if (f.json) load.json(key, f.json);

    const audio = [f.mp3, f.ogg, f.m4a].filter(Boolean);
    if (audio.length) load.audio(key, audio);
  }
}

/** Raw atlas JSON (with custom fields) for a key, or null. */
export function atlasData(key) {
  return byKey.get(key)?.json ?? null;
}

export const hasAsset = (key) => byKey.has(key);
