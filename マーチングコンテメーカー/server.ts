import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { PrismaClient } from "@prisma/client";

console.log("DEBUG: process.env.DATABASE_URL is:", process.env.DATABASE_URL);
const prisma = new PrismaClient();
const app = express();
const PORT = 3000;

app.use(express.json());

// --- REST API Endpoints ---

// 1. Formation API
// GET /api/formations - フォーメーション一覧取得
app.get("/api/formations", async (req, res) => {
  try {
    const formations = await prisma.formation.findMany({
      orderBy: { createdAt: "desc" },
    });
    res.json(formations);
  } catch (error) {
    console.error("GET /api/formations error:", error);
    res.status(500).json({ error: "Failed to fetch formations" });
  }
});

// GET /api/formations/:id - フォーメーション詳細取得 (セット、ポジション、メンバーをまとめて取得)
app.get("/api/formations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: "Invalid ID" });
    }

    const formation = await prisma.formation.findUnique({
      where: { id },
      include: {
        sets: {
          orderBy: { number: "asc" },
          include: {
            positions: true,
          },
        },
      },
    });

    if (!formation) {
      return res.status(404).json({ error: "Formation not found" });
    }

    // 全メンバーも一緒に取得
    const members = await prisma.member.findMany({
      orderBy: { name: "asc" },
    });

    res.json({ formation, members });
  } catch (error) {
    console.error("GET /api/formations/:id error:", error);
    res.status(500).json({ error: "Failed to fetch formation details" });
  }
});

// POST /api/formations - フォーメーション新規作成 (最初のセットも自動作成)
app.post("/api/formations", async (req, res) => {
  try {
    const { title, music, bpm } = req.body;
    if (!title) {
      return res.status(400).json({ error: "Title is required" });
    }

    const newFormation = await prisma.formation.create({
      data: {
        title,
        music: music || "",
        bpm: bpm ? parseInt(bpm) : 120,
        sets: {
          create: {
            number: 1,
            counts: 16,
          },
        },
      },
      include: {
        sets: true,
      },
    });

    res.status(201).json(newFormation);
  } catch (error) {
    console.error("POST /api/formations error:", error);
    res.status(500).json({ error: "Failed to create formation" });
  }
});

// DELETE /api/formations/:id - フォーメーション削除
app.delete("/api/formations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: "Invalid ID" });
    }

    await prisma.formation.delete({
      where: { id },
    });

    res.json({ success: true, message: "Formation deleted successfully" });
  } catch (error) {
    console.error("DELETE /api/formations error:", error);
    res.status(500).json({ error: "Failed to delete formation" });
  }
});

// 2. Set API
// GET /api/sets - 特定のフォーメーションのセット一覧取得
app.get("/api/sets", async (req, res) => {
  try {
    const formationIdStr = req.query.formationId as string;
    if (!formationIdStr) {
      return res.status(400).json({ error: "formationId is required" });
    }
    const formationId = parseInt(formationIdStr);

    const sets = await prisma.set.findMany({
      where: { formationId },
      orderBy: { number: "asc" },
      include: { positions: true },
    });
    res.json(sets);
  } catch (error) {
    console.error("GET /api/sets error:", error);
    res.status(500).json({ error: "Failed to fetch sets" });
  }
});

// POST /api/sets - セット追加
app.post("/api/sets", async (req, res) => {
  try {
    const { formationId, counts } = req.body;
    if (!formationId) {
      return res.status(400).json({ error: "formationId is required" });
    }

    // 最新のセット番号を取得
    const lastSet = await prisma.set.findFirst({
      where: { formationId: parseInt(formationId) },
      orderBy: { number: "desc" },
    });

    const nextNumber = lastSet ? lastSet.number + 1 : 1;

    const newSet = await prisma.set.create({
      data: {
        formationId: parseInt(formationId),
        number: nextNumber,
        counts: counts ? parseInt(counts) : 16,
      },
    });

    // 前のセットがある場合、そのポジション情報（座標）を新しいセットにコピーする（複製ではなく追加でも初期配置は前セットと同じが良い）
    if (lastSet) {
      const prevPositions = await prisma.position.findMany({
        where: { setId: lastSet.id },
      });

      if (prevPositions.length > 0) {
        await prisma.position.createMany({
          data: prevPositions.map((pos) => ({
            memberId: pos.memberId,
            setId: newSet.id,
            x: pos.x,
            y: pos.y,
          })),
        });
      }
    }

    const completeSet = await prisma.set.findUnique({
      where: { id: newSet.id },
      include: { positions: true },
    });

    res.status(201).json(completeSet);
  } catch (error) {
    console.error("POST /api/sets error:", error);
    res.status(500).json({ error: "Failed to create set" });
  }
});

