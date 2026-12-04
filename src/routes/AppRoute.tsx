import { lazy, Suspense } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { LoadingState } from "../components/Spinner/Spinner";
import { USER_ROLES } from "../constants/app-config";
import { QuizAttemptProvider } from "../features/learning/context/QuizAttemptProvider";
import ProtectedRoute from "./ProtectedRoute";

const Account = lazy(() => import("../features/auth/account"));
const Register = lazy(() => import("../features/auth/register/Register"));
const AboutUs = lazy(() => import("../pages/AboutUs"));
const AIPreviewRoadmapPage = lazy(() => import("../pages/AIPreviewRoadmapPage"));
const Billing = lazy(() => import("../pages/Billing"));
const PaymentSuccess = lazy(() => import("../pages/PaymentSuccess"));
const PaymentCancel = lazy(() => import("../pages/PaymentCancel"));
const CommunityTopicPage = lazy(() => import("../pages/community/CommunityTopicPage"));
const CommunityPostPage = lazy(() => import("../pages/community/CommunityPostPage"));
const MyLearningPage = lazy(() => import("../pages/MyLearningPage"));
const CommunityPage = lazy(() => import("../pages/CommunityPage"));
const ContentLibraryPage = lazy(() => import("../pages/ContentLibraryPage"));
const ContentAssetPreviewPage = lazy(() => import("../pages/content-library/ContentAssetPreviewPage"));
const ContentCopyEditorPage = lazy(() => import("../pages/content-library/ContentCopyEditorPage"));
const QuizCopyStartPage = lazy(() => import("../pages/content-library/QuizCopyStartPage"));
const Dashboard = lazy(() => import("../pages/Dashboard"));
const ClassesPage = lazy(() => import("../pages/classes/ClassesPage"));
const ClassDetailPage = lazy(() => import("../pages/classes/ClassDetailPage"));
const ClassAllocationWorkspacePage = lazy(() => import("../pages/classes/ClassAllocationWorkspacePage"));
const JoinClassPage = lazy(() => import("../pages/classes/JoinClassPage"));
const EditorRoadmapPage = lazy(() => import("../pages/EditorRoadmapPage"));
const PublishedRoadmapPreviewPage = lazy(() => import("../pages/PublishedRoadmapPreviewPage"));
const EditorGuidePage = lazy(() => import("../pages/EditorGuidePage"));
const Forbidden = lazy(() => import("../pages/errors/Forbidden"));
const HomePage = lazy(() => import("../pages/HomePage"));
const Layout = lazy(() => import("../pages/Layout"));
const QuizAttemptPage = lazy(() => import("../pages/QuizAttemptPage"));
const QuizQuestionsPage = lazy(() => import("../pages/QuizQuestionsPage"));
const QuizAnalyticsPage = lazy(() => import("../pages/QuizAnalyticsPage"));
const QuizResultPage = lazy(() => import("../pages/QuizResultPage"));
const ViewRoadmapPage = lazy(() => import("../pages/ViewRoadmapPage"));
const AssignmentSubmissionPage = lazy(
  () => import("../pages/assignment/AssignmentSubmissionPage"),
);
const AssignmentSubmissionsPage = lazy(
  () => import("../pages/assignment/AssignmentSubmissionsPage"),
);
const StudentAssignmentsWorkspacePage = lazy(
  () => import("../pages/assignment/StudentAssignmentsWorkspacePage"),
);
const TeacherAssignmentsWorkspacePage = lazy(
  () => import("../pages/assignment/TeacherAssignmentsWorkspacePage"),
);
const GenerateRoadmapPage = lazy(() => import("../pages/roadmap/GenerateRoadmapPage"));
const GenerationProgressPage = lazy(() => import("../pages/roadmap/GenerationProgressPage"));
const GenerationHistoryPage = lazy(() => import("../pages/roadmap/GenerationHistoryPage"));
const TeacherFlashcardsPage = lazy(() => import("../pages/flashcard/TeacherFlashcardsPage"));
const NewRoadmapFlashcardSetPage = lazy(() => import("../pages/flashcard/NewRoadmapFlashcardSetPage"));
const StudentFlashcardsPage = lazy(() => import("../pages/flashcard/StudentFlashcardsPage"));
const FlashcardStudyPage = lazy(() => import("../pages/flashcard/FlashcardStudyPage"));
const RoadmapGlossaryPage = lazy(() => import("../pages/glossary/RoadmapGlossaryPage"));
const RoadmapContentDemoPage = lazy(() => import("../pages/demo/RoadmapContentDemoPage"));

