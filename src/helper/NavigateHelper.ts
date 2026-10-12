import { type NavigateFunction } from "react-router-dom";

let navigateFunction: NavigateFunction | null = null;

/**
 * Set the navigate function from a React component
 */
export const setNavigator = (nav: NavigateFunction) => {
  navigateFunction = nav;
};

/**
 * Redirect to login page using the stored navigate function
 */
export const redirectToLogin = () => {
  if (navigateFunction) {
    navigateFunction("/auth");
  }
};
