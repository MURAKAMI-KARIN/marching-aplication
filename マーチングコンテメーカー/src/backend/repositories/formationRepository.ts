import { prisma } from "../db/prisma";

export const formationRepository = {
  async findAll() {
    return prisma.formation.findMany({
      orderBy: { createdAt: "desc" },
    });
  },

  async findById(id: number) {
    return prisma.formation.findUnique({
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
  },

  async create(title: string, music: string = "", bpm: number = 120) {
    return prisma.formation.create({
      data: {
        title,
        music,
        bpm,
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
  },

  async delete(id: number) {
    return prisma.formation.delete({
      where: { id },
    });
  },

  async update(id: number, data: { title?: string; music?: string; bpm?: number }) {
    return prisma.formation.update({
      where: { id },
      data,
    });
  },
};
