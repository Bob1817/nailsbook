// 24 字节授权令牌转为32字符 scene；公开作品用 w + 数字 ID；美甲师主页用 a + ID；店铺用 s + techId[_shopIndex]。
function parseWorkScene(value) {
  let scene;
  try { scene = decodeURIComponent(value || ''); } catch (_) { return null; }
  if (/^w[1-9][0-9]{0,14}$/.test(scene)) return { id: scene.slice(1) };
  if (!/^[A-Za-z0-9_-]{32}$/.test(scene)) return null;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let token = '';
  for (let i = 0; i < scene.length; i += 4) {
    const n = (alphabet.indexOf(scene[i]) << 18) | (alphabet.indexOf(scene[i + 1]) << 12)
      | (alphabet.indexOf(scene[i + 2]) << 6) | alphabet.indexOf(scene[i + 3]);
    token += [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  return { shareToken: token };
}

function parseArtistScene(value) {
  let scene;
  try { scene = decodeURIComponent(value || ''); } catch (_) { return null; }
  if (/^a[1-9][0-9]{0,14}$/.test(scene)) return { id: scene.slice(1) };
  return null;
}

function parseShopScene(value) {
  let scene;
  try { scene = decodeURIComponent(value || ''); } catch (_) { return null; }
  const match = /^s([1-9][0-9]{0,14})(?:_([0-9]{1,4}))?$/.exec(scene);
  if (!match) return null;
  return {
    techId: match[1],
    shopIndex: match[2] !== undefined ? Number(match[2]) : null
  };
}

module.exports = { parseWorkScene, parseArtistScene, parseShopScene };
