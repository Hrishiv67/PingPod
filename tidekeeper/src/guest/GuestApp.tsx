import { useState } from "react";
import { useNightTheme, useStore } from "../lib/useStore.ts";
import { Link } from "../lib/router.tsx";
import { Icon, type IconName } from "../components/ui.tsx";
import { Arrival, LevelStep, ShellStep } from "./Onboarding.tsx";
import { Today } from "./Today.tsx";
import { ReefTab } from "./ReefTab.tsx";
import { MyStay } from "./MyStay.tsx";

// The guest's phone. No account: the room card's QR opens this, one tap starts
// the stay, two short screens explain it, then three tabs.

const INTRO_KEY = "tidekeeper-intro-v1";

function readIntro(): string | null {
  try {
    return localStorage.getItem(INTRO_KEY);
  } catch {
    return null;
  }
}

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Today", icon: "today" },
  { to: "/reef", label: "The reef", icon: "reef" },
  { to: "/stay", label: "My stay", icon: "stay" },
];

function TabBar({ path }: { path: string }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => {
        const on = path === t.to;
        return (
          <Link key={t.to} to={t.to} className={`tab${on ? " is-on" : ""}`} aria-current={on ? "page" : undefined}>
            <Icon name={t.icon} size={24} />
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function GuestApp({ path }: { path: string }) {
  const { state, me } = useStore();
  useNightTheme();
  const [intro, setIntro] = useState(readIntro);
  const [step, setStep] = useState<"shell" | "level">("shell");
  const stay = me ? state.stays.find((s) => s.id === me) : undefined;

  if (!stay) return <Arrival onBegin={() => setStep("shell")} />;

  if (intro !== stay.id) {
    if (step === "shell") return <ShellStep key="shell" stay={stay} onNext={() => setStep("level")} />;
    return (
      <LevelStep
        key="level"
        stay={stay}
        onDone={() => {
          try {
            localStorage.setItem(INTRO_KEY, stay.id);
          } catch {
            // private mode: the intro just shows again next time
          }
          setIntro(stay.id);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return (
    <div className="guest">
      {path === "/reef" ? (
        <ReefTab key="reef" stay={stay} />
      ) : path === "/stay" ? (
        <MyStay key="stay" stay={stay} />
      ) : (
        <Today key="today" stay={stay} />
      )}
      <TabBar path={path} />
    </div>
  );
}
