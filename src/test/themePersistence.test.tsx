/**
 * Focused regression tests for two behaviors:
 *   1. Explicit theme preferences persist in localStorage across renders/remounts.
 *   2. When no (or an invalid) preference is stored, the app falls back to the
 *      dark default; explicit System keeps tracking OS preferences.
 *
 * These complement `themeProvider.test.tsx` (which also covers menu wiring)
 * by isolating the storage + system-fallback contract.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, cleanup } from "@testing-library/react";
import { ThemeProvider, useTheme } from "@/components/ThemeProvider";

const STORAGE_KEY = "otl.theme";

function Probe() {
  const { theme, preference, setPreference, clearPreference } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <span data-testid="preference">{preference}</span>
      <button data-testid="to-light" onClick={() => setPreference("light")} />
      <button data-testid="to-dark" onClick={() => setPreference("dark")} />
      <button data-testid="to-system" onClick={() => setPreference("system")} />
      <button data-testid="clear" onClick={clearPreference} />
    </div>
  );
}

interface MockMediaOptions {
  prefersDark: boolean;
  onListener?: (cb: (e: MediaQueryListEvent) => void) => void;
  onRemove?: () => void;
}

function stubMatchMedia({ prefersDark, onListener, onRemove }: MockMediaOptions) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === "(prefers-color-scheme: dark)" ? prefersDark : false,
      media: query,
      addEventListener: vi.fn((_evt: string, cb: (e: MediaQueryListEvent) => void) => {
        onListener?.(cb);
      }),
      removeEventListener: vi.fn(() => onRemove?.()),
      dispatchEvent: vi.fn(),
    }))
  );
}

function renderProvider() {
  return render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark", "light");
  document.documentElement.style.removeProperty("colorScheme");
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe("Theme preference persistence", () => {
  it("writes 'light' to localStorage when the user picks light", () => {
    stubMatchMedia({ prefersDark: true });
    renderProvider();

    act(() => {
      screen.getByTestId("to-light").click();
    });

    expect(localStorage.getItem(STORAGE_KEY)).toBe("light");
    expect(screen.getByTestId("theme").textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("writes 'dark' to localStorage when the user picks dark", () => {
    stubMatchMedia({ prefersDark: false });
    renderProvider();

    act(() => {
      screen.getByTestId("to-dark").click();
    });

    expect(localStorage.getItem(STORAGE_KEY)).toBe("dark");
    expect(screen.getByTestId("theme").textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("writes 'system' to localStorage when the user explicitly picks system", () => {
    stubMatchMedia({ prefersDark: true });
    renderProvider();

    act(() => {
      screen.getByTestId("to-system").click();
    });

    expect(localStorage.getItem(STORAGE_KEY)).toBe("system");
    expect(screen.getByTestId("preference").textContent).toBe("system");
    expect(screen.getByTestId("theme").textContent).toBe("dark");
  });

  it("survives a remount: the stored preference is re-read on mount", () => {
    stubMatchMedia({ prefersDark: true });
    renderProvider();

    act(() => {
      screen.getByTestId("to-light").click();
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe("light");

    cleanup(); // simulate full unmount / page reload

    renderProvider();
    expect(screen.getByTestId("preference").textContent).toBe("light");
    expect(screen.getByTestId("theme").textContent).toBe("light");
  });

  it("clearPreference removes the localStorage entry entirely (not just blanks it)", () => {
    stubMatchMedia({ prefersDark: false });
    localStorage.setItem(STORAGE_KEY, "dark");
    renderProvider();

    act(() => {
      screen.getByTestId("clear").click();
    });

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(Object.keys(localStorage)).not.toContain(STORAGE_KEY);
    expect(screen.getByTestId("preference").textContent).toBe("system");
  });
});

describe("Default and System behavior", () => {
  it("defaults to dark without saving an implicit preference", () => {
    stubMatchMedia({ prefersDark: false });
    renderProvider();
    expect(screen.getByTestId("preference").textContent).toBe("dark");
    expect(screen.getByTestId("theme").textContent).toBe("dark");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("uses light when System is explicitly saved and the OS prefers light", () => {
    localStorage.setItem(STORAGE_KEY, "system");
    stubMatchMedia({ prefersDark: false });
    renderProvider();
    expect(screen.getByTestId("preference").textContent).toBe("system");
    expect(screen.getByTestId("theme").textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("treats an unrecognized stored value as the dark default", () => {
    localStorage.setItem(STORAGE_KEY, "neon-carnival");
    stubMatchMedia({ prefersDark: false });
    renderProvider();
    expect(screen.getByTestId("preference").textContent).toBe("dark");
    expect(screen.getByTestId("theme").textContent).toBe("dark");
  });

  it("reacts to OS changes while on 'system' and stops after an explicit pick", () => {
    localStorage.setItem(STORAGE_KEY, "system");
    let cb: ((e: MediaQueryListEvent) => void) | null = null;
    let removed = 0;
    let prefersDark = false;

    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        get matches() {
          return query === "(prefers-color-scheme: dark)" ? prefersDark : false;
        },
        media: query,
        addEventListener: vi.fn((_evt: string, fn: (e: MediaQueryListEvent) => void) => {
          cb = fn;
        }),
        removeEventListener: vi.fn(() => {
          removed += 1;
        }),
        dispatchEvent: vi.fn(),
      }))
    );

    renderProvider();
    expect(screen.getByTestId("theme").textContent).toBe("light");

    // OS flips to dark → provider should follow.
    act(() => {
      prefersDark = true;
      cb?.({ matches: true } as MediaQueryListEvent);
    });
    expect(screen.getByTestId("theme").textContent).toBe("dark");

    // User makes an explicit choice → listener is torn down and OS changes
    // must NOT clobber the choice.
    act(() => {
      screen.getByTestId("to-light").click();
    });
    expect(removed).toBeGreaterThan(0);

    act(() => {
      prefersDark = false;
      cb?.({ matches: false } as MediaQueryListEvent);
    });
    expect(screen.getByTestId("theme").textContent).toBe("light");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("light");
  });

  it("re-attaches the OS listener after clearPreference returns to system", () => {
    const registrations: Array<(e: MediaQueryListEvent) => void> = [];
    let prefersDark = false;

    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        get matches() {
          return query === "(prefers-color-scheme: dark)" ? prefersDark : false;
        },
        media: query,
        addEventListener: vi.fn((_evt: string, fn: (e: MediaQueryListEvent) => void) => {
          registrations.push(fn);
        }),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))
    );

    localStorage.setItem(STORAGE_KEY, "light");
    renderProvider();
    const initialListenerCount = registrations.length;

    act(() => {
      screen.getByTestId("clear").click();
    });

    expect(registrations.length).toBeGreaterThan(initialListenerCount);

    // Newly attached listener responds to the next OS flip.
    act(() => {
      prefersDark = true;
      registrations[registrations.length - 1]({ matches: true } as MediaQueryListEvent);
    });
    expect(screen.getByTestId("theme").textContent).toBe("dark");
  });
});

describe("theme-color meta tag", () => {
  beforeEach(() => {
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((el) => el.parentNode?.removeChild(el));
  });

  it("writes a dynamic theme-color meta reflecting the resolved theme", () => {
    localStorage.setItem(STORAGE_KEY, "light");
    stubMatchMedia({ prefersDark: false });
    renderProvider();

    let metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas.length).toBe(1);
    expect(metas[0].getAttribute("content")).toBe("#F5F5F7");
    expect(metas[0].hasAttribute("data-dynamic-theme-color")).toBe(true);

    act(() => {
      screen.getByTestId("to-dark").click();
    });

    metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas.length).toBe(1);
    expect(metas[0].getAttribute("content")).toBe("#08080C");
  });

  it("replaces the static media-scoped theme-color tags from index.html", () => {
    const darkStatic = document.createElement("meta");
    darkStatic.setAttribute("name", "theme-color");
    darkStatic.setAttribute("media", "(prefers-color-scheme: dark)");
    darkStatic.setAttribute("content", "#000000");
    document.head.appendChild(darkStatic);
    const lightStatic = document.createElement("meta");
    lightStatic.setAttribute("name", "theme-color");
    lightStatic.setAttribute("media", "(prefers-color-scheme: light)");
    lightStatic.setAttribute("content", "#ffffff");
    document.head.appendChild(lightStatic);

    stubMatchMedia({ prefersDark: true });
    renderProvider();

    const metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas.length).toBe(1);
    expect(metas[0].getAttribute("media")).toBeNull();
    expect(metas[0].getAttribute("content")).toBe("#08080C");
  });
});
