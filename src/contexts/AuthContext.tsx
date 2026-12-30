import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { setSentryUser } from '@/lib/sentry';

type UserRole = 'artist' | 'venue' | 'admin' | null;

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userRole: UserRole;
  isLoading: boolean;
  signUp: (email: string, password: string, role: 'artist' | 'venue') => Promise<{ error: Error | null; confirmEmail: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchUserRole = async (userId: string) => {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);

    // Thrown so a failed re-check is not mistaken for "this user has no role".
    if (error) throw error;

    if (!data || data.length === 0) return null;

    // A user may hold multiple roles (e.g. admin + venue). Pick the highest
    // privilege for routing/UI purposes.
    const priority: UserRole[] = ['admin', 'venue', 'artist'];
    for (const role of priority) {
      if (data.some((r) => r.role === role)) return role;
    }
    return (data[0].role as UserRole) ?? null;
  };

  // The user whose role has finished loading, and the user currently signed in.
  const roleLoadedFor = useRef<string | null>(null);
  const currentUserId = useRef<string | null>(null);

  useEffect(() => {
    // `isLoading` stays true until the signed-in user's role is known, so
    // role-gated pages (e.g. /admin) never see a user without their role.
    const applySession = (session: Session | null, defer: boolean) => {
      setSession(session);
      setUser(session?.user ?? null);
      setSentryUser(session?.user ? { id: session.user.id, email: session.user.email } : null);

      if (!session?.user) {
        currentUserId.current = null;
        roleLoadedFor.current = null;
        setUserRole(null);
        setIsLoading(false);
        return;
      }

      const userId = session.user.id;
      currentUserId.current = userId;
      // Only block the UI for a newly signed-in user; token refreshes for the
      // same user re-check the role quietly.
      if (roleLoadedFor.current !== userId) setIsLoading(true);

      const loadRole = async () => {
        let role: UserRole = null;
        let failed = false;
        try {
          role = await fetchUserRole(userId);
        } catch (err) {
          failed = true;
          console.error('Error fetching user role:', err);
        }
        if (currentUserId.current !== userId) return;
        const alreadyLoaded = roleLoadedFor.current === userId;
        // A failed background re-check must not wipe a role we already know.
        if (!(failed && alreadyLoaded)) setUserRole(role);
        roleLoadedFor.current = userId;
        setIsLoading(false);
      };

      // Defer inside the auth callback to prevent a client deadlock.
      if (defer) setTimeout(loadRole, 0);
      else void loadRole();
    };

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => applySession(session, true)
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => applySession(session, false));

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, role: 'artist' | 'venue') => {
    try {
      const redirectUrl = `${window.location.origin}/`;
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: { role } // Pass role via metadata for the DB trigger
        }
      });

      if (error) throw error;

      // Profile and role are now created automatically by the handle_new_user trigger
      // If the user got a session (auto-confirm enabled), set the role immediately
      if (data.session) {
        setUserRole(role);
      }

      return { error: null, confirmEmail: !data.session };
    } catch (error) {
      return { error: error as Error, confirmEmail: false };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUserRole(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      userRole,
      isLoading,
      signUp,
      signIn,
      signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
