import { create } from "zustand";

interface FootState {
  /** AppLayout'dagi joy (pastki menyu ustida) */
  slot: HTMLElement | null;
  /** Ochiq `Foot` lar soni: bittasi bo'lsa ham pastki menyu yashirinadi */
  count: number;
  setSlot: (slot: HTMLElement | null) => void;
  /** Qaytgan funksiya sanoqni kamaytiradi */
  add: () => () => void;
}

export const useFoot = create<FootState>((set) => ({
  slot: null,
  count: 0,
  setSlot: (slot) => set({ slot }),
  add: () => {
    set((s) => ({ count: s.count + 1 }));
    return () => set((s) => ({ count: s.count - 1 }));
  },
}));
