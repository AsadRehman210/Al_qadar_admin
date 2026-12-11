import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { erpUrls } from "global/config";
import { erpGet, erpPost, erpPut, isEmptyListResponse, buildQuery } from "api/erpClient";

const initialState = {
  list: [],
  total: 0,
  loading: false,
  summary: { total: 0, finalized: 0, awaitingReview: 0, inReview: 0, avgRating: null },
  summaryLoading: false,
  current: null,
  currentLoading: false,
};

export const fetchAppraisals = createAsyncThunk(
  "performance/fetchAll",
  async (params, { rejectWithValue }) => {
    const query = buildQuery({ page: 1, limit: 20, ...params });
    const response = await erpGet(`${erpUrls.performance}?${query}`);
    if (isEmptyListResponse(response)) return { result: [], total_records: 0 };
    if (!response?.success) return rejectWithValue(response?.message);
    return response;
  },
);

export const fetchAppraisalsSummary = createAsyncThunk(
  "performance/fetchSummary",
  async (_arg, { rejectWithValue }) => {
    const response = await erpGet(`${erpUrls.performance}/summary`);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const fetchAppraisalById = createAsyncThunk(
  "performance/fetchById",
  async (id, { rejectWithValue }) => {
    const response = await erpGet(`${erpUrls.performance}/${id}`);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const createAppraisal = createAsyncThunk(
  "performance/create",
  async (data, { rejectWithValue }) => {
    const response = await erpPost(erpUrls.performance, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const updateAppraisal = createAsyncThunk(
  "performance/update",
  async ({ id, data }, { rejectWithValue }) => {
    const response = await erpPut(`${erpUrls.performance}/${id}`, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const submitAppraisal = createAsyncThunk(
  "performance/submit",
  async (id, { rejectWithValue }) => {
    const response = await erpPost(`${erpUrls.performance}/${id}/submit`, {});
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const startAppraisalReview = createAsyncThunk(
  "performance/startReview",
  async (id, { rejectWithValue }) => {
    const response = await erpPost(`${erpUrls.performance}/${id}/start-review`, {});
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const finalizeAppraisal = createAsyncThunk(
  "performance/finalize",
  // overallRating is computed on the server from the KPI scores.
  async ({ id, hrComment, incrementPercent, incrementEffectiveFrom }, { rejectWithValue }) => {
    const response = await erpPost(`${erpUrls.performance}/${id}/finalize`, { hrComment, incrementPercent, incrementEffectiveFrom });
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

const upsert = (state, row) => {
  if (!row) return;
  const idx = state.list.findIndex((a) => a.id === row.id);
  if (idx !== -1) state.list[idx] = row;
  else state.list.unshift(row);
  if (state.current?.id === row.id) state.current = row;
};

const performanceSlice = createSlice({
  name: "performance",
  initialState,
  reducers: {
    clearCurrentAppraisal: (state) => {
      state.current = null;
      state.currentLoading = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAppraisals.pending, (state) => { state.loading = true; })
      .addCase(fetchAppraisals.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload.result || [];
        state.total = action.payload.total_records || 0;
      })
      .addCase(fetchAppraisals.rejected, (state) => {
        state.loading = false;
        state.list = [];
        state.total = 0;
      })
      .addCase(fetchAppraisalsSummary.pending, (state) => { state.summaryLoading = true; })
      .addCase(fetchAppraisalsSummary.fulfilled, (state, action) => {
        state.summaryLoading = false;
        if (action.payload) state.summary = action.payload;
      })
      .addCase(fetchAppraisalsSummary.rejected, (state) => { state.summaryLoading = false; })
      .addCase(fetchAppraisalById.pending, (state) => {
        state.currentLoading = true;
        state.current = null;
      })
      .addCase(fetchAppraisalById.fulfilled, (state, action) => {
        state.currentLoading = false;
        state.current = action.payload;
      })
      .addCase(fetchAppraisalById.rejected, (state) => {
        state.currentLoading = false;
        state.current = null;
      })
      .addCase(createAppraisal.fulfilled, (state, action) => upsert(state, action.payload))
      .addCase(updateAppraisal.fulfilled, (state, action) => upsert(state, action.payload))
      .addCase(submitAppraisal.fulfilled, (state, action) => upsert(state, action.payload))
      .addCase(startAppraisalReview.fulfilled, (state, action) => upsert(state, action.payload))
      .addCase(finalizeAppraisal.fulfilled, (state, action) => upsert(state, action.payload));
  },
});

export const { clearCurrentAppraisal } = performanceSlice.actions;
export const showAppraisals = (state) => state.performance.list;
export const showAppraisalsTotal = (state) => state.performance.total;
export const showAppraisalsLoading = (state) => state.performance.loading;
export const showAppraisalsSummary = (state) => state.performance.summary;
export const showAppraisalsSummaryLoading = (state) => state.performance.summaryLoading;
export const showCurrentAppraisal = (state) => state.performance.current;
export const showCurrentAppraisalLoading = (state) => state.performance.currentLoading;
export default performanceSlice.reducer;
