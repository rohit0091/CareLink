import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { NextResponse } from "next/server";

const cognito = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION ?? "ap-south-1",
});

export async function POST(req: Request) {
  try {
    const { email, code } = (await req.json()) as {
      email?: string;
      code?: string;
    };
    if (!email || !code) {
      return NextResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "Email and code required" } },
        { status: 400 }
      );
    }

    const clientId = process.env.COGNITO_CLIENT_ID ?? "3elh2h71pdanu7abe9aii0asnd";
    await cognito.send(
      new ConfirmSignUpCommand({
        ClientId: clientId,
        Username: email,
        ConfirmationCode: code,
      })
    );

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Verification failed";
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message } },
      { status: 400 }
    );
  }
}
