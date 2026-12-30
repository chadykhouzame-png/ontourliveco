import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { startOfDay, subDays, format } from 'date-fns';

interface ProfileViewStats {
  date: string;
  views: number;
}

interface BookingStats {
  total: number;
  pending: number;
  accepted: number;
  declined: number;
  completed: number;
  cancelled: number;
}

interface AnalyticsData {
  profileViews: ProfileViewStats[];
  totalViews: number;
  viewsThisWeek: number;
  viewsThisMonth: number;
  bookingStats: BookingStats;
  recentBookings: Array<{
    id: string;
    status: string;
    requested_date: string;
    other_party_name: string;
    offer_amount: number | null;
  }>;
}

export const useAnalytics = () => {
  const { user, userRole, isLoading: authLoading } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  // Which kind of profile the analytics describe. Admins have no profile of
  // their own role, so this is found from the profile the account owns.
  const [profileType, setProfileType] = useState<'artist' | 'venue' | null>(null);

  // Find the user's profile
  useEffect(() => {
    let cancelled = false;

    const findProfile = async (type: 'artist' | 'venue') => {
      const { data: row, error: lookupError } = await supabase
        .from(type === 'artist' ? 'artists' : 'venues')
        .select('id')
        .eq('user_id', user!.id)
        .limit(1)
        .maybeSingle();
      if (lookupError) throw lookupError;
      return row?.id ?? null;
    };

    const fetchProfile = async () => {
      if (authLoading) return;
      if (!user || !userRole) {
        setProfileId(null);
        setProfileType(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const order: Array<'artist' | 'venue'> =
          userRole === 'artist' ? ['artist'] : userRole === 'venue' ? ['venue'] : ['venue', 'artist'];
        let foundId: string | null = null;
        let foundType: 'artist' | 'venue' | null = null;
        for (const type of order) {
          const id = await findProfile(type);
          if (id) {
            foundId = id;
            foundType = type;
            break;
          }
        }
        if (cancelled) return;
        setProfileId(foundId);
        setProfileType(foundType);
        // With a profile, the analytics fetch below ends the loading state.
        if (!foundId) {
          setData(null);
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Error finding analytics profile:', err);
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
        setLoading(false);
      }
    };

    fetchProfile();
    return () => {
      cancelled = true;
    };
  }, [user, userRole, authLoading]);

  const fetchAnalytics = useCallback(async () => {
    if (!user || !profileType || !profileId) return;

    setLoading(true);
    try {
      const now = new Date();
      const thirtyDaysAgo = subDays(now, 30);
      const sevenDaysAgo = subDays(now, 7);

      // Fetch profile views
      const { data: viewsData, error: viewsError } = await supabase
        .from('profile_views')
        .select('viewed_at')
        .eq('profile_type', profileType)
        .eq('profile_id', profileId)
        .gte('viewed_at', thirtyDaysAgo.toISOString());

      if (viewsError) throw viewsError;

      // Group views by date
      const viewsByDate = new Map<string, number>();
      for (let i = 29; i >= 0; i--) {
        const date = format(subDays(now, i), 'MMM d');
        viewsByDate.set(date, 0);
      }

      (viewsData || []).forEach((view) => {
        const date = format(new Date(view.viewed_at), 'MMM d');
        viewsByDate.set(date, (viewsByDate.get(date) || 0) + 1);
      });

      const profileViews: ProfileViewStats[] = Array.from(viewsByDate.entries()).map(
        ([date, views]) => ({ date, views })
      );

      const totalViews = viewsData?.length || 0;
      const viewsThisWeek = viewsData?.filter(
        (v) => new Date(v.viewed_at) >= startOfDay(sevenDaysAgo)
      ).length || 0;
      const viewsThisMonth = totalViews;

      // Fetch booking stats
      const bookingColumn = profileType === 'artist' ? 'artist_id' : 'venue_id';
      const otherColumn = profileType === 'artist' ? 'venue_id' : 'artist_id';
      const otherTable = profileType === 'artist' ? 'venues' : 'artists';
      const otherNameField = profileType === 'artist' ? 'venue_name' : 'artist_name';

      const { data: bookingsData, error: bookingsError } = await supabase
        .from('booking_requests')
        .select(`
          id,
          status,
          requested_date,
          offer_amount,
          ${otherColumn}
        `)
        .eq(bookingColumn, profileId)
        .order('created_at', { ascending: false });

      if (bookingsError) throw bookingsError;

      const bookingStats: BookingStats = {
        total: bookingsData?.length || 0,
        pending: bookingsData?.filter((b) => b.status === 'pending').length || 0,
        accepted: bookingsData?.filter((b) => b.status === 'accepted').length || 0,
        declined: bookingsData?.filter((b) => b.status === 'declined').length || 0,
        completed: bookingsData?.filter((b) => b.status === 'completed').length || 0,
        cancelled: bookingsData?.filter((b) => b.status === 'cancelled').length || 0,
      };

      // Fetch other party names for recent bookings
      const recentBookings = await Promise.all(
        (bookingsData || []).slice(0, 5).map(async (booking) => {
          const otherId = profileType === 'artist' 
            ? (booking as { venue_id: string }).venue_id 
            : (booking as { artist_id: string }).artist_id;
          
          let otherName = 'Unknown';
          
          if (profileType === 'artist') {
            const { data: venueData } = await supabase
              .from('venues')
              .select('venue_name')
              .eq('id', otherId)
              .single();
            otherName = venueData?.venue_name || 'Unknown';
          } else {
            const { data: artistData } = await supabase
              .from('artists')
              .select('artist_name')
              .eq('id', otherId)
              .single();
            otherName = artistData?.artist_name || 'Unknown';
          }

          return {
            id: booking.id,
            status: booking.status || 'pending',
            requested_date: booking.requested_date,
            other_party_name: otherName,
            offer_amount: booking.offer_amount,
          };
        })
      );

      setData({
        profileViews,
        totalViews,
        viewsThisWeek,
        viewsThisMonth,
        bookingStats,
        recentBookings,
      });
    } catch (err) {
      console.error('Error fetching analytics:', err);
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [user, profileType, profileId]);

  useEffect(() => {
    if (profileId) {
      fetchAnalytics();
    }
  }, [profileId, fetchAnalytics]);

  return {
    data,
    loading,
    error,
    profileId,
    userRole: profileType,
    hasProfile: !!profileId,
    refetch: fetchAnalytics,
  };
};

// Record one view each time a profile is opened, excluding its owner.
export const useRecordProfileView = (
  profileType: 'artist' | 'venue',
  profileId: string | undefined,
  profileOwnerId: string | undefined,
) => {
  const { user, userRole, isLoading } = useAuth();
  const lastRecordedView = useRef<string | null>(null);

  useEffect(() => {
    // Wait for authentication so a signed-in view is not first logged as anonymous.
    if (
      !profileId ||
      !profileOwnerId ||
      isLoading ||
      (user && !userRole) ||
      user?.id === profileOwnerId
    ) {
      return;
    }

    const viewKey = `${profileType}:${profileId}`;
    if (lastRecordedView.current === viewKey) return;
    lastRecordedView.current = viewKey;

    const recordView = async () => {
      try {
        const { error } = await supabase.from('profile_views').insert({
          profile_type: profileType,
          profile_id: profileId,
          viewer_id: user?.id ?? null,
          viewer_type: userRole ?? 'anonymous',
        });

        if (error) throw error;
      } catch (err) {
        if (lastRecordedView.current === viewKey) {
          lastRecordedView.current = null;
        }
        console.error('Failed to record profile view:', err);
      }
    };

    void recordView();
  }, [profileType, profileId, profileOwnerId, isLoading, user?.id, userRole]);
};
