/**
 * 作品瀑布流自适应列布局
 *
 * 计算逻辑：
 * 1. 页面显示宽度减去左右边距（520px 以上宽屏/折叠屏保持固定 px 边距与间距，避免 rpx 过度放大）；
 * 2. 扣除列间间距后，当剩余可用宽度达到卡片最小宽度（MIN_CARD_WIDTH_PX）的 N 倍时，按 N 列展示；
 * 3. 若未达到下一倍数的最小宽度，则保持当前列数，并将剩余宽度平均加到每张卡片上填满空白；
 * 4. 作品按封面真实宽高估算高度，逐项放入当前最矮的列。
 */
var MIN_COLUMNS = 2;
var MAX_COLUMNS = 6;
var MIN_CARD_WIDTH_PX = 170; // 作品卡片最低宽度（px）：手机端 2 列，折叠屏内屏 3 列，平板 4~6 列
var WIDE_BREAKPOINT_PX = 520; // 折叠屏展开态/宽屏断点，与页面及 work-card 的 @media (min-width: 520px) 对齐
var DEFAULT_PADDING_RPX = 28;
var DEFAULT_GAP_RPX = 20;
var DEFAULT_COVER_RATIO = 1.15;
var CARD_COPY_HEIGHT_PX = 80;

function windowWidth() {
  try {
    if (wx.getWindowInfo) return wx.getWindowInfo().windowWidth || 375;
  } catch (e) {}
  try {
    return wx.getSystemInfoSync().windowWidth || 375;
  } catch (e) {}
  return 375;
}

function resolvePaddingPx(options, winWidth) {
  if (Number(options.paddingPx) >= 0) return Number(options.paddingPx);
  var paddingRpx = Number(options.paddingRpx) >= 0 ? Number(options.paddingRpx) : DEFAULT_PADDING_RPX;
  if (winWidth >= WIDE_BREAKPOINT_PX) {
    return Math.max(14, Math.round(paddingRpx * 0.5));
  }
  return paddingRpx * (winWidth / 750);
}

function resolveGapPx(options, winWidth) {
  if (Number(options.gapPx) >= 0) return Number(options.gapPx);
  var gapRpx = Number(options.gapRpx) >= 0 ? Number(options.gapRpx) : DEFAULT_GAP_RPX;
  if (winWidth >= WIDE_BREAKPOINT_PX) {
    return 10;
  }
  return gapRpx * (winWidth / 750);
}

/**
 * 依据显示宽度、边距、间距与卡片最低宽度计算展示列数及单卡宽度。
 * options: { windowWidth, paddingRpx, gapRpx, paddingPx, gapPx, minCardWidth, minColumns, maxColumns }
 */
function getLayout(options) {
  options = options || {};
  var winWidth = Number(options.windowWidth) > 0 ? Number(options.windowWidth) : windowWidth();
  var minCardWidthPx = Number(options.minCardWidth) > 0 ? Number(options.minCardWidth) : MIN_CARD_WIDTH_PX;
  var minColumns = Number(options.minColumns) > 0 ? Number(options.minColumns) : MIN_COLUMNS;
  var maxColumns = Math.max(minColumns, Number(options.maxColumns) > 0 ? Number(options.maxColumns) : MAX_COLUMNS);

  var padding = resolvePaddingPx(options, winWidth);
  var gap = resolveGapPx(options, winWidth);
  var available = Math.max(0, winWidth - padding * 2);

  // 扣除边距和 (count - 1) 个列间距后，达到卡片最小宽度的 count 倍时按 count 列展示
  var columns = minColumns;
  for (var count = maxColumns; count >= minColumns; count -= 1) {
    var cardsTotalWidth = available - gap * (count - 1);
    if (cardsTotalWidth >= count * minCardWidthPx) {
      columns = count;
      break;
    }
  }

  // 未达到下一倍数时，将剩余宽度均摊到当前各列卡片上填满空白
  var columnWidth = Math.max(0, (available - gap * (columns - 1)) / columns);

  return {
    windowWidth: winWidth,
    columns: columns,
    columnWidth: columnWidth,
    minCardWidth: minCardWidthPx,
    availableWidth: available,
    padding: padding,
    gap: gap
  };
}

/**
 * 依据作品封面真实宽高计算宽高比（height / width）。
 * 限制在 [0.75, 1.45] 之间（即 4:3 宽图到 3:4.35 竖图），符合小红书错落瀑布流标准，避免极端狭长。
 */
function coverRatio(work) {
  var width = Number(work && (work.coverWidth || work.imageWidth || (work.cover && work.cover.width)));
  var height = Number(work && (work.coverHeight || work.imageHeight || (work.cover && work.cover.height)));
  if (!(width > 0) || !(height > 0)) return DEFAULT_COVER_RATIO;
  return Math.min(1.45, Math.max(0.75, height / width));
}

/** 将作品逐项放入当前最矮的列（贪心平衡瀑布流算法） */
function buildColumns(works, layout) {
  var columns = Math.max(1, (layout && layout.columns) || MIN_COLUMNS);
  var columnWidth = (layout && layout.columnWidth) || 168;
  var cols = [];
  var heights = [];
  var i;
  for (i = 0; i < columns; i += 1) {
    cols.push({ id: i, items: [] });
    heights.push(0);
  }
  (works || []).forEach(function (work) {
    var target = 0;
    for (i = 1; i < heights.length; i += 1) {
      if (heights[i] < heights[target]) target = i;
    }
    cols[target].items.push(work);
    var copyHeight = CARD_COPY_HEIGHT_PX;
    if (work && (work.description || (work.tags && work.tags.length))) {
      copyHeight += 24;
    }
    heights[target] += columnWidth * coverRatio(work) + copyHeight;
  });
  return cols;
}

module.exports = { getLayout, buildColumns };
