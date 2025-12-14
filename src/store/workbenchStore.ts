import { create } from 'zustand';

export type RightTab = 'inspector' | 'pool';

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
}));