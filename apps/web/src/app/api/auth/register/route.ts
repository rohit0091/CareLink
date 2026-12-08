import {
  CognitoIdentityProviderClient,
  SignUpCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { NextResponse } from "next/server";

const cognito = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION ?? "ap-south-1",
});

export async function POST(req: Request) {
  try {
    const { email, password, fullName } = (await req.json()) as {
      email?: string;
      password?: string;
      fullName?: string;
    };
    if (!email || !password || !fullName) {
      return NextResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "All fields required" } },
        { status: 400 }
      );
    }

    const clientId = process.env.COGNITO_CLIENT_ID ?? "3elh2h71pdanu7abe9aii0asnd";
    await cognito.send(
      new SignUpCommand({
        ClientId: clientId,
        Username: email,
        Password: password,
        UserAttributes: [
          { Name: "email", Value: email },
          { Name: "name", Value: fullName },
        ],
      })
    );

    return NextResponse.json({ ok: true, needsVerification: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Registration failed";
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message } },
      { status: 400 }
    );
  }
}
