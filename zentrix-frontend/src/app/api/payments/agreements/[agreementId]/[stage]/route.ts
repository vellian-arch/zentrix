import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getBackendUrl } from "@/lib/backend";

type RouteContext = {
  params: Promise<{ agreementId: string; stage: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { agreementId, stage } = await context.params;
  if (stage !== "upfront" && stage !== "completion") {
    return NextResponse.json({ message: "Invalid installment stage." }, { status: 404 });
  }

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
    const body = await request.json();
    if (!["STRIPE", "PAYPAL"].includes(body.provider) || typeof body.idempotencyKey !== "string") {
      return NextResponse.json({ message: "Choose Stripe or PayPal to continue." }, { status: 400 });
    }

    const response = await fetch(
      `${apiUrl}/payments/agreements/${encodeURIComponent(agreementId)}/${stage}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      },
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
