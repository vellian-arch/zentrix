import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

async function forward(request: Request, method: "GET" | "POST") {
  const accessToken = (await cookies()).get("zentrix_access")?.value;
  if (!accessToken) {
    return NextResponse.json({ message: "Authentication required. Please log in." }, { status: 401 });
  }
  const apiUrl = getBackendUrl();
  if (!apiUrl) {
    return NextResponse.json({ message: "API configuration is missing." }, { status: 500 });
  }
  try {
    const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
    const options: RequestInit = { method, headers, cache: "no-store" };
    if (method === "POST") {
      headers["Content-Type"] = "application/json";
      options.body = await request.text();
    }
    const response = await fetch(`${apiUrl}/payments/payout-accounts`, options);
    const text = await response.text();
    let result: unknown;
    try {
      result = text ? JSON.parse(text) : {};
    } catch {
      result = { message: text || "Payout account request completed." };
    }
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to connect to the payout account service." }, { status: 502 });
  }
}

export function GET(request: Request) {
  return forward(request, "GET");
}

export function POST(request: Request) {
  return forward(request, "POST");
}
