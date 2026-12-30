import { PropsWithChildren, StrictMode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useRecordProfileView } from "@/hooks/useAnalytics";

const { insert, from, authState } = vi.hoisted(() => ({
  insert: vi.fn(),
  from: vi.fn(),
  authState: {
    user: null as { id: string } | null,
    userRole: null as "artist" | "venue" | "admin" | null,
    isLoading: false,
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => authState,
}));

const strictWrapper = ({ children }: PropsWithChildren) => (
  <StrictMode>{children}</StrictMode>
);

describe("profile view tracking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    from.mockReturnValue({ insert });
    insert.mockResolvedValue({ error: null });
    authState.user = null;
    authState.userRole = null;
    authState.isLoading = false;
  });

  it("records one anonymous view per profile opening, including StrictMode and re-renders", async () => {
    const { rerender } = renderHook(
      ({ profileId }) => useRecordProfileView("artist", profileId, "owner-id"),
      { initialProps: { profileId: "artist-one" }, wrapper: strictWrapper },
    );

    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert).toHaveBeenCalledWith({
      profile_type: "artist",
      profile_id: "artist-one",
      viewer_id: null,
      viewer_type: "anonymous",
    });

    rerender({ profileId: "artist-one" });
    expect(insert).toHaveBeenCalledTimes(1);

    rerender({ profileId: "artist-two" });
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(2));
  });

  it("records an administrator with their own ID and the allowed admin role", async () => {
    authState.user = { id: "admin-user-id" };
    authState.userRole = "admin";

    renderHook(
      () => useRecordProfileView("artist", "artist-one", "owner-id"),
      { wrapper: strictWrapper },
    );

    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert).toHaveBeenCalledWith({
      profile_type: "artist",
      profile_id: "artist-one",
      viewer_id: "admin-user-id",
      viewer_type: "admin",
    });
  });

  it("does not record profile owners viewing their own profile", async () => {
    authState.user = { id: "owner-id" };
    authState.userRole = "artist";

    renderHook(
      () => useRecordProfileView("artist", "artist-one", "owner-id"),
      { wrapper: strictWrapper },
    );

    await waitFor(() => expect(insert).not.toHaveBeenCalled());
  });
});
