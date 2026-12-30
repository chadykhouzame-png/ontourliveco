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
  const columns = [
    {
      id: "for-artists",
      Icon: Music2,
      title: "For artists",
      steps: [
        ["Build your profile", "Bio, genres, fee range, music and a media kit."],
        ["Add your travel", "Each city you are visiting and the dates you are there."],
        ["Answer venues", "Accept, counter or decline requests, and message directly."],
      ],
    },
    {
      id: "for-venues",
      Icon: Building2,
      title: "For venues",
      steps: [
        ["Set up your venue", "Your room, capacity, equipment and the nights you run."],
        ["Search a city and date", "See who is in town and available, or post an open slot."],
        ["Send a request", "Agree the fee in writing and message directly."],
      ],
    },
  ];
  return (
    <section className="home-section" id="how-it-works" aria-labelledby="how-title">
      <h2 id="how-title">How it works</h2>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {columns.map(({ id, Icon, title, steps }) => (
          <div key={id} id={id} className="home-card scroll-mt-6">
            <h3 className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              {title}
            </h3>
            <ol className="mt-5 space-y-5">
              {steps.map(([stepTitle, stepText], index) => (
                <li key={stepTitle} className="flex gap-4">
                  <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-md border border-border text-xs font-semibold text-foreground" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div>
                    <p className="!mt-0 !text-[15px] font-semibold !text-foreground">{stepTitle}</p>
                    <p className="!mt-1">{stepText}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        On Tour Live is software for artists and venues to make their own arrangements. We are not an agency and
        we do not book on anyone&rsquo;s behalf.
      </p>
    </section>
  );
}

const SampleTag = () => (
  <span className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground">
    Sample data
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
        Two screens that exist in the app today, simplified for this page. The names, cities, dates and fees are
        sample data — not real members.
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
      <h2 id="ready-title">What&rsquo;s ready, and what isn&rsquo;t yet</h2>
      <p className="home-lead">We would rather be clear than impressive. Here is where each part of On Tour Live stands.</p>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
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
      </div>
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
