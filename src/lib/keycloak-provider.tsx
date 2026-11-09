/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import keycloakInstance from "../service/keycloak";
import type Keycloak from "keycloak-js";

interface KeycloakContextValue {
  keycloak: Keycloak;
  initialized: boolean;
}

const KeycloakContext = createContext<KeycloakContextValue>({
  keycloak: keycloakInstance,
  initialized: false,
});

export function KeycloakProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [initialized, setInitialized] = useState(false);
  const [, setTick] = useState(0);
  const initCalled = useRef(false);

  const forceUpdate = () => setTick((t) => t + 1);

  useEffect(() => {
    if (initCalled.current) return;
    initCalled.current = true;

    keycloakInstance.onAuthSuccess = forceUpdate;
    keycloakInstance.onAuthError = forceUpdate;
    keycloakInstance.onAuthRefreshSuccess = forceUpdate;
    keycloakInstance.onAuthRefreshError = () => {
      forceUpdate();
      keycloakInstance.login({ redirectUri: window.location.href });
    };
    keycloakInstance.onAuthLogout = forceUpdate;
    keycloakInstance.onTokenExpired = () => {
      keycloakInstance
        .updateToken(30)
        .catch(() => keycloakInstance.login({ redirectUri: window.location.href }));
    };

    keycloakInstance
      .init({
        onLoad: "check-sso",
        silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
        // Avoid a top-level redirect with PayOS's dynamic query parameters
        // when a browser blocks silent SSO. The UI can then offer explicit login.
        silentCheckSsoFallback: false,
        checkLoginIframe: false,
        pkceMethod: "S256",
      })
      .then(() => {
        setInitialized(true);
      })
      .catch((err) => {
        console.error("[KeycloakProvider] init failed:", err);
        // Bad callback params in URL (e.g. stale state/iss fragment).
        // Clear them so next login attempt starts clean.
        if (window.location.hash) {
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
        setInitialized(true);
      });
  }, []); // runs once on mount; keycloakInstance is a module singleton

  return (
    <KeycloakContext.Provider value={{ keycloak: keycloakInstance, initialized }}>
      {children}
    </KeycloakContext.Provider>
  );
}

export function useKeycloak(): KeycloakContextValue {
  return useContext(KeycloakContext);
}
