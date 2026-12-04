import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import DirectionalTabPanel from "../components/Transitions/DirectionalTabPanel";
import type { IconType } from "react-icons";
import {
  HiArrowRight,
  HiCheck,
  HiOutlineCalendarDays,
  HiOutlineChatBubbleLeftRight,
  HiOutlineDocumentText,
  HiOutlineSparkles,
  HiOutlineSquare2Stack,
  HiOutlineUserGroup,
} from "react-icons/hi2";
import { MdOutlineMap } from "react-icons/md";
import InteractiveDemo from "../components/InteractiveDemo/InteractiveDemo";
import { HeroShowcase, StudentLearningMock, TeacherReviewMock } from "../components/Home/ProductMocks";
import SubjectGallery from "../components/Home/SubjectGallery";
import learningBook from "../assets/home/learning-book.jpg";
import { USER_ROLES } from "../constants/app-config";
import { useKeycloak } from "../lib/keycloak-provider";
import { useAppSelector } from "../store/hooks";

const container = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2";
const primaryButton = `inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent-500 px-6 text-sm font-semibold text-white transition-colors duration-200 hover:bg-accent-600 ${focusRing}`;
const secondaryButton = `inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-6 text-sm font-semibold text-[var(--foreground)] transition-colors duration-200 hover:border-accent-500 hover:text-accent-500 ${focusRing}`;

const heroHighlights = [
  "AI questions reviewed by teachers before students see them",
  "Deadlines and progress tracked per class",
  "Notes, flashcards and saved items in one learning space",
];

const steps = [
  {
    title: "Build the roadmap",
    body: "Lay out topics as connected nodes, attach resources, videos and rich notes, then publish when the draft is ready.",
    tool: "Roadmap editor",
  },
  {
    title: "Check understanding",
    body: "Generate questions from a node's content with AI. Teachers edit and approve them before anything reaches students.",
    tool: "AI knowledge check",
  },
  {
    title: "Follow progress",
    body: "Assign roadmaps to classes and groups with deadlines, then see who is on track and who needs a nudge.",
    tool: "Classes & deadlines",
  },
];

const roleTabs = [
  {
    id: "teachers",
    label: "For teachers",
    heading: "Plan once, teach every class",
    points: [
      "Draft and publish roadmaps, keeping students on the published version",
      "Generate quizzes and flashcards with AI, then review every question",
      "Assign work to classes and groups with clear deadlines",
      "Reuse materials from your content library",
    ],
    mock: <TeacherReviewMock />,
  },
  {
    id: "students",
    label: "For students",
    heading: "Always know what to learn next",
    points: [
      "Follow assigned roadmaps one topic at a time",
      "Take knowledge checks and see your results",
      "Keep notes, bookmarks and review items in My Learning",
      "Study with flashcards and ask questions in the community",
    ],
    mock: <StudentLearningMock />,
  },
] as const;

const features: { icon: IconType; title: string; body: string }[] = [
  { icon: MdOutlineMap, title: "Roadmap editor", body: "Connected nodes, resources and rich content, with drafts kept separate from what students see." },
  { icon: HiOutlineSparkles, title: "AI knowledge checks", body: "Questions generated from your material and approved by a teacher before they are published." },
  { icon: HiOutlineCalendarDays, title: "Classes & deadlines", body: "Invite students, organise groups and give each assignment its own due date." },
  { icon: HiOutlineDocumentText, title: "My Learning", body: "One place for a student's progress, notes, bookmarks and topics marked for review." },
  { icon: HiOutlineSquare2Stack, title: "Flashcards", body: "Turn roadmap content into flashcard sets and study them in focused sessions." },
  { icon: HiOutlineChatBubbleLeftRight, title: "Community", body: "Share roadmaps, ask questions and learn from what other learners publish." },
];

function SectionHeading({ id, eyebrow, title, children, align = "center" }: { id?: string; eyebrow: string; title: string; children?: ReactNode; align?: "center" | "left" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      <p className="text-sm font-semibold uppercase tracking-wider text-primary-700">{eyebrow}</p>
      <h2 id={id} className="mt-3 font-sans font-extrabold tracking-tight text-3xl leading-tight text-[var(--foreground)] sm:text-4xl lg:text-[2.75rem]">{title}</h2>
      {children && <p className="mt-4 text-base leading-relaxed text-[var(--foreground-muted)] sm:text-lg">{children}</p>}
    </div>
  );
}