// POST /api/sets/:id/duplicate - セット複製
app.post("/api/sets/:id/duplicate", async (req, res) => {
  try {
    const sourceSetId = parseInt(req.params.id);
    if (isNaN(sourceSetId)) {
      return res.status(400).json({ error: "Invalid Source Set ID" });
    }

    const sourceSet = await prisma.set.findUnique({
      where: { id: sourceSetId },
      include: { positions: true },
    });

    if (!sourceSet) {
      return res.status(404).json({ error: "Source set not found" });
    }

    // 現在の最新番号を取得
    const lastSet = await prisma.set.findFirst({
      where: { formationId: sourceSet.formationId },
      orderBy: { number: "desc" },
    });

    const nextNumber = lastSet ? lastSet.number + 1 : 1;

    // 新しいセット作成
    const newSet = await prisma.set.create({
      data: {
        formationId: sourceSet.formationId,
        number: nextNumber,
        counts: sourceSet.counts,
      },
    });

    // ポジションのコピー
    if (sourceSet.positions.length > 0) {
      await prisma.position.createMany({
        data: sourceSet.positions.map((p) => ({
          memberId: p.memberId,
          setId: newSet.id,
          x: p.x,
          y: p.y,
        })),
      });
    }

    const completeSet = await prisma.set.findUnique({
      where: { id: newSet.id },
      include: { positions: true },
    });

    res.status(201).json(completeSet);
  } catch (error) {
    console.error("POST /api/sets/:id/duplicate error:", error);
    res.status(500).json({ error: "Failed to duplicate set" });
  }
});

// DELETE /api/sets/:id - セット削除
app.delete("/api/sets/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: "Invalid ID" });
    }

    const deletedSet = await prisma.set.findUnique({
      where: { id },
    });

    if (!deletedSet) {
      return res.status(404).json({ error: "Set not found" });
    }

    await prisma.set.delete({
      where: { id },
    });

    // セット番号を再採番する (残ったセットの number を 1 から連番にする)
    const remainingSets = await prisma.set.findMany({
      where: { formationId: deletedSet.formationId },
      orderBy: { number: "asc" },
    });

    for (let i = 0; i < remainingSets.length; i++) {
      await prisma.set.update({
        where: { id: remainingSets[i].id },
        data: { number: i + 1 },
      });
    }

    res.json({ success: true, message: "Set deleted and numbers re-ordered" });
  } catch (error) {
    console.error("DELETE /api/sets error:", error);
    res.status(500).json({ error: "Failed to delete set" });
  }
});

// 3. Member API
// GET /api/members - 部員一覧
app.get("/api/members", async (req, res) => {
  try {
    const members = await prisma.member.findMany({
      orderBy: { name: "asc" },
    });
    res.json(members);
  } catch (error) {
    console.error("GET /api/members error:", error);
    res.status(500).json({ error: "Failed to fetch members" });
  }
});

// POST /api/members - 部員追加 (新規部員が追加された時、既存のすべてのセットに対しても初期座標 (中央など) でPositionレコードを作ってあげると不整合が防げる)
app.post("/api/members", async (req, res) => {
  try {
    const { name, instrument, color, formationId } = req.body;
    if (!name || !instrument) {
      return res.status(400).json({ error: "Name and instrument are required" });
    }

    const newMember = await prisma.member.create({
      data: {
        name,
        instrument,
        color: color || "#3B82F6", // デフォルト青
      },
    });

    // formationId が指定されている場合、そのフォーメーション内のすべてのセットに、この部員の初期位置 (中央: x=0.5, y=0.5) を作成
    if (formationId) {
      const sets = await prisma.set.findMany({
        where: { formationId: parseInt(formationId) },
      });

      if (sets.length > 0) {
        await prisma.position.createMany({
          data: sets.map((s) => ({
            memberId: newMember.id,
            setId: s.id,
            x: 0.5, // 0.0 ~ 1.0 の割合で中央
            y: 0.5,
          })),
        });
      }
    }

    res.status(201).json(newMember);
  } catch (error) {
    console.error("POST /api/members error:", error);
    res.status(500).json({ error: "Failed to create member" });
  }
});

// DELETE /api/members/:id - 部員削除
app.delete("/api/members/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: "Invalid ID" });
    }

    await prisma.member.delete({
      where: { id },
    });

    res.json({ success: true, message: "Member deleted successfully" });
  } catch (error) {
    console.error("DELETE /api/members error:", error);
    res.status(500).json({ error: "Failed to delete member" });
  }
});

