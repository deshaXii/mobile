import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { Role, Permission } from '../lib/permissions';
import { computeEffectivePermissions } from '../lib/permissions';

export interface AuthUser {
  _id: string;
  name: string;
  username: string;
  role: Role;
  departmentId: string | null;
  extraPermissions: Permission[];
  revokedPermissions: Permission[];
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  effectivePermissions: Permission[] | ['*'] | null;
}

const initialState: AuthState = (() => {
  const raw = localStorage.getItem('auth_v2');
  if (!raw) return { token: null, user: null, effectivePermissions: null };
  try {
    const parsed = JSON.parse(raw) as { token: string; user: AuthUser };
    const effective = computeEffectivePermissions(
      parsed.user.role,
      parsed.user.extraPermissions || [],
      parsed.user.revokedPermissions || []
    );
    return { token: parsed.token, user: parsed.user, effectivePermissions: effective };
  } catch {
    return { token: null, user: null, effectivePermissions: null };
  }
})();

const slice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuth(state, action: PayloadAction<{ token: string; user: AuthUser }>) {
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.effectivePermissions = computeEffectivePermissions(
        action.payload.user.role,
        action.payload.user.extraPermissions || [],
        action.payload.user.revokedPermissions || []
      );
      localStorage.setItem('auth_v2', JSON.stringify({ token: state.token, user: state.user }));
    },
    clearAuth(state) {
      state.token = null;
      state.user = null;
      state.effectivePermissions = null;
      localStorage.removeItem('auth_v2');
    }
  }
});

export const { setAuth, clearAuth } = slice.actions;
export default slice.reducer;
