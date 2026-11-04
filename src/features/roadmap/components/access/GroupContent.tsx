import { useEffect, useState, useRef } from "react";
import type {
  AccessPermission,
  ImportJobResponse,
  Role,
  AddTeacherRequest,
  AddStudentRequest,
} from "../../../../types/dto/roadmap.dto";
import type { UserEmailResponse } from "../../../../types/dto/user.dto";
import { RoadmapService } from "../../../../service/roadmap.service";
import { CiTrash } from "react-icons/ci";
import { FiUpload, FiDownload, FiSearch, FiCheckCircle, FiAlertCircle } from "react-icons/fi";
import { userService } from "../../../../service/user.service";
import { toast } from "react-toastify";
import ExcelImportDialog from "./ExcelImportDialog";
import {
  accessImportColumns,
  generateExcelFile,
} from "../../utils/excelUtils";

type UserAccessPermission = {
  userId: string;
  email: string;
  name: string;
  avatar?: string | undefined;
  permission: AccessPermission | null;
  role?: Role | null;
};

function GroupContent({ roadmapId, roleFilter }: { roadmapId: string; roleFilter?: string }) {
  const [query, setQuery] = useState("");
  const [filtered, setFiltered] = useState<UserEmailResponse[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const searchRequestIdRef = useRef(0);
  const [permission, setPermission] = useState<UserAccessPermission[]>([]);
  const [searchTable, setSearchTable] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);

  // Import job tracking state
  const [importJobStatus, setImportJobStatus] = useState<ImportJobResponse | null>(null);
  const [showImportProgress, setShowImportProgress] = useState(false);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalUser, setModalUser] = useState<UserEmailResponse | null>(null);
  const [modalPermission, setModalPermission] =
    useState<AccessPermission | null>(null);

  // Cleanup polling interval on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // fetch initial permissions + user info
  useEffect(() => {
    const getRoadmapPermission = async () => {
      try {
        const role = (roleFilter as Role) || undefined;
        const perRes = await RoadmapService.getRoadmapPermissionByRole(roadmapId, role);
        const userIds = perRes.result?.map((p) => p.userId) ?? [];

        if (userIds.length === 0) {
          setPermission([]);
          return;
        }

        const selectedRes = await userService.getUsersBulk({ userIds });
        const permissionMap = new Map(
          perRes.result?.map((p) => [p.userId, { permission: p.permission, role: p.role }]) ?? [],
        );

        const pers =
          (selectedRes.result ?? []).map((user) => ({
            userId: user.userId,
            email: user.email,
            name: user.name,
            avatar: user?.avatar || undefined,
            permission: (permissionMap.get(user.userId)?.permission ??
              null) as AccessPermission | null,
            role: permissionMap.get(user.userId)?.role ?? null,
          })) ?? [];

        setPermission(pers);
      } catch (err) {
        console.error(err);
        toast.error("Failed to load access permissions");
      }
    };
    getRoadmapPermission();
  }, [roadmapId, roleFilter]);

  // Do not carry search results from one role tab into the other.
  useEffect(() => {
    searchRequestIdRef.current += 1;
    setQuery("");
    setFiltered([]);
    setSearchingUsers(false);
  }, [roleFilter]);

  // search for adding users
  const handleChangeInput = async (email: string) => {
    setQuery(email);
    const normalizedEmail = email.trim();
    const requestId = ++searchRequestIdRef.current;

    if (!normalizedEmail) {
      setFiltered([]);
      setSearchingUsers(false);
      return;
    }

    setSearchingUsers(true);
    try {
      const response = await userService.getEmailsOfUser(
        normalizedEmail,
        undefined,
        0,
        10,
        roleFilter,
      );
      if (requestId === searchRequestIdRef.current) {
        setFiltered(response.result?.data || []);
      }
    } catch (err) {
      console.error(err);
      if (requestId === searchRequestIdRef.current) {
        setFiltered([]);
        toast.error("Failed to search for users. Please try again.");
      }
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setSearchingUsers(false);
      }
    }
  };

  const handleSelect = (user: UserEmailResponse) => {
    setModalUser(user);
    const exist = permission.find((p) => p.userId === user.userId);
    setModalPermission(exist?.permission as AccessPermission);
    setModalOpen(true);
    setQuery("");
    setFiltered([]);
    searchRequestIdRef.current += 1;
    setSearchingUsers(false);
  };

  const handleEditExisting = (u: UserAccessPermission) => {
    setModalUser({
      userId: u.userId,
      email: u.email,
      name: u.name,
      avatar: u.avatar,
    });
    setModalPermission(u.permission as AccessPermission);
    setModalOpen(true);
  };

  const handleSavePermission = async () => {
    if (!modalUser) return;
    const userId = modalUser.userId;
    const permissionValue = (modalPermission as AccessPermission) ?? "VIEW";

    if (!permissionValue) return;
    try {
      const currentRole = (roleFilter as Role) || "STUDENT";

      if (currentRole === "TEACHER") {
        const request: AddTeacherRequest = { userId, permission: permissionValue };
        await RoadmapService.addTeacher(roadmapId, request);
      } else {
        const request: AddStudentRequest = { userId, permission: permissionValue };
        await RoadmapService.addStudent(roadmapId, request);
      }

      setPermission((prev) => {
        const exists = prev.find((p) => p.userId === userId);
        const next: UserAccessPermission = {
          userId,
          email: modalUser.email,
          name: modalUser.name,
          avatar: modalUser.avatar,
          permission: permissionValue,
          role: currentRole,
        };
        if (exists) {
          return prev.map((p) => (p.userId === userId ? next : p));
        } else {
          return [next, ...prev];
        }
      });

      setModalOpen(false);
      setModalUser(null);
      setModalPermission(null);
      toast.success("Permission updated successfully!");
    } catch (err) {
      console.error("Failed to update permission:", err);
      const responseMessage = (err as {
        response?: { data?: { message?: unknown } };
      })?.response?.data?.message;
      toast.error(
        typeof responseMessage === "string" && responseMessage.trim()
          ? responseMessage
          : "Failed to update permission. Please try again.",
      );
    }
  };

  const handleRemovePermission = async (userId: string) => {
    try {
      const currentRole = (roleFilter as Role) || "STUDENT";

      if (currentRole === "TEACHER") {
        await RoadmapService.removeTeacher(roadmapId, userId);
      } else {
        await RoadmapService.removeStudent(roadmapId, userId);
      }

      setPermission((prev) => prev.filter((p) => p.userId !== userId));
      toast.success("Access removed successfully!");
    } catch (err) {
      console.error("Failed to remove permission:", err);
      toast.error("Failed to remove access");
    }
  };

  // Import from Excel: upload file and poll for job status
  const handleImport = async (file: File) => {
    setImportOpen(false);
    setShowImportProgress(true);
    setImporting(true);

    try {
      // Upload file and create import job
      const response = await RoadmapService.importPermissions(roadmapId, file);
      const job = response.result;

      if (!job) {
        toast.error("Failed to create import job");
        setShowImportProgress(false);
        setImporting(false);
        return;
      }

      setImportJobStatus(job);

      // Poll for job status every 2 seconds
      const pollJobStatus = async () => {
        try {
          const statusResponse = await RoadmapService.getImportJobStatus(job.jobId);
          const updatedJob = statusResponse.result;

          if (updatedJob) {
            setImportJobStatus(updatedJob);

            // Check if job is complete
            if (['COMPLETED', 'FAILED', 'PARTIAL'].includes(updatedJob.status)) {
              stopPolling();

              if (updatedJob.status === 'COMPLETED') {
                toast.success(`Successfully imported ${updatedJob.successCount} users`);
              } else if (updatedJob.status === 'PARTIAL') {
                toast.warning(`Imported ${updatedJob.successCount} users, ${updatedJob.failureCount} failed`);
              } else {
                toast.error(`Import failed: ${updatedJob.errors?.[0]?.errorMessage || 'Unknown error'}`);
              }

              // Refresh permissions list
              refreshPermissions();

              setShowImportProgress(false);
              setImporting(false);
            }
          }
        } catch (err) {
          console.error("Failed to poll job status:", err);
        }
      };

      const stopPolling = () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      };

      // Start polling
      pollingIntervalRef.current = setInterval(pollJobStatus, 2000);

      // Timeout after 5 minutes
      setTimeout(() => {
        stopPolling();
        if (showImportProgress) {
          toast.error("Import timed out after 5 minutes");
          setShowImportProgress(false);
          setImporting(false);
        }
      }, 5 * 60 * 1000);

    } catch (err) {
      console.error("Failed to import:", err);
      toast.error("Failed to import permissions");
      setShowImportProgress(false);
      setImporting(false);
    }
  };

  const refreshPermissions = async () => {
    try {
      const role = (roleFilter as Role) || undefined;
      const perRes = await RoadmapService.getRoadmapPermissionByRole(roadmapId, role);
      const userIds = perRes.result?.map((p) => p.userId) ?? [];

      if (userIds.length === 0) {
        setPermission([]);
        return;
      }

      const selectedRes = await userService.getUsersBulk({ userIds });
      const permissionMap = new Map(
        perRes.result?.map((p) => [p.userId, { permission: p.permission, role: p.role }]) ?? [],
      );

      const pers =
        (selectedRes.result ?? []).map((user) => ({
          userId: user.userId,
          email: user.email,
          name: user.name,
          avatar: user?.avatar || undefined,
          permission: (permissionMap.get(user.userId)?.permission ??
            null) as AccessPermission | null,
          role: permissionMap.get(user.userId)?.role ?? null,
        })) ?? [];

      setPermission(pers);
    } catch (err) {
      console.error(err);
    }
  };

  const handleExport = () => {
    const data = permission.map((u) => ({
      email: u.email,
      permission: u.permission ?? "VIEW",
      role: u.role ?? "",
    }));
    generateExcelFile(data, accessImportColumns, "roadmap_access_export.xlsx");
  };

  // Filter table by search
  const filteredPermissions = permission.filter((u) => {
    if (!searchTable) return true;
    const q = searchTable.toLowerCase();
    return (
      u.email.toLowerCase().includes(q) ||
      u.name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col h-full w-full gap-3">
      {/* Top bar: search input + buttons */}
      <div className="flex items-center gap-2">
        {/* Add user search */}
        <div className="relative flex-1">
          <input
            type="email"
            value={query}
            onChange={(e) => handleChangeInput(e.target.value)}
            onKeyDown={(event) => {
              const exactMatch = filtered.find(
                (user) => user.email.toLowerCase() === query.trim().toLowerCase(),
              );
              const singleMatch = filtered.length === 1 ? filtered[0] : undefined;
              const userToSelect = exactMatch ?? singleMatch;
              if (event.key === "Enter" && userToSelect) {
                event.preventDefault();
                handleSelect(userToSelect);
              }
            }}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={Boolean(query.trim())}
            className="border border-ink-300 rounded-lg px-3 py-2 w-full text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="Search email to add..."
            onBlur={(event) => {
              const nextFocusedElement = event.relatedTarget;
              if (
                nextFocusedElement instanceof Node &&
                event.currentTarget.parentElement?.contains(nextFocusedElement)
              ) {
                return;
              }
              setTimeout(() => {
                searchRequestIdRef.current += 1;
                setQuery("");
                setFiltered([]);
                setSearchingUsers(false);
              }, 150);
            }}
          />
          {/* Dropdown suggestions */}
          {query.trim() && (
            <div className="absolute top-full mt-1 left-0 right-0 bg-white border border-ink-300 rounded-lg shadow-lg max-h-[200px] overflow-auto z-30">
              {searchingUsers ? (
                <p className="px-3 py-2.5 text-sm text-ink-500">Searching accounts...</p>
              ) : filtered.length > 0 ? (
                filtered.map((user) => (
                  <button
                    type="button"
                    key={user.userId}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => handleSelect(user)}
                    className="p-2.5 w-full text-left hover:bg-primary-50 focus:bg-primary-50 focus:outline-none cursor-pointer flex items-center gap-2.5 transition-colors"
                  >
                    <img
                      className="rounded-full w-8 h-8 object-cover"
                      src={user?.avatar || "/images/avatar.jpg"}
                      alt=""
                      onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
                    />
                    <div>
                      <p className="font-medium text-sm text-ink-800">{user.name}</p>
                      <p className="text-xs text-ink-500">{user.email}</p>
                    </div>
                  </button>
                ))
              ) : (
                <p className="px-3 py-2.5 text-sm text-ink-500">
                  No {roleFilter === "TEACHER" ? "teacher" : "student"} account found. Only existing accounts with this role can be shared here.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Import button */}
        <button
          onClick={() => setImportOpen(true)}
          disabled={importing}
          className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-ink-300 rounded-lg hover:bg-ink-50 transition-colors disabled:opacity-50"
          title="Import from Excel"
        >
          <FiUpload className="w-4 h-4" />
          <span className="hidden sm:inline">Import</span>
        </button>

        {/* Export button */}
        <button
          onClick={handleExport}
          disabled={permission.length === 0}
          className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-ink-300 rounded-lg hover:bg-ink-50 transition-colors disabled:opacity-50"
          title="Export to Excel"
        >
          <FiDownload className="w-4 h-4" />
          <span className="hidden sm:inline">Export</span>
        </button>
      </div>

      {importing && (
        <div className="text-sm text-primary-600 font-medium animate-pulse">
          Importing users...
        </div>
      )}

      {/* Table filter */}
      <div className="relative">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
        <input
          type="text"
          value={searchTable}
          onChange={(e) => setSearchTable(e.target.value)}
          className="border border-ink-200 rounded-lg pl-9 pr-3 py-1.5 w-full text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          placeholder="Filter access list..."
        />
      </div>

      {/* Access table */}
      <div className="flex-1 border border-ink-200 rounded-xl overflow-hidden">
        <div className="overflow-auto h-full">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 sticky top-0">
              <tr>
                <th className="text-left px-4 py-2.5 text-ink-600 font-medium">
                  User
                </th>
                <th className="text-left px-4 py-2.5 text-ink-600 font-medium">
                  Email
                </th>
                <th className="text-left px-4 py-2.5 text-ink-600 font-medium">
                  Permission
                </th>
                <th className="text-left px-4 py-2.5 text-ink-600 font-medium">
                  Role
                </th>
                <th className="text-center px-4 py-2.5 text-ink-600 font-medium w-32">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
               {filteredPermissions.length === 0 ? (
                 <tr>
                   <td
                     colSpan={5}
                     className="text-center py-8 text-ink-400 text-sm"
                   >
                     {permission.length === 0
                       ? "No one has access yet. Add users above or import from Excel."
                       : "No matching users"}
                   </td>
                 </tr>
              ) : (
                filteredPermissions.map((u) => (
                  <tr
                    key={u.userId}
                    className="border-t border-ink-100 hover:bg-ink-50 transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <img
                          className="rounded-full w-8 h-8 object-cover"
                          src={u?.avatar || "/images/avatar.jpg"}
                          alt=""
                          onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
                        />
                        <span className="font-medium text-ink-800">
                          {u.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-ink-600">{u.email}</td>
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => handleEditExisting(u)}
                        className={`text-xs font-medium px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                          u.permission === "EDIT"
                            ? "bg-primary-100 text-primary-700 hover:bg-primary-200"
                            : "bg-ink-100 text-ink-600 hover:bg-ink-200"
                        }`}
                      >
                        {u.permission ?? "None"}
                      </button>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                          u.role === "TEACHER"
                            ? "bg-green-100 text-green-700"
                            : "bg-purple-100 text-purple-700"
                        }`}
                      >
                        {u.role ?? "None"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleRemovePermission(u.userId)}
                          className="p-1.5 rounded-lg hover:bg-red-50 transition-colors group"
                          title="Remove access"
                        >
                          <CiTrash className="w-5 h-5 text-red-400 group-hover:text-red-600 transition-colors" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Total count */}
      <div className="text-xs text-ink-400 text-right">
        {permission.length} user{permission.length !== 1 ? "s" : ""} with access
      </div>

      {/* Permission edit modal */}
      {modalOpen && modalUser && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => {
              setModalOpen(false);
              setModalUser(null);
              setModalPermission(null);
            }}
          />

          <div className="relative bg-white rounded-xl shadow-2xl w-[90%] max-w-md p-5 z-10">
            <div className="flex items-center gap-3">
              <img
                className="rounded-full w-12 h-12 object-cover"
                src={modalUser.avatar || "/images/avatar.jpg"}
                alt={modalUser.name}
                onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
              />
              <div>
                <h3 className="font-semibold text-ink-800">{modalUser.name}</h3>
                <p className="text-sm text-ink-500">{modalUser.email}</p>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-ink-700 mb-1.5">
                Permission
              </label>
              <select
                value={modalPermission ?? "VIEW"}
                onChange={(e) =>
                  setModalPermission(e.target.value as AccessPermission)
                }
                className="w-full border border-ink-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="VIEW">View</option>
                <option value="EDIT">Edit</option>
              </select>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  setModalOpen(false);
                  setModalUser(null);
                  setModalPermission(null);
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-ink-200 text-ink-600 hover:bg-ink-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSavePermission}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-ink-900 text-ink-900 hover:bg-ink-900 hover:text-white transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Import Dialog */}
      <ExcelImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onUpload={handleImport}
        title="Import Access from Excel"
        columns={accessImportColumns}
        templateFileName="roadmap_access_template.xlsx"
      />

      {/* Import Progress Modal */}
      {showImportProgress && importJobStatus && (
        <div className="fixed inset-0 z-[400] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-white rounded-2xl shadow-2xl w-[500px] p-6 z-10">
            <h3 className="text-lg font-semibold text-ink-800 mb-4">
              Importing Permissions...
            </h3>

            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-ink-600">Status:</span>
                <span className="font-medium">
                  {importJobStatus.status === 'PENDING' && 'Preparing...'}
                  {importJobStatus.status === 'PROCESSING' && 'Processing...'}
                  {importJobStatus.status === 'COMPLETED' && 'Completed'}
                  {importJobStatus.status === 'PARTIAL' && 'Partially Completed'}
                  {importJobStatus.status === 'FAILED' && 'Failed'}
                </span>
              </div>

              {importJobStatus.status === 'PROCESSING' && (
                <div className="flex justify-between text-sm">
                  <span className="text-ink-600">Progress:</span>
                  <span className="font-medium">
                    {importJobStatus.successCount + importJobStatus.failureCount} / {importJobStatus.totalRows} rows
                  </span>
                </div>
              )}

              {importJobStatus.successCount > 0 && (
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <FiCheckCircle className="w-4 h-4" />
                  <span>{importJobStatus.successCount} imported successfully</span>
                </div>
              )}

              {importJobStatus.failureCount > 0 && (
                <div className="flex items-center gap-2 text-sm text-red-500">
                  <FiAlertCircle className="w-4 h-4" />
                  <span>{importJobStatus.failureCount} failed</span>
                </div>
              )}

              {importJobStatus.errors && importJobStatus.errors.length > 0 && (
                <div className="mt-2 max-h-32 overflow-auto border border-ink-200 rounded-lg p-2">
                  {importJobStatus.errors.slice(0, 5).map((err, idx) => (
                    <div key={idx} className="text-xs text-red-500">
                      Row {err.rowIndex}: {err.email} - {err.errorMessage}
                    </div>
                  ))}
                  {importJobStatus.errors.length > 5 && (
                    <div className="text-xs text-ink-500 mt-1">
                      ...and {importJobStatus.errors.length - 5} more errors
                    </div>
                  )}
                </div>
              )}
            </div>

            {['COMPLETED', 'FAILED', 'PARTIAL'].includes(importJobStatus.status) && (
              <button
                onClick={() => {
                  setShowImportProgress(false);
                  setImportJobStatus(null);
                }}
                className="mt-4 w-full px-4 py-2 bg-ink-900 text-white rounded-lg hover:bg-ink-800"
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default GroupContent;
