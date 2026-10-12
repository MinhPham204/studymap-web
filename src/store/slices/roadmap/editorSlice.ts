import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface EditorState {
  pointers: {
    id: string;
    name: string;
  }[];
  roadmapId?: string | null;
  selectedComponent: {
    id: string | null;
    type: "NODE" | "EDGE" | null;
  };
}

const initialState: EditorState = {
  pointers: [],
  roadmapId: null,
  selectedComponent: {
    id: null,
    type: null,
  },
};

const editorSlice = createSlice({
  name: "editor",
  initialState,
  reducers: {
    setPointer(state, action) {
      state.pointers = action.payload;
    },
    addPointer(state, action) {
      state.pointers = [...state.pointers, action.payload];
    },
    removePointerById(state, action: PayloadAction<string>) {
      const idToRemove = action.payload;
      state.pointers = state.pointers.filter((p) => p.id !== idToRemove);

      const pointer = document.querySelector(
        `svg[data-socket-id="${idToRemove}"]`
      );
      if (pointer) {
        pointer.remove();
      }
    },
    setSelectedComponent(state, action) {
      state.selectedComponent.id = action.payload?.id;
      state.selectedComponent.type = action.payload?.type;
    },
    setRoadmapId(state, action) {
      state.roadmapId = action.payload;
    },
  },
});

export const {
  addPointer,
  removePointerById,
  setPointer,
  setSelectedComponent,
  setRoadmapId,
} = editorSlice.actions;
export default editorSlice.reducer;
