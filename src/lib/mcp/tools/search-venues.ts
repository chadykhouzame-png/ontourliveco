import { defineTool } from "@lovable.dev/mcp-js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export default defineTool({
  name: "search_venues",
  title: "Search venues",
  description: "Search approved venues on OnTour by city. Returns basic public profile info.",
  inputSchema: {
    city: z.string().optional().describe("Filter by venue city (case-insensitive partial match)."),
    limit: z.number().int().min(1).max(50).default(10),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ city, limit }, ctx) => {
    // Profiles are readable by signed-in members only, so query as the caller.
    const token = ctx.getToken();
    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY!,
      token ? { global: { headers: { Authorization: `Bearer ${token}` } } } : undefined,
    );
    let q = supabase
      .from("venues")
      .select(
        "id, venue_name, city, venue_type, capacity_min, capacity_max, description, music_preferences, booking_nights, profile_image_url, instagram_url",
      )
      .eq("is_profile_complete", true)
      .limit(limit);
    if (city) q = q.ilike("city", `%${city}%`);
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { venues: data ?? [] },
    };
  },
});