function RoleTabs() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const last = roleTabs.length - 1;
    const next =
      event.key === "Home" ? 0
        : event.key === "End" ? last
          : event.key === "ArrowRight" ? (active === last ? 0 : active + 1)
            : (active === 0 ? last : active - 1);
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const tab = roleTabs[active];

  return (
    <div className="mt-10">
      <div role="tablist" aria-label="Who StudyMap is for" className="mx-auto flex w-fit rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1">
        {roleTabs.map((item, index) => (
          <button
            key={item.id}
            ref={(element) => { tabRefs.current[index] = element; }}
            id={`role-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-controls={`role-panel-${item.id}`}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={onKeyDown}
            className={`h-10 rounded-full px-5 text-sm font-semibold transition-colors duration-200 ${focusRing} ${
              index === active
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <DirectionalTabPanel activeIndex={active} className="mt-10">
      <div
        id={`role-panel-${tab.id}`}
        role="tabpanel"
        aria-labelledby={`role-tab-${tab.id}`}
        className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16"
      >
        <div>
          <h3 className="text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">{tab.heading}</h3>
          <ul className="mt-6 flex flex-col gap-4">
            {tab.points.map((point) => (
              <li key={point} className="flex gap-3 text-base leading-relaxed text-[var(--foreground-muted)]">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700">
                  <HiCheck aria-hidden="true" className="h-4 w-4" />
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>{tab.mock}</div>
      </div>
      </DirectionalTabPanel>
    </div>
  );
}

function HomePage() {
  const { keycloak } = useKeycloak();
  const profile = useAppSelector((state) => state.auth.user.profile);
  const isTeacher = profile?.role === USER_ROLES.TEACHER;

  const handleLogin = () => {
    void keycloak.login({ redirectUri: `${window.location.origin}/dashboard` });
  };

  const primaryCta = profile ? (
    <Link to="/dashboard" className={primaryButton}>
      Open my roadmaps
      <HiArrowRight aria-hidden="true" className="h-4 w-4" />
    </Link>
  ) : (
    <button type="button" onClick={handleLogin} className={primaryButton}>
      Get started
      <HiArrowRight aria-hidden="true" className="h-4 w-4" />
    </button>
  );

  const secondaryCta = profile ? (
    <Link to={isTeacher ? "/classes" : "/my-learning"} className={secondaryButton}>
      {isTeacher ? "Go to my classes" : "Go to My Learning"}
    </Link>
  ) : (
    <Link to="/community" className={secondaryButton}>
      <HiOutlineUserGroup aria-hidden="true" className="h-4 w-4" />
      Explore the community
    </Link>
  );

  return (
    <main className="bg-[var(--background)] text-[var(--foreground)]">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--surface)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)] opacity-60"
        />
        <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-primary-100/70 blur-3xl" />

        <div className={`${container} relative pb-16 pt-12 sm:pb-20 sm:pt-16`}>
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-800">
              For teachers &amp; students
            </p>
            <h1 className="mt-5 font-sans font-extrabold text-[2.5rem] leading-[1.08] tracking-tight text-[var(--foreground)] sm:text-5xl lg:text-[3.75rem]">
              Turn any subject into a roadmap your class can <em className="text-accent-500">finish</em>.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--foreground-muted)]">
              StudyMap brings roadmaps, AI-assisted knowledge checks and class progress into one place. Teachers plan and review; students learn one step at a time.
            </p>
            <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:flex-row">
              {primaryCta}
              {secondaryCta}
            </div>
            <ul className="mt-8 flex flex-col gap-2.5 text-left lg:flex-row lg:justify-center lg:gap-6">
              {heroHighlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-[var(--foreground-muted)]">
                  <HiCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary-700" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-12">
            <HeroShowcase />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-it-works" className="py-20 sm:py-24">
        <div className={container}>
          <SectionHeading id="how-it-works" eyebrow="How it works" title="From lesson plan to real progress">
            Three steps that connect what you teach with what students actually complete.
          </SectionHeading>
          <ol className="mt-12 grid gap-5 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="relative flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7">
                <span className="font-sans font-extrabold text-4xl leading-none text-primary-600">{String(index + 1).padStart(2, "0")}</span>
                <h3 className="mt-5 text-lg font-bold text-[var(--foreground)]">{step.title}</h3>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-[var(--foreground-muted)]">{step.body}</p>
                <span className="mt-6 inline-flex w-fit items-center rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--foreground-muted)]">
                  {step.tool}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Roles */}
      <section aria-labelledby="roles-heading" className="border-y border-[var(--border)] bg-[var(--surface)] py-20 sm:py-24">
        <div className={container}>
          <SectionHeading id="roles-heading" eyebrow="Two roles, one workspace" title="Built for both sides of the classroom" />
          <RoleTabs />
        </div>
      </section>

      {/* Subjects */}
      <section aria-labelledby="subjects-heading" className="py-20 sm:py-24">
        <div className={container}>
          <SectionHeading id="subjects-heading" eyebrow="Any subject" title="One workspace for every class">
            From mathematics to music, organise each course as a roadmap your students can follow.
          </SectionHeading>
          <SubjectGallery />
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="features-heading" className="border-t border-[var(--border)] bg-[var(--surface)] py-20 sm:py-24">
        <div className={container}>
          <SectionHeading id="features-heading" eyebrow="Features" title="Everything a course needs, in one place" />
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <li key={feature.title} className="bg-[var(--surface)] p-6 sm:p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <feature.icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-base font-bold text-[var(--foreground)]">{feature.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[var(--foreground-muted)]">{feature.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Interactive demo */}
      <section aria-labelledby="demo-heading" className="border-t border-[var(--border)] bg-[var(--surface)] py-20 sm:py-24">
        <div className={container}>
          <SectionHeading id="demo-heading" eyebrow="Try it" title="Play with a roadmap canvas" align="left">
            Drag nodes, zoom in and out, and click a topic to mark it complete.
          </SectionHeading>
          <div className="mt-10 hidden md:block">
            <InteractiveDemo />
          </div>
          <p className="mt-8 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] p-5 text-sm text-[var(--foreground-muted)] md:hidden">
            The interactive canvas works best on a tablet or desktop screen. Open StudyMap on a larger screen to try it.
          </p>
        </div>
      </section>

      {/* Final call to action */}
      <section className="py-20 sm:py-24">
        <div className={container}>
          <div className="relative overflow-hidden rounded-3xl bg-accent-900 px-6 py-14 text-center sm:px-12 sm:py-16 lg:grid lg:grid-cols-[1fr_auto] lg:items-center lg:gap-12 lg:px-16 lg:text-left">
            <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-accent-500/40 blur-3xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-primary-500/25 blur-3xl" />
            <div className="relative mx-auto max-w-2xl lg:mx-0">
              <h2 className="font-sans font-extrabold tracking-tight text-3xl leading-tight text-white sm:text-4xl">Ready to map your next course?</h2>
              <p className="mt-4 text-base leading-relaxed text-accent-100 sm:text-lg">
                {profile
                  ? "Pick up where you left off: your roadmaps, classes and learning space are waiting."
                  : "Log in to open your roadmaps, classes and learning space."}
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                {profile ? (
                  <Link to="/dashboard" className={`inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-accent-900 transition-colors duration-200 hover:bg-accent-50 ${focusRing} focus-visible:ring-offset-accent-900`}>
                    Open my roadmaps
                    <HiArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                ) : (
                  <button type="button" onClick={handleLogin} className={`inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-accent-900 transition-colors duration-200 hover:bg-accent-50 ${focusRing} focus-visible:ring-offset-accent-900`}>
                    Get started
                    <HiArrowRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                )}
                <Link to="/community" className={`inline-flex h-12 items-center justify-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition-colors duration-200 hover:bg-white/10 ${focusRing} focus-visible:ring-offset-accent-900`}>
                  Explore the community
                </Link>
              </div>
            </div>
            <img
              src={learningBook}
              alt=""
              width={640}
              height={640}
              loading="lazy"
              className="relative hidden h-64 w-64 rotate-3 rounded-3xl object-cover shadow-2xl lg:block"
            />
          </div>
        </div>
      </section>
    </main>
  );
}

export default HomePage;
