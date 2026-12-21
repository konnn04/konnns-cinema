import { create } from 'zustand';

interface SettingsModalState {
  open: boolean;
  openSettings: () => void;
  closeSettings: () => void;
}

// Not persisted on purpose: the modal should never reopen itself on reload.
export const useSettingsModalStore = create<SettingsModalState>((set) => ({
  open: false,
  openSettings: () => set({ open: true }),
  closeSettings: () => set({ open: false }),
}));
