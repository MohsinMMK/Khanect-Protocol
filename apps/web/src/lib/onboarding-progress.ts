export const ONBOARDING_PROGRESS_STORAGE_KEY = "khanect:onboarding-progress:v1";

export interface OnboardingProgress {
  version: 1;
  visitedSampleWorkflow: boolean;
  ranChecks: boolean;
  viewedOutputs: boolean;
}

export type OnboardingProgressMarker = "visitedSampleWorkflow" | "ranChecks" | "viewedOutputs";

export type OnboardingProgressStepId =
  | "connect_website"
  | "describe_workflow"
  | "generate_outputs"
  | "review_evidence";

export type OnboardingProgressStatus = "complete" | "current" | "upcoming";

export interface OnboardingChecklistStep {
  id: OnboardingProgressStepId;
  status: OnboardingProgressStatus;
}

export interface DashboardContinueState {
  title: string;
  description: string;
  action: {
    label: string;
    href: string;
    variant: "primary" | "outline";
  };
  completed: boolean;
}

export interface OnboardingProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createDefaultOnboardingProgress(): OnboardingProgress {
  return {
    version: 1,
    visitedSampleWorkflow: false,
    ranChecks: false,
    viewedOutputs: false,
  };
}

function getBrowserStorage(): OnboardingProgressStorage | undefined {
  if (typeof window === "undefined") return undefined;

  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function normalizeOnboardingProgress(value: unknown): OnboardingProgress {
  if (!value || typeof value !== "object") return createDefaultOnboardingProgress();

  const record = value as Partial<Record<keyof OnboardingProgress, unknown>>;

  if (record.version !== 1) return createDefaultOnboardingProgress();

  return {
    version: 1,
    visitedSampleWorkflow: record.visitedSampleWorkflow === true,
    ranChecks: record.ranChecks === true,
    viewedOutputs: record.viewedOutputs === true,
  };
}

export function readOnboardingProgress(
  storage: OnboardingProgressStorage | undefined = getBrowserStorage(),
): OnboardingProgress {
  if (!storage) return createDefaultOnboardingProgress();

  try {
    const raw = storage.getItem(ONBOARDING_PROGRESS_STORAGE_KEY);
    if (!raw) return createDefaultOnboardingProgress();
    return normalizeOnboardingProgress(JSON.parse(raw));
  } catch {
    return createDefaultOnboardingProgress();
  }
}

export function writeOnboardingProgress(
  progress: OnboardingProgress,
  storage: OnboardingProgressStorage | undefined = getBrowserStorage(),
): OnboardingProgress {
  const normalized = normalizeOnboardingProgress(progress);

  if (!storage) return normalized;

  try {
    storage.setItem(ONBOARDING_PROGRESS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Storage can be blocked in private/embedded contexts. Keep UI state in memory.
  }

  return normalized;
}

export function resetOnboardingProgress(
  storage: OnboardingProgressStorage | undefined = getBrowserStorage(),
): OnboardingProgress {
  if (storage) {
    try {
      storage.removeItem(ONBOARDING_PROGRESS_STORAGE_KEY);
    } catch {
      // Storage can be blocked in private/embedded contexts. Reset in-memory state anyway.
    }
  }

  return createDefaultOnboardingProgress();
}

export function markOnboardingProgress(
  marker: OnboardingProgressMarker,
  progress: OnboardingProgress = readOnboardingProgress(),
  storage: OnboardingProgressStorage | undefined = getBrowserStorage(),
): OnboardingProgress {
  const next = normalizeOnboardingProgress({ ...progress, [marker]: true });

  if (marker === "ranChecks" || marker === "viewedOutputs") {
    next.visitedSampleWorkflow = true;
  }

  if (marker === "viewedOutputs") {
    next.ranChecks = true;
  }

  return writeOnboardingProgress(next, storage);
}

export function deriveOnboardingChecklist(
  progress: OnboardingProgress,
): readonly OnboardingChecklistStep[] {
  return [
    { id: "connect_website", status: "complete" },
    {
      id: "describe_workflow",
      status: progress.visitedSampleWorkflow ? "complete" : "current",
    },
    {
      id: "generate_outputs",
      status: progress.ranChecks
        ? "complete"
        : progress.visitedSampleWorkflow
          ? "current"
          : "upcoming",
    },
    {
      id: "review_evidence",
      status: progress.viewedOutputs ? "complete" : progress.ranChecks ? "current" : "upcoming",
    },
  ];
}

export function deriveDashboardContinue(progress: OnboardingProgress): DashboardContinueState {
  if (progress.viewedOutputs) {
    return {
      title: "Sample complete",
      description:
        "You reviewed the sample workflow, ran checks, and opened generated outputs. Reset progress to replay the demo.",
      action: {
        label: "Review outputs",
        href: "/artifacts",
        variant: "outline",
      },
      completed: true,
    };
  }

  if (progress.ranChecks) {
    return {
      title: "Continue where you left off",
      description:
        "Checks are complete. Open outputs to see the MCP-ready files Khanect generates.",
      action: { label: "View outputs", href: "/artifacts", variant: "primary" },
      completed: false,
    };
  }

  if (progress.visitedSampleWorkflow) {
    return {
      title: "Continue where you left off",
      description: "Sample workflow is reviewed. Run checks to see safety and readiness evidence.",
      action: { label: "Run checks", href: "/scans", variant: "primary" },
      completed: false,
    };
  }

  return {
    title: "Continue where you left off",
    description: "Start with the Acme CRM sample. No backend, real scan, or external website runs.",
    action: {
      label: "Try sample workflow",
      href: "/workflows/new",
      variant: "primary",
    },
    completed: false,
  };
}
