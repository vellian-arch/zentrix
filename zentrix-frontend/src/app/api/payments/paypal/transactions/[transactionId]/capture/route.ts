import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

type RouteContext = { params: Promise<{ transactionId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const { transactionId } = await context.params;
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("zentrix_access")?.value;
  if (!accessToken) {
    return NextResponse.json({ message: "Authentication required. Please log in." }, { status: 401 });
  }
  const apiUrl = getBackendUrl();
  if (!apiUrl) {
    return NextResponse.json({ message: "API configuration is missing." }, { status: 500 });
  }
  try {
    const response = await fetch(
      `${apiUrl}/payments/paypal/transactions/${encodeURIComponent(transactionId)}/capture`,
      { method: "POST", headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" },
    );
    const text = await response.text();
    let result: unknown;
    try {
      result = text ? JSON.parse(text) : {};
    } catch {
      result = { message: text || "Payment request completed." };
    }
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to connect to the payment service." }, { status: 502 });
  }
}
