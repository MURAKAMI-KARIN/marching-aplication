export interface Position {
  id?: number;
  memberId: number;
  setId: number;
  x: number; // 0.0 to 1.0 representing percentage on the field
  y: number; // 0.0 to 1.0 representing percentage on the field
}

export interface Set {
  id: number;
  formationId: number;
  number: number;
  counts: number;
  positions: Position[];
  createdAt?: string;
}

export interface Member {
  id: number;
  name: string;
  instrument: string;
  color: string;
  createdAt?: string;
}

export interface Formation {
  id: number;
  title: string;
  music: string;
  bpm: number;
  sets: Set[];
  createdAt?: string;
}

export interface DraggingMember {
  memberId: number;
  setId: number;
}
