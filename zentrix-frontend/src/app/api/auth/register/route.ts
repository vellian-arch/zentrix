import { NextRequest, NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const apiUrl = getBackendUrl();

    if (!apiUrl) {
      return NextResponse.json(
        { message: "API configuration is missing." },
        { status: 500 }
      );
    }

    const backendResponse = await fetch(`${apiUrl}/identity/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        firstName: body.firstName,
        lastName: body.lastName,
        email: body.email,
        password: body.password,
        role: body.role,
      }),
      cache: "no-store",
    });

    const result = await backendResponse.json();

    if (!backendResponse.ok) {
      return NextResponse.json(
        {
          message: result.message ?? "Registration failed.",
        },
        { status: backendResponse.status }
      );
    }

    return NextResponse.json(
      {
        message: result.message ?? "Registration successful.",
        user: result.user,
      },
      { status: backendResponse.status }
    );
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the registration server." },
      { status: 500 }
    );
  }
}