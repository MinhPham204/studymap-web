export function isNavigationItemActive(to: string, pathname: string): boolean {
  if (to === "/") return pathname === "/";
  if (to === "/dashboard") {
    return pathname === to || pathname.startsWith("/roadmap/");
  }

  return pathname === to || pathname.startsWith(`${to}/`);
}
