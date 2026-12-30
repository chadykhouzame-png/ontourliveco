import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FirstLight from "@/pages/FirstLight";
const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@/components/ThemeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/components/LaunchCountdown", () => ({ default: () => null }));
vi.mock("@/components/PageSeo", () => ({ default: () => null }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));
let clock = 100000;
function setup(role: "artist" | "venue" = "artist") {
  render(<MemoryRouter><FirstLight /></MemoryRouter>);
  clock += 2000;
  if (role === "venue") fireEvent.click(screen.getByRole("button", { name: "Sign up as a venue" }));
}
function fill(role: "artist" | "venue") {
  fireEvent.change(screen.getByLabelText("First name"), { target: { value: "Sydney" } });
  fireEvent.change(screen.getByLabelText("Last name"), { target: { value: "Example" } });
  fireEvent.change(screen.getByLabelText(role === "artist" ? "Artist name" : "Venue name"), { target: { value: "Sample Name" } });
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "example@example.com" } });
}
const submit = () => fireEvent.submit(screen.getByRole("form", { name: "Join the founding list." }));
beforeEach(() => {
  invoke.mockReset(); clock = 100000;
  vi.spyOn(Date, "now").mockImplementation(() => clock);
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("founding-list outcomes with isolated responses (no live writes)", () => {
  for (const role of ["artist", "venue"] as const) {
    it(`confirms ${role} only after a saved response with the correct mappings`, async () => {
      invoke.mockResolvedValue({ data: { position: 42 }, error: null });
      setup(role); fill(role); submit();
      await screen.findByText("You’re on the list");
      expect(invoke).toHaveBeenCalledWith("waitlist-signup", { body: expect.objectContaining({ role, firstName: "Sydney", lastName: "Example", artistName: role === "artist" ? "Sample Name" : "", venueName: role === "venue" ? "Sample Name" : "", email: "example@example.com" }) });
    });
  }
  it("rejects invalid email before contacting the service", () => {
    setup(); fill("artist"); fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "bad" } }); submit();
    expect(invoke).not.toHaveBeenCalled(); expect(screen.getByLabelText("Email address")).toHaveAttribute("aria-invalid", "true");
  });
  it("does not claim success when saving fails", async () => {
    invoke.mockResolvedValue({ data: { error: "signup_failed" }, error: null }); setup(); fill("artist"); submit();
    await screen.findByText("Something went wrong. Try again in a moment."); expect(screen.queryByText("You’re on the list")).not.toBeInTheDocument();
  });
  it("shows duplicates without creating a successful registration", async () => {
    invoke.mockResolvedValue({ data: { error: "duplicate" }, error: null }); setup(); fill("artist"); submit();
    await screen.findByText("You're already on the list with that email."); expect(screen.queryByText("You’re on the list")).not.toBeInTheDocument();
  });
  it("prevents repeated submission while saving", async () => {
    invoke.mockReturnValue(new Promise(() => {})); setup("venue"); fill("venue"); submit(); submit();
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1)); expect(screen.getByRole("button", { name: "Saving your place…" })).toBeDisabled();
  });
  it("does not claim a saved entry for a bot-gate submission", () => {
    setup(); fill("artist"); fireEvent.change(screen.getByLabelText("Company (leave blank)"), { target: { value: "bot" } }); submit();
    expect(invoke).not.toHaveBeenCalled(); expect(screen.queryByText("You’re on the list")).not.toBeInTheDocument();
  });
});
