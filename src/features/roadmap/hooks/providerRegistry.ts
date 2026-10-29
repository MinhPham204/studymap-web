import { HocuspocusProvider } from "@hocuspocus/provider";

const providers = new Map<string, HocuspocusProvider>();

export function getProvider(url: string, id: string, token: () => Promise<string>) {
  const key = `${url}-${id}`;
  let provider = providers.get(key);

  if (!provider) {
    provider = new HocuspocusProvider({
      url,
      name: id,
      token,
    });
    console.log(
      "[HocuspocusProvider] Create HocuspocusProvider: ",
      url,
      "doc:",
      id,
    );
    providers.set(key, provider);
  } else {
    provider.setConfiguration({ token });
    provider.connect();
    console.log("[HocuspocusProvider] reconnect:", key);
  }
  return provider;
}

export function removeProvider(url: string, id: string) {
  const key = `${url}-${id}`;
  providers.delete(key);
}
