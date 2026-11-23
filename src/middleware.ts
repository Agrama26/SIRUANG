import { NextResponse, type NextRequest } from "next/server";

// TODO: proteksi route berbasis autentikasi (mode Supabase: cek sesi dari cookie)
// Mode dummy: proteksi dilakukan di (app)/layout.tsx pada sisi klien.
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
