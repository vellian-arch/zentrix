import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

export async function POST() {
  const accessToken = (await cookies()).get("zentrix_access")?.value;
  if (!accessToken) {
    return NextResponse.json({ message: "Authentication required. Please log in." }, { status: 401 });
  }
  const apiUrl = getBackendUrl();
  if (!apiUrl) {
    return NextResponse.json({ message: "API configuration is missing." }, { status: 500 });
  }
  try {
    const response = await fetch(`${apiUrl}/payments/payout-accounts/stripe/sync`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    const text = await response.text();
    let result: unknown;
    try {
      result = text ? JSON.parse(text) : {};
    } catch {
      result = { message: text || "Stripe account status synchronized." };
    }
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to connect to Stripe Connect." }, { status: 502 });
  }
}
