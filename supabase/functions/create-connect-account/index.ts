import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { payoutFailure } from "../_shared/payout-errors.ts";


serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Sign in to manage payouts." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) return new Response(JSON.stringify({ error: "Sign in to manage payouts." }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const user = userData.user;

    // Get artist profile
    const { data: artist, error: artistError } = await supabase
      .from("artists")
      .select("id, stripe_account_id, artist_name")
      .eq("user_id", user.id)
      .single();

    if (artistError || !artist) throw new Error("Artist profile not found");

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
      apiVersion: "2025-08-27.basil",
    });

    // Verify access before reusing the saved account. Never replace it on an error.
    if (artist.stripe_account_id) {
      await stripe.accounts.retrieve(artist.stripe_account_id);
      const accountLink = await stripe.accountLinks.create({
        account: artist.stripe_account_id,
        refresh_url: `${req.headers.get("origin")}/artist/dashboard?stripe=refresh`,
        return_url: `${req.headers.get("origin")}/artist/dashboard?stripe=complete`,
        type: "account_onboarding",
      });

      return new Response(JSON.stringify({ url: accountLink.url }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Create new Express connected account
    const account = await stripe.accounts.create({
      type: "express",
      email: user.email,
      metadata: { artist_id: artist.id, user_id: user.id },
      business_profile: {
        name: artist.artist_name,
      },
    }, { idempotencyKey: `connect-account-${artist.id}` });

    // Save stripe_account_id to artist profile
    const { data: saved, error: saveError } = await supabase
      .from("artists")
      .update({ stripe_account_id: account.id, stripe_onboarding_complete: false })
      .eq("id", artist.id)
      .is("stripe_account_id", null)
      .select("id")
      .maybeSingle();
    if (saveError || !saved) throw new Error("Could not save payout account");

    // Create account link for onboarding
    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${req.headers.get("origin")}/artist/dashboard?stripe=refresh`,
      return_url: `${req.headers.get("origin")}/artist/dashboard?stripe=complete`,
      type: "account_onboarding",
    });

    return new Response(JSON.stringify({ url: accountLink.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const failure = payoutFailure(error);
    console.error("create-connect-account failed:", { code: failure.code });
    return new Response(JSON.stringify({ ...failure, has_account: false, onboarding_complete: false, charges_enabled: false, payouts_enabled: false }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  }
});
