import { ReactFlowProvider } from "@xyflow/react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import App from "./App.tsx";
import "./index.css";
import "react-toastify/dist/ReactToastify.css";
import { rootStore } from "./store/store.ts";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { RoadmapSnapshotProvider } from "./features/roadmap/context/RoadmapSnapshotProvider.tsx";
import LoadingCardProvider from "./context/LoadingCardProvider.tsx";
import { KeycloakProvider } from "./lib/keycloak-provider.tsx";
import AuthBootstrap from "./components/auth/AuthBootstrap.tsx";

const router = createBrowserRouter([{
  path: "*",
  element: <LoadingCardProvider><App /></LoadingCardProvider>,
}]);

createRoot(document.getElementById("root")!).render(
  <KeycloakProvider>
    <Provider store={rootStore}>
      <AuthBootstrap />
      <ReactFlowProvider>
        <RoadmapSnapshotProvider>
          <RouterProvider router={router} />
        </RoadmapSnapshotProvider>
      </ReactFlowProvider>
    </Provider>
  </KeycloakProvider>,
);
