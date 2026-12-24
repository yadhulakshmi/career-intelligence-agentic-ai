import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Navigate,
  Routes,
  Route,
  useLocation,
  useNavigate,
} from "react-router";
import {
  ThemeProvider,
  createTheme,
  useMediaQuery,
  Snackbar,
  Skeleton,
} from "@mui/material";
import { Context, type Account } from "./account";
import { request, ApiError, message } from "./api/client";
const Auth = lazy(() => import("./features/Auth"));
const Workspace = lazy(() => import("./features/Workspace"));
const Editor = lazy(() => import("./features/Editor"));
const key = ["me"];
async function restore(signal: AbortSignal) {
  try {
    return await request<Account | null>(
      "/auth/session",
      "GET",
      undefined,
      undefined,
      signal,
    );
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}
function Loading() {
  return (
    <main aria-label="Loading workspace">
      <Skeleton height={90} />
      <Skeleton height={300} />
    </main>
  );
}
export default function Portal() {
  const cache = useQueryClient(),
    nav = useNavigate(),
    { pathname } = useLocation();
  const [toast, notify] = useState("");
  const {
    data: user,
    isPending,
    error,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => restore(signal),
    retry: false,
    refetchOnWindowFocus: true,
  });
  const dark = useMediaQuery("(prefers-color-scheme: dark)");
  const pref = user?.preferences.theme ?? "system";
  const mode = pref === "system" ? (dark ? "dark" : "light") : pref;
  const theme = createTheme({
    palette: {
      mode,
      background: {
        paper: mode === "dark" ? "#182e29" : "#fff",
        default: mode === "dark" ? "#0b201c" : "#f7f5ef",
      },
      primary: { main: mode === "dark" ? "#bce8d5" : "#087760" },
    },
    typography: {
      fontFamily: "inherit",
      button: { textTransform: "none", fontWeight: 650 },
    },
    shape: { borderRadius: 12 },
  });
  function clear() {
    void cache.cancelQueries();
    cache.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    cache.setQueryData(key, null);
    nav("/login", { replace: true });
  }
  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(
      () => {
        void cache.cancelQueries();
        cache.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
        cache.setQueryData(key, null);
        notify("Session expired. Sign in again.");
      },
      Math.max(0, user.expires * 1000 - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [user, cache]);
  async function write(path: string, data?: unknown) {
    try {
      await request(
        path,
        path.startsWith("/auth/") ? "POST" : "PUT",
        data,
        user?.csrf,
      );
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        if (path === "/auth/password") await refetch();
        else clear();
      }
      throw e;
    }
  }
  const auth = pathname === "/register" || pathname === "/login";
  const landing = user?.profile.complete ? "/app" : "/onboarding";
  return (
    <ThemeProvider theme={theme}>
      <div className={"portal " + mode}>
        <Suspense fallback={<Loading />}>
          {isPending ? (
            <Loading />
          ) : error ? (
            <main role="alert">
              {message(error)}{" "}
              <button onClick={() => void refetch()}>Retry</button>
            </main>
          ) : !user ? (
            auth ? (
              <Auth
                register={pathname === "/register"}
                key={pathname}
                done={(u) => {
                  void cache.cancelQueries();
                  cache.removeQueries({
                    predicate: (q) => q.queryKey[0] !== "me",
                  });
                  cache.setQueryData(key, u);
                }}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          ) : auth ||
            (!user.profile.complete && pathname !== "/onboarding") ||
            (user.profile.complete && pathname === "/onboarding") ? (
            <Navigate to={landing} replace />
          ) : (
            <Context.Provider
              key={user.email}
              value={{
                user,
                notify,
                save: async (path, data, silent = false) => {
                  await write(path, data);
                  await cache.invalidateQueries({ queryKey: key });
                  if (!silent) notify("Changes saved");
                },
                logout: async () => {
                  await write("/auth/logout");
                  clear();
                },
                password: async (data) => {
                  await write("/auth/password", data);
                  clear();
                  notify("Password updated. Sign in again.");
                },
              }}
            >
              <Routes>
                <Route path="onboarding" element={<Editor />} />
                <Route path="app/*" element={<Workspace />} />
                <Route path="*" element={<Navigate to={landing} replace />} />
              </Routes>
            </Context.Provider>
          )}
        </Suspense>
        <Snackbar
          sx={{ pointerEvents: "none" }}
          open={!!toast}
          message={toast}
          autoHideDuration={3500}
          onClose={() => notify("")}
        />
      </div>
    </ThemeProvider>
  );
}
