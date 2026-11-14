import { yupResolver } from "@hookform/resolvers/yup";
import DOMPurify from "dompurify";
import { useEffect, useRef } from "react";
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

  const { control, handleSubmit, reset, formState: { isDirty, isSubmitting } } = useForm<ProfileFormInputs>({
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

      {/* Avatar Section */}
      <div className="mb-6 rounded-xl border border-ink-200/60 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative group">
            <div className="h-20 w-20 rounded-xl overflow-hidden ring-4 ring-white shadow-lg">
              <img
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                src={profile?.avatar || "/images/avatar.jpg"}
                alt="Profile avatar"
                onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
              />
            </div>

          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-ink-900">
              {profile?.firstName} {profile?.lastName}
            </h2>

            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-primary-100 text-primary-700">
              {profile?.role}
            </span></div><p className="mt-1 break-all text-sm text-ink-600">{profile?.email}</p></div><button type="button" onClick={handleEditAvatar} className="rounded-lg border border-ink-200 px-4 py-2 text-sm font-semibold hover:bg-ink-50 sm:ml-auto">Change photo</button></div></div>

      <section className="rounded-xl border border-ink-200/60 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-semibold">Personal information</h2>
        <p className="mb-6 mt-1 text-sm text-ink-600">Update your name and profile details.</p>
      <form
        id="profileForm"
        method="POST"
        onSubmit={handleSubmit(handleSaveProfile)}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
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
          label="Account email (read-only)"
          control={control}
          required
          disable
        />
        <div className="grid gap-4 sm:grid-cols-2">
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
        <button type="button" disabled={!isDirty || isSubmitting} onClick={() => reset()} className="rounded-lg border border-ink-200 px-4 py-2 disabled:opacity-50">Cancel</button>
        <button
          disabled={!isDirty || isSubmitting} onClick={handleSubmit(handleSaveProfile)}
          className="px-6 py-2.5 rounded-xl bg-sky-700 text-white disabled:opacity-50 font-semibold text-sm hover:bg-ink-800 transition-all"
        >
          Save Changes
        </button>
      </div>

      </section>
      <input
        type="file"
        accept="image/*"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="absolute w-0 h-0 opacity-0"
      />
    </div>
  );
}

export default Profile;
