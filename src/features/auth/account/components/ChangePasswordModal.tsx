import { yupResolver } from "@hookform/resolvers/yup";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { IoEyeOffOutline, IoEyeOutline } from "react-icons/io5";
import * as yup from "yup";
import { userService } from "../../../../service/user.service";

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FormInputs = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

const schema = yup.object({
  currentPassword: yup.string().required('Current password is required'),
  newPassword: yup
    .string()
    .required("New password is required")
    .matches(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$#!%*?&]).{8,}$/,
      "At least 8 characters with uppercase, lowercase, number and special character",
    ),
  confirmPassword: yup
    .string()
    .required("Please confirm your new password")
    .oneOf([yup.ref("newPassword")], "Passwords do not match"),
});

function ChangePasswordModal({ isOpen, onClose }: ChangePasswordModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormInputs>({ resolver: yupResolver(schema) });

  const handleClose = () => {
    reset();
    setErrorMsg(null);
    setSuccess(false);
    onClose();
  };

  const onSubmit = async (data: FormInputs) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      await userService.changePassword({ currentPassword: data.currentPassword, newPassword: data.newPassword });
      setSuccess(true);
      setTimeout(handleClose, 1500);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Failed to change password. Please try again.";
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label="Change password" className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90dvh] overflow-auto p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4"><h2 className="mb-1 text-xl font-semibold text-ink-900">Change Password</h2><button type="button" aria-label="Close dialog" disabled={isLoading} onClick={handleClose} className="rounded px-2 text-xl text-ink-600">×</button></div>
        <p className="text-sm text-ink-500 mb-6">Enter your current password and choose a new password.</p>

        {success ? (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-green-700 font-medium">Password updated successfully!</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <label className="block text-sm font-medium">
              Current password
              <input type="password" autoComplete="current-password" required
                {...register("currentPassword")}
                className="mt-1 block w-full rounded-lg border border-ink-200 px-4 py-2.5" />
            </label>
            {errors.currentPassword && <p role="alert">{errors.currentPassword.message}</p>}
            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"} autoComplete="new-password"
                  {...register("newPassword")}
                  className="w-full px-4 py-2.5 pr-11 rounded-xl border border-ink-200 focus:outline-none focus:ring-2 focus:ring-ink-400 text-sm"
                  placeholder="Enter new password"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600"
                >
                  {showNew ? <IoEyeOutline className="w-5 h-5" /> : <IoEyeOffOutline className="w-5 h-5" />}
                </button>
              </div>
              {errors.newPassword && (
                <p className="text-red-500 text-xs mt-1">{errors.newPassword.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-ink-700 mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"} autoComplete="new-password"
                  {...register("confirmPassword")}
                  className="w-full px-4 py-2.5 pr-11 rounded-xl border border-ink-200 focus:outline-none focus:ring-2 focus:ring-ink-400 text-sm"
                  placeholder="Confirm new password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600"
                >
                  {showConfirm ? <IoEyeOutline className="w-5 h-5" /> : <IoEyeOffOutline className="w-5 h-5" />}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="text-red-500 text-xs mt-1">{errors.confirmPassword.message}</p>
              )}
            </div>

            {errorMsg && (
              <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                {errorMsg}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2.5 rounded-xl border-2 border-ink-200 text-ink-700 font-medium text-sm hover:bg-ink-50 transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-6 py-2.5 rounded-xl bg-sky-700 text-white font-semibold text-sm hover:bg-ink-800 transition-all disabled:opacity-60"
              >
                {isLoading ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default ChangePasswordModal;
