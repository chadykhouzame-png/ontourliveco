import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { BrandLockup } from "@/components/BrandLockup";
import { DiscoverySection, HowItWorksSection, AppPreviewSection, FeatureStatusSection, HomeFaqSection } from "@/components/home/HomeSections";
import SiteFooter from "@/components/SiteFooter";
import PageSeo from "@/components/PageSeo";
import MarketplaceHeader from "@/components/MarketplaceHeader";
import MarketplaceHero from "@/components/MarketplaceHero";


const Index = () => {
  const { user, userRole, isLoading } = useAuth();

  // Redirect logged-in users to their dashboard or role selection
  if (!isLoading && user) {
    if (userRole === 'artist') {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <BrandLockup size="lg" className="mb-8" />
            <h2 className="text-2xl font-bold mb-4">Welcome back!</h2>
            <Link to="/artist/dashboard">
              <Button>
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
            <BrandLockup size="lg" className="mb-8" />
            <h2 className="text-2xl font-bold mb-4">Welcome back!</h2>
            <Link to="/venue/dashboard">
              <Button>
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
          <BrandLockup size="lg" className="mb-8" />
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
        description="Artists share the cities and dates they are travelling to. Venues search by city and date to see who is in town. Sydney first, built for everywhere."
        path="/home"
      />

      <a href="#market-main" className="market-skip">Skip to main content</a>
      <MarketplaceHeader />
      <main id="market-main" className="market-page-content" tabIndex={-1}>
        <MarketplaceHero />
        <DiscoverySection />
        <HowItWorksSection />
        <AppPreviewSection />
        <FeatureStatusSection />
        <HomeFaqSection />
      </main>

      <SiteFooter />
    </div>
  );
};

export default Index;