// 4. Position API
// GET /api/positions - ポジション一覧取得
app.get("/api/positions", async (req, res) => {
  try {
    const setIdStr = req.query.setId as string;
    if (!setIdStr) {
      return res.status(400).json({ error: "setId query parameter is required" });
    }

    const positions = await prisma.position.findMany({
      where: { setId: parseInt(setIdStr) },
    });
    res.json(positions);
  } catch (error) {
    console.error("GET /api/positions error:", error);
    res.status(500).json({ error: "Failed to fetch positions" });
  }
});

// POST /api/positions - ポジション登録 / 更新 (upsert)
app.post("/api/positions", async (req, res) => {
  try {
    const { memberId, setId, x, y } = req.body;
    if (memberId === undefined || setId === undefined || x === undefined || y === undefined) {
      return res.status(400).json({ error: "memberId, setId, x, y are required" });
    }

    const mId = parseInt(memberId);
    const sId = parseInt(setId);

    const position = await prisma.position.upsert({
      where: {
        memberId_setId: {
          memberId: mId,
          setId: sId,
        },
      },
      update: {
        x: parseFloat(x),
        y: parseFloat(y),
      },
      create: {
        memberId: mId,
        setId: sId,
        x: parseFloat(x),
        y: parseFloat(y),
      },
    });

    res.json(position);
  } catch (error) {
    console.error("POST /api/positions error:", error);
    res.status(500).json({ error: "Failed to upsert position" });
  }
});

// PATCH /api/positions/:id - 個別座標の更新
app.patch("/api/positions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: "Invalid ID" });
    }

    const { x, y } = req.body;
    if (x === undefined && y === undefined) {
      return res.status(400).json({ error: "x or y value is required" });
    }

    const updateData: any = {};
    if (x !== undefined) updateData.x = parseFloat(x);
    if (y !== undefined) updateData.y = parseFloat(y);

    const updatedPosition = await prisma.position.update({
      where: { id },
      data: updateData,
    });

    res.json(updatedPosition);
  } catch (error) {
    console.error("PATCH /api/positions error:", error);
    res.status(500).json({ error: "Failed to update position" });
  }
});

// POST /api/formations/:id/save - 全一括保存（クライアントの状態をサーバーに送信して一気に同期する）
app.post("/api/formations/:id/save", async (req, res) => {
  try {
    const formationId = parseInt(req.params.id);
    if (isNaN(formationId)) {
      return res.status(400).json({ error: "Invalid Formation ID" });
    }

    const { title, music, bpm, sets, members } = req.body;

    // 1. フォーメーションの基本情報更新
    await prisma.formation.update({
      where: { id: formationId },
      data: {
        title,
        music: music || "",
        bpm: bpm ? parseInt(bpm) : 120,
      },
    });

    // 2. メンバーの同期・保存
    // クライアントから渡されたメンバーのリストを処理
    if (members && Array.isArray(members)) {
      for (const m of members) {
        if (m.id && typeof m.id === "number" && m.id > 0) {
          // 既存メンバーの更新
          await prisma.member.update({
            where: { id: m.id },
            data: {
              name: m.name,
              instrument: m.instrument,
              color: m.color,
            },
          });
        }
      }
    }

    // 3. 各セット内のポジションの一括同期
    if (sets && Array.isArray(sets)) {
      for (const s of sets) {
        // 各セットのカウント数なども更新
        await prisma.set.update({
          where: { id: s.id },
          data: {
            counts: s.counts ? parseInt(s.counts) : 16,
          },
        });

        // ポジションリストを同期
        if (s.positions && Array.isArray(s.positions)) {
          for (const pos of s.positions) {
            await prisma.position.upsert({
              where: {
                memberId_setId: {
                  memberId: parseInt(pos.memberId),
                  setId: parseInt(s.id),
                },
              },
              update: {
                x: parseFloat(pos.x),
                y: parseFloat(pos.y),
              },
              create: {
                memberId: parseInt(pos.memberId),
                setId: parseInt(s.id),
                x: parseFloat(pos.x),
                y: parseFloat(pos.y),
              },
            });
          }
        }
      }
    }

    res.json({ success: true, message: "Formation saved successfully!" });
  } catch (error) {
    console.error("POST /api/formations/:id/save error:", error);
    res.status(500).json({ error: "Failed to save entire formation" });
  }
});


// --- Vite Middleware or Static Files Hosting ---

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
