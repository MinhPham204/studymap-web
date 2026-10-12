import { AiOutlineFileDone, AiOutlineThunderbolt } from "react-icons/ai";
import {
  BsFileText,
  BsPeople,
  BsRocket,
} from "react-icons/bs";
import {
  FaRoad,
  FaGraduationCap,
  FaBrain,
  FaChartLine,
  FaUsers,
} from "react-icons/fa6";
import { MdOutlineEmail, MdOutlineTrackChanges } from "react-icons/md";
import { HiOutlineAcademicCap } from "react-icons/hi2";
import InteractiveDemo from "../components/InteractiveDemo/InteractiveDemo";

// Design tokens (obello system — blue retained as brand primary)
const t = {
  textPrimary: "#161616",
  textSecondary: "#8F8F8F",
  textMuted: "#8C8C8C",
  textDim: "#ABABAB",
  bg: "#F2F2F2",
  surface: "#D4D4D4",
  white: "#FFFFFF",
  blue: "#0369a1",
  blueDark: "#025a8a",
  blueDeep: "#023155",
  blueNavy: "#0c3d72",
  blueLight: "#66c3ff",
  green: "#10b981",
  font: 'Matter, -apple-system, Helvetica, system-ui, "Times New Roman", serif',
  ease: "cubic-bezier(0.19, 1, 0.22, 1)",
} as const;

const metrics = [
  { value: "2,400+", label: "Active Learners" },
  { value: "18,000+", label: "Roadmaps Created" },
  { value: "95%", label: "Goal Completion" },
  { value: "4.8 ★", label: "Average Rating" },
];

const featureChips = [
  { icon: <AiOutlineThunderbolt className="text-xl" />, title: "Lightning Fast", desc: "Optimized for speed" },
  { icon: <AiOutlineFileDone className="text-xl" />, title: "Best Practices", desc: "Built with modern standards" },
  { icon: <BsRocket className="text-xl" />, title: "Always Improving", desc: "Regular updates & new features" },
];

