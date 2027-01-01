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

    const { data: artist } = await supabase
      .from("artists")
      .select("stripe_account_id")
      .eq("user_id", userData.user.id)
      .single();

    if (!artist?.stripe_account_id) throw new Error("No Stripe account found");

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
      apiVersion: "2025-08-27.basil",
    });

    const loginLink = await stripe.accounts.createLoginLink(artist.stripe_account_id);

    return new Response(JSON.stringify({ url: loginLink.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const failure = payoutFailure(error);
    console.error("stripe-connect-dashboard failed:", { code: failure.code });
    return new Response(JSON.stringify({ ...failure, has_account: false, onboarding_complete: false, charges_enabled: false, payouts_enabled: false }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  }
});
