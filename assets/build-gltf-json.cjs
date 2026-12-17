// Writes assets/models/<id>.json next to each .glb: the same model as embedded glTF JSON.
// Some static hosts (including the private Claude page) don't serve .glb; the garden loads .glb first
// and falls back to .json.   Run: node assets/build-gltf-json.cjs
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, 'models');
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.glb'))) {
  const b = fs.readFileSync(path.join(dir, f));
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(f + ': not a GLB');
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4), data = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8')); else if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  if (bin) json.buffers[0].uri = 'data:application/octet-stream;base64,' + bin.toString('base64');
  const out = path.join(dir, f.replace(/\.glb$/, '.json'));
  fs.writeFileSync(out, JSON.stringify(json));
  console.log(out, (fs.statSync(out).size / 1e6).toFixed(2) + ' MB');
}
