import { NextResponse, type NextRequest } from "next/server";

export async function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const code = url.searchParams.get("code");

  // Un code d'authentification Supabase (?code=...) peut arriver sur n'importe
  // quelle page (notamment "/" depuis un lien magique signInWithOtp sans
  // redirectTo explicite). Seul /auth/callback est habilité à l'échanger et à
  // finaliser la session. On redirige donc vers le callback en conservant le
  // code et une destination par défaut (/admin) pour que la session soit
  // créée puis que l'utilisateur atterrisse sur l'administration.
  if (code && url.pathname !== "/auth/callback") {
    url.searchParams.delete("access_token");
    url.searchParams.delete("refresh_token");
    url.searchParams.delete("expires_in");
    url.searchParams.delete("token_type");
    url.pathname = "/auth/callback";
    url.searchParams.set("code", code);
    url.searchParams.set("next", url.searchParams.get("next") ?? "/admin");
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*$).*)"],
};
