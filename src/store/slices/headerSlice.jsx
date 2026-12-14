import { createSlice } from "@reduxjs/toolkit";

// Header UI state. (The old ride-hailing notification thunks that lived here
// called the retired legacy API and logged the user out; the real in-app
// notifications come from the ERP /notification API in the header bell.)
const initialState = {
  sidebar: false,
};

const headerSlice = createSlice({
  name: "header",
  initialState,
  reducers: {
    toggleSidebar: (state, action) => {
      state.sidebar = action.payload;
    },
  },
});

export const { toggleSidebar } = headerSlice.actions;

export const showSidebar = (state) => state.header.sidebar;

export default headerSlice.reducer;
