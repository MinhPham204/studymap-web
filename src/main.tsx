import { ReactFlowProvider } from "@xyflow/react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import App from "./App.tsx";
import "./index.css";
import "react-toastify/dist/ReactToastify.css";
import { rootStore } from "./store/store.ts";
import { BrowserRouter as Router } from "react-router-dom";
import { RoadmapSnapshotProvider } from "./features/roadmap/context/RoadmapSnapshotProvider.tsx";
import LoadingCardProvider from "./context/LoadingCardProvider.tsx";
import { KeycloakProvider } from "./lib/keycloak-provider.tsx";
import AuthBootstrap from "./components/auth/AuthBootstrap.tsx";

createRoot(document.getElementById("root")!).render(
  <KeycloakProvider>
    <Provider store={rootStore}>
      <AuthBootstrap />
      <ReactFlowProvider>
        <RoadmapSnapshotProvider>
          <Router>
            <LoadingCardProvider>
              <App />
            </LoadingCardProvider>
          </Router>
        </RoadmapSnapshotProvider>
      </ReactFlowProvider>
    </Provider>
  </KeycloakProvider>,
);
