import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ReactNode, Suspense, lazy } from 'react';
import PageTransition from './PageTransition';
import RouteErrorBoundary from './RouteErrorBoundary';

import Index from '@/pages/Index';
import FirstLight from '@/pages/FirstLight';
import RootGate from '@/components/RootGate';
import NotFound from '@/pages/NotFound';
const JoinArtist = lazy(() => import('@/pages/JoinArtist'));
const JoinVenue = lazy(() => import('@/pages/JoinVenue'));
const SelectRole = lazy(() => import('@/pages/SelectRole'));
const ArtistSetup = lazy(() => import('@/pages/ArtistSetup'));
const VenueSetup = lazy(() => import('@/pages/VenueSetup'));
const ArtistTravel = lazy(() => import('@/pages/ArtistTravel'));
const ArtistDashboard = lazy(() => import('@/pages/ArtistDashboard'));
const VenueDashboard = lazy(() => import('@/pages/VenueDashboard'));
const SearchArtists = lazy(() => import('@/pages/SearchArtists'));
const SearchVenues = lazy(() => import('@/pages/SearchVenues'));
const ArtistProfile = lazy(() => import('@/pages/ArtistProfile'));
const VenueProfile = lazy(() => import('@/pages/VenueProfile'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const Messages = lazy(() => import('@/pages/Messages'));
const Analytics = lazy(() => import('@/pages/Analytics'));
const AdminDashboard = lazy(() => import('@/pages/AdminDashboard'));
const TermsOfService = lazy(() => import('@/pages/TermsOfService'));
const VenueDirectory = lazy(() => import('@/pages/VenueDirectory'));
const WhatsOn = lazy(() => import('@/pages/WhatsOn'));
const PrivacyPolicy = lazy(() => import('@/pages/PrivacyPolicy'));

// Wrapper that combines PageTransition with RouteErrorBoundary
// The public landing page ships on its own; every other page is fetched when
// it is first opened, so visitors do not download the whole app up front.
const PageLoading = () => (
  <div className="min-h-screen flex items-center justify-center bg-background" role="status" aria-label="Loading page">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
  </div>
);

const ProtectedRoute = ({ children }: { children: ReactNode }) => (
  <RouteErrorBoundary>
    <Suspense fallback={<PageLoading />}>
      <PageTransition>{children}</PageTransition>
    </Suspense>
  </RouteErrorBoundary>
);

// Preserves query string + hash so Stripe redirects like
// /artist-dashboard?stripe=complete keep their params after redirecting.
const LegacyRedirect = ({ to }: { to: string }) => {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
};

const AnimatedRoutes = () => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<RootGate />} />
        <Route path="/waitlist" element={<FirstLight />} />
        <Route path="/home" element={<ProtectedRoute><Index /></ProtectedRoute>} />
        
        
        {/* Auth Routes */}
        <Route path="/join/artist" element={<ProtectedRoute><JoinArtist /></ProtectedRoute>} />
        <Route path="/join/venue" element={<ProtectedRoute><JoinVenue /></ProtectedRoute>} />
        <Route path="/select-role" element={<ProtectedRoute><SelectRole /></ProtectedRoute>} />
        <Route path="/forgot-password" element={<ProtectedRoute><ForgotPassword /></ProtectedRoute>} />
        <Route path="/reset-password" element={<ProtectedRoute><ResetPassword /></ProtectedRoute>} />
        
        {/* Artist Routes */}
        <Route path="/artist/setup" element={<ProtectedRoute><ArtistSetup /></ProtectedRoute>} />
        <Route path="/artist/travel" element={<ProtectedRoute><ArtistTravel /></ProtectedRoute>} />
        <Route path="/artist/dashboard" element={<ProtectedRoute><ArtistDashboard /></ProtectedRoute>} />
        <Route path="/artist/:id" element={<ProtectedRoute><ArtistProfile /></ProtectedRoute>} />
        
        {/* Venue Routes */}
        <Route path="/venue/setup" element={<ProtectedRoute><VenueSetup /></ProtectedRoute>} />
        <Route path="/venue/dashboard" element={<ProtectedRoute><VenueDashboard /></ProtectedRoute>} />
        <Route path="/venue/:id" element={<ProtectedRoute><VenueProfile /></ProtectedRoute>} />
        
        {/* Search */}
        <Route path="/search" element={<ProtectedRoute><SearchArtists /></ProtectedRoute>} />
        <Route path="/search/venues" element={<ProtectedRoute><SearchVenues /></ProtectedRoute>} />
        
        <Route path="/directory" element={<ProtectedRoute><VenueDirectory /></ProtectedRoute>} />
        <Route path="/gigs" element={<ProtectedRoute><WhatsOn /></ProtectedRoute>} />

        {/* Messaging */}
        <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
        
        {/* Analytics */}
        <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
        
        {/* Admin */}
        <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
        
        {/* Legal */}
        <Route path="/terms" element={<Suspense fallback={<PageLoading />}><TermsOfService /></Suspense>} />
        <Route path="/privacy" element={<Suspense fallback={<PageLoading />}><PrivacyPolicy /></Suspense>} />

        
        {/* Legacy hyphenated redirects — prevent 404s from old Stripe URLs, bookmarks, emails */}
        <Route path="/artist-dashboard" element={<LegacyRedirect to="/artist/dashboard" />} />
        <Route path="/venue-dashboard" element={<LegacyRedirect to="/venue/dashboard" />} />

        {/* Catch-all */}
        <Route path="*" element={<ProtectedRoute><NotFound /></ProtectedRoute>} />
      </Routes>
    </AnimatePresence>
  );
};

export default AnimatedRoutes;
