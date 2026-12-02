import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationSSEService } from "./notification-sse.service";

const keycloak = vi.hoisted(() => ({
  authenticated: true,
  token: "old-token",
  onTokenExpired: vi.fn(),
  updateToken: vi.fn(),
}));

vi.mock("./keycloak", () => ({ default: keycloak }));

describe("notification SSE authentication", () => {
  const service = new NotificationSSEService("http://localhost:8090");
  const close = vi.fn();
  const openStream = vi.fn(function () {
    return { addEventListener: vi.fn(), close };
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("EventSource", openStream);
    keycloak.token = "old-token";
  });

  afterEach(() => {
    service.disconnect();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("refreshes before opening the stream and preserves the provider callback", async () => {
    const onTokenExpired = keycloak.onTokenExpired;
    keycloak.updateToken.mockImplementationOnce(async () => {
      keycloak.token = "fresh-token";
      return true;
    });

    await service.connect();

    expect(keycloak.updateToken).toHaveBeenCalledWith(30);
    expect(openStream).toHaveBeenCalledOnce();
    expect(openStream).toHaveBeenCalledWith(expect.stringMatching(/token=fresh-token$/));
    service.disconnect();
    expect(keycloak.onTokenExpired).toBe(onTokenExpired);
  });

  it("does not open a stream after disconnecting during refresh", async () => {
    let finishRefresh!: (refreshed: boolean) => void;
    keycloak.updateToken.mockReturnValueOnce(new Promise<boolean>(resolve => { finishRefresh = resolve; }));

    const connecting = service.connect();
    service.disconnect();
    finishRefresh(true);
    await connecting;

    expect(openStream).not.toHaveBeenCalled();
  });

  it("reconnects after an established stream closes without logging an error", async () => {
    vi.useFakeTimers();
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnLog = vi.spyOn(console, "warn").mockImplementation(() => {});
    await service.connect();
    const source = openStream.mock.results[0].value as unknown as EventSource;
    source.onopen?.(new Event("open"));
    source.onerror?.(new Event("error"));

    expect(service.isConnected()).toBe(false);
    expect(close).toHaveBeenCalledOnce();
    expect(errorLog).not.toHaveBeenCalled();
    expect(warnLog).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(3000);
    expect(openStream).toHaveBeenCalledTimes(2);

    const nextSource = openStream.mock.results[1].value as unknown as EventSource;
    nextSource.onopen?.(new Event("open"));
    source.onerror?.(new Event("error"));
    expect(service.isConnected()).toBe(true);
  });

  it("warns without exposing the EventSource when opening a stream fails", async () => {
    vi.useFakeTimers();
    const warnLog = vi.spyOn(console, "warn").mockImplementation(() => {});
    await service.connect();
    const source = openStream.mock.results[0].value as unknown as EventSource;
    source.onerror?.(new Event("error"));

    expect(warnLog).toHaveBeenCalledWith("NotificationSSE: Unable to open the stream. Retrying.");
    await vi.advanceTimersByTimeAsync(3000);
    expect(openStream).toHaveBeenCalledTimes(2);
  });
});
