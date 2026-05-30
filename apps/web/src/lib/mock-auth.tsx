import { createContext, useContext, type ReactNode } from "react";

export type MockAuthSession = {
  user: {
    id: string;
    name: string;
    email: string;
  };
  workspace: {
    id: string;
    name: string;
  };
  authenticated: true;
};

const mockSession: MockAuthSession = {
  user: {
    id: "user_demo_admin",
    name: "Demo Admin",
    email: "demo.admin@example.test",
  },
  workspace: {
    id: "workspace_demo",
    name: "Khanect Demo Workspace",
  },
  authenticated: true,
};

const MockAuthContext = createContext<MockAuthSession>(mockSession);

export function MockAuthProvider({ children }: { children: ReactNode }) {
  return <MockAuthContext.Provider value={mockSession}>{children}</MockAuthContext.Provider>;
}

export function useMockAuth() {
  return useContext(MockAuthContext);
}
