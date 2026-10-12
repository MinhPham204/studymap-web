let isRefreshing = false;
let refreshSubscribers: (() => void)[] = [];

export function getIsRefreshing() {
  return isRefreshing;
}

export function setIsRefreshing(value: boolean) {
  isRefreshing = value;
}

export function onRefreshed() {
  refreshSubscribers.forEach((cb) => cb());
  refreshSubscribers = [];
}

export function addSubscriber(cb: () => void) {
  refreshSubscribers.push(cb);
}
