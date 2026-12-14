import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { SerializedError } from "@reduxjs/toolkit";
import { adminApi } from "./admin.Api";

export interface AdminUser {
  id: string;
  name: string;
}

export interface AdminState {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: SerializedError | null;
}

// Auth lives in an httpOnly cookie; this slice only mirrors who is logged in.
// On a reload, adminMain restores it with GET /admin/fetchAdmin.
const initialState: AdminState = {
  admin: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
};

/** Server admin documents carry `_id`; the client uses `id`. */
const toAdminUser = (raw: any): AdminUser | null => {
  if (!raw) return null;
  const id = raw.id ?? raw._id;
  return id ? { id: String(id), name: raw.name ?? "" } : null;
};

const adminSlice = createSlice({
  name: "admin",
  initialState,
  reducers: {
    setAdmin: (state, action: PayloadAction<AdminUser>) => {
      state.admin = action.payload;
      state.isAuthenticated = true;
      state.error = null;
    },
    clearAdmin: (state) => {
      state.admin = null;
      state.isAuthenticated = false;
      state.error = null;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addMatcher(adminApi.endpoints.adminLogin.matchPending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addMatcher(
        adminApi.endpoints.adminLogin.matchFulfilled,
        (state, action: any) => {
          state.isLoading = false;
          if (action.payload?.success) {
            state.admin = toAdminUser(action.payload.data?.admin) ?? state.admin;
            state.isAuthenticated = true;
            state.error = null;
          }
        },
      )
      .addMatcher(
        adminApi.endpoints.adminLogin.matchRejected,
        (state, action: any) => {
          state.isLoading = false;
          state.error = action.error;
          state.isAuthenticated = false;
          state.admin = null;
        },
      );

    builder
      .addMatcher(adminApi.endpoints.fetchAdmin.matchPending, (state) => {
        state.error = null;
        state.isLoading = true;
      })
      .addMatcher(
        adminApi.endpoints.fetchAdmin.matchFulfilled,
        (state, action: any) => {
          state.isLoading = false;
          state.admin = toAdminUser(action.payload) ?? state.admin;
          state.isAuthenticated = true;
          state.error = null;
        },
      )
      .addMatcher(
        adminApi.endpoints.fetchAdmin.matchRejected,
        (state, { error }) => {
          state.error = error;
          state.isLoading = false;
          state.isAuthenticated = false;
          state.admin = null;
        },
      );
  },
});

export const { setAdmin, clearAdmin, clearError } = adminSlice.actions;

// Selectors
export const selectAdmin = (state: { admin: AdminState }) => state.admin.admin;
export const selectIsAuthenticated = (state: { admin: AdminState }) =>
  state.admin.isAuthenticated;
export const selectAdminLoading = (state: { admin: AdminState }) =>
  state.admin.isLoading;
export const selectAdminError = (state: { admin: AdminState }) =>
  state.admin.error;

export default adminSlice.reducer;