function AppRoute() {
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  return (
    <div>
      <Suspense
        fallback={
          <LoadingState
            fullScreen
            size="md"
            label="Loading page..."
            description="Preparing the next view."
          />
        }
      >
      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.98 }}
        transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
        className="min-h-[inherit]"
      >
      <Routes location={location}>
        <Route path="/demo/roadmap-content" element={<RoadmapContentDemoPage />} />
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />}></Route>
          <Route path="/about" element={<AboutUs />} />
          <Route
            path="/guide"
            element={
              <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
                <EditorGuidePage />
              </ProtectedRoute>
            }
          />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/my-learning" element={<ProtectedRoute requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}><MyLearningPage /></ProtectedRoute>} />
          <Route path="/community/topics/:topicId" element={<CommunityTopicPage />} />
          <Route path="/community/posts/:postId" element={<CommunityPostPage />} />
          <Route path="/content-library" element={<ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}><ContentLibraryPage /></ProtectedRoute>} />
          <Route path="/content-library/open/:kind/:assetId" element={<ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}><ContentAssetPreviewPage /></ProtectedRoute>} />
          <Route path="/content-library/copy/:kind/:assetId" element={<ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}><ContentCopyEditorPage /></ProtectedRoute>} />
          <Route path="/content-library/copy-quiz/:assetId" element={<ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}><QuizCopyStartPage /></ProtectedRoute>} />
          <Route path="/classes" element={<ProtectedRoute requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}><ClassesPage /></ProtectedRoute>} />
          <Route path="/classes/join" element={<ProtectedRoute requiredRoles={[USER_ROLES.STUDENT]}><JoinClassPage /></ProtectedRoute>} />
          <Route path="/classes/:classId/roadmaps/:allocationId" element={<ProtectedRoute requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}><ClassAllocationWorkspacePage /></ProtectedRoute>} />
          <Route path="/classes/:classId" element={<ProtectedRoute requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}><ClassDetailPage /></ProtectedRoute>} />
          <Route path="/community/:id" element={<ViewRoadmapPage />} />
          <Route
            path="/billing"
            element={
              <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
                <Billing />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing/success"
            element={<PaymentSuccess />}
          />
          <Route
            path="/billing/cancel"
            element={<PaymentCancel />}
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute
                requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}
              >
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/storage"
            element={
              <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
                <Account sectionOverride="storage" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/subscription"
            element={
              <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
                <Account sectionOverride="subscription" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/ai-generations"
            element={
              <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
                <Account sectionOverride="ai-generations" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/:section"
            element={
              <ProtectedRoute
                requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}
              >
                <Account />
              </ProtectedRoute>
            }
          />

          <Route path="/forbidden" element={<Forbidden />} />
        </Route>

        <Route
          path="/roadmap/:id/published-preview"
          element={<ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}><PublishedRoadmapPreviewPage /></ProtectedRoute>}
        />
        <Route
          path="/roadmap/:id"
          element={
            <ProtectedRoute
              requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}
            >
              <ViewRoadmapPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/roadmap/:roadmapId/assignments/:assignmentId/submit"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.STUDENT]}>
              <AssignmentSubmissionPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/roadmap/:roadmapId/assignments/:assignmentId/submissions"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <AssignmentSubmissionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/roadmap/edt/:id"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <EditorRoadmapPage />
            </ProtectedRoute>
          }
        ></Route>
        <Route
          path="/assignments/student"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.STUDENT]}>
              <StudentAssignmentsWorkspacePage />
            </ProtectedRoute>
          }
        />
        <Route
            path="/assignments/new"
            element={
              <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
                <TeacherAssignmentsWorkspacePage />
              </ProtectedRoute>
            }
          />
          <Route
          path="/assignments/teacher"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <TeacherAssignmentsWorkspacePage />
            </ProtectedRoute>
          }
        />
          <Route path="/flashcards/teacher/new" element={<ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}><NewRoadmapFlashcardSetPage /></ProtectedRoute>} />
          <Route
          path="/flashcards/teacher"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <TeacherFlashcardsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/flashcards/student"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.STUDENT]}>
              <StudentFlashcardsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/flashcards/study/:sessionId"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.STUDENT]}>
              <FlashcardStudyPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/roadmap/ai-prev/:id"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <AIPreviewRoadmapPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/roadmap/generate"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <GenerateRoadmapPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/roadmap/generation/:jobId"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <GenerationProgressPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/roadmap/generation/history"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <GenerationHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/roadmap/:roadmapId/glossary"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}>
              <RoadmapGlossaryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quizzes/:quizId/questions"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <QuizQuestionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quizzes/:quizId/attempt"
          element={
            <ProtectedRoute
              requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}
            >
              <QuizAttemptProvider>
                <QuizAttemptPage />
              </QuizAttemptProvider>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quizzes/:quizId/results/:resultId"
          element={
            <ProtectedRoute
              requiredRoles={[USER_ROLES.STUDENT, USER_ROLES.TEACHER]}
            >
              <QuizResultPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quizzes/:quizId/analytics"
          element={
            <ProtectedRoute requiredRoles={[USER_ROLES.TEACHER]}>
              <QuizAnalyticsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/invite" element={<Register />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </motion.div>
      </AnimatePresence>
      </Suspense>
    </div>
  );
}

export default AppRoute;
