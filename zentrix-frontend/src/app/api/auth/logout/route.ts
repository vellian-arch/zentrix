import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get("zentrix_refresh")?.value;

  if (refreshToken) {
    try {
      const apiUrl = getBackendUrl();

      if (apiUrl) {
        await fetch(`${apiUrl}/identity/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refreshToken }),
          cache: "no-store",
        });
      }
    } catch {
      // Clear local authentication cookies even if the backend is unavailable.
    }
  }

  const response = NextResponse.json({
    message: "You have been logged out.",
  });

  response.cookies.set("zentrix_access", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  response.cookies.set("zentrix_refresh", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
