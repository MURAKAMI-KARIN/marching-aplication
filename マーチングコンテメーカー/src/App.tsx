import React, { useState, useEffect, useRef } from "react";
import { Formation, Set, Member, Position } from "./types";
import MarchingField from "./components/MarchingField";
import {
  calculateMoveInstructions,
  getYardLocationDescription,
} from "./lib/marchingUtils";
import {
  Play,
  Pause,
  Square,
  Plus,
  Copy,
  Trash2,
  Save,
  Users,
  Music,
  Activity,
  Layers,
  BookOpen,
  ChevronRight,
  UserPlus,
  Compass,
} from "lucide-react";

export default function App() {
  // アプリケーション状態
  const [formations, setFormations] = useState<Formation[]>([]);
  const [activeFormation, setActiveFormation] = useState<Formation | null>(null);
  const [members, setMembers] = useState<Member[]>([]);

  const [selectedSetId, setSelectedSetId] = useState<number | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [showGhost, setShowGhost] = useState<boolean>(true);

  // 未保存の変更追跡
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<string>("");

  // 再生・アニメーション状態
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentCount, setCurrentCount] = useState<number>(0);
  const animationRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  // 新規追加モーダル/フォームの状態
  const [showNewFormationModal, setShowNewFormationModal] = useState<boolean>(false);
  const [newFormationTitle, setNewFormationTitle] = useState<string>("");
  const [newFormationMusic, setNewFormationMusic] = useState<string>("");
  const [newFormationBpm, setNewFormationBpm] = useState<number>(120);

  const [showNewMemberModal, setShowNewMemberModal] = useState<boolean>(false);
  const [newMemberName, setNewMemberName] = useState<string>("");
  const [newMemberInstrument, setNewMemberInstrument] = useState<string>("Trumpet");
  const [newMemberColor, setNewMemberColor] = useState<string>("#3B82F6");

  // 一般的な楽器一覧
  const instruments = [
    "Trumpet",
    "Mellophone",
    "Trombone",
    "Euphonium",
    "Tuba",
    "Flute",
    "Clarinet",
    "Alto Sax",
    "Tenor Sax",
    "Snare Drum",
    "Tenor Drum",
    "Bass Drum",
    "Cymbals",
    "Color Guard",
    "Drum Major",
  ];

  // パート色分けの選択肢
  const colorPalette = [
    "#3B82F6", // Blue
    "#EF4444", // Red
    "#10B981", // Emerald
    "#F59E0B", // Amber
    "#8B5CF6", // Purple
    "#EC4899", // Pink
    "#06B6D4", // Cyan
    "#14B8A6", // Teal
    "#F97316", // Orange
  ];

  // 初期ロード
  useEffect(() => {
    fetchFormations();
    fetchMembers();
  }, []);

  // API: フォーメーション一覧取得
  const fetchFormations = async () => {
    try {
      const res = await fetch("/api/formations");
      if (res.ok) {
        const data = await res.json();
        setFormations(data);
        // もしフォーメーションがあり、かつ現在アクティブなものがなければ、最初のものをロードする
        if (data.length > 0 && !activeFormation) {
          loadFormation(data[0].id);
        }
      }
    } catch (error) {
      console.error("Failed to fetch formations:", error);
    }
  };

  // API: 部員一覧取得
  const fetchMembers = async () => {
    try {
      const res = await fetch("/api/members");
      if (res.ok) {
        const data = await res.json();
        setMembers(data);
      }
    } catch (error) {
      console.error("Failed to fetch members:", error);
    }
  };

  // API: フォーメーション詳細取得
  const loadFormation = async (id: number) => {
    try {
      const res = await fetch(`/api/formations/${id}`);
      if (res.ok) {
        const { formation, members: loadedMembers } = await res.json();
        setActiveFormation(formation);
        setMembers(loadedMembers);
        setIsDirty(false);
        setSaveStatus("");

        // 最初のセットを選択状態にする
        if (formation.sets && formation.sets.length > 0) {
          setSelectedSetId(formation.sets[0].id);
        } else {
          setSelectedSetId(null);
        }
      }
    } catch (error) {
      console.error(`Failed to load formation ${id}:`, error);
    }
  };

  // API: フォーメーション新規作成
  const handleCreateFormation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormationTitle) return;

    try {
      const res = await fetch("/api/formations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newFormationTitle,
          music: newFormationMusic,
          bpm: newFormationBpm,
        }),
      });

      if (res.ok) {
        const newForm = await res.json();
        setNewFormationTitle("");
        setNewFormationMusic("");
        setNewFormationBpm(120);
        setShowNewFormationModal(false);

        // リスト更新して新規作成したフォーメーションを読み込む
        await fetchFormations();
        loadFormation(newForm.id);
      }
    } catch (error) {
      console.error("Failed to create formation:", error);
    }
  };

  // API: フォーメーション一括保存
  const handleSaveFormation = async () => {
    if (!activeFormation) return;
    setSaveStatus("保存中...");

    try {
      const res = await fetch(`/api/formations/${activeFormation.id}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: activeFormation.title,
          music: activeFormation.music,
          bpm: activeFormation.bpm,
          sets: activeFormation.sets,
          members: members,
        }),
      });

      if (res.ok) {
        setIsDirty(false);
        setSaveStatus("すべて保存されました！");
        setTimeout(() => setSaveStatus(""), 3000);
        // 一覧を再取得
        fetchFormations();
      } else {
        setSaveStatus("保存に失敗しました");
      }
    } catch (error) {
      console.error("Failed to save formation:", error);
      setSaveStatus("通信エラーが発生しました");
    }
  };

  // API: フォーメーション削除
  const handleDeleteFormation = async (id: number) => {
    if (!window.confirm("このコンテ（フォーメーション）を完全に削除しますか？")) return;

    try {
      const res = await fetch(`/api/formations/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setActiveFormation(null);
        setSelectedSetId(null);
        fetchFormations();
      }
    } catch (error) {
      console.error("Failed to delete formation:", error);
    }
  };

  // API: セット追加
  const handleCreateSet = async () => {
    if (!activeFormation) return;

    try {
      const res = await fetch("/api/sets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formationId: activeFormation.id,
          counts: 16, // デフォルト16カウント
        }),
      });

      if (res.ok) {
        const newSet = await res.json();
        // activeFormation を更新
        const updatedSets = [...activeFormation.sets, newSet].sort(
          (a, b) => a.number - b.number
        );
        setActiveFormation({ ...activeFormation, sets: updatedSets });
        setSelectedSetId(newSet.id);
        setIsDirty(true);
      }
    } catch (error) {
      console.error("Failed to add set:", error);
    }
  };

  // API: セット複製 (Duplicate)
  const handleDuplicateSet = async (setId: number) => {
    if (!activeFormation) return;

    try {
      const res = await fetch(`/api/sets/${setId}/duplicate`, {
        method: "POST",
      });

      if (res.ok) {
        const newSet = await res.json();
        const updatedSets = [...activeFormation.sets, newSet].sort(
          (a, b) => a.number - b.number
        );
        setActiveFormation({ ...activeFormation, sets: updatedSets });
        setSelectedSetId(newSet.id);
        setIsDirty(true);
      }
    } catch (error) {
      console.error("Failed to duplicate set:", error);
    }
  };

  // API: セット削除
  const handleDeleteSet = async (setId: number) => {
    if (!activeFormation) return;
    if (activeFormation.sets.length <= 1) {
      alert("これ以上セットを削除できません（最低1セット必要です）");
      return;
    }

    if (!window.confirm("このセットを削除しますか？")) return;

    try {
      const res = await fetch(`/api/sets/${setId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        // activeFormation を再ロードするか、ローカル状態をきれいにクリーン
        loadFormation(activeFormation.id);
      }
    } catch (error) {
      console.error("Failed to delete set:", error);
    }
  };

  // API: 部員追加
  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName || !activeFormation) return;

    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newMemberName,
          instrument: newMemberInstrument,
          color: newMemberColor,
          formationId: activeFormation.id, // これを渡すと全セットに初期座標でポジションを作ってくれる
        }),
      });

      if (res.ok) {
        setNewMemberName("");
        setShowNewMemberModal(false);
        // フォーメーションとメンバーリストをリロードして不整合を防ぐ
        loadFormation(activeFormation.id);
      }
    } catch (error) {
      console.error("Failed to create member:", error);
    }
  };

  // API: 部員削除
  const handleDeleteMember = async (memberId: number) => {
    if (!window.confirm("この部員を完全に削除しますか？（すべてのセットの位置情報も削除されます）")) return;

    try {
      const res = await fetch(`/api/members/${memberId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        if (selectedMemberId === memberId) {
          setSelectedMemberId(null);
        }
        if (activeFormation) {
          loadFormation(activeFormation.id);
        } else {
          fetchMembers();
        }
      }
    } catch (error) {
      console.error("Failed to delete member:", error);
    }
  };

  // ポジションドラッグ＆ドロップ時の座標更新 (メモリ上でのみ更新、isDirty = true)
  const handleUpdatePosition = (memberId: number, x: number, y: number) => {
    if (!activeFormation || !selectedSetId) return;

    const updatedSets = activeFormation.sets.map((s) => {
      if (s.id !== selectedSetId) return s;

      const existingPosIdx = s.positions.findIndex((p) => p.memberId === memberId);
      const updatedPositions = [...s.positions];

      if (existingPosIdx > -1) {
        updatedPositions[existingPosIdx] = {
          ...updatedPositions[existingPosIdx],
          x,
          y,
        };
      } else {
        updatedPositions.push({
          memberId,
          setId: selectedSetId,
          x,
          y,
        });
      }

      return {
        ...s,
        positions: updatedPositions,
      };
    });

    setActiveFormation({
      ...activeFormation,
      sets: updatedSets,
    });
    setIsDirty(true);
  };

  // 再生制御ロジック
  const currentSet = activeFormation?.sets.find((s) => s.id === selectedSetId) || null;

  // 次のセットを取得する
  const getNextSet = (): Set | null => {
    if (!activeFormation || !currentSet) return null;
    const currentIndex = activeFormation.sets.findIndex((s) => s.id === currentSet.id);
    if (currentIndex > -1 && currentIndex < activeFormation.sets.length - 1) {
      return activeFormation.sets[currentIndex + 1];
    }
    return null;
  };

  const nextSet = getNextSet();

  // アニメーションループ (BPM考慮)
  const animate = (timestamp: number) => {
    if (!lastTimeRef.current) lastTimeRef.current = timestamp;
    const elapsed = timestamp - lastTimeRef.current;
    lastTimeRef.current = timestamp;

    if (!activeFormation || !currentSet) return;

    const bpm = activeFormation.bpm || 120;
    // 1分間(60,000ms)にbpmカウント。
    // 1msあたりのカウント変化量 = bpm / 60000
    const countsPerMs = bpm / 60000;
    const deltaCount = elapsed * countsPerMs;

    setCurrentCount((prev) => {
      const nextCount = prev + deltaCount;
      if (nextCount >= currentSet.counts) {
        // 現在のセットのカウント制限を超えた場合
        const nextSetObj = getNextSet();
        if (nextSetObj) {
          // 次のセットへ自動遷移
          setSelectedSetId(nextSetObj.id);
          return 0; // 新しいセットの 0 カウントから開始
        } else {
          // 最後のセットに達したら停止
          setIsPlaying(false);
          return 0;
        }
      }
      return nextCount;
    });

    if (isPlaying) {
      animationRef.current = requestAnimationFrame(animate);
    }
  };

  useEffect(() => {
    if (isPlaying) {
      lastTimeRef.current = 0;
      animationRef.current = requestAnimationFrame(animate);
    } else {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    }

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, selectedSetId]);

  const handlePlayToggle = () => {
    if (!isPlaying) {
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  };

  const handleStop = () => {
    setIsPlaying(false);
    setCurrentCount(0);
  };

  // 選択されたメンバーの現在セットの座標と次セットの座標
  const selectedMember = members.find((m) => m.id === selectedMemberId) || null;
  const selectedMemberCurPos =
    currentSet?.positions.find((p) => p.memberId === selectedMemberId) || null;
  const selectedMemberNextPos =
    nextSet?.positions.find((p) => p.memberId === selectedMemberId) || null;

  // ドットブック＆移動指示の計算
  const moveInstructions =
    selectedMemberCurPos && selectedMemberNextPos && currentSet
      ? calculateMoveInstructions(
          selectedMemberCurPos.x,
          selectedMemberCurPos.y,
          selectedMemberNextPos.x,
          selectedMemberNextPos.y,
          currentSet.counts
        )
      : null;

  const currentYardDesc = selectedMemberCurPos
    ? getYardLocationDescription(selectedMemberCurPos.x, selectedMemberCurPos.y)
    : "";

  return (
    <div className="min-h-screen md:h-screen bg-slate-100 text-slate-800 font-sans flex flex-col selection:bg-blue-600 selection:text-white md:overflow-hidden">
      {/* 上部ナビゲーション / ヘッダー (Professional Polish Theme) */}
      <header className="h-16 bg-slate-900 text-white flex items-center justify-between px-6 border-b border-slate-700 shrink-0 z-40">
        {/* 左側: アプリタイトル & コンテ切り替え */}
        <div className="flex items-center gap-4">
          <div className="bg-blue-600 p-2 rounded flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"></path>
            </svg>
          </div>
          <div className="hidden sm:block">
            <h1 className="text-base font-bold leading-none tracking-tight text-white flex items-center gap-1.5">
              DrillFlow Pro
            </h1>
            <span className="text-[10px] text-slate-400 font-mono">マーチングコンテメーカー v1.0</span>
          </div>

          <div className="h-6 w-[1px] bg-slate-700 hidden md:block" />

          {/* コンテ選択プルダウン */}
          <div className="flex items-center gap-2">
            <select
              className="bg-slate-800 border border-slate-700 text-xs rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 text-white font-medium"
              value={activeFormation?.id || ""}
              onChange={(e) => {
                if (e.target.value) loadFormation(parseInt(e.target.value));
              }}
            >
              {formations.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>

            <button
              onClick={() => setShowNewFormationModal(true)}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-blue-400 hover:text-blue-300 rounded border border-slate-700 transition"
              title="新しいコンテを作成"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 再生コントロール & 保存/ゴースト切り替え */}
        {activeFormation && (
          <div className="flex items-center gap-4">
            {/* 再生コントロール */}
            <div className="flex items-center bg-slate-800 px-3 py-1 rounded-full border border-slate-700 gap-1 shadow-inner">
              <button
                onClick={handlePlayToggle}
                className={`p-1 rounded-full transition ${
                  isPlaying
                    ? "text-blue-400 bg-blue-400/10"
                    : "text-slate-300 hover:text-blue-400"
                }`}
                title={isPlaying ? "一時停止" : "再生"}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={handleStop}
                className="p-1 rounded-full text-slate-400 hover:text-blue-400 transition"
                title="ストップ"
              >
                <Square className="w-3.5 h-3.5" />
              </button>

              <div className="h-4 w-[1px] bg-slate-700 mx-1" />

              {/* 再生カウントインジケーター / シークバー */}
              <div className="flex items-center gap-2 px-1">
                <span className="text-[10px] font-mono text-slate-400 w-12 text-right">
                  {isPlaying
                    ? `${Math.floor(currentCount)} / ${currentSet?.counts}`
                    : `${currentSet?.number}セット`}
                </span>
                <input
                  type="range"
                  min="0"
                  max={currentSet?.counts || 16}
                  step="0.1"
                  disabled={!nextSet}
                  value={isPlaying ? currentCount : 0}
                  onChange={(e) => {
                    if (!isPlaying) setIsPlaying(true);
                    setCurrentCount(parseFloat(e.target.value));
                  }}
                  className="w-16 sm:w-24 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                />
              </div>
            </div>

            {/* ゴースト表示切り替え */}
            <button
              onClick={() => setShowGhost(!showGhost)}
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-slate-800 border border-slate-700 text-xs text-slate-300 hover:text-white rounded transition"
              title="次のセットのドット位置を半透明で重ねて表示します"
            >
              <div className={`w-8 h-4 rounded-full relative transition-colors shrink-0 ${showGhost ? 'bg-blue-600' : 'bg-slate-600'}`}>
                <div className={`absolute top-1 w-2 h-2 bg-white rounded-full transition-all ${showGhost ? 'right-1' : 'left-1'}`} />
              </div>
              <span className="text-[10.5px]">Ghost Mode</span>
            </button>

            <div className="h-8 w-px bg-slate-700 hidden sm:block"></div>

            {/* 保存ボタン */}
            <div className="relative">
              <button
                onClick={handleSaveFormation}
                className="bg-blue-600 hover:bg-blue-500 px-4 py-1.5 rounded text-xs font-bold text-white transition-colors flex items-center gap-1.5 shadow"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Design</span>
                {isDirty && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-500 rounded-full border border-slate-900" />
                )}
              </button>
            </div>

            {saveStatus && (
              <span className="hidden md:inline text-[11px] font-semibold text-emerald-400 font-mono bg-emerald-950/40 border border-emerald-900/50 px-2 py-1 rounded">
                {saveStatus}
              </span>
            )}
          </div>
        )}
      </header>

      {/* メインエリア (3カラムレイアウト - Professional Polish Theme) */}
      {activeFormation ? (
        <main className="flex-1 flex flex-col md:flex-row overflow-hidden w-full bg-slate-100">
          {/* 左カラム: セット一覧 (Set Timeline) */}
          <section className="w-full md:w-64 bg-slate-50 border-r border-slate-200 flex flex-col shrink-0 overflow-y-auto h-full p-0">
            <div className="p-4 border-b border-slate-200 bg-white">
              <h2 className="text-sm font-bold text-slate-500 uppercase tracking-tight flex justify-between items-center">
                <span className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-blue-600" />
                  <span>Set Timeline</span>
                </span>
                <button
                  onClick={handleCreateSet}
                  className="text-blue-600 hover:bg-blue-50 w-6 h-6 flex items-center justify-center rounded transition font-bold text-lg"
                  title="セットを追加"
                >
                  +
                </button>
              </h2>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 p-3">
              {activeFormation.sets.map((set, idx) => {
                const isActive = set.id === selectedSetId;
                return (
                  <div
                    key={set.id}
                    onClick={() => {
                      if (!isPlaying) setSelectedSetId(set.id);
                    }}
                    className={`group p-3 bg-white rounded-lg transition cursor-pointer ${
                      isActive
                        ? "border-2 border-blue-500 shadow-sm"
                        : "border border-slate-200 opacity-80 hover:opacity-100 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className={`text-[10px] font-bold ${isActive ? "text-blue-600" : "text-slate-400"}`}>
                        SET {set.number}
                      </span>
                      <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-500 font-mono">
                        Count {set.counts}
                      </span>
                    </div>
                    <div className="flex justify-between items-center mt-1">
                      <div className="text-sm font-medium text-slate-800">
                        セット {set.number}
                      </div>
                      {/* セットに対するクイック操作 (複製、削除) */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateSet(set.id);
                          }}
                          className="p-1 hover:bg-slate-100 text-slate-500 hover:text-slate-700 rounded transition"
                          title="セットを複製"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSet(set.id);
                          }}
                          className="p-1 hover:bg-slate-100 text-red-500 hover:text-red-700 rounded transition"
                          title="セットを削除"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* コンテ設定編集 */}
            <div className="border-t border-slate-200 p-4 bg-white space-y-4">
              <h3 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                コンテ設定
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1 font-semibold uppercase">
                    曲名 (Music Title)
                  </label>
                  <div className="flex items-center bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-700 gap-1.5 focus-within:ring-1 focus-within:ring-blue-500 focus-within:border-blue-500">
                    <Music className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={activeFormation.music}
                      onChange={(e) => {
                        setActiveFormation({
                          ...activeFormation,
                          music: e.target.value,
                        });
                        setIsDirty(true);
                      }}
                      className="bg-transparent border-none focus:outline-none w-full text-slate-800 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 block mb-1 font-semibold uppercase">
                    テンポ (BPM)
                  </label>
                  <div className="flex items-center bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-700 gap-1.5 focus-within:ring-1 focus-within:ring-blue-500 focus-within:border-blue-500">
                    <Compass className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="number"
                      value={activeFormation.bpm}
                      onChange={(e) => {
                        setActiveFormation({
                          ...activeFormation,
                          bpm: parseInt(e.target.value) || 120,
                        });
                        setIsDirty(true);
                      }}
                      className="bg-transparent border-none focus:outline-none w-full font-mono text-slate-800 font-medium"
                    />
                  </div>
                </div>

                {currentSet && (
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1 font-semibold uppercase">
                      現在のセットの Counts
                    </label>
                    <select
                      value={currentSet.counts}
                      onChange={(e) => {
                        const updatedSets = activeFormation.sets.map((s) => {
                          if (s.id === currentSet.id) {
                            return { ...s, counts: parseInt(e.target.value) };
                          }
                          return s;
                        });
                        setActiveFormation({ ...activeFormation, sets: updatedSets });
                        setIsDirty(true);
                      }}
                      className="bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-700 w-full focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 font-medium"
                    >
                      <option value="8">8 Counts</option>
                      <option value="16">16 Counts</option>
                      <option value="24">24 Counts</option>
                      <option value="32">32 Counts</option>
                      <option value="48">48 Counts</option>
                      <option value="64">64 Counts</option>
                    </select>
                  </div>
                )}
              </div>

              {/* 危険ゾーン: コンテ削除 */}
              <button
                onClick={() => handleDeleteFormation(activeFormation.id)}
                className="w-full flex items-center justify-center gap-1.5 py-2 bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 border border-red-200 rounded text-xs font-bold transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>このコンテを削除</span>
              </button>
            </div>
          </section>

          {/* 中央カラム: The Field Editor */}
          <section className="flex-1 bg-slate-300 p-4 md:p-8 flex flex-col items-center justify-center relative overflow-y-auto">
            <div className="w-full max-w-4xl flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-blue-600 text-white px-2.5 py-0.5 rounded font-bold uppercase tracking-wider">
                    FIELD STAGE
                  </span>
                  <span className="text-xs text-slate-600 font-medium">
                    {activeFormation.title} / Set {currentSet?.number} ({currentSet?.counts} counts)
                  </span>
                </div>
                {isPlaying && (
                  <div className="flex items-center gap-1.5 animate-pulse text-xs text-blue-600 font-bold font-mono">
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                    <span>PLAYING...</span>
                  </div>
                )}
              </div>

              <MarchingField
                currentSet={currentSet}
                nextSet={nextSet}
                members={members}
                selectedMemberId={selectedMemberId}
                onSelectMember={setSelectedMemberId}
                onUpdatePosition={handleUpdatePosition}
                showGhost={showGhost}
                isPlaying={isPlaying}
                currentCount={currentCount}
              />

              {/* フィールド下部ヘルプ */}
              <div className="text-[10.5px] text-slate-500 text-center leading-relaxed max-w-xl mx-auto">
                💡 <strong className="text-slate-700">操作方法: </strong>
                ドットをドラッグ＆ドロップして部員を動かせます。クリックで選択状態にして右側で
                <strong className="text-slate-700"> ドットブック（歩数計算） </strong>
                を確認できます。
              </div>
            </div>
          </section>

          {/* 右カラム: Personnel & Dot Book */}
          <section className="w-full md:w-72 bg-slate-50 border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto h-full p-0">
            {/* Personnel List (部員一覧) */}
            <div className="h-1/2 flex flex-col border-b border-slate-200">
              <div className="p-4 border-b border-slate-200 bg-white">
                <h2 className="text-sm font-bold text-slate-500 uppercase tracking-tight flex justify-between items-center">
                  <span>Personnel ({members.length})</span>
                  <button
                    onClick={() => setShowNewMemberModal(true)}
                    className="text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded transition font-bold text-xs border border-blue-200 bg-white"
                  >
                    + Add
                  </button>
                </h2>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-1 bg-slate-50">
                {members.map((m) => {
                  const isSelected = m.id === selectedMemberId;
                  return (
                    <div
                      key={m.id}
                      onClick={() => setSelectedMemberId(m.id)}
                      className={`group flex items-center gap-3 p-2 rounded border text-xs cursor-pointer transition ${
                        isSelected
                          ? "bg-blue-50 border-blue-200 text-blue-950"
                          : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: m.color }}
                      />
                      <div className="flex-1 text-xs font-semibold truncate">
                        {m.name}
                      </div>
                      <div className="text-[9px] font-bold text-slate-400 uppercase font-mono">
                        {m.instrument.slice(0, 5)}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteMember(m.id);
                        }}
                        className="p-1 opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 rounded transition"
                        title="部員を削除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
                {members.length === 0 && (
                  <div className="text-center py-6 text-xs text-slate-400">
                    部員が登録されていません
                  </div>
                )}
              </div>
            </div>

            {/* Dot Book (歩数計算指示書) */}
            <div className="h-1/2 flex flex-col bg-slate-900 text-white">
              <div className="p-4 border-b border-slate-800 bg-slate-900/50">
                <h2 className="text-sm font-bold text-slate-400 uppercase tracking-tight flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-400" />
                  <span>Dot Book: Set {currentSet?.number || 1} → {nextSet?.number || "?"}</span>
                </h2>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {selectedMember ? (
                  <>
                    {/* Selected Member Header */}
                    <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: selectedMember.color }}
                      />
                      <div>
                        <div className="text-sm font-bold">{selectedMember.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">{selectedMember.instrument}</div>
                      </div>
                    </div>

                    {/* Lateral Movement */}
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase mb-2 font-bold tracking-widest">Lateral Movement</p>
                      <div className="flex items-center justify-between">
                        <span className="text-xl font-light italic text-slate-100">
                          {moveInstructions ? (
                            <>
                              {moveInstructions.hDir === "Right" || moveInstructions.hDir === "右" ? "Right" : "Left"}{" "}
                              <span className="font-bold not-italic text-white">{moveInstructions.hSteps}</span>
                            </>
                          ) : (
                            "No Movement"
                          )}
                        </span>
                        <span className="text-[10px] bg-blue-900/50 text-blue-300 px-2 py-0.5 rounded font-bold font-mono">STEPS</span>
                      </div>
                    </div>

                    {/* Vertical Movement */}
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase mb-2 font-bold tracking-widest">Vertical Movement</p>
                      <div className="flex items-center justify-between">
                        <span className="text-xl font-light italic text-slate-100">
                          {moveInstructions ? (
                            <>
                              {moveInstructions.vDir === "Front" || moveInstructions.vDir === "前" ? "Front" : "Back"}{" "}
                              <span className="font-bold not-italic text-white">{moveInstructions.vSteps}</span>
                            </>
                          ) : (
                            "No Movement"
                          )}
                        </span>
                        <span className="text-[10px] bg-emerald-900/50 text-emerald-300 px-2 py-0.5 rounded font-bold font-mono">STEPS</span>
                      </div>
                    </div>

                    {/* Coordinate Description */}
                    <div className="pt-3 border-t border-slate-800">
                      <p className="text-[10px] text-slate-500 uppercase mb-1 font-bold tracking-widest">Current Position</p>
                      <p className="text-xs text-slate-300 font-medium font-mono leading-relaxed">{currentYardDesc || "Center (50 YD Line)"}</p>
                    </div>

                    {/* Footer Info */}
                    <div className="pt-3 border-t border-slate-800 flex justify-between items-end">
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Total Count</p>
                        <p className="text-base font-bold text-white">{currentSet?.counts || 16} cts</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Step Size</p>
                        <p className="text-xs font-semibold text-slate-400">8 to 5 (Full)</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 text-slate-500">
                    <p className="text-xs leading-relaxed">
                      Select a member from the field or list to view step calculations.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        </main>
      ) : (
        /* まだコンテが存在しない場合のプレースホルダー画面 */
        <div className="flex-1 max-w-lg mx-auto w-full flex flex-col justify-center items-center p-6 text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600 mb-6 border border-blue-200 shadow-lg">
            <Compass className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold font-display text-slate-900 mb-2">
            コンテが登録されていません
          </h2>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            マーチングコンテメーカーへようこそ！
            まずは最初のコンテ（フォーメーション）を作成して、部員のドット配置を開始しましょう。
          </p>
          <button
            onClick={() => setShowNewFormationModal(true)}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg shadow-lg transition"
          >
            <Plus className="w-5 h-5" />
            <span>最初のコンテを作成</span>
          </button>
        </div>
      )}

      {/* --- 新規フォーメーション作成モーダル (Professional Polish Theme) --- */}
      {showNewFormationModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-base font-bold font-display text-slate-900 mb-4 pb-2 border-b border-slate-200">
              新規コンテ（フォーメーション）作成
            </h3>
            <form onSubmit={handleCreateFormation} className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-slate-600 font-semibold block mb-1">コンテ名 *</label>
                <input
                  type="text"
                  required
                  placeholder="例: オープニングショー"
                  value={newFormationTitle}
                  onChange={(e) => setNewFormationTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="text-xs text-slate-600 font-semibold block mb-1">曲名 (任意)</label>
                <input
                  type="text"
                  placeholder="例: Stars and Stripes Forever"
                  value={newFormationMusic}
                  onChange={(e) => setNewFormationMusic(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="text-xs text-slate-600 font-semibold block mb-1">テンポ (BPM)</label>
                <input
                  type="number"
                  min="40"
                  max="240"
                  value={newFormationBpm}
                  onChange={(e) => setNewFormationBpm(parseInt(e.target.value) || 120)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewFormationModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition"
                >
                  作成する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- 新規部員追加モーダル (Professional Polish Theme) --- */}
      {showNewMemberModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-base font-bold font-display text-slate-900 mb-4 pb-2 border-b border-slate-200">
              新規部員（メンバー）登録
            </h3>
            <form onSubmit={handleCreateMember} className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-slate-600 font-semibold block mb-1">お名前 *</label>
                <input
                  type="text"
                  required
                  placeholder="例: 山田 太郎"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="text-xs text-slate-600 font-semibold block mb-1">パート / 楽器 *</label>
                <select
                  value={newMemberInstrument}
                  onChange={(e) => setNewMemberInstrument(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {instruments.map((inst) => (
                    <option key={inst} value={inst}>
                      {inst}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-600 font-semibold block mb-1">色分け (カラー) *</label>
                <div className="flex flex-wrap gap-2.5 mt-1.5">
                  {colorPalette.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewMemberColor(color)}
                      className={`w-7 h-7 rounded-full border-2 transition ${
                        newMemberColor === color
                          ? "border-slate-800 scale-110 shadow-lg"
                          : "border-transparent hover:scale-105"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewMemberModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition"
                >
                  登録する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ボトムステータスバー (Professional Polish Theme) */}
      <footer className="h-8 bg-slate-200 border-t border-slate-300 flex items-center justify-between px-4 shrink-0 text-[10px] font-medium text-slate-600 select-none z-45">
        <div className="flex gap-4">
          <span>DB Connected: drill_main.sqlite</span>
          <span>● Rendering: WebGL 2.0 (Canvas)</span>
        </div>
        <div className="flex gap-4">
          <span>
            {selectedMember
              ? `Selection: ${selectedMember.name} (${selectedMember.instrument})`
              : "No Selection"}
          </span>
          <span className="text-slate-400">v1.0.0</span>
        </div>
      </footer>
    </div>
  );
}
