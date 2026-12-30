import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Search as SearchIcon, MapPin, Calendar as CalendarIcon, Music, Instagram, Filter, X, LogOut, DollarSign, Star, Users, TrendingUp, ArrowUpDown } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Artist, TravelDate, Genre, GENRE_LABELS } from '@/types/database';
import { RatingDisplay } from '@/components/StarRating';
import ReachBadge from '@/components/ReachBadge';
import { computeReachScore } from '@/lib/reachScore';
import { useErrorHandler } from '@/hooks/useErrorHandler';
import { BrandLockup } from '@/components/BrandLockup';
import { ThemeToggle } from '@/components/ThemeToggle';
import { ARTIST_WITH_TRAVEL_SELECT } from '@/lib/artistColumns';

interface SocialReach {
  total_followers: number;
  avg_engagement_rate: number | null;
}

interface ArtistWithTravel extends Artist {
  travel_dates: TravelDate[];
  matchingDates?: TravelDate[];
  socialReach?: SocialReach;
}

type SortOption = 'reach' | 'name' | 'rating' | 'followers' | 'engagement';

const GENRES: Genre[] = [
  'house', 'techno', 'disco', 'hip_hop', 'rnb', 'afrobeats',
  'amapiano', 'latin', 'pop', 'rock', 'jazz', 'soul', 'funk',
  'drum_and_bass', 'uk_garage', 'reggae', 'dancehall', 'other'
];

