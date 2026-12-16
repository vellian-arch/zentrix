import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (
      typeof body.token !== "string" ||
      !body.token.trim() ||
      typeof body.password !== "string" ||
      body.password.length < 8
    ) {
      return NextResponse.json(
        { message: "A valid reset token and password of at least 8 characters are required." },
        { status: 400 }
      );
    }

    const apiUrl = getBackendUrl();

    if (!apiUrl) {
      return NextResponse.json(
        { message: "API configuration is missing." },
        { status: 500 }
      );
    }

    const backendResponse = await fetch(
      `${apiUrl}/identity/reset-password`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token: body.token,
          password: body.password,
        }),
        cache: "no-store",
      }
    );

    const result = await backendResponse.json();

    return NextResponse.json(
      {
        message: result.message ?? (
          backendResponse.ok
            ? "Password reset successfully."
            : "Unable to reset password."
        ),
      },
      { status: backendResponse.status }
    );
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the password reset server." },
      { status: 500 }
    );
  }
}