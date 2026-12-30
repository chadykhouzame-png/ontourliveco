import { useState, useRef, useEffect, FormEvent } from "react";
import { socialLinks } from "@/config/social";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import PageSeo from "@/components/PageSeo";
import LaunchCountdown from "@/components/LaunchCountdown";
import { trackEvent } from "@/lib/analytics";
import MarketplaceHeader from "@/components/MarketplaceHeader";
import MarketplaceHero from "@/components/MarketplaceHero";
import SiteFooter from "@/components/SiteFooter";
import { HowItWorksSection, AppPreviewSection, FeatureStatusSection, HomeFaqSection, FinalAccessSection } from "@/components/home/HomeSections";

/**
 * Public marketplace presentation retaining the existing founding-list flow.
 */
type FieldName = "firstName" | "lastName" | "artistName" | "venueName" | "email";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

export default function FirstLight() {
  const [role, setRole] = useState<"artist" | "venue">("artist");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [artistName, setArtistName] = useState("");
  const [venueName, setVenueName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [hint, setHint] = useState("Launching soon · Sydney first");
  const [hintTone, setHintTone] = useState<"muted" | "ox">("muted");
  const [position, setPosition] = useState<number | null>(null);
  const [shareHint, setShareHint] = useState("");
  const [resending, setResending] = useState(false);
  const [resendHint, setResendHint] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [confirmed, setConfirmed] = useState<{ email: string; role: "artist" | "venue"; name: string } | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const heldRef = useRef<HTMLDivElement | null>(null);
  const honeypotRef = useRef<HTMLInputElement | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const viewTrackedRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => setCooldown((s) => (s <= 1 ? 0 : s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    const form = formRef.current;
    if (!form || viewTrackedRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !viewTrackedRef.current) {
          viewTrackedRef.current = true;
          trackEvent("waitlist_form_view", { role });
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(form);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (position === null) return;
    const el = heldRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
  }, [position]);


  const values: Record<FieldName, string> = { firstName, lastName, artistName, venueName, email };
  const setters: Record<FieldName, (v: string) => void> = {
    firstName: setFirstName,
    lastName: setLastName,
    artistName: setArtistName,
    venueName: setVenueName,
    email: setEmail,
  };

  const labels: Record<FieldName, string> = {
    firstName: "First name",
    lastName: "Last name",
    artistName: "Artist name",
    venueName: "Venue name",
    email: "Email address",
  };

  const activeFields: FieldName[] =
    role === "artist"
      ? ["firstName", "lastName", "artistName", "email"]
      : ["firstName", "lastName", "venueName", "email"];

  function validate(name: FieldName, raw: string): string {
    const v = raw.trim();
    if (name === "email") {
      if (!v) return "Enter your email so we can let you know when we launch.";
      if (v.length > 255) return "That email is too long.";
      if (!EMAIL_RE.test(v)) return "That email doesn't look right — check for a typo, e.g. you@venue.com.";
      return "";
    }
    if (!v) return `${labels[name]} is required.`;
    if (v.length < 2) return `${labels[name]} looks too short.`;
    if (v.length > 100) return `${labels[name]} must be under 100 characters.`;
    return "";
  }

  function onFieldChange(name: FieldName, raw: string) {
    setters[name](raw);
    if (errors[name]) {
      const next = validate(name, raw);
      setErrors((prev) => ({ ...prev, [name]: next || undefined }));
    }
  }

  function onFieldBlur(name: FieldName) {
    setTouched((prev) => ({ ...prev, [name]: true }));
    const message = validate(name, values[name]);
    setErrors((prev) => ({ ...prev, [name]: message || undefined }));
    if (message) {
      trackEvent("waitlist_validation_error", { role, field: name, stage: "blur" });
    }
  }

  function chooseRole(next: "artist" | "venue") {
    setRole(next);
    setErrors({});
    setTouched({});
    setHint("Launching soon · Sydney first");
    setHintTone("muted");
  }

  function joinAs(next: "artist" | "venue") {
    chooseRole(next);

    const form = formRef.current;
    if (form) {
      form.querySelector<HTMLInputElement>(".cl-input")?.focus({ preventScroll: true });
      form.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const nextErrors: Partial<Record<FieldName, string>> = {};
    activeFields.forEach((name) => {
      const message = validate(name, values[name]);
      if (message) nextErrors[name] = message;
    });
    setErrors(nextErrors);
    setTouched((prev) => {
      const next = { ...prev };
      activeFields.forEach((name) => (next[name] = true));
      return next;
    });

    const firstInvalid = activeFields.find((name) => nextErrors[name]);
    if (firstInvalid) {
      setHint(
        Object.keys(nextErrors).length > 1
          ? "Please fix the highlighted fields."
          : "Please fix the highlighted field.",
      );
      setHintTone("ox");
      trackEvent("waitlist_validation_error", {
        role,
        stage: "submit",
        field: firstInvalid,
        error_count: Object.keys(nextErrors).length,
        fields: Object.keys(nextErrors).join(","),
      });
      formRef.current?.querySelector<HTMLInputElement>(`#cl-f-${firstInvalid}`)?.focus();
      return;
    }

    const value = email.trim();
    const first = firstName.trim();
    const last = lastName.trim();
    const artist = artistName.trim();
    const venue = venueName.trim();

    // Do not display a saved state for requests the existing bot gate will discard.
    if ((honeypotRef.current?.value ?? "").trim() || Date.now() - startedAtRef.current < 1500) {
      setHint("We couldn't save your place yet. Please try again in a moment.");
      setHintTone("ox");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("waitlist-signup", {
        body: {
          email: value,
          role,
          firstName: first,
          lastName: last,
          artistName: role === "artist" ? artist : "",
          venueName: role === "venue" ? venue : "",
          company: honeypotRef.current?.value ?? "",
          elapsedMs: Date.now() - startedAtRef.current,
        },
      });
      if (error) throw error;
      if (data?.position) {
        setPosition(data.position as number);
        setConfirmed({ email: value, role, name: role === "artist" ? artist : venue });
        trackEvent("waitlist_signup", { role, position: data.position as number });
        trackEvent("sign_up", { method: "waitlist", role });
      } else if (data?.error === "rate_limited") {
        setHint("Too many attempts — try again in an hour.");
        setHintTone("ox");
        trackEvent("waitlist_signup_failed", { role, reason: "rate_limited" });
      } else if (data?.error === "duplicate" || data?.error === "already_registered") {
        setErrors((prev) => ({ ...prev, email: "This email is already on the list — you're all set." }));
        setHint("You're already on the list with that email.");
        setHintTone("ox");
        trackEvent("waitlist_signup_failed", { role, reason: "duplicate" });
      } else {
        throw new Error(data?.error ?? "signup_failed");
      }
    } catch (err) {
      console.error(err);
      setHint("Something went wrong. Try again in a moment.");
      setHintTone("ox");
      trackEvent("waitlist_signup_failed", { role, reason: "error" });
    } finally {
      setSubmitting(false);
    }
  }


  async function onShare() {
    const data = {
      title: "On Tour Live",
      text: "Join the founding list. Be among the first artists and venues to access On Tour Live.",
      url: typeof window !== "undefined" ? window.location.href : "",
    };
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(data.url);
        setShareHint("Link copied.");
      }
    } catch {
      /* user cancelled */
    }
  }

  function waitLabel(seconds: number) {
    if (seconds <= 90) return `${Math.max(5, Math.ceil(seconds / 5) * 5)} seconds`;
    const mins = Math.ceil(seconds / 60);
    return `${mins} minute${mins === 1 ? "" : "s"}`;
  }

  async function onResend() {
    if (!confirmed?.email || resending || cooldown > 0) return;
    setResending(true);
    setResendHint("");
    try {
      const { data, error } = await supabase.functions.invoke("resend-waitlist-confirmation", {
        body: { email: confirmed.email },
      });
      if (error) {
        let code = "";
        let retryAfter = 60;
        try {
          const ctx = (error as { context?: Response }).context;
          const body = ctx ? await ctx.json() : null;
          code = body?.error ?? "";
          if (typeof body?.retry_after === "number") retryAfter = body.retry_after;
        } catch {
          /* non-JSON error body */
        }
        if (code === "cooldown" || code === "rate_limited") {
          setCooldown(retryAfter);
          setResendHint(
            code === "cooldown"
              ? `Just sent — give it ${waitLabel(retryAfter)} before trying again.`
              : `You've requested this a few times. You can try again in ${waitLabel(retryAfter)}, or email hello@ontour.live.`,
          );
        } else {
          setResendHint(
            "We couldn't send it just now. Try again shortly or email hello@ontour.live.",
          );
        }
      } else if ((data as { delivered?: boolean } | null)?.delivered === false) {
        setResendHint(
          "We couldn't get that email through. Email hello@ontour.live and we'll sort it out.",
        );
      } else {
        setCooldown(60);
        setResendHint(
          "Sent. Check your inbox — and your spam folder — in the next few minutes.",
        );
      }
    } catch {
      setResendHint("We couldn't send it just now. Email hello@ontour.live and we'll help.");
    } finally {
      setResending(false);
    }
  }


  const location = useLocation();
  const seoPath = location.pathname === "/waitlist" ? "/waitlist" : "/";

  return (
    <div className="cl-root">
      <PageSeo
        title="On Tour Live — The world is your stage"
        description="Artists share the cities and dates they are travelling to. Venues search by city and date to see who is in town. Sydney first, built for everywhere."
        path={seoPath}
      />
      <style>{styles}</style>


      <a className="cl-skip" href="#cl-main">Skip to main content</a>

      <MarketplaceHeader onJoin={() => joinAs(role)} />

      <main className="cl-main" id="cl-main" tabIndex={-1}>
        <MarketplaceHero onJoin={joinAs} />
        <section className="cl-signup-intro" aria-labelledby="cl-signup-heading">
          <h2 id="cl-signup-heading">Join the founding list.</h2>
          <p>Be among the first artists and venues to access On Tour Live.</p>
        </section>

        <LaunchCountdown />

        {position === null ? (
          <form className="cl-form" id="cl-signup" aria-labelledby="cl-signup-heading" ref={formRef} onSubmit={onSubmit} noValidate>
            <div className="cl-seg" role="group" aria-label="Sign up as">
              <button
                type="button"
                aria-pressed={role === "artist"}
                aria-label="Sign up as an artist"
                onClick={() => chooseRole("artist")}
              >
                Artist
              </button>
              <button
                type="button"
                aria-pressed={role === "venue"}
                aria-label="Sign up as a venue"
                onClick={() => chooseRole("venue")}
              >
                Venue
              </button>
            </div>
            <div className="cl-hp" aria-hidden="true">
              <label htmlFor="cl-f-company">Company (leave blank)</label>
              <input
                id="cl-f-company"
                name="company"
                type="text"
                ref={honeypotRef}
                tabIndex={-1}
                autoComplete="off"
              />
            </div>
            <div className="cl-fields">
              {activeFields.map((name) => {
                const invalid = Boolean(errors[name]);
                return (
                  <div className="cl-field" key={name}>
                    <label className="cl-label" htmlFor={`cl-f-${name}`}>
                      {labels[name]}
                    </label>
                    <input
                      id={`cl-f-${name}`}
                      className="cl-input"
                      type={name === "email" ? "email" : "text"}
                      value={values[name]}
                      onChange={(e) => onFieldChange(name, e.target.value)}
                      onBlur={() => onFieldBlur(name)}
                      placeholder={name === "email" ? "your@email.com" : labels[name]}
                      autoComplete={
                        name === "email"
                          ? "email"
                          : name === "lastName"
                            ? "family-name"
                            : name === "artistName"
                              ? "nickname"
                              : name === "venueName"
                                ? "organization"
                                : "given-name"
                      }
                      maxLength={name === "email" ? 255 : 100}
                      required
                      aria-invalid={invalid}
                      aria-describedby={invalid ? `cl-e-${name}` : undefined}
                      data-invalid={invalid ? "true" : undefined}
                    />
                    {invalid && (
                      <p className="cl-error" id={`cl-e-${name}`} role="alert">
                        <span aria-hidden="true" className="cl-error-mark">!</span>
                        <span>{errors[name]}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <button className="cl-cta" type="submit" disabled={submitting}>
              {submitting ? "Saving your place…" : "Get early access"}
            </button>
            <p className="cl-hint" data-tone={hintTone} role="status" aria-live="polite">{hint}</p>
            <p className="cl-registration-note">Early access list only — this does not create an app account.</p>
            <p className="cl-privacy">
              We&rsquo;ll only email you about the launch and your place on the list. No spam, no sharing
              or selling your details, and you can ask us to remove you any time. See our{" "}
              <Link className="cl-link" to="/privacy">privacy policy</Link>.
            </p>

          </form>
        ) : (
          <div className="cl-held" ref={heldRef} tabIndex={-1} role="status" aria-live="polite">
            <div className="cl-rule" />
            <h2>You&rsquo;re on the list</h2>
            <div className="cl-num">No. {position}</div>
            <p className="cl-sub">of the founding list.</p>
            <p className="cl-confirm">
              Thanks{confirmed?.name ? `, ${confirmed.name}` : ""} — your spot as
              {confirmed?.role === "venue" ? " a venue" : " an artist"} is saved. We&rsquo;ll email{" "}
              <strong>{confirmed?.email}</strong> when On Tour Live opens. Nothing else to do for now.
            </p>
            <p className="cl-sub cl-sub-quiet">
              Launching soon · Sydney first.
              <br />
              Watch{" "}
              <a href={socialLinks.instagram.url} target="_blank" rel="noopener noreferrer" className="cl-link">
                @ontourlive<span className="cl-sr"> (opens in a new tab)</span>
              </a>
              .
            </p>
            <button className="cl-ghost" onClick={onShare}>
              Share On Tour Live
            </button>
            <p className="cl-hint">{shareHint}</p>
            <button
              className="cl-ghost"
              onClick={onResend}
              disabled={resending || cooldown > 0}
            >
              {resending
                ? "Sending…"
                : cooldown > 0
                  ? `Send it again in ${cooldown}s`
                  : "Didn't get the email? Send it again"}
            </button>
            <p className="cl-hint" role="status" aria-live="polite">{resendHint}</p>
          </div>
        )}

        <HowItWorksSection />
        <AppPreviewSection />
        <FeatureStatusSection />
        <HomeFaqSection />
        <FinalAccessSection onJoin={() => joinAs(role)} />
      </main>

      <SiteFooter />
    </div>
  );
}

const styles = `
.cl-root{
  --bone:hsl(var(--background)); --bone-lift:hsl(var(--card));
  --pine:hsl(var(--primary)); --pine-deep:hsl(var(--primary));
  --ink:hsl(var(--foreground)); --ox:hsl(var(--destructive));
  --sand:hsl(var(--muted-foreground)); --sand-ink:hsl(var(--muted-foreground));
  --font-display:'Manrope',sans-serif;
  --font-accent:'Inter',sans-serif;
  --font-body:'Inter',sans-serif;
  background:var(--bone); color:var(--ink); font-family:var(--font-body); font-weight:500;
  min-height:100vh; display:flex; flex-direction:column; overflow-x:hidden; position:relative;
}
.cl-root ::selection{background:var(--pine);color:var(--bone)}

.cl-main{
  flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;
  text-align:center;padding:0 clamp(20px,5vw,60px) 56px;
}

.cl-form{margin-top:clamp(34px,5vh,48px);width:min(440px,100%)}
.cl-fields{display:flex;flex-direction:column;gap:12px}

.cl-seg{
  display:flex;border:1.5px solid var(--pine);border-radius:8px;
  overflow:hidden;margin-bottom:20px;background:var(--bone-lift);
}
.cl-seg button{
  flex:1;background:transparent;border:0;color:var(--pine);
  font-family:var(--font-body);font-weight:700;font-size:11px;
  letter-spacing:.12em;text-transform:uppercase;
  padding:14px 0;cursor:pointer;transition:background .2s,color .2s;
}
.cl-seg button[aria-pressed="true"]{background:hsl(var(--action));color:hsl(var(--action-foreground))}
.cl-seg button:focus-visible,
.cl-form input:focus-visible,
.cl-cta:focus-visible,
.cl-ghost:focus-visible,
.cl-link:focus-visible,
.cl-skip:focus-visible,
a:focus-visible,
button:focus-visible{outline:3px solid var(--pine);outline-offset:3px;border-radius:4px}

.cl-sr{
  position:absolute;width:1px;height:1px;padding:0;margin:-1px;
  overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;
}
.cl-skip{
  position:absolute;left:50%;top:-60px;transform:translateX(-50%);
  z-index:20;background:hsl(var(--action));color:hsl(var(--action-foreground));
  font-family:var(--font-body);font-weight:700;font-size:11px;
  letter-spacing:.1em;text-transform:uppercase;text-decoration:none;
  padding:12px 20px;border-radius:0 0 999px 999px;transition:top .15s;
}
.cl-skip:focus{top:0}

.cl-form input.cl-input{
  width:100%;background:var(--bone-lift);
  border:1px solid hsl(var(--border));border-radius:8px;
  color:var(--ink);font-family:var(--font-body);font-weight:500;font-size:16px;
  padding:14px 16px;text-align:left;letter-spacing:.02em;
  transition:border-color .2s;
}
.cl-form input.cl-input::placeholder{color:var(--sand-ink)}
.cl-form input.cl-input:focus{border-color:var(--pine);outline:none}
.cl-field{display:flex;flex-direction:column;gap:6px}
.cl-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.cl-label{
  font-family:var(--font-body);font-weight:600;font-size:10px;
  letter-spacing:.1em;text-transform:uppercase;color:var(--sand-ink);
  text-align:left;
}
.cl-form input.cl-input[data-invalid="true"]{border-color:var(--ox);background:hsl(var(--destructive) / .08);border-width:2px}
.cl-form input.cl-input[data-invalid="true"]:focus{border-color:var(--ox)}
.cl-error{
  margin:0;color:var(--ox);font-family:var(--font-accent);font-style:normal;
  font-size:13.5px;line-height:1.35;text-align:center;
  display:flex;align-items:center;justify-content:center;gap:6px;
}
.cl-error-mark{
  flex:none;width:16px;height:16px;border-radius:8px;
  border:1px solid var(--ox);font-family:var(--font-body);font-style:normal;
  font-size:11px;font-weight:700;line-height:14px;text-align:center;
}

.cl-cta{
  margin-top:22px;width:100%;background:hsl(var(--action));color:hsl(var(--action-foreground));
  border:0;border-radius:8px;
  font-family:var(--font-body);font-weight:700;font-size:12px;
  letter-spacing:.12em;text-transform:uppercase;
  padding:16px 0;cursor:pointer;transition:background .2s,transform .1s;
}
.cl-cta:hover{background:hsl(var(--action) / .9)}
.cl-cta:active{transform:translateY(1px)}
.cl-cta:disabled{opacity:.55;cursor:not-allowed}

.cl-hint{
  font-family:var(--font-body);font-size:11.5px;color:var(--sand-ink);
  letter-spacing:.04em;margin-top:16px;min-height:14px;
}
.cl-hint[data-tone="ox"]{color:var(--ox);font-family:var(--font-accent);font-style:normal;font-size:14px}
.cl-privacy{
  margin:10px auto 0;max-width:380px;font-family:var(--font-body);font-size:11.5px;
  line-height:1.6;color:var(--sand-ink);letter-spacing:.02em;
}
.cl-privacy .cl-link{color:var(--sand-ink);text-decoration:underline;text-underline-offset:3px}
.cl-privacy .cl-link:hover{color:var(--pine)}

.cl-held{margin-top:clamp(34px,5vh,48px);max-width:460px}
.cl-confirm{
  font-family:var(--font-body);font-weight:500;font-size:13px;line-height:1.7;
  color:var(--pine-deep);margin:14px auto 0;max-width:42ch;
  border:1px solid hsl(var(--border));border-radius:12px;padding:14px 16px;
}
.cl-confirm strong{font-weight:700;word-break:break-word}
.cl-rule{width:56px;height:1px;background:var(--pine);opacity:.8;margin:0 auto 22px}
.cl-held h2{
  font-family:var(--font-display);font-weight:700;
  font-size:clamp(28px,4vw,38px);letter-spacing:.02em;color:var(--ink);
  margin:0;
}
.cl-num{
  font-family:var(--font-display);font-size:clamp(56px,9vw,84px);
  color:var(--ink);line-height:1.05;margin:14px 0 6px;
}
.cl-sub{font-family:var(--font-accent);font-style:normal;color:var(--ox);font-size:18px;margin:6px 0 0}
.cl-sub-quiet{
  font-family:var(--font-body);font-style:normal;font-weight:500;
  color:var(--sand-ink);font-size:13.5px;letter-spacing:.04em;line-height:1.7;
  margin-top:14px;
}
.cl-link{color:var(--pine);font-weight:700;text-decoration:none}
.cl-link:hover{text-decoration:underline}

.cl-ghost{
  display:inline-block;margin-top:26px;background:transparent;color:var(--pine);
  border:1.5px solid var(--pine);border-radius:8px;
  font-family:var(--font-body);font-weight:700;font-size:11px;
  letter-spacing:.12em;text-transform:uppercase;
  padding:14px 26px;cursor:pointer;transition:background .2s,color .2s;
}
.cl-ghost:hover{background:var(--pine);color:var(--bone)}

/* Countdown using shared brand styling (uses fl-* class hooks in LaunchCountdown) */
.fl-countdown{margin-top:clamp(24px,4vh,32px);display:flex;flex-direction:column;align-items:center;gap:8px}
.fl-cd-grid{display:flex;align-items:flex-start;justify-content:center;gap:clamp(10px,1.6vw,16px)}
.fl-cd-unit{display:flex;flex-direction:column;align-items:center;min-width:clamp(46px,7vw,60px)}
.fl-cd-num{
  font-family:var(--font-display);font-weight:700;
  font-size:clamp(28px,4.4vw,38px);color:var(--ink);line-height:1;
  letter-spacing:.02em;font-variant-numeric:tabular-nums;
}
.fl-cd-label{
  margin-top:6px;font-family:var(--font-body);font-weight:700;font-size:9.5px;
  letter-spacing:.12em;color:var(--sand-ink);text-transform:uppercase;
}
.fl-cd-sep{
  font-family:var(--font-display);font-size:clamp(22px,3.4vw,32px);
  color:var(--pine);opacity:.55;line-height:1;transform:translateY(2px);
}
.fl-cd-cap{
  font-family:var(--font-accent);font-style:normal;font-size:14px;
  color:var(--ox);letter-spacing:.02em;margin-top:2px;
}
.fl-live{
  font-family:var(--font-display);font-size:clamp(22px,3.4vw,30px);
  letter-spacing:.02em;color:var(--pine);margin:0;
}

/* ---- Small screens: tighter rhythm, bigger tap targets ---- */
@media (max-width:520px){
  .cl-main{padding:28px 20px 40px;justify-content:flex-start}
  .cl-form{margin-top:26px;width:100%}
  .cl-seg{margin-bottom:14px}
  .cl-seg button{padding:15px 0;letter-spacing:.2em}
  .cl-fields{gap:14px}
  .cl-field{gap:5px}
  .cl-form input.cl-input{padding:15px 18px;font-size:16px}
  .cl-error{font-size:13.5px;line-height:1.45;padding:0 4px}
  .cl-label{font-size:10.5px;letter-spacing:.2em}
  .cl-cta{padding:18px 0;letter-spacing:.2em;margin-top:18px}
  .cl-hint{margin-top:12px}
  .cl-privacy{font-size:12px;line-height:1.65;padding:0 2px;margin-top:12px}
  .cl-held{margin-top:26px;width:100%}
  .cl-held h2{font-size:26px}
  .cl-num{font-size:clamp(48px,16vw,64px);margin:10px 0 4px}
  .cl-sub{font-size:16px}
  .cl-sub-quiet{font-size:13px}
  .cl-confirm{font-size:13.5px;padding:14px;margin-top:16px;max-width:none}
  .cl-held .cl-ghost{
    width:100%;margin-top:20px;padding:16px 12px;
    letter-spacing:.16em;font-size:10.5px;line-height:1.4;
  }
  .fl-cd-unit{min-width:54px}
}

@media (prefers-reduced-motion: reduce){
  .cl-root .cl-seg button,.cl-root .cl-input,.cl-root .cl-cta{transition:none}
}

@media (prefers-reduced-motion: no-preference){
  .cl-form,.cl-held,.fl-countdown{
    opacity:0;transform:translateY(8px);animation:cl-rise .7s ease-out forwards
  }
  .fl-countdown{animation-delay:.75s}
  .cl-form,.cl-held{animation-delay:0s;animation-duration:.25s}
  @keyframes cl-rise{to{opacity:1;transform:translateY(0)}}
}

.cl-signup-intro{margin-top:76px;max-width:580px}
.cl-signup-intro h2{font-size:clamp(28px,4vw,40px);letter-spacing:-.04em;margin:12px 0;line-height:1.2;font-weight:700;text-transform:none}
.cl-signup-intro>p:last-child{color:var(--sand-ink);font-size:14px;line-height:1.8}
.cl-registration-note{font-size:12px;color:var(--sand-ink);line-height:1.6;margin-top:16px}
.cl-root .cl-form{scroll-margin-top:110px}
.cl-root .cl-label{font-size:13px;letter-spacing:0;text-transform:none;color:var(--ink)}
.cl-root .cl-seg{border:1px solid hsl(var(--border));padding:4px;gap:4px;background:var(--bone)}
.cl-root .cl-seg button{font-size:14px;letter-spacing:0;text-transform:none;border-radius:6px;padding:12px 0;color:var(--ink)}
.cl-root .cl-seg button[aria-pressed="true"]{color:hsl(var(--action-foreground));background:hsl(var(--action))}
.cl-root .cl-cta{font-size:14px;letter-spacing:0;text-transform:none;min-height:48px}
.cl-root .cl-fields{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.cl-root .cl-field:nth-child(n+3){grid-column:1/-1}
.cl-root .cl-error{text-align:left;justify-content:flex-start}
.cl-root .cl-form input.cl-input:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:3px}
@media(max-width:440px){.cl-root .cl-fields{grid-template-columns:1fr}}
.cl-root h2,.cl-root h3{text-transform:none;letter-spacing:-.025em}
.cl-main>.cl-form{padding:26px;border:1px solid hsl(var(--border));border-radius:12px;background:var(--bone-lift);margin-top:26px;width:min(500px,100%)}
.cl-main>.cl-form .cl-input{background:var(--bone)}
.cl-root .market-hero h1,.cl-root .market-hero h2{font-family:'Manrope',sans-serif;font-weight:700;letter-spacing:-.045em}
@media(max-width:720px){.cl-signup-intro{margin-top:56px}}
@media(max-width:440px){.cl-main>.cl-form{padding:20px 16px}.cl-root .cl-main{padding-left:20px;padding-right:20px}.cl-label{text-align:left}.cl-form .cl-fields{gap:14px}}
`;

