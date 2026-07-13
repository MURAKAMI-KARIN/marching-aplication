// マーチングドリル計算ユーティリティ

// フィールド全体の歩数設定 (8 to 5: 5ヤード=8歩。すなわち1ヤード=1.6歩)
// 横幅：80ヤード (10ヤード〜90ヤード) = 128歩
export const TOTAL_X_STEPS = 128;
// 縦幅：40ヤード = 64歩
export const TOTAL_Y_STEPS = 64;

/**
 * 2つの座標間の移動歩数を計算する
 */
export function calculateMoveInstructions(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  counts: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;

  const xSteps = dx * TOTAL_X_STEPS;
  const ySteps = dy * TOTAL_Y_STEPS;

  // xSteps > 0 -> 右、xSteps < 0 -> 左
  // ySteps > 0 -> 後ろ(バックステージ側)、ySteps < 0 -> 前(フロントステージ側)

  const hDir = xSteps >= 0 ? "右" : "左";
  const vDir = ySteps >= 0 ? "後ろ" : "前";

  const hStepsAbs = Math.abs(Math.round(xSteps * 10) / 10);
  const vStepsAbs = Math.abs(Math.round(ySteps * 10) / 10);

  return {
    hDir,
    hSteps: hStepsAbs,
    vDir,
    vSteps: vStepsAbs,
    counts,
    formatted: `${hDir} ${hStepsAbs}歩、${vDir} ${vStepsAbs}歩、${counts}カウント`,
  };
}

/**
 * 現在の位置の「ドット（座標）」をヤード表記に翻訳する
 * 例: 「50ヤードから左に2.4歩、フロントハッシュから後ろに1.5歩」
 */
export function getYardLocationDescription(x: number, y: number): string {
  // 1. X方向の計算
  // ヤードラインの位置 (X比率)
  const lines = [
    { name: "左10ヤード", x: 0.1 },
    { name: "左20ヤード", x: 0.2 },
    { name: "左30ヤード", x: 0.3 },
    { name: "左40ヤード", x: 0.4 },
    { name: "50ヤード", x: 0.5 },
    { name: "右40ヤード", x: 0.6 },
    { name: "右30ヤード", x: 0.7 },
    { name: "右20ヤード", x: 0.8 },
    { name: "右10ヤード", x: 0.9 },
  ];

  // 最も近いヤードラインを見つける
  let closestLine = lines[0];
  let minDiff = Math.abs(x - lines[0].x);

  for (let i = 1; i < lines.length; i++) {
    const diff = Math.abs(x - lines[i].x);
    if (diff < minDiff) {
      minDiff = diff;
      closestLine = lines[i];
    }
  }

  const xDiffPct = x - closestLine.x;
  const xDiffSteps = xDiffPct * TOTAL_X_STEPS;
  const xStepsAbs = Math.abs(Math.round(xDiffSteps * 10) / 10);

  let xDesc = "";
  if (xStepsAbs < 0.2) {
    xDesc = closestLine.name;
  } else {
    // 50ヤードラインから「左・右」
    // 他のラインから「インサイド(50側)・アウトサイド(エンド側)」
    if (closestLine.x === 0.5) {
      xDesc = `50ヤードから${xDiffSteps > 0 ? "右" : "左"}に ${xStepsAbs}歩`;
    } else {
      const isLeftSide = closestLine.x < 0.5;
      const isInside = isLeftSide ? xDiffSteps > 0 : xDiffSteps < 0;
      xDesc = `${closestLine.name}から${isInside ? "インサイド" : "アウトサイド"}に ${xStepsAbs}歩`;
    }
  }

  // 2. Y方向の計算
  // 奥行き基準線
  const yLines = [
    { name: "フロントサイド(手前)", y: 0.0 },
    { name: "フロントハッシュ", y: 0.33 },
    { name: "バックハッシュ", y: 0.67 },
    { name: "バックサイド(奥)", y: 1.0 },
  ];

  let closestY = yLines[0];
  let minYDiff = Math.abs(y - yLines[0].y);

  for (let i = 1; i < yLines.length; i++) {
    const diff = Math.abs(y - yLines[i].y);
    if (diff < minYDiff) {
      minYDiff = diff;
      closestY = yLines[i];
    }
  }

  const yDiffPct = y - closestY.y;
  const yDiffSteps = yDiffPct * TOTAL_Y_STEPS;
  const yStepsAbs = Math.abs(Math.round(yDiffSteps * 10) / 10);

  let yDesc = "";
  if (yStepsAbs < 0.2) {
    yDesc = closestY.name;
  } else {
    yDesc = `${closestY.name}から${yDiffSteps > 0 ? "後ろ" : "前"}に ${yStepsAbs}歩`;
  }

  return `${xDesc} / ${yDesc}`;
}
