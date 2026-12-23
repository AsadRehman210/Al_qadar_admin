import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { SESSION_ERROR } from "global/config";
import i18n from "i18next";

const initialState = {
  userData: {},
  token: "",
  // True once this page load has the profile / permissions from the API
  // (login or /auth/me). Never stored — a reload starts false.
  sessionReady: false,
  editRoleData: null,
  companyId: "",
  customerId: "",
  staffId: "",
  userRoles: [],
};

export const clearLoginData = createAsyncThunk(
  "unique/clearLoginData",
  async ({ navigate, isExpire }, { dispatch }) => {
    if (isExpire && ["ar", "ur"].includes(localStorage.getItem("lng"))) {
      localStorage.setItem("lng", "en");
      i18n.changeLanguage("en");
      document.body.dir = "ltr";
    }
    dispatch(clearToken());
    const url = window.location.pathname;
    navigate("/");
    if (isExpire && url !== "/") {
      alert(SESSION_ERROR);
    }
  }
);

const uniqueSlice = createSlice({
  name: "unique",
  initialState,
  reducers: {
    clearToken: (state) => {
      state.token = "";
      state.sessionReady = false;
    },
    clearUserData: (state) => {
      state.userData = {};
      state.userRoles = [];
      state.sessionReady = false;
    },
    addUserData: (state, action) => {
      state.userData = action.payload;
      state.sessionReady = true;
    },
    // /auth/me finished without a profile (offline, token already rejected):
    // stop waiting; the request layer handles a dead session.
    markSessionChecked: (state) => {
      state.sessionReady = true;
    },
    addToken: (state, action) => {
      state.token = action.payload;
    },
    addEditableRoleData: (state, action) => {
      state.editRoleData = action.payload;
    },
    addCompanyId: (state, action) => {
      state.companyId = action.payload;
    },
    addCustomerId: (state, action) => {
      state.customerId = action.payload;
    },
    addStaffId: (state, action) => {
      state.staffId = action.payload;
    },
    addUserRoles: (state, action) => {
      state.userRoles = action.payload;
    },
  },
});

export const {
  clearToken,
  clearUserData,
  addUserData,
  addToken,
  markSessionChecked,
  addEditableRoleData,
  addCompanyId,
  addCustomerId,
  addStaffId,
  addUserRoles,
} = uniqueSlice.actions;

export const showUserData = (state) => state.unique.userData;
export const showToken = (state) => state.unique.token;
export const showSessionReady = (state) => state.unique.sessionReady;
export const showEditableRoleData = (state) => state.unique.editRoleData;
export const showCompanyId = (state) => state.unique.companyId;
export const showCustomerId = (state) => state.unique.customerId;
export const showStaffId = (state) => state.unique.staffId;
export const showUserRoles = (state) => state.unique.userRoles;

export default uniqueSlice.reducer;
