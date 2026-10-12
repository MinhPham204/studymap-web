import { useKeycloak } from "../../lib/keycloak-provider";
import { useEffect, useRef } from "react";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { clearUser, getprofile } from "../../store/slices/auth/userSlice";

function AuthBootstrap() {
  const dispatch = useAppDispatch();
  const { keycloak, initialized } = useKeycloak();
  const hydrated = useAppSelector((state) => state.auth.user.hydrated);
  const hasProfile = useAppSelector((state) => Boolean(state.auth.user.profile));
  const isLoadingProfile = useAppSelector((state) => state.auth.user.loading);
  const requestedSubjectRef = useRef<string | null>(null);
  const subject = keycloak.tokenParsed?.sub;

  useEffect(() => {
    if (!initialized) return;

    if (!keycloak.authenticated) {
      requestedSubjectRef.current = null;
      if (hasProfile || hydrated || isLoadingProfile) {
        dispatch(clearUser());
      }
      return;
    }

    if (!subject || requestedSubjectRef.current === subject) {
      return;
    }

    // Revalidate for each authenticated account; a saved profile may belong to
    // another user or contain a role that has since changed in Keycloak.
    requestedSubjectRef.current = subject;
    dispatch(clearUser());
    void dispatch(getprofile({ silent: true }));
  }, [dispatch, hasProfile, hydrated, initialized, isLoadingProfile, keycloak.authenticated, subject]);

  return null;
}

export default AuthBootstrap;
