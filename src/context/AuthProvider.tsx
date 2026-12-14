import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AuthResponse, AuthUser, ChangePasswordInput, LoginInput, RegisterInput, UpdateProfileInput } from "../types/user";
import { ApiError } from "../services/api";
import * as authService from "../services/authService";
import { AUTH_TOKEN_KEY, clearAuthToken, getAuthToken, setAuthToken } from "../services/authStorage";
import * as userService from "../services/userService";
import * as publisherApplicationService from "../services/publisherApplicationService";
import { favoriteService } from "../services/favoriteService";
import type { PublicPublisherApplicationInput } from "../types/publisher-application";
import { canManageFavorites } from "../lib/favorites";
import { AuthContext, type AuthDialog } from "./auth-context";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [favoriteOverrides, setFavoriteOverrides] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [favoriteRevision, setFavoriteRevision] = useState(0);
  const [pendingFavoriteIds, setPendingFavoriteIds] = useState<ReadonlySet<string>>(new Set());
  const pendingFavorites = useRef(new Set<string>());
  const [authDialog, setAuthDialog] = useState<AuthDialog>(null);

  const refreshUser = useCallback(async () => {
    if (!getAuthToken()) {
      setUser(null);
      return null;
    }
    try {
      const response = await authService.getMe();
      setUser(response.user);
      return response.user;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        clearAuthToken();
      }
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      await refreshUser();
      if (active) setIsLoading(false);
    };
    void restoreSession();
    return () => { active = false; };
  }, [refreshUser]);

  useEffect(() => {
    const synchronizeSession = (event: StorageEvent) => {
      if (event.key !== AUTH_TOKEN_KEY || event.newValue === event.oldValue) return;
      setFavoriteOverrides(new Map());
      setPendingFavoriteIds(new Set());
      if (!event.newValue) {
        setUser(null);
        return;
      }
      setUser(null);
      void refreshUser();
    };
    window.addEventListener("storage", synchronizeSession);
    return () => window.removeEventListener("storage", synchronizeSession);
  }, [refreshUser]);

  const establishSession = useCallback((response: Pick<AuthResponse, "user" | "token">) => {
    setAuthToken(response.token);
    setFavoriteOverrides(new Map());
    setPendingFavoriteIds(new Set());
    setUser(response.user);
    return response.user;
  }, []);

  const login = useCallback(async (data: LoginInput) => {
    const response = await authService.login(data);
    return establishSession(response);
  }, [establishSession]);

  const register = useCallback(async (data: RegisterInput) => {
    return authService.register(data);
  }, []);

  const registerPublicPublisherApplication = useCallback(async (data: PublicPublisherApplicationInput) => {
    const response = await publisherApplicationService.createPublicPublisherApplication(data);
    return { application: response.application, message: response.message };
  }, []);

  const verifyEmail = useCallback((token: string) => authService.verifyEmail(token), []);
  const changePassword = useCallback((data: ChangePasswordInput) => authService.changePassword(data), []);

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
    setFavoriteOverrides(new Map());
    setPendingFavoriteIds(new Set());
    setAuthDialog(null);
  }, []);

  const updateProfile = useCallback(async (data: UpdateProfileInput) => {
    const response = await userService.updateMe(data);
    setUser(response.user);
    return response.user;
  }, []);

  const resignPublishing = useCallback(async () => {
    const token = getAuthToken();
    const response = await userService.resignMyPublishing();
    if (getAuthToken() === token) {
      setUser((current) => current?.id === response.user.id ? response.user : current);
    }
    return response;
  }, []);

  const toggleFavorite = useCallback(async (propertyId: string, wasFavorite: boolean) => {
    const token = getAuthToken();
    if (!user || !token || !canManageFavorites(user)) return;
    const key = `${token}:${propertyId}`;
    if (pendingFavorites.current.has(key)) return;
    pendingFavorites.current.add(key);
    setPendingFavoriteIds((ids) => new Set(ids).add(propertyId));

    const previousOverride = favoriteOverrides.get(propertyId);
    setFavoriteOverrides((values) => new Map(values).set(propertyId, !wasFavorite));
    try {
      if (wasFavorite) await favoriteService.remove(propertyId);
      else await favoriteService.add(propertyId);
      if (getAuthToken() === token) setFavoriteRevision((value) => value + 1);
    } catch (error) {
      if (getAuthToken() === token) {
        setFavoriteOverrides((values) => {
          const next = new Map(values);
          if (previousOverride === undefined) next.delete(propertyId);
          else next.set(propertyId, previousOverride);
          return next;
        });
      }
      throw error;
    } finally {
      pendingFavorites.current.delete(key);
      if (getAuthToken() === token) {
        setPendingFavoriteIds((ids) => {
          const next = new Set(ids);
          next.delete(propertyId);
          return next;
        });
      }
    }
  }, [favoriteOverrides, user]);

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    register,
    registerPublicPublisherApplication,
    verifyEmail,
    changePassword,
    logout,
    refreshUser,
    updateProfile,
    resignPublishing,
    favoriteOverrides,
    favoriteRevision,
    pendingFavoriteIds,
    toggleFavorite,
    authDialog,
    setAuthDialog,
    openAuthDialog: (dialog: Exclude<AuthDialog, null>) => setAuthDialog(dialog),
  }), [authDialog, changePassword, favoriteOverrides, favoriteRevision, isLoading, login, logout, pendingFavoriteIds, refreshUser, register, registerPublicPublisherApplication, resignPublishing, toggleFavorite, updateProfile, user, verifyEmail]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