const SearchArtists = () => {
  const navigate = useNavigate();
  const { user, userRole, signOut, isLoading: authLoading } = useAuth();
  const { showError, executeWithRetry } = useErrorHandler();
  
  const [city, setCity] = useState('');
  const [searchParams] = useSearchParams();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(() => {
    const param = searchParams.get('date');
    if (!param || !/^\d{4}-\d{2}-\d{2}$/.test(param)) return undefined;
    const parsed = new Date(`${param}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  });
  const [selectedGenres, setSelectedGenres] = useState<Genre[]>([]);
  const [availableOnly, setAvailableOnly] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [feeRange, setFeeRange] = useState<[number, number]>([0, 10000]);
  const [filterByFee, setFilterByFee] = useState(false);
  const [minRating, setMinRating] = useState<number>(0);
  const [filterByRating, setFilterByRating] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('reach');
  const [minFollowers, setMinFollowers] = useState<number>(0);
  const [filterByReach, setFilterByReach] = useState(false);
  
  const [artists, setArtists] = useState<ArtistWithTravel[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async () => {
    setIsLoading(true);
    setHasSearched(true);

    try {
      // Get all artists with their travel dates with retry logic
      const data = await executeWithRetry(async () => {
        const { data, error } = await supabase
          .from('artists')
          .select(ARTIST_WITH_TRAVEL_SELECT)
          .eq('is_profile_complete', true);

        if (error) throw error;
        return data;
      }, 'searching artists');

      let results = (data || []) as ArtistWithTravel[];

      // Filter by city (check both primary_city and travel_dates)
      if (city.trim()) {
        const cityLower = city.trim().toLowerCase();
        results = results.filter(artist => {
          const primaryMatch = artist.primary_city.toLowerCase().includes(cityLower);
          const travelMatch = artist.travel_dates?.some(td => 
            td.city.toLowerCase().includes(cityLower)
          );
          return primaryMatch || travelMatch;
        });

        // Add matching travel dates for display
        results = results.map(artist => ({
          ...artist,
          matchingDates: artist.travel_dates?.filter(td => 
            td.city.toLowerCase().includes(cityLower) &&
            new Date(td.end_date) >= new Date()
          ) || []
        }));
      }

      // Filter by date
      if (selectedDate) {
        const searchDate = format(selectedDate, 'yyyy-MM-dd');
        results = results.filter(artist => 
          artist.travel_dates?.some(td => 
            searchDate >= td.start_date && 
            searchDate <= td.end_date &&
            (!availableOnly || td.is_available)
          )
        );
      }

      // Filter by genres
      if (selectedGenres.length > 0) {
        results = results.filter(artist =>
          artist.genres?.some(genre => selectedGenres.includes(genre))
        );
      }

      // Filter by fee range
      if (filterByFee) {
        results = results.filter(artist => {
          // Only filter artists who show their fee range
          if (!artist.show_fee_range) return true;
          
          const artistMin = artist.fee_range_min ?? 0;
          const artistMax = artist.fee_range_max ?? Infinity;
          
          // Check if artist's fee range overlaps with selected range
          return artistMin <= feeRange[1] && artistMax >= feeRange[0];
        });
      }

      // Filter by minimum rating
      if (filterByRating && minRating > 0) {
        results = results.filter(artist => {
          const rating = (artist as any).average_rating;
          // Include artists with rating >= minRating, or no ratings yet if minRating is low
          if (rating === null || rating === undefined) {
            return minRating <= 1; // Include unrated artists only if filtering for 1+ stars
          }
          return rating >= minRating;
        });
      }

      // Filter by availability only
      if (availableOnly && !selectedDate) {
        results = results.filter(artist =>
          artist.travel_dates?.some(td => 
            td.is_available && 
            new Date(td.end_date) >= new Date()
          )
        );
      }

      // Fetch social reach data for all result artists
      const artistIds = results.map(a => a.id);
      if (artistIds.length > 0) {
        const { data: socialData } = await supabase
          .from('social_connections_public')
          .select('artist_id, follower_count, engagement_rate')
          .in('artist_id', artistIds)
          .eq('is_connected', true);

        if (socialData) {
          const reachMap = new Map<string, SocialReach>();
          for (const sc of socialData) {
            const existing = reachMap.get(sc.artist_id!) || { total_followers: 0, avg_engagement_rate: null };
            existing.total_followers += sc.follower_count || 0;
            if (sc.engagement_rate != null) {
              const prevRate = existing.avg_engagement_rate ?? 0;
              const prevCount = prevRate > 0 ? 1 : 0;
              existing.avg_engagement_rate = ((prevRate * prevCount) + Number(sc.engagement_rate)) / (prevCount + 1);
            }
            reachMap.set(sc.artist_id!, existing);
          }
          results = results.map(a => ({
            ...a,
            socialReach: reachMap.get(a.id) || { total_followers: 0, avg_engagement_rate: null },
          }));
        }
      }

      // Filter by minimum reach
      if (filterByReach && minFollowers > 0) {
        results = results.filter(a => (a.socialReach?.total_followers || 0) >= minFollowers);
      }

      // Sort results
      results.sort((a, b) => {
        switch (sortBy) {
          case 'reach': {
            const sa = computeReachScore({
              totalFollowers: a.socialReach?.total_followers || 0,
              avgEngagementRate: a.socialReach?.avg_engagement_rate ?? null,
              growthPct: null,
            }).score;
            const sb = computeReachScore({
              totalFollowers: b.socialReach?.total_followers || 0,
              avgEngagementRate: b.socialReach?.avg_engagement_rate ?? null,
              growthPct: null,
            }).score;
            return sb - sa;
          }
          case 'followers':
            return (b.socialReach?.total_followers || 0) - (a.socialReach?.total_followers || 0);
          case 'engagement':
            return (b.socialReach?.avg_engagement_rate || 0) - (a.socialReach?.avg_engagement_rate || 0);
          case 'rating':
            return ((b as any).average_rating || 0) - ((a as any).average_rating || 0);
          case 'name':
          default:
            return a.artist_name.localeCompare(b.artist_name);
        }
      });

      setArtists(results);
    } catch (error) {
      showError(error, 'searching artists');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleGenre = (genre: Genre) => {
    setSelectedGenres(prev => 
      prev.includes(genre) 
        ? prev.filter(g => g !== genre)
        : [...prev, genre]
    );
  };

  const clearFilters = () => {
    setCity('');
    setSelectedDate(undefined);
    setSelectedGenres([]);
    setAvailableOnly(true);
    setFeeRange([0, 10000]);
    setFilterByFee(false);
    setMinRating(0);
    setFilterByRating(false);
    setSortBy('reach');
    setMinFollowers(0);
    setFilterByReach(false);
    setArtists([]);
    setHasSearched(false);
  };

  const formatFollowers = (count: number): string => {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <BrandLockup size="md" lazy={false} />
          <div className="flex items-center gap-4">
            <ThemeToggle />
            {user && userRole === 'venue' && (
              <Button variant="outline" onClick={() => navigate('/venue/dashboard')}>
                Dashboard
              </Button>
            )}
            {user ? (
              <Button variant="ghost" size="icon" onClick={handleSignOut}>
                <LogOut className="w-4 h-4" />
              </Button>
            ) : (
              <Button onClick={() => navigate('/join/venue')}>
                Join as Venue
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Search Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Find Artists</h1>
          <p className="text-muted-foreground">
            Search by city and date to find artists who are in town and available
          </p>
        </div>

        {/* Search Bar */}
        <div className="bg-card border border-border rounded-xl p-4 mb-6">
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                City
              </Label>
              <Input
                placeholder="e.g. Sydney, Australia"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4" />
                Date
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !selectedDate && "text-muted-foreground"
                    )}
                  >
                    {selectedDate ? format(selectedDate, "PPP") : "Any date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-popover" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    initialFocus
                    className="pointer-events-auto"
                    disabled={(date) => date < new Date()}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Options</Label>
              <div className="flex items-center gap-4 h-10">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={availableOnly}
                    onCheckedChange={setAvailableOnly}
                    id="available"
                  />
                  <Label htmlFor="available" className="text-sm cursor-pointer">
                    Available only
                  </Label>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFilters(!showFilters)}
                >
                  <Filter className="w-4 h-4 mr-1" />
                  Genres
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="invisible">Search</Label>
              <Button 
                onClick={handleSearch} 
                className="w-full"
                disabled={isLoading}
              >
                <SearchIcon className="w-4 h-4 mr-2" />
                {isLoading ? 'Searching...' : 'Search'}
              </Button>
            </div>
          </div>

          {/* Genre Filters */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t border-border space-y-4">
              <div className="flex flex-wrap gap-2">
                {GENRES.map((genre) => (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleGenre(genre)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                      selectedGenres.includes(genre)
                        ? 'bg-artist text-artist-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {GENRE_LABELS[genre]}
                  </button>
                ))}
              </div>
              
              {/* Fee Range Filter */}
              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-3">
                  <Label className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4" />
                    Fee Range
                  </Label>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={filterByFee}
                      onCheckedChange={setFilterByFee}
                      id="filter-fee"
                    />
                    <Label htmlFor="filter-fee" className="text-sm cursor-pointer">
                      Filter by fee
                    </Label>
                  </div>
                </div>
                {filterByFee && (
                  <div className="space-y-3">
                    <Slider
                      value={feeRange}
                      onValueChange={(value) => setFeeRange(value as [number, number])}
                      min={0}
                      max={10000}
                      step={100}
                      className="w-full"
                    />
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>A${feeRange[0].toLocaleString()}</span>
                      <span>A${feeRange[1].toLocaleString()}{feeRange[1] >= 10000 ? '+' : ''}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Rating Filter */}
              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-3">
                  <Label className="flex items-center gap-2">
                    <Star className="w-4 h-4" />
                    Minimum Rating
                  </Label>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={filterByRating}
                      onCheckedChange={setFilterByRating}
                      id="filter-rating"
                    />
                    <Label htmlFor="filter-rating" className="text-sm cursor-pointer">
                      Filter by rating
                    </Label>
                  </div>
                </div>
                {filterByRating && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <button
                          key={rating}
                          type="button"
                          onClick={() => setMinRating(rating)}
                          className={cn(
                            "flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                            minRating === rating
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                          )}
                        >
                          {rating}
                          <Star className="w-3 h-3 fill-current" />
                          <span className="text-xs">+</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {minRating === 0 
                        ? "Select minimum rating" 
                        : minRating === 1 
                          ? "Showing all rated artists"
                          : `Showing artists with ${minRating}+ stars`
                      }
                    </p>
                  </div>
                )}
              </div>

              {/* Reach Filter */}
              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-3">
                  <Label className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Minimum Reach
                  </Label>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={filterByReach}
                      onCheckedChange={setFilterByReach}
                      id="filter-reach"
                    />
                    <Label htmlFor="filter-reach" className="text-sm cursor-pointer">
                      Filter by reach
                    </Label>
                  </div>
                </div>
                {filterByReach && (
                  <div className="space-y-3">
                    <Slider
                      value={[minFollowers]}
                      onValueChange={(value) => setMinFollowers(value[0])}
                      min={0}
                      max={100000}
                      step={1000}
                      className="w-full"
                    />
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>{formatFollowers(minFollowers)} followers</span>
                      <span>100K+</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Sort By */}
              <div className="pt-4 border-t border-border">
                <Label className="flex items-center gap-2 mb-3">
                  <ArrowUpDown className="w-4 h-4" />
                  Sort Results
                </Label>
                <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="reach">Reach Score</SelectItem>
                    <SelectItem value="name">Name (A-Z)</SelectItem>
                    <SelectItem value="rating">Highest Rating</SelectItem>
                    <SelectItem value="followers">Most Followers</SelectItem>
                    <SelectItem value="engagement">Highest Engagement</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Active Filters */}
          {(city || selectedDate || selectedGenres.length > 0 || filterByFee || filterByRating || filterByReach || sortBy !== 'reach') && (
            <div className="mt-4 flex items-center gap-2 flex-wrap">
              <span className="text-sm text-muted-foreground">Active filters:</span>
              {city && (
                <Badge variant="secondary" className="gap-1">
                  {city}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => setCity('')} />
                </Badge>
              )}
              {selectedDate && (
                <Badge variant="secondary" className="gap-1">
                  {format(selectedDate, 'MMM d')}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => setSelectedDate(undefined)} />
                </Badge>
              )}
              {selectedGenres.map(genre => (
                <Badge key={genre} variant="secondary" className="gap-1">
                  {GENRE_LABELS[genre]}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => toggleGenre(genre)} />
                </Badge>
              ))}
              {filterByFee && (
                <Badge variant="secondary" className="gap-1">
                  A${feeRange[0].toLocaleString()} - A${feeRange[1].toLocaleString()}{feeRange[1] >= 10000 ? '+' : ''}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => setFilterByFee(false)} />
                </Badge>
              )}
              {filterByRating && minRating > 0 && (
                <Badge variant="secondary" className="gap-1 flex items-center">
                  {minRating}+ <Star className="w-3 h-3 fill-current" />
                  <X className="w-3 h-3 cursor-pointer" onClick={() => { setFilterByRating(false); setMinRating(0); }} />
                </Badge>
              )}
              {filterByReach && minFollowers > 0 && (
                <Badge variant="secondary" className="gap-1 flex items-center">
                  <Users className="w-3 h-3" /> {formatFollowers(minFollowers)}+
                  <X className="w-3 h-3 cursor-pointer" onClick={() => { setFilterByReach(false); setMinFollowers(0); }} />
                </Badge>
              )}
              {sortBy !== 'reach' && (
                <Badge variant="secondary" className="gap-1 flex items-center">
                  <ArrowUpDown className="w-3 h-3" /> {sortBy === 'followers' ? 'Most Followers' : sortBy === 'engagement' ? 'Engagement' : sortBy === 'name' ? 'Name (A-Z)' : 'Rating'}
                  <X className="w-3 h-3 cursor-pointer" onClick={() => setSortBy('reach')} />
                </Badge>
              )}
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear all
              </Button>
            </div>
          )}
        </div>

        {/* Results */}
        {hasSearched && (
          <div className="mb-4">
            <p className="text-muted-foreground">
              {artists.length === 0 
                ? 'No artists found matching your criteria'
                : `${artists.length} ${artists.length === 1 ? 'artist' : 'artists'} found`
              }
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {artists.map((artist) => (
            <Link key={artist.id} to={`/artist/${artist.id}`}>
              <Card className="bg-card border-border hover:border-artist/50 transition-all cursor-pointer h-full">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-16 rounded-xl bg-artist/20 flex items-center justify-center flex-shrink-0">
                      <Music className="w-8 h-8 text-artist" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <h3 className="font-semibold text-lg truncate">{artist.artist_name}</h3>
                        <ReachBadge
                          score={computeReachScore({
                            totalFollowers: artist.socialReach?.total_followers || 0,
                            avgEngagementRate: artist.socialReach?.avg_engagement_rate ?? null,
                            growthPct: null,
                          }).score}
                        />
                      </div>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {artist.primary_city}
                      </p>
                      <RatingDisplay 
                        rating={(artist as any).average_rating} 
                        totalReviews={(artist as any).total_reviews || 0}
                        size="sm"
                        className="mt-1"
                      />
                    </div>
                  </div>

                  {/* Genres */}
                  {artist.genres && artist.genres.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1">
                      {artist.genres.slice(0, 3).map((genre) => (
                        <Badge key={genre} variant="secondary" className="text-xs">
                          {GENRE_LABELS[genre]}
                        </Badge>
                      ))}
                      {artist.genres.length > 3 && (
                        <Badge variant="secondary" className="text-xs">
                          +{artist.genres.length - 3}
                        </Badge>
                      )}
                    </div>
                  )}

                  {/* Travel Dates */}
                  {artist.matchingDates && artist.matchingDates.length > 0 && (
                    <div className="mt-4 p-3 rounded-lg bg-artist/10 border border-artist/20">
                      <p className="text-xs font-medium text-artist mb-1">In town:</p>
                      {artist.matchingDates.slice(0, 2).map((td) => (
                        <p key={td.id} className="text-sm">
                          {format(new Date(td.start_date), 'MMM d')} – {format(new Date(td.end_date), 'MMM d')}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Fee Range */}
                  {(artist.fee_range_min || artist.fee_range_max) && (
                    <div className="mt-3 flex items-center gap-2 text-primary">
                      <DollarSign className="w-4 h-4" />
                      <span className="text-sm font-medium">
                        {artist.show_fee_range 
                          ? (artist.fee_range_min && artist.fee_range_max 
                              ? `A$${artist.fee_range_min.toLocaleString()} - A$${artist.fee_range_max.toLocaleString()}`
                              : artist.fee_range_min 
                                ? `From A$${artist.fee_range_min.toLocaleString()}`
                                : `Up to A$${artist.fee_range_max?.toLocaleString()}`
                            )
                          : 'Contact for rates'
                        }
                      </span>
                    </div>
                  )}

                  {/* Social Reach */}
                  {artist.socialReach && artist.socialReach.total_followers > 0 && (
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Users className="w-3.5 h-3.5" />
                        <span className="text-sm font-medium">{formatFollowers(artist.socialReach.total_followers)}</span>
                      </div>
                      {artist.socialReach.avg_engagement_rate != null && artist.socialReach.avg_engagement_rate > 0 && (
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span className="text-sm font-medium">{artist.socialReach.avg_engagement_rate.toFixed(1)}% eng.</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Social Link */}
                  {artist.instagram_url && (
                    <div className="mt-3 flex items-center gap-2 text-muted-foreground">
                      <Instagram className="w-4 h-4" />
                      <span className="text-sm truncate">
                        {artist.instagram_url.replace('https://instagram.com/', '@')}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {!hasSearched && (
          <div className="text-center py-16">
            <SearchIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
            <h3 className="text-xl font-semibold mb-2">Search for artists</h3>
            <p className="text-muted-foreground">
              Enter a city and date to find artists who are available
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchArtists;
