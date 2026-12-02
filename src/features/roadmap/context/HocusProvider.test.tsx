import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { HocusProvider } from "./HocusProvider";
import { useHocuspocusContext } from "./HocuspocusContext";

type ProviderEvent = { payload: string } | { status: "connecting" | "connected" | "disconnected" } | undefined;
type ProviderEventHandler = (event?: ProviderEvent) => void;
type TestProvider = {
  document: Y.Doc;
  on: (event: string, callback: ProviderEventHandler) => void;
  off: (event: string) => void;
  disconnect: () => void;
};

const providerState = vi.hoisted(() => ({
  provider: null as TestProvider | null,
  events: new Map<string, ProviderEventHandler>(),
  keycloak: { token: "test-token", updateToken: vi.fn() },
}));
vi.mock("../hooks/providerRegistry", () => ({
  getProvider: vi.fn(() => providerState.provider),
  removeProvider: vi.fn(),
}));
vi.mock("../../../lib/keycloak-provider", () => ({
  useKeycloak: () => ({ keycloak: providerState.keycloak }),
}));

function StatusProbe() {
  const { persistenceStatus, connectionStatus, hasPendingLocalChanges } = useHocuspocusContext();
  return <div role="status">{persistenceStatus}|{connectionStatus}|{hasPendingLocalChanges ? "pending" : "clean"}</div>;
}

function encodeBase64(bytes: Uint8Array) {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
}

describe("HocusProvider durable Draft status", () => {
  afterEach(() => {
    cleanup();
    providerState.provider?.document.destroy();
    providerState.provider = null;
    providerState.events.clear();
    vi.clearAllMocks();
  });

  it("marks local edits pending until the matching durable checkpoint acknowledgement", async () => {
    const document = new Y.Doc();
    const provider = {
      document,
      on: vi.fn((event: string, callback: ProviderEventHandler) => providerState.events.set(event, callback)),
      off: vi.fn((event: string) => providerState.events.delete(event)),
      disconnect: vi.fn(),
    };
    providerState.provider = provider;
    render(<HocusProvider roadmapId="roadmap-1"><StatusProbe /></HocusProvider>);

    expect(screen.getByRole("status").textContent).toBe("unconfirmed|connecting|clean");
    act(() => providerState.events.get("synced")?.());
    expect(screen.getByRole("status").textContent).toBe("unconfirmed|connecting|clean");
    act(() => providerState.events.get("status")?.({ status: "connected" }));
    expect(screen.getByRole("status").textContent).toBe("unconfirmed|connected|clean");

    act(() => document.getMap("nodes").set("node-1", { label: "Local edit" }));
    expect(screen.getByRole("status").textContent).toBe("saving|connected|pending");
    const stateVector = encodeBase64(Y.encodeStateVector(document));
    act(() => providerState.events.get("stateless")?.({
      payload: JSON.stringify({
        type: "checkpoint_saved",
        checkpointId: "roadmap-1:1",
        checkpointSequence: 1,
        stateVector,
      }),
    }));

    expect(screen.getByRole("status").textContent).toBe("saved|connected|clean");
  });

  it("keeps a newer local edit pending and displays persistence errors", () => {
    const document = new Y.Doc();
    providerState.provider = {
      document,
      on: vi.fn((event: string, callback: ProviderEventHandler) => providerState.events.set(event, callback)),
      off: vi.fn((event: string) => providerState.events.delete(event)),
      disconnect: vi.fn(),
    };
    render(<HocusProvider roadmapId="roadmap-1"><StatusProbe /></HocusProvider>);
    act(() => document.getMap("nodes").set("node-1", { label: "newer edit" }));

    act(() => providerState.events.get("stateless")?.({
      payload: JSON.stringify({ type: "checkpoint_saved", stateVector: "stale-vector" }),
    }));
    expect(screen.getByRole("status").textContent).toBe("saving|connecting|pending");

    act(() => providerState.events.get("stateless")?.({
      payload: JSON.stringify({ type: "checkpoint_failed" }),
    }));
    expect(screen.getByRole("status").textContent).toBe("error|connecting|pending");
  });
});
