"use client";

import { createSlice } from "@reduxjs/toolkit";
import { REHYDRATE } from "redux-persist";
import { emailVerification, getFreshProfile, GoogleAuth, LoginUser, logOutUser, registerUser } from "@/store/asyncThunk/authThunk";
import { getCasesDetails } from "@/store/asyncThunk/casesThunk";
import { endUserTypeOnCase } from "@/lib/caseSections";
import type { authState } from "@/types/store/auth-slice";

const initialState: authState = {
  isLoading: false,
  isAuthenticated: false,
  caseId: null,
  user: {},
  message: null,
  submitError: null,
};

const AuthSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUserProfileData(state, { payload }) {
      state.user = payload;
    },

    clearError(state) {
      state.submitError = null;
    },
    clearMessage(state) {
      state.message = null;
    },
    resetLoading(state) {
      state.isLoading = false;
    },
  },

  extraReducers: (builder) => {
    // Who is Partner 1 is settled by whoever pays first, which can be the
    // other person while this tab is open. Every time the case is loaded the
    // label is brought in line with it, so "my" and "my partner's" answers
    // never point at the wrong section until the next full page load.
    builder.addCase(getCasesDetails.fulfilled, (state, { payload }) => {
      const side = endUserTypeOnCase(payload, state.user?._id);
      if (side && state.user?.endUserType !== side) {
        state.user = { ...state.user, endUserType: side };
      }
    });

    builder
      .addCase(REHYDRATE, (state) => {
        state.isLoading = false;
      })
    // Check Login
    builder
      .addCase(LoginUser.pending, (state) => {
        state.isLoading = true;
        state.submitError = null;
        state.message = null;
      })
      .addCase(LoginUser.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.caseId = payload.caseId;
        state.user = {
          ...payload.user,
          caseNumber: payload.user?.caseNumber || payload.caseNumber || state.user?.caseNumber,
        };
        state.message = payload.message;
        state.submitError = null;
      })
      .addCase(LoginUser.rejected, (state, { payload }) => {
        state.isLoading = false;
        state.isAuthenticated = false;
        state.message = null;
        state.user = {};
        state.submitError = payload as string;
      });

    // Continue with Google: same session as a password sign-in.
    builder
      .addCase(GoogleAuth.pending, (state) => {
        state.isLoading = true;
        state.submitError = null;
        state.message = null;
      })
      .addCase(GoogleAuth.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.caseId = payload.caseId;
        state.user = {
          ...payload.user,
          caseNumber: payload.user?.caseNumber || payload.caseNumber || state.user?.caseNumber,
        };
        state.message = payload.message;
        state.submitError = null;
      })
      .addCase(GoogleAuth.rejected, (state, { payload }) => {
        state.isLoading = false;
        state.submitError = payload as string;
      });

    // Check SignUp
    builder
      .addCase(registerUser.pending, (state) => {
        state.isLoading = true;
        state.submitError = null;
        state.message = null;
      })
      .addCase(registerUser.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.user.email = payload.email;
        state.message = payload.message;
        state.submitError = null;
      })
      .addCase(registerUser.rejected, (state, { payload }) => {
        state.isLoading = false;
        state.user = {};
        state.message = null;
        state.submitError = payload as string;
      });

    // Check Email Verification
    builder
      .addCase(emailVerification.pending, (state) => {
        state.isLoading = true;
        state.submitError = null;
        state.message = null;
      })
      .addCase(emailVerification.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.caseId = payload.caseId;
        state.user = {
          ...payload.user,
          caseNumber: payload.user?.caseNumber || payload.caseNumber || state.user?.caseNumber,
        };
        state.message = payload.message;
        state.submitError = null;
      })
      .addCase(emailVerification.rejected, (state, { payload }) => {
        state.isLoading = false;
        state.isAuthenticated = false;
        state.message = null;
        state.submitError = payload as string;
      });

    // Logout User
    builder
      .addCase(logOutUser.pending, (state) => {
        state.isLoading = true;
        state.submitError = null;
        state.message = null;
      })
      .addCase(logOutUser.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.isAuthenticated = false;
        state.caseId = null;
        state.user = {};
        state.message = null;
        state.submitError = null;
      })
      .addCase(logOutUser.rejected, (state, { payload }) => {
        state.isLoading = false;
        state.message = null;
        state.user = {};
        state.submitError = payload as string;
      });

    // fetch profile data
    builder
      .addCase(getFreshProfile.pending, (state) => {
        state.isLoading = true;
        state.submitError = null;
        state.message = null;
      })
      .addCase(getFreshProfile.fulfilled, (state, { payload }) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.caseId = payload.user?.inviteCaseId || payload.caseId || state.caseId;
        state.user = {
          ...payload.user,
          caseNumber: payload.user?.caseNumber || payload.caseNumber || state.user?.caseNumber,
        };
        state.message = null;
        state.submitError = null;
      })
      .addCase(getFreshProfile.rejected, (state, { payload }) => {
        state.isLoading = false;
        state.isAuthenticated = false;
        state.message = null;
        state.user = {};
        state.submitError = payload as string;
      });
  },
});

export const { clearError, clearMessage, resetLoading, setUserProfileData } = AuthSlice.actions;
export default AuthSlice.reducer;
