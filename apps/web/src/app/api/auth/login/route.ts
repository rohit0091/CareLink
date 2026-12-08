import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { NextResponse } from "next/server";

const cognito = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION ?? "ap-south-1",
});

export async function POST(req: Request) {
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };
    if (!email || !password) {
      return NextResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "Email and password required" } },
        { status: 400 }
      );
    }

    const clientId = process.env.COGNITO_CLIENT_ID ?? "3elh2h71pdanu7abe9aii0asnd";
    const authRes = await cognito.send(
      new InitiateAuthCommand({
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: clientId,
        AuthParameters: { USERNAME: email, PASSWORD: password },
      })
    );

    const idToken = authRes.AuthenticationResult?.IdToken;
    if (!idToken) {
      return NextResponse.json(
        { error: { code: "AUTH_REQUIRED", message: "Invalid credentials" } },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set("cl_id_token", idToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 3600,
    });
    return res;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Login failed";
    return NextResponse.json(
      { error: { code: "AUTH_REQUIRED", message } },
      { status: 401 }
    );
  }
}
