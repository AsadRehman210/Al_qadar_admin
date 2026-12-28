import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { erpUrls } from "global/config";
import { erpPost, erpPut, erpPatch, erpGet, isEmptyListResponse, buildQuery } from "api/erpClient";

// Fully real — GET/POST/PUT against the live backend. An Admin can create,
// list, update and bill its own merchants but never activate/deactivate or
// re-link them to a different Admin (super_admin-only per merchant-route.ts),
// so there are no thunks here for those actions.
const initialState = {
  list: [],
  total: 0,
  listLoading: false,
  summary: { totalMerchants: 0, activeMerchants: 0 },
  summaryLoading: false,
  current: null,
  paymentHistory: [],
  paymentHistoryLoading: false,
  loading: false,
  error: null,
};

export const fetchMerchants = createAsyncThunk(
  "merchant/fetchAll",
  async (params, { rejectWithValue }) => {
    const query = buildQuery({ page: 1, limit: 10, ...params });
    const response = await erpGet(`${erpUrls.merchants}?${query}`);
    if (isEmptyListResponse(response)) return { result: [], total_records: 0 };
    if (!response?.success) return rejectWithValue(response?.message);
    return response;
  },
);

export const fetchMerchantsSummary = createAsyncThunk(
  "merchant/fetchSummary",
  async (_arg, { rejectWithValue }) => {
    const response = await erpGet(`${erpUrls.merchants}/summary`);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const fetchMerchantById = createAsyncThunk(
  "merchant/fetchById",
  async (id, { rejectWithValue }) => {
    const response = await erpGet(`${erpUrls.merchants}/${id}`);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const createMerchantErp = createAsyncThunk(
  "merchant/create",
  async (data, { rejectWithValue }) => {
    const response = await erpPost(erpUrls.merchants, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const updateMerchantErp = createAsyncThunk(
  "merchant/update",
  async ({ id, data }, { rejectWithValue }) => {
    const response = await erpPut(`${erpUrls.merchants}/${id}`, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const unlockMerchantErp = createAsyncThunk(
  "merchant/unlock",
  async ({ id, reason }, { rejectWithValue }) => {
    const response = await erpPatch(`${erpUrls.merchants}/${id}/unlock`, { reason });
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const unlockOpeningStockMerchantErp = createAsyncThunk(
  "merchant/unlockOpeningStock",
  async ({ id, reason }, { rejectWithValue }) => {
    const response = await erpPatch(`${erpUrls.merchants}/${id}/unlock-opening-stock`, { reason });
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const recordMerchantPayment = createAsyncThunk(
  "merchant/recordPayment",
  async ({ id, data }, { rejectWithValue }) => {
    const response = await erpPost(`${erpUrls.merchants}/${id}/payment`, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const fetchMerchantPaymentHistory = createAsyncThunk(
  "merchant/fetchPaymentHistory",
  async (id, { rejectWithValue }) => {
    const response = await erpGet(`${erpUrls.merchants}/${id}/payment`);
    if (isEmptyListResponse(response)) return [];
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

const upsertMerchant = (state, merchant) => {
  if (!merchant) return;
  const idx = state.list.findIndex((m) => m.id === merchant.id);
  if (idx !== -1) state.list[idx] = merchant;
  if (state.current?.id === merchant.id) state.current = merchant;
};

const merchantSlice = createSlice({
  name: "merchant",
  initialState,
  reducers: {
    clearMerchantPaymentHistory: (state) => {
      state.paymentHistory = [];
      state.paymentHistoryLoading = false;
    },
    clearCurrentMerchant: (state) => {
      state.current = null;
      state.loading = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMerchants.pending, (state) => { state.listLoading = true; })
      .addCase(fetchMerchants.fulfilled, (state, action) => {
        state.listLoading = false;
        state.list = action.payload.result || [];
        state.total = action.payload.total_records || 0;
      })
      .addCase(fetchMerchants.rejected, (state) => {
        state.listLoading = false;
        state.list = [];
        state.total = 0;
      })
      .addCase(fetchMerchantsSummary.pending, (state) => { state.summaryLoading = true; })
      .addCase(fetchMerchantsSummary.fulfilled, (state, action) => {
        state.summaryLoading = false;
        if (action.payload) state.summary = action.payload;
      })
      .addCase(fetchMerchantsSummary.rejected, (state) => { state.summaryLoading = false; })
      .addCase(fetchMerchantById.pending, (state) => { state.loading = true; })
      .addCase(fetchMerchantById.fulfilled, (state, action) => {
        state.loading = false;
        state.current = action.payload;
      })
      .addCase(fetchMerchantById.rejected, (state) => { state.loading = false; })
      .addCase(createMerchantErp.fulfilled, (state, action) => {
        if (action.payload) state.list.unshift(action.payload);
      })
      // Tracked separately from `loading` (the detail fetch) so the Payments
      // tab's table skeleton can't be mistaken for the whole page still
      // loading, and vice versa.
      .addCase(fetchMerchantPaymentHistory.pending, (state) => {
        state.paymentHistoryLoading = true;
      })
      .addCase(fetchMerchantPaymentHistory.fulfilled, (state, action) => {
        state.paymentHistoryLoading = false;
        state.paymentHistory = action.payload || [];
      })
      .addCase(fetchMerchantPaymentHistory.rejected, (state) => {
        state.paymentHistoryLoading = false;
        state.paymentHistory = [];
      })
      .addMatcher(
        (action) =>
          [updateMerchantErp.fulfilled.type, unlockMerchantErp.fulfilled.type, unlockOpeningStockMerchantErp.fulfilled.type, recordMerchantPayment.fulfilled.type].includes(action.type),
        (state, action) => {
          // recordMerchantPayment resolves with a payment record, not a
          // merchant — updateMerchantErp resolves with the merchant itself.
          if (action.type === recordMerchantPayment.fulfilled.type) return;
          upsertMerchant(state, action.payload);
        },
      );
  },
});

export const { clearMerchantPaymentHistory, clearCurrentMerchant } = merchantSlice.actions;
export const showMerchants = (state) => state.merchant.list;
export const showMerchantsTotal = (state) => state.merchant.total;
export const showMerchantsListLoading = (state) => state.merchant.listLoading;
export const showMerchantsSummary = (state) => state.merchant.summary;
export const showMerchantsSummaryLoading = (state) => state.merchant.summaryLoading;
export const showCurrentMerchant = (state) => state.merchant.current;
export const showMerchantLoading = (state) => state.merchant.loading;
export const showMerchantById = (id) => (state) =>
  (state.merchant.current?.id === id ? state.merchant.current : null) ||
  state.merchant.list.find((m) => m.id === id) ||
  null;
export const showMerchantPaymentHistory = (state) => state.merchant.paymentHistory;
export const showMerchantPaymentHistoryLoading = (state) => state.merchant.paymentHistoryLoading;
export default merchantSlice.reducer;
