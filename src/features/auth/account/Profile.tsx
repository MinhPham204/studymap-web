import { yupResolver } from "@hookform/resolvers/yup";
import DOMPurify from "dompurify";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Bounce, toast, ToastContainer } from "react-toastify";
import * as yup from "yup";
import FloatingSelect from "../../../components/FloatingSelect/FloatingSelect";
import StandardInput from "../../../components/StandardInput/StandardInput";
import { API_BACKEND_CONFIG } from "../../../constants/api-config";
import { storageService } from "../../../service/storage.service";
import { userService } from "../../../service/user.service";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import { setAvatar, setUser } from "../../../store/slices/auth/userSlice";
import ChangePasswordModal from "./components/ChangePasswordModal";
import { LoadingState } from "../../../components/Spinner/Spinner";

type ProfileFormInputs = {
  firstName: string;
  lastName: string;
  email: string;
  gender: "MALE" | "FEMALE" | "OTHER";
};

function Profile() {
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.auth.user.profile);
  const hydrated = useAppSelector((state) => state.auth.user.hydrated);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showChangePassword, setShowChangePassword] = useState(false);

  const schema = yup.object({
    firstName: yup
      .string()
      .required("Please enter first name")
      .transform((value) => DOMPurify.sanitize(value)),
    lastName: yup
      .string()
      .required("Please enter last name")
      .transform((value) => DOMPurify.sanitize(value)),
    email: yup
      .string()
      .email("Please enter a valid email")
      .required("Please enter email")
      .oneOf([profile?.email ?? ""]),
    gender: yup
      .string<"MALE" | "FEMALE" | "OTHER">()
      .required()
      .oneOf(["MALE", "FEMALE", "OTHER"]),
  });

  const { control, handleSubmit, reset } = useForm<ProfileFormInputs>({
    defaultValues: {
      firstName: profile?.firstName,
      lastName: profile?.lastName,
      email: profile?.email,
      gender: profile?.gender,
    },
    resolver: yupResolver(schema),
  });

  useEffect(() => {
    if (!profile) return;

    reset({
      firstName: profile.firstName,
      lastName: profile.lastName,
      email: profile.email,
      gender: profile.gender,
    });
  }, [profile, reset]);

  if (!hydrated || !profile) {
    const message = hydrated
      ? "We could not load your profile details yet."
      : "Preparing your account information.";
    return (
      <LoadingState
        label="Loading profile..."
        description={message}
      />
    );
  }

  const handleSaveProfile = async (data: ProfileFormInputs) => {
    try {
      console.log(data);
      const response = await userService.updateProfile(data);
      if (response.result) {
        dispatch(setUser(response.result));
        toast.success("Updated profile successfully!");
      } else {
        toast.error(`Failed to update profile. ${response.message}`);
      }
    } catch (err) {
      console.log(err);
      toast.error(`Failed to update profile.`);
    }
  };

  const handleEditAvatar = () => {
    fileInputRef.current?.click();
  };
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const file = e.target.files?.[0];
      if (!file) return;

      // 1. Upload file to storage service via gateway
      const uploadResponse = await storageService.upload(file);
      console.log(uploadResponse.result);
      if (!uploadResponse.result) {
        toast.error("Failed to upload avatar file.");
        return;
      }

      // 2. Build access URL through gateway
      const accessUrl = `${API_BACKEND_CONFIG.BASE_URL}/storage/file/${uploadResponse.result.fileId}/access`;
      // 3. Update avatar URL in profile service
      const response = await userService.updateProfile({
        firstName: profile?.firstName ?? "",
        lastName: profile?.lastName ?? "",
        gender: profile?.gender ?? "OTHER",
        avatarUrl: accessUrl,
      });
      if (response.result) {
        dispatch(setAvatar(accessUrl));
        toast.success("Avatar updated successfully!");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update avatar");
    }
  };
  const handleChangePassword = () => {
    setShowChangePassword(true);
  };
  return (
    <div className="">
      <ToastContainer
        position="top-right"
        autoClose={2000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick={false}
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        transition={Bounce}
      />

      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-ink-900 flex items-center justify-center">
          <svg
            className="w-5 h-5 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
            />
          </svg>
        </div>
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Profile Settings</h1>
          <p className="text-sm text-ink-500">
            Manage your personal information
          </p>
        </div>
      </div>

      {/* Avatar Section */}
      <div className="mb-8 p-6 bg-ink-50 rounded-2xl border border-ink-200">
        <div className="flex items-center gap-6">
          <div className="relative group">
            <div className="w-28 h-28 rounded-full overflow-hidden ring-4 ring-white shadow-lg">
              <img
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                src={profile?.avatar || "/images/avatar.jpg"}
                alt="Profile avatar"
                onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
              />
            </div>
            <button
              onClick={handleEditAvatar}
              className="absolute -bottom-1 -right-1 cursor-pointer bg-ink-900 text-white rounded-full p-2 hover:bg-ink-800 transition-all hover:scale-105"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </button>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-ink-900">
              {profile?.firstName} {profile?.lastName}
            </h3>
            <p className="text-ink-500 text-sm">{profile?.email}</p>
            <span className="inline-flex items-center gap-1 mt-2 px-3 py-1 rounded-full text-xs font-medium bg-primary-100 text-primary-700">
              {profile?.role === "STUDENT" ? "🎓 Student" : "👨‍🏫 Teacher"}
            </span>
          </div>
        </div>
      </div>

      {/* Form Section */}
      <form
        id="profileForm"
        method="POST"
        onSubmit={handleSubmit(handleSaveProfile)}
        className="space-y-1"
      >
        <div className="grid grid-cols-2 gap-4">
          <StandardInput
            id="firstName"
            label="First Name"
            control={control}
            required
          />
          <StandardInput
            id="lastName"
            label="Last Name"
            control={control}
            required
          />
        </div>

        <StandardInput
          id="email"
          type="email"
          label="Email"
          control={control}
          required
          disable
        />
        <div className="grid grid-cols-2 gap-4">
          <div>
            <FloatingSelect
              id="gender"
              label="Gender"
              control={control}
              options={[
                { value: "MALE", label: "Male" },
                { value: "FEMALE", label: "Female" },
                { value: "OTHER", label: "Other" },
              ]}
            />
          </div>
        </div>
      </form>

      {/* Action Buttons */}
      <div className="flex flex-row justify-end gap-3 pt-6 border-t border-ink-100 mt-6">
        <button
          onClick={handleChangePassword}
          className="px-5 py-2.5 rounded-xl border-2 border-ink-200 text-ink-700 font-medium text-sm hover:bg-ink-50 hover:border-ink-300 transition-all"
        >
          Change Password
        </button>
        <button
          onClick={handleSubmit(handleSaveProfile)}
          className="px-6 py-2.5 rounded-xl bg-ink-900 text-white font-semibold text-sm hover:bg-ink-800 transition-all"
        >
          Save Changes
        </button>
      </div>

      {/* Input file ẩn */}
      <input
        type="file"
        accept="image/*"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="absolute w-0 h-0 opacity-0"
      />

      <ChangePasswordModal
        isOpen={showChangePassword}
        onClose={() => setShowChangePassword(false)}
      />
    </div>
  );
}

export default Profile;
