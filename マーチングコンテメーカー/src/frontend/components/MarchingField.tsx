import React, { useRef, useState, useEffect } from "react";
import { Member, Set, Position } from "../types";
import { ArrowUpRight, ArrowRight, Move } from "lucide-react";

interface MarchingFieldProps {
  currentSet: Set | null;
  nextSet: Set | null;
  members: Member[];
  selectedMemberId: number | null;
  onSelectMember: (id: number) => void;
  onUpdatePosition: (memberId: number, x: number, y: number) => void;
  showGhost: boolean;
  isPlaying: boolean;
  currentCount: number; // 現在の再生中カウント (0 から currentSet.counts まで)
}

export default function MarchingField({
  currentSet,
  nextSet,
  members,
  selectedMemberId,
  onSelectMember,
  onUpdatePosition,
  showGhost,
  isPlaying,
  currentCount,
}: MarchingFieldProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [draggedMemberId, setDraggedMemberId] = useState<number | null>(null);

  // フィールドの比率は 16:9 程度 (アメフトフィールドに似せる)
  // X: 0.0 (左端: 10ヤード) 〜 1.0 (右端: 90ヤード) とする
  // Y: 0.0 (手前: フロントサイド) 〜 1.0 (奥: バックサイド)

  const handleMouseDown = (memberId: number, e: React.MouseEvent) => {
    e.preventDefault();
    if (isPlaying) return; // 再生中はドラッグ不可
    setDraggedMemberId(memberId);
    onSelectMember(memberId);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (draggedMemberId === null || !fieldRef.current) return;

    const rect = fieldRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;

    // 比率に変換
    let x = (clientX - rect.left) / rect.width;
    let y = (clientY - rect.top) / rect.height;

    // クランプ (範囲外に行かないように)
    x = Math.max(0, Math.min(1, x));
    y = Math.max(0, Math.min(1, y));

    // 0.01 刻みに丸めてスナップさせる (グリッドスナップ)
    const snapValue = 0.005; // かなり細かくスナップ
    x = Math.round(x / snapValue) * snapValue;
    y = Math.round(y / snapValue) * snapValue;

    onUpdatePosition(draggedMemberId, x, y);
  };

  const handleMouseUp = () => {
    setDraggedMemberId(null);
  };

  // タッチデバイス対応
  const handleTouchStart = (memberId: number, e: React.TouchEvent) => {
    if (isPlaying) return;
    setDraggedMemberId(memberId);
    onSelectMember(memberId);
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (draggedMemberId === null || !fieldRef.current || e.touches.length === 0) return;

    const rect = fieldRef.current.getBoundingClientRect();
    const touch = e.touches[0];
    let x = (touch.clientX - rect.left) / rect.width;
    let y = (touch.clientY - rect.top) / rect.height;

    x = Math.max(0, Math.min(1, x));
    y = Math.max(0, Math.min(1, y));

    const snapValue = 0.005;
    x = Math.round(x / snapValue) * snapValue;
    y = Math.round(y / snapValue) * snapValue;

    onUpdatePosition(draggedMemberId, x, y);
  };

  const handleTouchEnd = () => {
    setDraggedMemberId(null);
  };

  useEffect(() => {
    if (draggedMemberId !== null) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      window.addEventListener("touchmove", handleTouchMove, { passive: false });
      window.addEventListener("touchend", handleTouchEnd);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [draggedMemberId]);

  if (!currentSet) {
    return (
      <div className="flex flex-col items-center justify-center h-96 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200 shadow-sm p-6">
        <p className="text-slate-500 font-semibold font-sans">セットが選択されていません</p>
        <p className="text-xs text-slate-400 mt-2">左側のメニューから選択するか、新規作成してください</p>
      </div>
    );
  }

  // 表示するドット（部員）の座標を決定する
  const getRenderPositions = (): { memberId: number; x: number; y: number; isInterp: boolean }[] => {
    if (isPlaying && nextSet) {
      // アニメーション再生中：現セットと次セットの座標を現在カウントで線形補間
      const ratio = currentCount / currentSet.counts;
      return members.map((m) => {
        const curPos = currentSet.positions.find((p) => p.memberId === m.id);
        const nextPos = nextSet.positions.find((p) => p.memberId === m.id);

        const x1 = curPos ? curPos.x : 0.5;
        const y1 = curPos ? curPos.y : 0.5;
        const x2 = nextPos ? nextPos.x : x1;
        const y2 = nextPos ? nextPos.y : y1;

        return {
          memberId: m.id,
          x: x1 + (x2 - x1) * ratio,
          y: y1 + (y2 - y1) * ratio,
          isInterp: true,
        };
      });
    } else {
      // 通常時
      return members.map((m) => {
        const pos = currentSet.positions.find((p) => p.memberId === m.id);
        return {
          memberId: m.id,
          x: pos ? pos.x : 0.5,
          y: pos ? pos.y : 0.5,
          isInterp: false,
        };
      });
    }
  };

  const dots = getRenderPositions();

  // 選択されている部員の次セット位置 (矢印 & ゴースト計算用)
  const getNextSetPositionOfSelected = (): Position | null => {
    if (!selectedMemberId || !nextSet) return null;
    return nextSet.positions.find((p) => p.memberId === selectedMemberId) || null;
  };

  const selectedNextPos = getNextSetPositionOfSelected();
  const selectedCurPos = selectedMemberId ? currentSet.positions.find((p) => p.memberId === selectedMemberId) : null;

  // ヤード線 (縦線) の数。アメフトは10ヤード刻み。ここでは20ステップ等。
  // X: 0.0 〜 1.0。
  // X=0.5 が 50ヤード（中央）。
  // 5ヤード刻みで線を引く。中央から左右に 45, 40, 35, 30, 25, 20, 15, 10 ヤード。
  // 左右それぞれ 4つの大きなヤードエリア (計8つ)
  const yardLines = [
    { x: 0.1, label: "20" },
    { x: 0.2, label: "30" },
    { x: 0.3, label: "40" },
    { x: 0.4, label: "50" }, // 実際のアメフト50ヤードに近い
    { x: 0.5, label: "50" }, // 中央
    { x: 0.6, label: "50" },
    { x: 0.7, label: "40" },
    { x: 0.8, label: "30" },
    { x: 0.9, label: "20" },
  ];

  // ヤード表記の配列 (10ヤード刻み)
  const majorYardLines = [
    { pct: 0.1, label: "10" },
    { pct: 0.2, label: "20" },
    { pct: 0.3, label: "30" },
    { pct: 0.4, label: "40" },
    { pct: 0.5, label: "50" },
    { pct: 0.6, label: "40" },
    { pct: 0.7, label: "30" },
    { pct: 0.8, label: "20" },
    { pct: 0.9, label: "10" },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* フィールド本体 */}
      <div
        id="marching-field-canvas"
        ref={fieldRef}
        className="relative w-full aspect-[16/9] bg-[#1e4620] rounded-xl overflow-hidden shadow-lg border border-slate-300 select-none cursor-crosshair"
      >
        {/* フィールド芝生模様（縞々） */}
        <div className="absolute inset-0 flex">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className={`h-full flex-1 ${i % 2 === 0 ? "bg-[#183a1a]/25" : "bg-transparent"}`}
            />
          ))}
        </div>

        {/* グリッド（細かな補助線 10x10） */}
        <div className="absolute inset-0 grid grid-cols-20 grid-rows-10 pointer-events-none">
          {Array.from({ length: 200 }).map((_, i) => (
            <div key={i} className="border-t border-l border-white/5" />
          ))}
        </div>

        {/* 外枠白線 */}
        <div className="absolute inset-x-0 top-0 h-[2px] bg-white/60 pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/60 pointer-events-none" />
        <div className="absolute inset-y-0 left-0 w-[2px] bg-white/60 pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-[2px] bg-white/60 pointer-events-none" />

        {/* ヤードライン (縦の白線) */}
        {majorYardLines.map((line, idx) => (
          <div
            key={idx}
            className="absolute h-full border-l border-white/40 pointer-events-none"
            style={{ left: `${line.pct * 100}%` }}
          >
            {/* 上部ヤード数字 */}
            <span className="absolute top-2 -translate-x-1/2 text-[10px] sm:text-xs font-mono font-bold text-white/50">
              {line.label}
            </span>
            {/* 下部ヤード数字 */}
            <span className="absolute bottom-2 -translate-x-1/2 text-[10px] sm:text-xs font-mono font-bold text-white/50">
              {line.label}
            </span>
          </div>
        ))}

        {/* センターハーフライン (中央縦の破線または実線) */}
        <div
          className="absolute h-full border-l-2 border-dashed border-white/60 pointer-events-none"
          style={{ left: "50%" }}
        />

        {/* 横方向のハッシュマーク (マーチングの基準位置。フロントハッシュとバックハッシュ。奥行き1/3, 2/3地点) */}
        <div className="absolute inset-x-0 top-1/3 border-t border-dashed border-white/20 pointer-events-none" />
        <div className="absolute inset-x-0 top-2/3 border-t border-dashed border-white/20 pointer-events-none" />

        {/* ゴースト表示 (全メンバーの次セット位置を半透明で表示) */}
        {showGhost && nextSet && !isPlaying && (
          <div className="absolute inset-0 pointer-events-none">
            {members.map((m) => {
              const nextPos = nextSet.positions.find((p) => p.memberId === m.id);
              if (!nextPos) return null;

              return (
                <div
                  key={`ghost-${m.id}`}
                  className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed flex items-center justify-center opacity-40 shadow-sm"
                  style={{
                    left: `${nextPos.x * 100}%`,
                    top: `${nextPos.y * 100}%`,
                    backgroundColor: m.color,
                    borderColor: "#ffffff",
                  }}
                >
                  <span className="text-[7px] font-mono font-bold text-white uppercase select-none">
                    {m.name.slice(0, 1)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* 矢印表示 (現在セットから次セットへの移動方向を示す赤い矢印) */}
        {nextSet && !isPlaying && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <defs>
              <marker
                id="arrowhead"
                markerWidth="10"
                markerHeight="7"
                refX="8"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 10 3.5, 0 7" fill="#ef4444" />
              </marker>
              <marker
                id="arrowhead-all"
                markerWidth="8"
                markerHeight="6"
                refX="6"
                refY="3"
                orient="auto"
              >
                <polygon points="0 0, 8 3, 0 6" fill="rgba(255,255,255,0.2)" />
              </marker>
            </defs>

            {/* 全員の移動矢印 (極めてうっすら) */}
            {members.map((m) => {
              const curPos = currentSet.positions.find((p) => p.memberId === m.id);
              const nextPos = nextSet.positions.find((p) => p.memberId === m.id);
              if (!curPos || !nextPos) return null;

              // 距離がある程度ある場合のみ描画
              const distance = Math.hypot(nextPos.x - curPos.x, nextPos.y - curPos.y);
              if (distance < 0.01) return null;

              // 選択中のメンバーは別の色で描くのでスキップ
              if (m.id === selectedMemberId) return null;

              return (
                <line
                  key={`line-all-${m.id}`}
                  x1={`${curPos.x * 100}%`}
                  y1={`${curPos.y * 100}%`}
                  x2={`${nextPos.x * 100}%`}
                  y2={`${nextPos.y * 100}%`}
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeWidth="1"
                  strokeDasharray="2,2"
                  markerEnd="url(#arrowhead-all)"
                />
              );
            })}

            {/* 選択されている部員の移動矢印 (赤色・太線・明確) */}
            {selectedCurPos && selectedNextPos && (
              <line
                x1={`${selectedCurPos.x * 100}%`}
                y1={`${selectedCurPos.y * 100}%`}
                x2={`${selectedNextPos.x * 100}%`}
                y2={`${selectedNextPos.y * 100}%`}
                stroke="#ef4444"
                strokeWidth="2.5"
                markerEnd="url(#arrowhead)"
              />
            )}
          </svg>
        )}

        {/* ドット（メンバー）のレンダリング */}
        {dots.map((dot) => {
          const m = members.find((member) => member.id === dot.memberId);
          if (!m) return null;

          const isSelected = dot.memberId === selectedMemberId;

          return (
            <div
              key={dot.memberId}
              id={`member-dot-${dot.memberId}`}
              className={`absolute w-7 h-7 -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing shadow-md font-sans transition-shadow ${
                isSelected
                  ? "ring-4 ring-white ring-offset-2 ring-offset-[#1e4620] scale-110 z-30"
                  : "hover:scale-105 z-10"
              }`}
              style={{
                left: `${dot.x * 100}%`,
                top: `${dot.y * 100}%`,
                backgroundColor: m.color,
              }}
              onMouseDown={(e) => handleMouseDown(dot.memberId, e)}
              onTouchStart={(e) => handleTouchStart(dot.memberId, e)}
            >
              {/* 楽器/パート略称を表示（例：Trp, S_D, C_G, F_L など） */}
              <span className="text-[8px] font-mono font-black text-white uppercase select-none tracking-tight">
                {m.name.slice(0, 2)}
              </span>

              {/* 選択時のハイライト円 */}
              {isSelected && (
                <div className="absolute inset-0 rounded-full border-2 border-white animate-ping opacity-35" />
              )}
            </div>
          );
        })}
      </div>

      {/* ヤードライン基準・座標の簡易ステータス表示 */}
      {selectedMemberId && !isPlaying && (
        <div className="flex items-center justify-between px-4 py-3 bg-white rounded-lg border border-slate-200 text-xs text-slate-600 shadow-sm">
          <div className="flex items-center gap-1.5">
            <Move className="w-4 h-4 text-blue-600" />
            <span className="font-medium text-slate-500">選択中の部員:</span>
            <strong className="text-slate-800 font-semibold">
              {members.find((m) => m.id === selectedMemberId)?.name}
            </strong>
          </div>
          <div className="font-mono text-xs text-slate-500 bg-slate-50 px-2.5 py-1 rounded border border-slate-100">
            X: <span className="text-slate-800 font-semibold">{(selectedCurPos?.x || 0.5).toFixed(3)}</span>, Y:{" "}
            <span className="text-slate-800 font-semibold">{(selectedCurPos?.y || 0.5).toFixed(3)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
