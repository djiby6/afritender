import { createServerClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=oauth`);
  }

  try {
    const supabase = await createSupabaseServerClient();

    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      return NextResponse.redirect(`${origin}/login?error=oauth`);
    }

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.redirect(`${origin}/login?error=oauth`);
    }

    const fullName = user.user_metadata?.full_name || user.user_metadata?.name || user.email || "";

    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (!existingProfile) {
      const { data: org, error: orgError } = await supabase
        .from("organizations")
        .insert({
          name: fullName,
          country: "",
          sector: "",
          currency: "XOF",
        })
        .select("id")
        .single();

      if (!orgError && org) {
        await supabase.from("profiles").insert({
          id: user.id,
          organization_id: org.id,
          full_name: fullName,
          role: "user",
        });
      }
    }

    return NextResponse.redirect(`${origin}${next}`);
  } catch {
    return NextResponse.redirect(`${origin}/login?error=oauth`);
  }
}
