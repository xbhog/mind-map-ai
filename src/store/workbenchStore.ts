import { create } from 'zustand';

export type RightTab = 'inspector' | 'pool';
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

type WorkbenchState = {
  rightTab: RightTab;
  setRightTab: (tab: RightTab) => void;

  isRightPanelCollapsed: boolean;
  toggleRightPanel: () => void;
  setRightPanelCollapsed: (collapsed: boolean) => void;

  activeRootId: string | null;
  setActiveRootId: (rootId: string | null) => void;

  selectedNodeId: string | null;
  setSelectedNodeId: (nodeId: string | null) => void;

  isNodeEditing: boolean;
  setIsNodeEditing: (isEditing: boolean) => void;

  saveStatus: SaveStatus;
  setSaveStatus: (status: SaveStatus) => void;
  lastSaveTime: number | null;
  setLastSaveTime: (time: number) => void;
  saveError: string | null;
  setSaveError: (error: string | null) => void;
};

export const useWorkbenchStore = create<WorkbenchState>((set) => ({
  rightTab: 'inspector',
  setRightTab: (tab) => set({ rightTab: tab }),

  isRightPanelCollapsed: false,
  toggleRightPanel: () => set((s) => ({ isRightPanelCollapsed: !s.isRightPanelCollapsed })),
  setRightPanelCollapsed: (collapsed) => set({ isRightPanelCollapsed: collapsed }),

  activeRootId: null,
  setActiveRootId: (activeRootId) => set({ activeRootId }),

  selectedNodeId: null,
  setSelectedNodeId: (selectedNodeId) => set({ selectedNodeId }),

  isNodeEditing: false,
  setIsNodeEditing: (isNodeEditing) => set({ isNodeEditing }),

  saveStatus: 'idle',
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  lastSaveTime: null,
  setLastSaveTime: (lastSaveTime) => set({ lastSaveTime }),
  saveError: null,
  setSaveError: (saveError) => set({ saveError }),
}));