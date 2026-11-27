const BUILTIN_SCENES = [
  '日常通勤',
  '约会',
  '婚礼/宴会',
  '聚会/上镜',
  '度假/出游',
  '节日/氛围感'
];

const SCENE_SYNONYMS = {
  '日常通勤': ['日常通勤', '日常', '通勤', '职场', '百搭', '上班'],
  '约会': ['约会', '温柔', '甜美'],
  '婚礼/宴会': ['婚礼/宴会', '婚礼', '新娘', '宴会', '礼服'],
  '聚会/上镜': ['聚会/上镜', '聚会', '派对', '上镜', '拍照'],
  '度假/出游': ['度假/出游', '度假', '旅游', '旅行', '出游'],
  '节日/氛围感': ['节日/氛围感', '节日', '新年', '圣诞', '情人节', '氛围感']
};

function parseScenes(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : String(raw).split(/[,，、\s]+/);
  return list
    .map((item) => String(item || '').trim())
    .filter((item, index, arr) => item && arr.indexOf(item) === index);
}

function formatDurationText(minutes) {
  const mins = Number(minutes || 0);
  if (!Number.isFinite(mins) || mins <= 0) return '';
  return '约 ' + Math.round(mins) + ' 分钟';
}

function matchesSceneCategory(work, activeScene) {
  if (!activeScene || activeScene === '全部') return true;
  const keywords = SCENE_SYNONYMS[activeScene] || [activeScene];
  const scenes = Array.isArray(work && work.scenes)
    ? work.scenes
    : parseScenes(work && work.suitableScene);
  if (scenes.length > 0) {
    return scenes.some((scene) =>
      keywords.some((kw) => scene.indexOf(kw) !== -1 || kw.indexOf(scene) !== -1)
    );
  }
  const tags = Array.isArray(work && work.tags) ? work.tags : [];
  return tags.some((tag) =>
    keywords.some((kw) => String(tag).indexOf(kw) !== -1 || kw.indexOf(String(tag)) !== -1)
  );
}

module.exports = {
  BUILTIN_SCENES,
  parseScenes,
  formatDurationText,
  matchesSceneCategory
};
