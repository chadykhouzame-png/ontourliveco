import { Button } from "@/components/ui/button";
import { CalendarDays, Globe2, MapPin, Music2, Building2, Search, Plus } from "lucide-react";
import { ContinuumMark } from "@/components/ContinuumMark";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FEATURES, HOME_FAQS, STATUS_LABEL, STATUS_NOTE, type FeatureStatus } from "@/content/homeContent";

/** Travel, city and date: the three things discovery is built on. */
export function DiscoverySection() {
  const items = [
    {
      Icon: Globe2,
      title: "Travel internationally",
      text: "Artists add every city they are visiting, anywhere in the world, each with its own dates.",
      chips: ["Sydney, Australia", "Singapore", "London, United Kingdom"],
    },
    {
      Icon: MapPin,
      title: "Discover by city",
      text: "Venues search their own city and see local artists alongside the ones passing through.",
      chips: ["City: Sydney, Australia"],
    },
    {
      Icon: CalendarDays,
      title: "Match on dates",
      text: "Pick a date and show only artists who have marked themselves available on it.",
      chips: ["Sat 14 Mar", "Available only"],
    },
  ];
  return (
    <section className="home-section" id="discovery" aria-labelledby="discovery-title">
      <h2 id="discovery-title">Where you are, and when you are there.</h2>
      <p className="home-lead">
        Everything starts with a city and a date. Artists say where they are travelling; venues see who is in town.
      </p>
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {items.map(({ Icon, title, text, chips }) => (
          <li key={title} className="home-card">
            <Icon className="home-highlight h-5 w-5" aria-hidden="true" />
            <h3 className="mt-4">{title}</h3>
            <p>{text}</p>
            <div className="mt-4 flex flex-wrap gap-2" aria-hidden="true">
              {chips.map((chip) => (
                <span key={chip} className="home-chip">{chip}</span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Examples only. Venues join in Sydney first; artists can list travel to any city.
      </p>
    </section>
  );
}

/** One combined explanation for both sides. */
export function HowItWorksSection() {
  const steps = [
    { Icon: Music2, title: "Create your profile.", text: "Showcase your talent as an artist, or introduce your venue and the entertainment you need." },
    { Icon: Globe2, title: "Share or discover availability.", text: "Artists share local and international travel dates. Venues discover who's available by city and date." },
    { Icon: CalendarDays, title: "Connect and arrange bookings.", text: "Message directly, agree the details and manage accepted bookings in your entertainment calendar." },
  ];
  return <section className="home-section" id="how-it-works" aria-labelledby="how-title">
    <h2 id="how-title">A city. A date. A connection.</h2>
    <p className="home-lead">How it works — from your next destination to your next opportunity.</p>
    <ol className="mt-8 grid gap-4 md:grid-cols-3">
      {steps.map(({ Icon, title, text }, index) => <li key={title} className="home-card">
        <div className="flex items-center justify-between"><Icon className="h-5 w-5 text-primary" aria-hidden="true" /><span className="text-xs text-muted-foreground" aria-hidden="true">0{index + 1}</span></div>
        <h3 className="mt-6">{title}</h3><p>{text}</p>
      </li>)}
    </ol>
    <p className="mt-5 text-xs leading-relaxed text-muted-foreground">On Tour Live is software, not an agency. Artists and venues make their own arrangements.</p>
  </section>;
}

const SampleTag = () => (
  <span className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground">
    Concept preview · Sample data
  </span>
);

const FakeField = ({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) => (
  <div className="min-w-0">
    <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">{icon}{label}</p>
    <div className="mt-1.5 truncate rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground">{value}</div>
  </div>
);

const FakeSwitch = ({ label }: { label: string }) => (
  <div className="flex items-center gap-2 text-sm text-foreground">
    <span className="relative inline-block h-5 w-9 flex-none rounded-full bg-action">
      <span className="absolute right-0.5 top-0.5 h-4 w-4 rounded-full bg-action-foreground" />
    </span>
    {label}
  </div>
);

const FakeButton = ({ children }: { children: React.ReactNode }) => (
  <div className="flex h-11 items-center justify-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-action-foreground">
    {children}
  </div>
);

function PreviewFrame({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <figure className="m-0 flex flex-col">
      <div className="flex-1 overflow-hidden rounded-xl border border-border bg-card" role="img" aria-label={description}>
        <div aria-hidden="true">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <span className="inline-flex items-center gap-2 text-foreground">
              <ContinuumMark className="h-5 w-6" />
              <span className="font-display text-[15px] tracking-[-0.055em]">
                <span className="font-bold">ontour</span><span className="font-normal">live</span>
              </span>
            </span>
            <SampleTag />
          </div>
          <div className="p-4 sm:p-5">{children}</div>
        </div>
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-muted-foreground">
        <span className="font-semibold text-foreground">{title}</span>
      </figcaption>
    </figure>
  );
}

/** Branded, simplified drawings of two real app screens. */
export function AppPreviewSection() {
  const artists = [
    { initials: "EA", name: "Example Artist", city: "Sydney, Australia", town: "In town: 12 – 18 Mar", genres: ["House", "Disco"], fee: "A$400 – A$900" },
    { initials: "SD", name: "Sample DJ", city: "Melbourne, Australia", town: "In town: 13 – 15 Mar", genres: ["Hip-Hop", "R&B"], fee: "A$600 – A$1,200" },
  ];
  const trips = [
    { city: "Sydney, Australia", dates: "12 Mar – 18 Mar" },
    { city: "Singapore", dates: "20 Mar – 24 Mar" },
  ];
  return (
    <section className="home-section" id="app-preview" aria-labelledby="preview-title">
      <h2 id="preview-title">Inside the app</h2>
      <p className="home-lead">
        Conceptual illustrations of existing artist and venue tools, not screenshots. Names, dates and fees are sample data, not real members.
      </p>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <PreviewFrame
          title="Venues: Find Artists — search a city and a date."
          description="Simplified preview of the Find Artists screen: a city field set to Sydney, Australia, a date field, an Available only switch and two sample artist results showing when each is in town."
        >
          <p className="font-display text-xl text-foreground">Find Artists</p>
          <p className="mt-1 text-xs text-muted-foreground">Search by city and date to find artists who are in town and available</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <FakeField label="City" value="Sydney, Australia" icon={<MapPin className="h-3.5 w-3.5" />} />
            <FakeField label="Date" value="Sat 14 Mar" icon={<CalendarDays className="h-3.5 w-3.5" />} />
          </div>
          <div className="mt-3 grid grid-cols-2 items-center gap-3">
            <FakeSwitch label="Available only" />
            <FakeButton><Search className="h-4 w-4" />Search</FakeButton>
          </div>
          <ul className="mt-4 space-y-3">
            {artists.map((a) => (
              <li key={a.name} className="flex gap-3 rounded-lg border border-border bg-background p-3">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-secondary text-xs font-semibold text-foreground">{a.initials}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">{a.name}</p>
                    <p className="flex-none text-xs text-muted-foreground">{a.fee}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">{a.city}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {a.genres.map((g) => (
                      <span key={g} className="rounded-md bg-secondary px-2 py-0.5 text-[11px] text-foreground">{g}</span>
                    ))}
                    <span className="home-highlight text-[11px] font-medium">{a.town}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </PreviewFrame>

        <PreviewFrame
          title="Artists: Travel &amp; Availability — add each city and its dates."
          description="Simplified preview of the Travel and Availability screen: a city field set to Sydney, Australia, start and end dates, an Available for bookings switch, and a list of two sample upcoming trips."
        >
          <p className="font-display text-xl text-foreground">Travel &amp; Availability</p>
          <p className="mt-1 text-xs text-muted-foreground">Let venues know where you&rsquo;ll be</p>
          <div className="mt-4 space-y-3 rounded-lg border border-border bg-background p-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground"><Plus className="h-4 w-4" />Add Travel Dates</p>
            <FakeField label="City" value="Sydney, Australia" />
            <div className="grid grid-cols-2 gap-3">
              <FakeField label="Start Date" value="12 Mar" />
              <FakeField label="End Date" value="18 Mar" />
            </div>
            <FakeSwitch label="Available for bookings" />
            <FakeButton>Add Travel Dates</FakeButton>
          </div>
          <p className="mt-4 text-sm font-semibold text-foreground">Your Upcoming Travel</p>
          <ul className="mt-2 space-y-2">
            {trips.map((t) => (
              <li key={t.city} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
                <span className="flex min-w-0 items-center gap-2 text-sm text-foreground"><MapPin className="h-3.5 w-3.5 flex-none text-muted-foreground" /><span className="truncate">{t.city}</span></span>
                <span className="flex-none text-xs text-muted-foreground">{t.dates}</span>
              </li>
            ))}
          </ul>
        </PreviewFrame>
        <div className="lg:col-span-2">
          <PreviewFrame title="Artists & venues: one calendar for bookings and availability." description="Conceptual calendar illustration with sample accepted booking on March 14 from 12 to 3 pm and an unavailable time on March 16. Other time slots remain open.">
            <div className="flex items-center justify-between gap-3"><p className="font-display text-xl text-foreground">Your calendar</p><span className="text-sm text-muted-foreground">March · Sample month</span></div>
            <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-3">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => <div key={day} className="min-w-0 rounded-lg border border-border p-2 text-center sm:p-4">
                <p className="text-[11px] text-muted-foreground">{day}</p><p className="mt-1 text-sm font-semibold text-foreground">{9 + index}</p>
                <span className={`mt-2 block h-1 rounded-full ${index === 5 ? "bg-action" : "bg-border"}`} />
              </div>)}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-background p-4"><p className="text-sm font-semibold text-foreground">14 Mar · Accepted booking</p><p className="mt-1 text-sm text-muted-foreground">12:00–15:00 · Example Artist</p><p className="mt-2 text-xs text-primary">16:00–19:00 remains available</p></div>
              <div className="rounded-lg border border-border bg-background p-4"><p className="text-sm font-semibold text-foreground">16 Mar · Unavailable</p><p className="mt-1 text-sm text-muted-foreground">18:00–22:00 · Time blocked by you</p><p className="mt-2 text-xs text-muted-foreground">Manage availability alongside your bookings.</p></div>
            </div>
          </PreviewFrame>
        </div>
      </div>
    </section>
  );
}

const STATUS_ORDER: FeatureStatus[] = ["live", "testing", "planned"];
const STATUS_DOT: Record<FeatureStatus, string> = {
  live: "bg-success",
  testing: "bg-warning",
  planned: "bg-muted-foreground",
};

/** Honest split between what works, what is being tested and what is planned. */
export function FeatureStatusSection() {
  return (
    <section className="home-section" id="whats-ready" aria-labelledby="ready-title">
      <h2 id="ready-title">Built with clarity.</h2>
      <p className="home-lead">Early access is a pre-launch waitlist. Explore what is built, what is in testing and what comes next.</p>
      <details className="home-readiness mt-6"><summary className="cursor-pointer text-sm font-semibold text-primary">View feature availability</summary><div className="mt-6 grid gap-4 lg:grid-cols-3">
        {STATUS_ORDER.map((status) => (
          <div key={status} className="home-card">
            <h3 className="flex items-center gap-2">
              <span className={`h-2 w-2 flex-none rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
              {STATUS_LABEL[status]}
            </h3>
            <p className="!mt-1 !text-xs">{STATUS_NOTE[status]}</p>
            <ul className="mt-5 space-y-4">
              {FEATURES.filter((f) => f.status === status).map((f) => (
                <li key={f.title}>
                  <p className="!mt-0 font-semibold !text-foreground">{f.title}</p>
                  <p className="!mt-1 !text-[13px]">{f.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div></details>
    </section>
  );
}

export function HomeFaqSection() {
  return (
    <section className="home-section" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Common questions</h2>
      <Accordion type="single" collapsible className="mt-6 w-full max-w-3xl">
        {HOME_FAQS.map(({ q, a }) => (
          <AccordionItem key={q} value={q}>
            <AccordionTrigger className="text-left text-[15px] font-semibold normal-case tracking-normal text-foreground">{q}</AccordionTrigger>
            <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

export function FinalAccessSection({ onJoin }: { onJoin: () => void }) {
  return <section className="home-section home-final" aria-labelledby="final-access-title">
    <h2 id="final-access-title">Your next opportunity starts here.</h2>
    <Button onClick={onJoin} className="mt-6 h-12 px-7">Get early access</Button>
    <p className="mt-5 text-sm text-muted-foreground">Sydney first. Built for everywhere.</p>
  </section>;
}