function HomePage() {
  return (
    <div
      className="flex flex-col justify-center items-center overflow-hidden"
      style={{ fontFamily: t.font, color: t.textPrimary }}
    >
      {/* ── Background grid ── */}
      <div className="absolute right-0 top-0 w-full h-[900px] -z-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[#e8f4fd] via-white to-[#dbeeff]" />
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.055]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="minor-grid" width="60" height="60" patternUnits="userSpaceOnUse">
              <path d="M 60 0 L 0 0 0 60" fill="none" stroke={t.blue} strokeWidth="0.5" />
            </pattern>
            <pattern id="major-grid" width="300" height="300" patternUnits="userSpaceOnUse">
              <rect width="300" height="300" fill="url(#minor-grid)" />
              <path d="M 300 0 L 0 0 0 300" fill="none" stroke={t.blue} strokeWidth="1.2" />
              <circle cx="0"   cy="0"   r="2.5" fill={t.blue} />
              <circle cx="300" cy="0"   r="2.5" fill={t.blue} />
              <circle cx="0"   cy="300" r="2.5" fill={t.blue} />
              <circle cx="300" cy="300" r="2.5" fill={t.blue} />
              <circle cx="150" cy="150" r="1.5" fill={t.blue} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#major-grid)" />
        </svg>
        <div className="absolute top-1/4 right-1/3 w-[520px] h-[520px] rounded-full bg-[#0369a1]/6 blur-[110px]" />
      </div>

      {/* ── Hero ── */}
      <div className="relative max-w-[860px] text-center my-14 z-10" style={{ color: t.textPrimary }}>

        {/* Social proof badge */}
        <div className="flex justify-center mb-6 animate-fade-in-down">
          <div
            className="inline-flex items-center gap-4 px-5 py-2 bg-white/80 backdrop-blur-sm shadow-sm"
            style={{
              borderRadius: "99px",
              border: `1px solid ${t.blue}33`,
              fontSize: "14px",
              color: t.textSecondary,
            }}
          >
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: t.green }} />
              2,400+ learners
            </span>
            <span className="w-px h-3.5" style={{ backgroundColor: t.surface }} />
            <span className="flex items-center gap-1.5">
              <FaChartLine className="w-3 h-3" style={{ color: t.blue }} />
              18,000+ roadmaps built
            </span>
          </div>
        </div>

        {/* Hero title */}
        <h1
          className="pb-10 animate-fade-in-up animate-delay-100 font-display"
          style={{ fontSize: "72px", lineHeight: 1.1, fontWeight: 600, color: t.textPrimary }}
        >
          Build your perfect{" "}
          <span className="relative inline-block">
            <em className="not-italic" style={{ color: t.blue }}>Learning Path</em>
            <div className="absolute left-1/2 -translate-x-1/2 translate-y-1 h-5">
              <svg width="454" height="12" viewBox="0 0 454 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M192.819 1.14924C171.49 1.54308 150.411 2.02734 129.856 2.55676C100.758 3.30569 71.6711 4.08046 42.7596 5.30716C33.6589 5.69454 24.417 5.93986 15.3732 6.42409C9.6961 6.72753 2.16836 7.16005 1.18043 7.25044C0.663711 7.30209 0.438283 7.37964 0.365441 7.40546C-0.14673 7.58624 -0.053278 7.76049 0.235814 7.89607C0.351906 7.95418 0.645468 8.09627 1.46039 8.11564C55.9599 9.43919 111.689 6.85666 166.254 6.5855C260.881 6.12064 358.375 7.96715 452.25 11.9959C453.07 12.0282 453.867 11.8667 453.98 11.6278C454.117 11.3954 453.525 11.1694 452.706 11.1372C358.671 7.10195 261.017 5.24898 166.209 5.72029C115.356 5.97209 63.4991 8.2383 12.5756 7.46355C13.7457 7.39898 14.893 7.33439 15.9401 7.27629C24.9475 6.79206 34.1506 6.5532 43.2149 6.16582C72.0649 4.93912 101.092 4.16436 130.152 3.42188C166.209 2.49217 203.836 1.69158 241.76 1.31711C255.326 1.37522 268.848 1.43335 282.369 1.50437C311.62 1.65933 341.007 2.11127 370.189 2.71816C378.976 2.9054 387.762 3.09907 396.549 3.26694C399.463 3.32504 406.975 3.49288 408.022 3.47997C409.319 3.46705 409.569 3.15718 409.592 3.10553C409.661 2.98932 409.615 2.8279 408.978 2.69231C408.909 2.67295 408.5 2.60834 407.589 2.5696C354.528 0.284066 297.871 -0.0967975 241.805 0.45199C182.666 0.213106 123.3 0.109757 64.3118 0C63.4673 0 62.7775 0.193718 62.7707 0.432602C62.7661 0.671486 63.4467 0.86521 64.2912 0.871666C107.004 0.949142 149.933 1.02657 192.819 1.14924Z"
                  fill={t.blue}
                />
              </svg>
            </div>
          </span>
        </h1>

        <p
          className="animate-fade-in-up animate-delay-200"
          style={{ fontSize: "20px", lineHeight: "31.2px", padding: "20px 40px", color: t.textSecondary, fontWeight: 400 }}
        >
          Create structured learning roadmaps, track your progress, and reach
          your goals with a platform built around clarity — not complexity.
        </p>

        {/* CTA Buttons */}
        <div className="flex justify-center gap-4 mt-6 animate-fade-in-up animate-delay-300" style={{ gap: "16px" }}>
          <a
            href="/auth/?section=sign-up"
            className="inline-flex items-center hover:-translate-y-px"
            style={{
              padding: "12px 32px",
              backgroundColor: t.blue,
              color: t.white,
              fontWeight: 500,
              fontSize: "14px",
              borderRadius: "8px",
              borderBottom: `2px solid ${t.blueDeep}`,
              transition: `opacity 0.3s ${t.ease}, transform 0.3s ${t.ease}, background 0.5s ${t.ease}`,
              textDecoration: "none",
            }}
            onMouseEnter={e => (e.currentTarget.style.backgroundColor = t.blueDark)}
            onMouseLeave={e => (e.currentTarget.style.backgroundColor = t.blue)}
          >
            Get Started Free
          </a>
          <a
            href="/dashboard"
            className="inline-flex items-center hover:-translate-y-px"
            style={{
              padding: "12px 32px",
              backgroundColor: "rgba(255,255,255,0.7)",
              backdropFilter: "blur(8px)",
              color: t.textPrimary,
              fontWeight: 500,
              fontSize: "14px",
              borderRadius: "8px",
              border: `1px solid ${t.blue}40`,
              transition: `opacity 0.3s ${t.ease}, transform 0.3s ${t.ease}, border-color 0.3s ${t.ease}`,
              textDecoration: "none",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.backgroundColor = t.white;
              e.currentTarget.style.borderColor = `${t.blue}80`;
            }}
            onMouseLeave={e => {
              e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.7)";
              e.currentTarget.style.borderColor = `${t.blue}40`;
            }}
          >
            View Roadmaps
          </a>
        </div>
      </div>

      {/* ── Hero images ── */}
      <div className="min-h-[804.83px] animate-fade-in-up animate-delay-400 z-10">
        <div className="relative flex justify-center">
          <img
            className="max-w-[1070.71px] shadow-2xl hover-lift"
            style={{ borderRadius: "14px", border: `1px solid ${t.blue}1a` }}
            src="https://res.cloudinary.com/duknvzvix/image/upload/v1769417324/doraemon-poster_fdm8ep.webp"
            alt="Roadmap Editor"
          />
          <img
            className="absolute top-[20px] left-0 -translate-x-2/3 max-h-[361.93px] shadow-xl animate-float"
            style={{ borderRadius: "8px", border: `1px solid ${t.blue}1a` }}
            src="https://res.cloudinary.com/duknvzvix/image/upload/v1763107411/Screenshot_2025-11-14_150254_j4i0xk.png"
            alt="Progress Tracking"
          />
          <img
            className="absolute bottom-0 right-0 translate-x-2/4 translate-y-1/3 max-h-[442.9px] shadow-xl animate-float"
            style={{ borderRadius: "8px", border: `1px solid ${t.blue}1a`, animationDelay: "1s" }}
            src="https://res.cloudinary.com/duknvzvix/image/upload/v1763108221/Screenshot_2025-11-14_151641_dkqsoa.png"
            alt="Learning Content"
          />
        </div>
      </div>

      {/* ── Metrics bar ── */}
      <div
        className="relative w-full mt-12 animate-fade-in-up animate-delay-500"
        style={{ backgroundColor: t.bg, borderTop: `1px solid ${t.blue}26`, borderBottom: `1px solid ${t.blue}26` }}
      >
        <div className="max-w-5xl mx-auto grid grid-cols-4 py-8" style={{ gap: 0 }}>
          {metrics.map((m, i) => (
            <div
              key={m.label}
              className="px-8 text-center"
              style={{
                borderRight: i < 3 ? `1px solid ${t.blue}26` : undefined,
                animationDelay: `${0.08 * i}s`,
              }}
            >
              <div
                className="font-display"
                style={{ fontSize: "48px", fontWeight: 300, color: t.blue, lineHeight: "55.968px" }}
              >
                {m.value}
              </div>
              <div
                style={{
                  fontSize: "8px",
                  textTransform: "uppercase",
                  letterSpacing: "0.18em",
                  color: t.textDim,
                  marginTop: "4px",
                }}
              >
                {m.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Feature cards grid ── */}
      <div
        className="w-full flex flex-col items-center px-6"
        style={{ backgroundColor: t.bg, color: t.textPrimary, paddingTop: "40px", paddingBottom: "40px" }}
      >
        <div className="w-full max-w-[1140px]">

          {/* Section header */}
          <div className="text-center mb-8 animate-fade-in-up" style={{ marginBottom: "32px" }}>
            <span
              className="inline-flex items-center gap-2 cursor-default"
              style={{
                padding: "4px 12px",
                borderRadius: "99px",
                backgroundColor: `${t.blue}14`,
                color: t.blue,
                fontSize: "14px",
                fontWeight: 500,
                border: `1px solid ${t.blue}33`,
                marginBottom: "16px",
                display: "inline-flex",
                gap: "8px",
              }}
            >
              <FaRoad className="w-3 h-3" />
              Why Choose Us
            </span>
            <h2
              className="font-display tracking-tight"
              style={{
                marginTop: "16px",
                fontSize: "48px",
                lineHeight: "55.968px",
                fontWeight: 600,
                color: t.textPrimary,
              }}
            >
              Your Learning Journey Starts Here
            </h2>
            <p
              style={{
                marginTop: "16px",
                color: t.textMuted,
                fontSize: "14px",
                lineHeight: "22.5px",
                maxWidth: "672px",
                margin: "16px auto 0",
              }}
            >
              Everything you need to create, manage, and track your learning
              roadmaps — with collaboration built in from day one.
            </p>
          </div>

          {/* Bento grid */}
          <div className="grid grid-cols-4 gap-6 grid-rows-[repeat(5,120px)]">

            {/* Video card */}
            <div className="col-span-4 md:col-span-1 lg:col-span-2 row-span-2 animate-fade-in-up animate-delay-100">
              <div
                className="h-full flex flex-col justify-center items-center hover-lift"
                style={{
                  borderRadius: "14px",
                  backgroundColor: t.white,
                  padding: "24px",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                  border: `1px solid ${t.surface}`,
                  transition: `transform 0.3s ${t.ease}, box-shadow 0.3s ${t.ease}`,
                }}
              >
                <div
                  className="aspect-video w-full h-full flex items-center justify-center"
                  style={{
                    borderRadius: "8px",
                    backgroundColor: `${t.blue}0f`,
                    border: `1px solid ${t.blue}1a`,
                  }}
                >
                  <button
                    className="rounded-full hover:scale-110"
                    style={{
                      padding: "16px",
                      backgroundColor: t.blue,
                      boxShadow: `0 8px 24px ${t.blue}40`,
                      transition: `transform 0.3s ${t.ease}`,
                      border: "none",
                      cursor: "pointer",
                    }}
                  >
                    <span className="text-white text-xl">▶</span>
                  </button>
                </div>
                <p style={{ marginTop: "16px", fontSize: "14px", color: t.textMuted }}>
                  See how to create your first learning roadmap
                </p>
              </div>
            </div>

            {/* Stat card */}
            <div className="col-span-4 md:col-span-1 lg:col-span-1 row-span-3 animate-fade-in-up animate-delay-200">
              <div
                className="h-full flex flex-col justify-between hover-lift"
                style={{
                  borderRadius: "14px",
                  backgroundColor: t.white,
                  padding: "24px",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                  border: `1px solid ${t.surface}`,
                  borderLeft: `4px solid ${t.blue}`,
                  transition: `transform 0.3s ${t.ease}, box-shadow 0.3s ${t.ease}`,
                }}
              >
                <div className="font-display" style={{ fontSize: "64px", fontWeight: 300, color: t.blue, lineHeight: 1 }}>95%</div>
                <div>
                  <div style={{ fontSize: "8px", textTransform: "uppercase", letterSpacing: "0.18em", color: t.textDim, marginBottom: "8px" }}>
                    Learning Success
                  </div>
                  <p style={{ fontSize: "14px", color: t.textSecondary, lineHeight: "22.5px" }}>
                    Students who follow structured roadmaps achieve their goals
                    faster and more consistently.
                  </p>
                </div>
              </div>
            </div>

            {/* AI Content card */}
            <div className="col-span-4 md:col-span-1 lg:col-span-1 row-span-2 animate-fade-in-up animate-delay-300">
              <div
                className="h-full flex flex-col justify-between hover-lift"
                style={{
                  borderRadius: "14px",
                  backgroundColor: t.white,
                  padding: "20px",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                  border: `1px solid ${t.surface}`,
                  textAlign: "justify",
                  transition: `transform 0.3s ${t.ease}, box-shadow 0.3s ${t.ease}`,
                }}
              >
                <div
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "8px",
                    backgroundColor: `${t.blue}1a`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: "12px",
                    border: `1px solid ${t.blue}26`,
                  }}
                >
                  <FaBrain className="w-5 h-5" style={{ color: t.blue }} />
                </div>
                <div>
                  <h3 style={{ fontWeight: 600, fontSize: "16px", marginBottom: "8px", color: t.textPrimary }}>Smart Content Generation</h3>
                  <p style={{ fontSize: "14px", color: t.textMuted, lineHeight: "22.5px" }}>
                    Generate and structure learning content with intelligent assistance.
                  </p>
                </div>
              </div>
            </div>

            {/* Infinity card */}
            <div className="col-span-4 md:col-span-1 lg:col-span-1 row-span-3 animate-fade-in-up animate-delay-400">
              <div
                className="flex flex-col justify-between h-full hover-lift"
                style={{
                  borderRadius: "14px",
                  backgroundColor: t.blueNavy,
                  padding: "24px",
                  boxShadow: "0 4px 16px rgba(0,0,0,0.15)",
                  color: t.white,
                  transition: `transform 0.3s ${t.ease}, box-shadow 0.3s ${t.ease}`,
                }}
              >
                <div className="font-display" style={{ fontSize: "48px", fontWeight: 300, color: t.blueLight }}>∞</div>
                <div>
                  <div style={{ marginTop: "24px", fontSize: "24px", fontWeight: 600, lineHeight: "36px" }}>Roadmaps</div>
                  <p style={{ marginTop: "12px", fontSize: "14px", lineHeight: "22.5px", opacity: 0.8 }}>
                    Create unlimited learning paths with customizable nodes,
                    progress tracking, and rich content.
                  </p>
                </div>
              </div>
            </div>

            {/* Feature cards — Collaboration, Progress, Rich Content */}
            {[
              { icon: <BsPeople className="w-5 h-5" />, title: "Real-time Collaboration", desc: "Work together with your team on shared roadmaps.", delay: "animate-delay-200" },
              { icon: <MdOutlineTrackChanges className="w-5 h-5" />, title: "Progress Tracking", desc: "Track your learning progress with visual indicators.", delay: "animate-delay-300" },
              { icon: <HiOutlineAcademicCap className="w-5 h-5" />, title: "Rich Learning Content", desc: "Add videos, images, code snippets, and more to your roadmaps.", delay: "animate-delay-400" },
            ].map(({ icon, title, desc, delay }) => (
              <div key={title} className={`col-span-4 md:col-span-1 lg:col-span-1 row-span-2 animate-fade-in-right ${delay}`}>
                <div
                  className="h-full flex flex-col justify-between hover-lift"
                  style={{
                    borderRadius: "14px",
                    backgroundColor: t.white,
                    padding: "20px",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                    border: `1px solid ${t.surface}`,
                    transition: `transform 0.3s ${t.ease}, box-shadow 0.3s ${t.ease}`,
                  }}
                >
                  <div
                    style={{
                      width: "48px",
                      height: "48px",
                      borderRadius: "8px",
                      backgroundColor: `${t.blue}1a`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: "12px",
                      border: `1px solid ${t.blue}26`,
                      color: t.blue,
                    }}
                  >
                    {icon}
                  </div>
                  <div>
                    <h3 style={{ fontWeight: 600, fontSize: "16px", marginBottom: "8px", color: t.textPrimary }}>{title}</h3>
                    <p style={{ fontSize: "14px", color: t.textMuted, lineHeight: "22.5px" }}>{desc}</p>
                  </div>
                </div>
              </div>
            ))}

            {/* Chip cards — Smart Notes, Share & Export */}
            {[
              { icon: <BsFileText />, title: "Smart Notes", desc: "Rich text editor built in", delay: "animate-delay-500" },
              { icon: <MdOutlineEmail />, title: "Share & Export", desc: "Share roadmaps with anyone", delay: "animate-delay-600" },
            ].map(({ icon, title, desc, delay }) => (
              <div key={title} className={`col-span-4 md:col-span-1 lg:col-span-1 row-span-1 animate-fade-in-up ${delay}`}>
                <div
                  className="h-full flex items-center hover-lift"
                  style={{
                    borderRadius: "8px",
                    backgroundColor: t.white,
                    padding: "16px",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                    border: `1px solid ${t.surface}`,
                    gap: "12px",
                    transition: `transform 0.3s ${t.ease}, box-shadow 0.3s ${t.ease}`,
                  }}
                >
                  <div
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "8px",
                      backgroundColor: `${t.blue}1a`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: `1px solid ${t.blue}26`,
                      color: t.blue,
                      flexShrink: 0,
                    }}
                  >
                    {icon}
                  </div>
                  <div>
                    <h3 style={{ fontWeight: 500, fontSize: "14px", color: t.textPrimary }}>{title}</h3>
                    <p style={{ fontSize: "14px", color: t.textMuted }}>{desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom chips */}
          <div className="flex flex-wrap justify-center" style={{ marginTop: "32px", gap: "16px" }}>
            {featureChips.map(({ icon, title, desc }, i) => (
              <div
                key={title}
                className={`hover-lift animate-fade-in-up animate-delay-${(i + 3) * 100}`}
                style={{
                  borderRadius: "8px",
                  backgroundColor: t.white,
                  padding: "16px",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                  border: `1px solid ${t.surface}`,
                  minWidth: "280px",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  transition: `transform 0.3s ${t.ease}, box-shadow 0.3s ${t.ease}`,
                }}
              >
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "8px",
                    backgroundColor: `${t.blue}1a`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: `1px solid ${t.blue}26`,
                    color: t.blue,
                    flexShrink: 0,
                  }}
                >
                  {icon}
                </div>
                <div>
                  <h3 style={{ fontWeight: 500, fontSize: "14px", color: t.textPrimary }}>{title}</h3>
                  <p style={{ fontSize: "14px", color: t.textMuted }}>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Interactive Demo ── */}
      <div className="w-full px-6" style={{ paddingTop: "80px", paddingBottom: "80px" }}>
        <div className="max-w-6xl mx-auto">

          {/* Section header */}
          <div className="text-center animate-fade-in-up" style={{ marginBottom: "48px" }}>
            <span
              className="inline-flex items-center"
              style={{
                padding: "8px 16px",
                borderRadius: "99px",
                backgroundColor: `${t.blue}14`,
                border: `1px solid ${t.blue}33`,
                color: t.blue,
                fontSize: "14px",
                marginBottom: "16px",
                display: "inline-flex",
                gap: "8px",
              }}
            >
              <FaUsers className="w-4 h-4" />
              Try It Yourself
            </span>
            <h2
              className="font-display"
              style={{ fontSize: "48px", lineHeight: "55.968px", fontWeight: 600, color: t.textPrimary, marginBottom: "16px" }}
            >
              Interactive Roadmap Demo
            </h2>
            <p style={{ color: t.textMuted, maxWidth: "672px", margin: "0 auto", fontSize: "14px", lineHeight: "22.5px" }}>
              Experience the roadmap builder firsthand. Drag nodes around,
              zoom in/out, and click topics to mark them complete.
            </p>
          </div>

          <div className="animate-fade-in-up animate-delay-200">
            <InteractiveDemo />
          </div>

          {/* CTA after demo */}
          <div className="text-center animate-fade-in-up animate-delay-300" style={{ marginTop: "40px" }}>
            <p style={{ color: t.textMuted, marginBottom: "16px", fontSize: "14px" }}>
              Ready to create your own learning journey?
            </p>
            <a
              href="/auth/?section=sign-up"
              className="inline-flex items-center gap-2 hover:-translate-y-px"
              style={{
                padding: "12px 24px",
                backgroundColor: t.blue,
                color: t.white,
                fontWeight: 500,
                fontSize: "14px",
                borderRadius: "8px",
                borderBottom: `2px solid ${t.blueDeep}`,
                transition: `opacity 0.3s ${t.ease}, transform 0.3s ${t.ease}, background 0.5s ${t.ease}`,
                textDecoration: "none",
                gap: "8px",
              }}
              onMouseEnter={e => (e.currentTarget.style.backgroundColor = t.blueDark)}
              onMouseLeave={e => (e.currentTarget.style.backgroundColor = t.blue)}
            >
              <FaGraduationCap className="w-4 h-4" />
              Start Building Now
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default HomePage;
