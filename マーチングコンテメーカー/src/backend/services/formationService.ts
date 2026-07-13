import { formationRepository } from "../repositories/formationRepository";
import { memberRepository } from "../repositories/memberRepository";
import { setRepository } from "../repositories/setRepository";
import { positionRepository } from "../repositories/positionRepository";

export const formationService = {
  async getFormations() {
    return formationRepository.findAll();
  },

  async getFormationDetails(id: number) {
    const formation = await formationRepository.findById(id);
    if (!formation) {
      return null;
    }
    const members = await memberRepository.findAll();
    return { formation, members };
  },

  async createFormation(title: string, music?: string, bpm?: number) {
    return formationRepository.create(title, music, bpm);
  },

  async deleteFormation(id: number) {
    return formationRepository.delete(id);
  },

  async saveFormationEntire(
    formationId: number,
    payload: {
      title: string;
      music?: string;
      bpm?: number;
      sets?: Array<{ id: number; counts?: number; positions?: Array<{ memberId: number | string; x: number | string; y: number | string }> }>;
      members?: Array<{ id: number; name: string; instrument: string; color?: string }>;
    }
  ) {
    // 1. Update basic formation info
    await formationRepository.update(formationId, {
      title: payload.title,
      music: payload.music || "",
      bpm: payload.bpm ? parseInt(payload.bpm as any) : 120,
    });

    // 2. Update members if present
    if (payload.members && Array.isArray(payload.members)) {
      for (const m of payload.members) {
        if (m.id && typeof m.id === "number" && m.id > 0) {
          await memberRepository.update(m.id, {
            name: m.name,
            instrument: m.instrument,
            color: m.color,
          });
        }
      }
    }

    // 3. Update sets and positions
    if (payload.sets && Array.isArray(payload.sets)) {
      for (const s of payload.sets) {
        await setRepository.update(s.id, {
          counts: s.counts ? parseInt(s.counts as any) : 16,
        });

        if (s.positions && Array.isArray(s.positions)) {
          for (const pos of s.positions) {
            await positionRepository.upsert(
              parseInt(pos.memberId as any),
              parseInt(s.id as any),
              parseFloat(pos.x as any),
              parseFloat(pos.y as any)
            );
          }
        }
      }
    }

    return { success: true };
  },
};
