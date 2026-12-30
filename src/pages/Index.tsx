import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Music, Building2, MapPin, Calendar, Star, MessageSquare, ArrowRight, Check, Mail, Menu } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { socialLinks } from "@/config/social";
import { BrandLockup } from "@/components/BrandLockup";
import { ThemeToggle } from '@/components/ThemeToggle';
import JoinListForm from "@/components/JoinListForm";
import EventHighlights from "@/components/EventHighlights";
import PhotoGallery from "@/components/PhotoGallery";
import FAQ from "@/components/FAQ";
import SiteFooter from "@/components/SiteFooter";
import PageSeo from "@/components/PageSeo";
import MarketplaceHeader from "@/components/MarketplaceHeader";
import MarketplaceHero from "@/components/MarketplaceHero";


const Index = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, userRole, isLoading } = useAuth();

  // Redirect logged-in users to their dashboard or role selection
  if (!isLoading && user) {
    if (userRole === 'artist') {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">Welcome back!</h2>
            <Link to="/artist/dashboard">
              <Button className="bg-artist hover:bg-artist/90">
                Go to Dashboard
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      );
    }
    if (userRole === 'venue') {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">Welcome back!</h2>
            <Link to="/venue/dashboard">
              <Button className="bg-venue hover:bg-venue/90">
                Go to Dashboard
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>
      );
    }
    // User is logged in but has no role - redirect to role selection
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Almost there!</h2>
          <p className="text-muted-foreground mb-6">Complete your account setup</p>
          <Link to="/select-role">
            <Button>
              Continue Setup
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageSeo
        title="On Tour Live — Artists & Venues, Connected"
        description="Connecting artists and venues. Anywhere. Share travel and availability, discover talent and manage your entertainment calendar in one place."
        path="/home"
      />
      
      
      <a href="#market-main" className="market-skip">Skip to main content</a>
      <MarketplaceHeader />
      <main id="market-main" className="market-page-content" tabIndex={-1}>
        <MarketplaceHero />
      </main>

      {/* Role split — Diptych with champagne hairline */}
      <section className="relative bg-noir py-32">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <div className="text-center mb-24">
            <p className="eyebrow mb-4">Choose your side of the stage</p>
            <h2 className="font-display uppercase tracking-[0.2em] text-ivory text-3xl md:text-4xl">
              Two sides. One connection.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 relative">
            {/* Vertical champagne rule */}
            <div aria-hidden className="hidden md:block absolute left-1/2 top-0 bottom-0 w-px bg-champagne/20" />

            {/* Artist side */}
            <div className="p-8 md:p-12 flex flex-col items-center text-center">
              <div className="mb-8 text-velvet font-display text-lg uppercase tracking-[0.4em]">
                01 / Profile
              </div>
              <h3 className="font-display text-3xl md:text-4xl uppercase tracking-display text-ivory mb-8">
                I'm an Artist
              </h3>
              <p className="text-smoke text-sm leading-relaxed max-w-sm mb-8">
                Going on tour? Get booked while you travel. Set your dates once — venues find you.
              </p>
              <ul className="space-y-4 mb-12 text-smoke text-sm tracking-wide">
                <li>Share your travel dates</li>
                <li>Showcase your EPK &amp; socials</li>
                <li>Get discovered by venues</li>
              </ul>
              <Link
                to="/join/artist"
                className="group flex items-center gap-4 text-[11px] uppercase tracking-[0.3em] text-champagne"
              >
                <span>Claim the stage</span>
                <span aria-hidden className="block w-8 h-px bg-champagne transition-all duration-300 group-hover:w-12" />
              </Link>
            </div>

            {/* Venue side */}
            <div className="p-8 md:p-12 flex flex-col items-center text-center border-t md:border-t-0 border-smoke/20">
              <div className="mb-8 text-velvet font-display text-lg uppercase tracking-[0.4em]">
                02 / Curation
              </div>
              <h3 className="font-display text-3xl md:text-4xl uppercase tracking-display text-ivory mb-8">
                I'm a Venue
              </h3>
              <p className="text-smoke text-sm leading-relaxed max-w-sm mb-8">
                See who's in town. Fill your dates. No more chasing DMs or last-minute scrambles.
              </p>
              <ul className="space-y-4 mb-12 text-smoke text-sm tracking-wide">
                <li>Browse artists by city + date</li>
                <li>View profiles &amp; reviews</li>
                <li>Book with confidence</li>
              </ul>
              <Link
                to="/join/venue"
                className="group flex items-center gap-4 text-[11px] uppercase tracking-[0.3em] text-champagne"
              >
                <span>Open the doors</span>
                <span aria-hidden className="block w-8 h-px bg-champagne transition-all duration-300 group-hover:w-12" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Legacy split hero — retained as role picker below the fold */}
      <section className="relative overflow-hidden bg-noir-lift border-t border-border/40 py-24">
        <div className="relative z-10 max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="eyebrow mb-4">Choose your side of the stage</p>
            <h2 className="text-3xl md:text-4xl text-ivory">Two sides. One connection.</h2>
          </div>

          {/* Split CTA */}
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto w-full stagger-children">
            {/* Artist Side */}
            <div className="group relative">
              <div className="absolute inset-0 bg-gradient-to-br from-artist/30 to-artist/5 rounded-3xl blur-2xl opacity-0 group-hover:opacity-100 transition-all duration-500" />
              <Card className="relative bg-card/60 backdrop-blur-xl border-border/30 hover:border-artist/50 transition-all duration-300 overflow-hidden rounded-3xl group-hover:scale-[1.02]">
                <CardContent className="p-8">
                  <div className="w-14 h-14 bg-artist/20 rounded-2xl flex items-center justify-center mb-6">
                    <Music className="w-7 h-7 text-artist" />
                  </div>
                  <h2 className="text-2xl font-semibold mb-3">I'm an Artist</h2>
                  <p className="text-muted-foreground mb-6 leading-relaxed">
                    Going on tour? Get booked while you travel. Set your dates once — venues find you.
                  </p>
                  <ul className="space-y-3 mb-8 text-sm">
                    <li className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-artist/20 flex items-center justify-center">
                        <Check className="w-3 h-3 text-artist" />
                      </div>
                      <span>Share your travel dates</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-artist/20 flex items-center justify-center">
                        <Check className="w-3 h-3 text-artist" />
                      </div>
                      <span>Showcase your EPK & socials</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-artist/20 flex items-center justify-center">
                        <Check className="w-3 h-3 text-artist" />
                      </div>
                      <span>Get discovered by venues</span>
                    </li>
                  </ul>
                  <Link to="/join/artist">
                    <Button className="w-full bg-artist hover:bg-artist/90 text-artist-foreground rounded-xl">
                      Join as Artist
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>

            {/* Venue Side */}
            <div className="group relative">
              <div className="absolute inset-0 bg-gradient-to-br from-venue/30 to-venue/5 rounded-3xl blur-2xl opacity-0 group-hover:opacity-100 transition-all duration-500" />
              <Card className="relative bg-card/60 backdrop-blur-xl border-border/30 hover:border-venue/50 transition-all duration-300 overflow-hidden rounded-3xl group-hover:scale-[1.02]">
                <CardContent className="p-8">
                  <div className="w-14 h-14 bg-venue/20 rounded-2xl flex items-center justify-center mb-6">
                    <Building2 className="w-7 h-7 text-venue" />
                  </div>
                  <h2 className="text-2xl font-semibold mb-3">I'm a Venue</h2>
                  <p className="text-muted-foreground mb-6 leading-relaxed">
                    See who's in town. Fill your dates. No more chasing DMs or last-minute scrambles.
                  </p>
                  <ul className="space-y-3 mb-8 text-sm">
                    <li className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-venue/20 flex items-center justify-center">
                        <Check className="w-3 h-3 text-venue" />
                      </div>
                      <span>Browse artists by city + date</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-venue/20 flex items-center justify-center">
                        <Check className="w-3 h-3 text-venue" />
                      </div>
                      <span>View profiles & reviews</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-venue/20 flex items-center justify-center">
                        <Check className="w-3 h-3 text-venue" />
                      </div>
                      <span>Book with confidence</span>
                    </li>
                  </ul>
                  <Link to="/join/venue">
                    <Button className="w-full bg-venue hover:bg-venue/90 text-venue-foreground rounded-xl">
                      Join as Venue
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Event Highlights */}
      <EventHighlights />

      {/* Photo Gallery — Field Notes */}
      <PhotoGallery />

      {/* Join the list / Request the stage */}
      <section id="join" className="relative bg-noir py-24 border-t border-border/40">
        <div className="max-w-2xl mx-auto px-6">
          <div className="text-center mb-10">
            <p className="eyebrow mb-4">Before the doors open</p>
            <h2 className="font-display uppercase tracking-display text-ivory text-3xl md:text-5xl mb-4">
              Join the list
            </h2>
            <p className="editorial text-lg md:text-xl">Or request the stage — we're listening.</p>
          </div>
          <JoinListForm />
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24 bg-secondary/30">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="text-primary font-medium tracking-widest uppercase text-sm mb-4">Simple & Powerful</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">How On Tour Works</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-16">
            {/* For Artists */}
            <div id="for-artists">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-artist/20 rounded-lg flex items-center justify-center">
                  <Music className="w-5 h-5 text-artist" />
                </div>
                <h3 className="text-2xl font-bold">For Artists</h3>
              </div>
              <div className="space-y-6">
                {[
                  { step: "01", title: "Create your profile", desc: "Add your genre, socials, EPK, and set your fee range." },
                  { step: "02", title: "Add travel dates", desc: "Tell us where you'll be and when you're available." },
                  { step: "03", title: "Get booking requests", desc: "Venues find you. No more chasing gigs." },
                ].map((item) => (
                  <div key={item.step} className="flex gap-4">
                    <span className="text-artist font-mono text-sm">{item.step}</span>
                    <div>
                      <h4 className="font-semibold mb-1">{item.title}</h4>
                      <p className="text-muted-foreground text-sm">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* For Venues */}
            <div id="for-venues">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-venue/20 rounded-lg flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-venue" />
                </div>
                <h3 className="text-2xl font-bold">For Venues</h3>
              </div>
              <div className="space-y-6">
                {[
                  { step: "01", title: "Search by city + date", desc: "See who's in town and available for your dates." },
                  { step: "02", title: "View artist profiles", desc: "Check socials, listen to mixes, read reviews." },
                  { step: "03", title: "Send booking request", desc: "Connect directly. No middlemen." },
                ].map((item) => (
                  <div key={item.step} className="flex gap-4">
                    <span className="text-venue font-mono text-sm">{item.step}</span>
                    <div>
                      <h4 className="font-semibold mb-1">{item.title}</h4>
                      <p className="text-muted-foreground text-sm">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="text-primary font-medium tracking-widest uppercase text-sm mb-4">Why On Tour</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight">Built for the Industry</h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: MapPin,
                title: "Location-First",
                desc: "See who's in your city right now or arriving soon."
              },
              {
                icon: Calendar,
                title: "Real-Time Availability",
                desc: "No guessing. Know exactly who's free and when."
              },
              {
                icon: Star,
                title: "Two-Way Reviews",
                desc: "Artists review venues. Venues review artists. Trust builds."
              },
              {
                icon: MessageSquare,
                title: "Direct Messaging",
                desc: "No agents, no middlemen. Just you and the gig."
              },
            ].map((feature, i) => (
              <Card key={i} className="bg-card border-border">
                <CardContent className="p-6">
                  <feature.icon className="w-8 h-8 text-primary mb-4" />
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground text-sm">{feature.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* The Problem We Solve */}
      <section className="py-24 bg-secondary/30">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-12">
            <p className="text-primary font-medium tracking-widest uppercase text-sm mb-4">The Problem</p>
            <h2 className="text-3xl md:text-4xl font-black tracking-tight mb-6">
              Booking Entertainment is Broken
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-card rounded-2xl p-6 border border-border">
              <h3 className="font-bold mb-4 flex items-center gap-2">
                <Music className="w-5 h-5 text-artist" />
                Artists struggle with...
              </h3>
              <ul className="space-y-3 text-muted-foreground text-sm">
                <li>• Endless DMs and being ghosted</li>
                <li>• No visibility when travelling</li>
                <li>• "Let me know if anything comes up"</li>
                <li>• No credibility without connections</li>
              </ul>
            </div>
            <div className="bg-card rounded-2xl p-6 border border-border">
              <h3 className="font-bold mb-4 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-venue" />
                Venues struggle with...
              </h3>
              <ul className="space-y-3 text-muted-foreground text-sm">
                <li>• Last-minute cancellations</li>
                <li>• No time to hunt on Instagram</li>
                <li>• Same recycled local talent</li>
                <li>• No way to verify quality</li>
              </ul>
            </div>
          </div>

          <div className="text-center mt-12">
            <p className="text-xl font-semibold mb-2">On Tour fixes this.</p>
            <p className="text-muted-foreground">One platform. Both sides. Real accountability.</p>
          </div>
        </div>
      </section>

      {/* Closing CTA — framed proscenium with velvet undertone */}
      <section className="px-6 md:px-8 py-24 bg-noir">
        <div className="max-w-6xl mx-auto relative overflow-hidden rounded-brand border border-smoke/35 bg-noir-lift p-12 md:p-24">
          {/* Velvet accent bloom */}
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 right-0 h-40 w-40 rounded-full blur-[60px]"
            style={{ background: 'hsl(var(--velvet) / 0.35)' }}
          />

          <div className="relative z-10 text-center">
            <p className="eyebrow mb-6">Take your place</p>
            <h2 className="font-display uppercase tracking-[0.2em] text-ivory text-4xl md:text-5xl mb-6">
              Your legacy begins tonight.
            </h2>
            <p className="editorial text-xl text-smoke mb-12">
              The industry has changed. Your standards haven't.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/join/artist">
                <Button
                  size="lg"
                  className="bg-champagne text-noir hover:bg-champagne-deep hover:text-ivory rounded-brand px-12 py-5 tracking-[0.3em] uppercase text-[11px] font-semibold shadow-none"
                >
                  Join as Artist
                </Button>
              </Link>
              <Link to="/join/venue">
                <Button
                  size="lg"
                  variant="outline"
                  className="border border-ivory text-ivory bg-transparent hover:bg-ivory hover:text-noir rounded-brand px-12 py-5 tracking-[0.3em] uppercase text-[11px] font-semibold shadow-none"
                >
                  Join as Venue
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <FAQ />

      {/* Footer */}
      <SiteFooter />
    </div>
  );
};

export default Index;
