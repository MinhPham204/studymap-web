import { useKeycloak } from "../lib/keycloak-provider";
import { useEffect, useMemo, useRef } from "react";
import { Navigate, useLocation } from "react-router-dom";

const AUTH_REDIRECT_STORAGE_KEY = "memap:auth:redirect";

function ProtectedRoute({
  requiredRoles,
  forbiddenRoles,
  children,
}: {
  requiredRoles?: string[];
  forbiddenRoles?: string[];
  children?: React.ReactNode;
}) {
  const location = useLocation();
  const loginTriggeredRef = useRef(false);

  const { keycloak, initialized } = useKeycloak();
  const returnUrl = useMemo(
    () =>
      `${window.location.origin}${location.pathname}${location.search}${location.hash}`,
    [location.hash, location.pathname, location.search],
  );

  useEffect(() => {
    if (!keycloak || !initialized) return;

    if (keycloak.authenticated) {
      loginTriggeredRef.current = false;
      sessionStorage.removeItem(AUTH_REDIRECT_STORAGE_KEY);
    } else {
      if (!loginTriggeredRef.current) {
        loginTriggeredRef.current = true;
        sessionStorage.setItem(AUTH_REDIRECT_STORAGE_KEY, returnUrl);
        keycloak.login({ redirectUri: returnUrl }).catch((err) => {
          loginTriggeredRef.current = false;
          console.error("[ProtectedRoute] keycloak.login() failed:", err);
        });
      }
    }
  }, [initialized, keycloak, returnUrl]);

  if (!initialized || !keycloak.authenticated) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center px-6">
        <div className="rounded-2xl border border-primary-100 bg-white px-6 py-5 text-center shadow-sm">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-ink-200 border-t-ink-600"></div>
          <p className="text-sm font-semibold text-ink-900">
            {initialized ? "Redirecting to sign-in..." : "Checking your session..."}
          </p>
          <p className="mt-1 text-xs text-ink-500">
            You will return to your roadmap once sign-in is ready.
          </p>
        </div>
      </div>
    );
  }

  const roles = keycloak.tokenParsed?.realm_access?.roles || [];

  if (forbiddenRoles?.some((role) => roles.includes(role)) || (requiredRoles && !requiredRoles.some((role) => roles.includes(role)))) {
    return <Navigate to="/forbidden" replace />;
  }

  return children;
}

export default ProtectedRoute;
