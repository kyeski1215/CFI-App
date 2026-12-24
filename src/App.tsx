import { Suspense, lazy, useEffect } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Icon } from "./components/ui";
import { syncConfigured, useMyCards, useSync } from "./lib/sync";
import { useCollection } from "./lib/store";
import { applyUpdate, useUpdateAvailable } from "./lib/updates";
import Roster from "./pages/Roster";
import StudentPage from "./pages/StudentPage";
import ResetPrompt from "./components/ResetPrompt";
import SignInGate from "./components/SignInGate";
import TabDot from "./components/TabDot";
import CelebrationLayer from "./components/Celebrate";

// Less-used pages load on first visit so the app starts faster.
const MyTraining = lazy(() => import("./pages/MyTraining"));
const StudentNext = lazy(() => import("./pages/student/Next"));
const StudentReview = lazy(() => import("./pages/student/Review"));
const StudentProgress = lazy(() => import("./pages/student/Progress"));
const StudentLearn = lazy(() => import("./pages/student/Learn"));
const StudentAirplanes = lazy(() => import("./pages/student/Airplanes"));
const StudentChairFly = lazy(() => import("./pages/student/ChairFly"));
const StudentPreview = lazy(() => import("./pages/student/Preview"));
const More = lazy(() => import("./pages/More"));
const ImportLogbook = lazy(() => import("./pages/ImportLogbook"));
const ImportCleanup = lazy(() => import("./pages/ImportCleanup"));
const Mocks = lazy(() => import("./pages/Mocks"));
const MockRide = lazy(() => import("./pages/MockRide"));
const RegLogger = lazy(() => import("./pages/RegLogger"));
const Resources = lazy(() => import("./pages/Resources"));
const Settings = lazy(() => import("./pages/Settings"));

// Adding a new module = add a route + an entry in these lists.
const MAIN = [
  { to: "/students", label: "Roster", icon: Icon.roster },
  { to: "/mocks", label: "Checkrides", icon: Icon.mock },
  { to: "/regs", label: "Regs", icon: Icon.regs },
  { to: "/resources", label: "Resources", icon: Icon.resources },
];
// Desktop sidebar extras; on phones these live under More.
const SIDE_EXTRA = [
  { to: "/settings", label: "Settings", icon: Icon.settings },
];
// What a student who signs in (and has no roster of their own) sees.
const STUDENT_NAV = [
  { to: "/me", label: "Today", icon: Icon.next },
  { to: "/me/learn", label: "Course", icon: Icon.resources },
  { to: "/me/chairfly", label: "Chair fly", icon: Icon.plane },
  { to: "/me/review", label: "Debriefs", icon: Icon.chat },
  { to: "/me/progress", label: "Me", icon: Icon.chart },
];
// Videos, links and aircraft live inside the Course tab for students.
const STUDENT_MORE = [
  { to: "/settings", label: "Settings", icon: Icon.settings },
];

export default function App() {
  const loc = useLocation();
  const sync = useSync();
  const updateReady = useUpdateAvailable();
  const { cards } = useMyCards();
  const students = useCollection("students");
  const studentMode = cards.length > 0 && students.length === 0;
  const studentMore = STUDENT_MORE;
  const side = studentMode ? [...STUDENT_NAV, ...studentMore] : [...MAIN, ...(cards.length ? [{ to: "/me", label: "My training", icon: Icon.roster }] : []), ...SIDE_EXTRA];
  // Students have five tabs and no More; Settings is a link on their Me tab.
  const tabs = studentMode ? STUDENT_NAV : [...MAIN, { to: "/more", label: "More", icon: Icon.more }];
  const home = studentMode ? "/me" : "/students";
  // A new page starts at the top (the browser otherwise keeps the last page's scroll position).
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  // Not signed in: the sign-in screen comes first.
  if (syncConfigured && !sync.ready) return <div className="gate" />;
  if (syncConfigured && !sync.session) return <SignInGate />;
  return (
    <div className="app">
      <nav className="sidenav" aria-label="Main">
        <div className="brand">
          <img src="icon.svg" alt="" /> Dual Given
        </div>
        {side.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === "/me"}>
            <n.icon /> {n.label}
          </NavLink>
        ))}
        <div className="foot muted">
          <span className={"sync-dot " + sync.status} />{" "}
          {sync.status === "off" ? "On this device" : sync.session ? `Sync: ${sync.status}` : "Not signed in"}
        </div>
      </nav>
      <main className="main">
        {updateReady && (
          <div className="updatebar" role="status">
            <span>A new version of the app is ready.</span>
            <button className="btn primary sm" onClick={applyUpdate}>Update now</button>
          </div>
        )}
        <Suspense fallback={<div className="page"><div className="muted small">Loading…</div></div>}>
        <div key={loc.pathname} className="routefade">
        <Routes>
          <Route path="/" element={<Navigate to={home} replace />} />
          <Route path="/students" element={<Roster />} />
          <Route path="/students/:id" element={<StudentPage />} />
          <Route path="/import" element={<ImportLogbook />} />
          <Route path="/import/fix" element={<ImportCleanup />} />
          <Route path="/mocks" element={<Mocks />} />
          <Route path="/mocks/:id" element={<MockRide />} />
          <Route path="/regs" element={<RegLogger />} />
          <Route path="/aircraft" element={<Navigate to="/resources?tab=aircraft" replace />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/me" element={studentMode ? <StudentNext /> : <MyTraining />} />
          <Route path="/me/review" element={<StudentReview />} />
          <Route path="/me/study/*" element={<Navigate to="/me/learn" replace />} />
          <Route path="/me/progress" element={<StudentProgress />} />
          <Route path="/me/learn" element={<StudentLearn />} />
          <Route path="/me/airplanes" element={<StudentAirplanes />} />
          <Route path="/me/chairfly" element={<StudentChairFly />} />
          <Route path="/me/chairfly/:deck" element={<StudentChairFly />} />
          <Route path="/preview/:id" element={<StudentPreview />} />
          <Route path="/preview/:id/:tab" element={<StudentPreview />} />
          <Route path="/preview/:id/:tab/:deck" element={<StudentPreview />} />
          <Route path="/more" element={<More student={studentMode} />} />
          <Route path="/settings" element={<Settings student={studentMode} />} />
          <Route path="*" element={<Navigate to={home} replace />} />
        </Routes>
        </div>
        </Suspense>
      </main>
      <ResetPrompt />
      <CelebrationLayer />
      <nav className="tabbar" aria-label="Main" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
        {tabs.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === "/me"} className={({ isActive }) => (isActive || (n.to === "/more" && (studentMode ? /^#\/(resources|settings)/ : /^#\/(settings|me)/).test(location.hash)) ? "active" : "")}>
            <n.icon />
            {n.label}
            {studentMode && <TabDot to={n.to} />}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
