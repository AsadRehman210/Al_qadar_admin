import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { erpUrls } from "global/config";
import { erpGet, erpPost, erpPut, erpPatch, erpDelete, isEmptyListResponse , buildQuery } from "api/erpClient";

const initialState = {
  jobs: [],
  jobsTotal: 0,
  jobsLoading: false,
  jobsSummary: { totalJobs: 0, openJobs: 0, inProcessCandidates: 0, hiredCandidates: 0 },
  currentJob: null,
  currentJobLoading: false,

  candidates: [],
  candidatesLoading: false,
  candidatesByJob: {},
  candidatesByJobTotal: {},
  candidatesByJobPipeline: {},
  candidatesByJobLoading: false,
};

// ── Jobs ───────────────────────────────────────

export const fetchJobs = createAsyncThunk(
  "recruitment/fetchJobs",
  async (params, { rejectWithValue }) => {
    const query = buildQuery({ page: 1, limit: 1000, ...params });
    const response = await erpGet(`${erpUrls.jobs}?${query}`);
    if (isEmptyListResponse(response)) return { result: [], total_records: 0 };
    if (!response?.success) return rejectWithValue(response?.message);
    return response;
  },
);

export const fetchJobsSummary = createAsyncThunk(
  "recruitment/fetchJobsSummary",
  async (_arg, { rejectWithValue }) => {
    const response = await erpGet(`${erpUrls.jobs}/summary`);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const fetchJobById = createAsyncThunk(
  "recruitment/fetchJobById",
  async (id, { rejectWithValue }) => {
    const response = await erpGet(`${erpUrls.jobs}/${id}`);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const createJob = createAsyncThunk(
  "recruitment/createJob",
  async (data, { rejectWithValue }) => {
    const response = await erpPost(erpUrls.jobs, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const updateJob = createAsyncThunk(
  "recruitment/updateJob",
  async ({ id, data }, { rejectWithValue }) => {
    const response = await erpPut(`${erpUrls.jobs}/${id}`, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const deleteJob = createAsyncThunk(
  "recruitment/deleteJob",
  async (id, { rejectWithValue }) => {
    const response = await erpDelete(`${erpUrls.jobs}/${id}`);
    if (!response?.success) return rejectWithValue(response?.message);
    return { id, message: response.message };
  },
);

// ── Candidates ─────────────────────────────────

export const fetchCandidates = createAsyncThunk(
  "recruitment/fetchCandidates",
  async (params, { rejectWithValue }) => {
    const query = buildQuery({ page: 1, limit: 1000, ...params });
    const response = await erpGet(`${erpUrls.candidates}?${query}`);
    if (isEmptyListResponse(response)) return { result: [] };
    if (!response?.success) return rejectWithValue(response?.message);
    return response;
  },
);

export const fetchCandidatesByJob = createAsyncThunk(
  "recruitment/fetchCandidatesByJob",
  async ({ jobId, page = 1, limit = 20, forPipeline = false } = {}, { rejectWithValue }) => {
    const query = buildQuery({ page, limit });
    const response = await erpGet(`${erpUrls.candidates}/job/${jobId}?${query}`);
    if (isEmptyListResponse(response)) {
      return { jobId, result: [], total_records: 0, forPipeline };
    }
    if (!response?.success) return rejectWithValue(response?.message);
    return {
      jobId,
      result: response.result || [],
      total_records: response.total_records || 0,
      forPipeline,
    };
  },
);

export const applyCandidate = createAsyncThunk(
  "recruitment/applyCandidate",
  async (data, { rejectWithValue }) => {
    const response = await erpPost(erpUrls.candidates, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const updateCandidateStage = createAsyncThunk(
  "recruitment/updateCandidateStage",
  async ({ id, stage }, { rejectWithValue }) => {
    const response = await erpPatch(`${erpUrls.candidates}/${id}/stage`, { stage });
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const hireCandidate = createAsyncThunk(
  "recruitment/hireCandidate",
  async ({ id, data }, { rejectWithValue }) => {
    const response = await erpPatch(`${erpUrls.candidates}/${id}/hire`, data);
    if (!response?.success) return rejectWithValue(response?.message);
    return response.result;
  },
);

export const deleteCandidate = createAsyncThunk(
  "recruitment/deleteCandidate",
  async (id, { rejectWithValue }) => {
    const response = await erpDelete(`${erpUrls.candidates}/${id}`);
    if (!response?.success) return rejectWithValue(response?.message);
    return { id, message: response.message };
  },
);

const upsertJob = (state, job) => {
  if (!job) return;
  const idx = state.jobs.findIndex((j) => j.id === job.id);
  if (idx !== -1) state.jobs[idx] = job;
  else state.jobs.unshift(job);
  if (state.currentJob?.id === job.id) state.currentJob = job;
};

const upsertCandidate = (state, candidate) => {
  if (!candidate) return;
  const idx = state.candidates.findIndex((c) => c.id === candidate.id);
  if (idx !== -1) state.candidates[idx] = candidate;
  Object.keys(state.candidatesByJob).forEach((jobId) => {
    const list = state.candidatesByJob[jobId];
    const i = list.findIndex((c) => c.id === candidate.id);
    if (i !== -1) list[i] = candidate;
  });
  Object.keys(state.candidatesByJobPipeline).forEach((jobId) => {
    const list = state.candidatesByJobPipeline[jobId];
    const i = list.findIndex((c) => c.id === candidate.id);
    if (i !== -1) list[i] = candidate;
  });
};

const recruitmentSlice = createSlice({
  name: "recruitment",
  initialState,
  reducers: {
    clearCurrentJob: (state) => { state.currentJob = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchJobs.pending, (state) => { state.jobsLoading = true; })
      .addCase(fetchJobs.fulfilled, (state, action) => {
        state.jobsLoading = false;
        state.jobs = action.payload.result || [];
        state.jobsTotal = action.payload.total_records || 0;
      })
      .addCase(fetchJobs.rejected, (state) => {
        state.jobsLoading = false;
        state.jobs = [];
        state.jobsTotal = 0;
      })
      .addCase(fetchJobsSummary.fulfilled, (state, action) => {
        if (action.payload) state.jobsSummary = action.payload;
      })
      .addCase(fetchJobById.pending, (state) => { state.currentJobLoading = true; })
      .addCase(fetchJobById.fulfilled, (state, action) => { state.currentJobLoading = false; state.currentJob = action.payload; })
      .addCase(fetchJobById.rejected, (state) => { state.currentJobLoading = false; })
      .addCase(createJob.fulfilled, (state, action) => upsertJob(state, action.payload))
      .addCase(updateJob.fulfilled, (state, action) => upsertJob(state, action.payload))
      .addCase(deleteJob.fulfilled, (state, action) => {
        const id = action.payload?.id;
        if (!id) return;
        state.jobs = state.jobs.filter((j) => j.id !== id);
        state.jobsTotal = Math.max(0, (state.jobsTotal || 0) - 1);
        if (state.currentJob?.id === id) state.currentJob = null;
        delete state.candidatesByJob[id];
        delete state.candidatesByJobTotal[id];
        delete state.candidatesByJobPipeline[id];
      })
      .addCase(fetchCandidates.pending, (state) => { state.candidatesLoading = true; })
      .addCase(fetchCandidates.fulfilled, (state, action) => {
        state.candidatesLoading = false;
        state.candidates = action.payload.result || [];
      })
      .addCase(fetchCandidates.rejected, (state) => {
        state.candidatesLoading = false;
        state.candidates = [];
      })
      .addCase(fetchCandidatesByJob.pending, (state) => { state.candidatesByJobLoading = true; })
      .addCase(fetchCandidatesByJob.fulfilled, (state, action) => {
        state.candidatesByJobLoading = false;
        const { jobId, result = [], total_records = 0, forPipeline } = action.payload || {};
        if (!jobId) return;
        if (forPipeline) {
          state.candidatesByJobPipeline[jobId] = result;
        } else {
          state.candidatesByJob[jobId] = result;
          state.candidatesByJobTotal[jobId] = total_records;
        }
      })
      .addCase(fetchCandidatesByJob.rejected, (state) => { state.candidatesByJobLoading = false; })
      .addCase(applyCandidate.fulfilled, (state, action) => {
        if (!action.payload) return;
        state.candidates.unshift(action.payload);
        const jobId = action.payload.jobId;
        if (state.candidatesByJob[jobId]) state.candidatesByJob[jobId].unshift(action.payload);
        if (state.candidatesByJobPipeline[jobId]) state.candidatesByJobPipeline[jobId].unshift(action.payload);
        if (jobId) {
          state.candidatesByJobTotal[jobId] = (state.candidatesByJobTotal[jobId] || 0) + 1;
        }
      })
      .addCase(updateCandidateStage.fulfilled, (state, action) => upsertCandidate(state, action.payload))
      .addCase(hireCandidate.fulfilled, (state, action) => upsertCandidate(state, action.payload?.candidate))
      .addCase(deleteCandidate.fulfilled, (state, action) => {
        const id = action.payload?.id;
        if (!id) return;
        state.candidates = state.candidates.filter((c) => c.id !== id);
        Object.keys(state.candidatesByJob).forEach((jobId) => {
          const before = state.candidatesByJob[jobId]?.length || 0;
          state.candidatesByJob[jobId] = (state.candidatesByJob[jobId] || []).filter((c) => c.id !== id);
          if ((state.candidatesByJob[jobId]?.length || 0) < before) {
            state.candidatesByJobTotal[jobId] = Math.max(0, (state.candidatesByJobTotal[jobId] || 0) - 1);
          }
        });
        Object.keys(state.candidatesByJobPipeline).forEach((jobId) => {
          state.candidatesByJobPipeline[jobId] = (state.candidatesByJobPipeline[jobId] || []).filter((c) => c.id !== id);
        });
      });
  },
});

export const { clearCurrentJob } = recruitmentSlice.actions;

export const showJobs = (state) => state.recruitment.jobs;
export const showJobsTotal = (state) => state.recruitment.jobsTotal;
export const showJobsLoading = (state) => state.recruitment.jobsLoading;
export const showJobsSummary = (state) => state.recruitment.jobsSummary;
export const showCurrentJob = (state) => state.recruitment.currentJob;
export const showCurrentJobLoading = (state) => state.recruitment.currentJobLoading;

export const showCandidates = (state) => state.recruitment.candidates;
export const showCandidatesByJob = (jobId) => (state) => state.recruitment.candidatesByJob[jobId] || [];
export const showCandidatesByJobTotal = (jobId) => (state) => state.recruitment.candidatesByJobTotal[jobId] || 0;
export const showCandidatesByJobPipeline = (jobId) => (state) => state.recruitment.candidatesByJobPipeline[jobId] || [];
export const showCandidatesByJobLoading = (state) => state.recruitment.candidatesByJobLoading;

export default recruitmentSlice.reducer;
