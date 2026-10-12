import { useKeycloak } from "../../../lib/keycloak-provider";
import { yupResolver } from "@hookform/resolvers/yup";
import DOMPurify from "dompurify";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { Bounce, toast, ToastContainer } from "react-toastify";
import * as yup from "yup";
import { userService } from "../../../service/user.service";

import "./styles.css";

type FormData = {
  firstName: string;
  lastName: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  username: string;
  password: string;
  confirmPassword: string;
};

const schemaRegister = yup.object({
  firstName: yup
    .string()
    .required("First name is required")
    .transform((v) => DOMPurify.sanitize(v)),
  lastName: yup
    .string()
    .required("Last name is required")
    .transform((v) => DOMPurify.sanitize(v)),
  gender: yup
    .mixed<"MALE" | "FEMALE" | "OTHER">()
    .oneOf(["MALE", "FEMALE", "OTHER"])
    .required("Gender is required"),
  username: yup
    .string()
    .required("Username is required")
    .transform((v) => DOMPurify.sanitize(v)),
  password: yup
    .string()
    .min(8, "Password must be at least 8 characters")
    .matches(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$#!%*?&])/,
      "Must contain uppercase, lowercase, number and special character",
    )
    .required("Password is required"),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref("password")], "Passwords must match")
    .required("Confirm password is required"),
});

const Register = () => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(schemaRegister),
  });

  const [params] = useSearchParams();
  const token = params.get("token");
  const [loading, setLoading] = useState(false);
  const { keycloak, initialized } = useKeycloak();

  useEffect(() => {
    if (!initialized || keycloak.authenticated) return;

    const mode = params.get("mode");
    const usernameHint = params.get("username") ?? undefined;

    if (mode === "login") {
      setLoading(true);
      void keycloak.login({
        redirectUri: `${window.location.origin}/dashboard`,
        prompt: "login",
        loginHint: usernameHint,
      });
    }
  }, [initialized, keycloak, params]);

  const redirectToFreshLogin = async (username: string) => {
    localStorage.clear();

    if (keycloak.authenticated) {
      await keycloak.logout({
        redirectUri: `${window.location.origin}/invite?mode=login&username=${encodeURIComponent(username)}`,
      });
      return;
    }

    await keycloak.login({
      redirectUri: `${window.location.origin}/dashboard`,
      prompt: "login",
      loginHint: username,
    });
  };

  const onSubmit = async (data: FormData) => {
    try {
      setLoading(true);
      if (!token) {
        toast.error("Invalid registration link");
        return;
      }

      console.log(
        "Submitting registration with data:",
        data,
        "and token:",
        token,
      );

      const response = await userService.invite({
        token: token,
        username: data.username,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        gender: data.gender,
      });

      if (response.code === 2000) {
        toast.success(
          "You're registered successfully. Please sign in with your new account.",
        );

        setTimeout(() => {
          void redirectToFreshLogin(data.username);
        }, 1200);
        return;
      }

      toast.error(response.message);
    } catch (err) {
      console.log(err);
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-pf login-pf-page">
      <ToastContainer autoClose={2000} transition={Bounce} />
      {loading && (
        <div className="fixed inset-0 z-[9999] bg-black/40 bg-opacity-50 flex items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-ink-200 border-t-ink-600"></div>
        </div>
      )}
      <div id="kc-container-wrapper">
        <div id="kc-header">
          <div id="kc-header-wrapper">
            <div className="kc-logo-text">
              <span>Keycloak</span>
            </div>
          </div>
        </div>

        <div className="card-pf">
          <header className="login-pf-header">
            <h1 id="kc-page-title">Complete your account setup</h1>
          </header>

          <div id="kc-content">
            <div id="kc-content-wrapper">
              <form
                id="kc-register-form"
                onSubmit={handleSubmit(onSubmit)}
                noValidate
              >
                <div className="flex gap-4 items-center">
                  {/* First Name */}
                  <div className="form-group">
                    <label htmlFor="firstName">First Name</label>
                    <input
                      id="firstName"
                      type="text"
                      {...register("firstName")}
                      className="pf-c-form-control"
                    />
                    {errors.firstName && (
                      <span className="required kc-input-error-message">
                        {errors.firstName.message}
                      </span>
                    )}
                  </div>

                  {/* Last Name */}
                  <div className="form-group">
                    <label htmlFor="lastName">Last Name</label>
                    <input
                      id="lastName"
                      type="text"
                      {...register("lastName")}
                      className="pf-c-form-control"
                    />
                    {errors.lastName && (
                      <span className="required kc-input-error-message">
                        {errors.lastName.message}
                      </span>
                    )}
                  </div>
                </div>
                {/* Gender */}
                <div className="form-group">
                  <label htmlFor="gender">Gender</label>
                  <select
                    id="gender"
                    {...register("gender")}
                    className="pf-c-form-control"
                  >
                    <option value="">Select Gender</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                  {errors.gender && (
                    <span className="required kc-input-error-message">
                      {errors.gender.message}
                    </span>
                  )}
                </div>
                {/* Username */}
                <div className="form-group">
                  <label htmlFor="username">Username</label>
                  <input
                    id="username"
                    type="text"
                    {...register("username")}
                    className="pf-c-form-control"
                  />
                  {errors.username && (
                    <span className="required kc-input-error-message">
                      {errors.username.message}
                    </span>
                  )}
                </div>

                {/* Password */}
                <div className="form-group">
                  <label htmlFor="password">Password</label>
                  <input
                    id="password"
                    type="password"
                    {...register("password")}
                    className="pf-c-form-control"
                    autoComplete="new-password"
                  />
                  {errors.password && (
                    <span className="required kc-input-error-message">
                      {errors.password.message}
                    </span>
                  )}
                </div>
                {/* Confirm Password */}
                <div className="form-group">
                  <label htmlFor="confirmPassword">Confirm Password</label>
                  <input
                    id="confirmPassword"
                    type="password"
                    {...register("confirmPassword")}
                    className="pf-c-form-control"
                    autoComplete="new-password"
                  />
                  {errors.confirmPassword && (
                    <span className="required kc-input-error-message">
                      {errors.confirmPassword.message}
                    </span>
                  )}
                </div>

                {/* Buttons & Links */}
                <div id="kc-form-buttons" className="form-group">
                  <input
                    type="submit"
                    className="pf-c-button pf-m-primary pf-m-block btn-lg"
                    value="Submit"
                  />
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
