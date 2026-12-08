import { describe, expect, it } from "vitest";
import {
  buildSafeS3Key,
  canDownloadDocument,
  evaluatePostUpload,
  MAX_UPLOAD_BYTES,
  UploadIntentSchema,
  validateMagicBytes,
  type DocumentRecord,
} from "../src/handlers/documents.js";

const baseDoc: DocumentRecord = {
  id: "doc-1",
  ownerSub: "p1",
  patientSub: "p1",
  clinicId: "clinic-alpha",
  s3Key: "uploads/p1/uuid",
  mimeType: "application/pdf",
  sizeBytes: 1024,
  status: "QUARANTINED",
  createdAt: "2026-12-08T00:00:00Z",
};

describe("documents upload & download controls", () => {
  it("rejects oversize (> 5 MB) and wrong MIME type", () => {
    expect(
      UploadIntentSchema.safeParse({
        patientSub: "p1",
        clinicId: "clinic-alpha",
        mimeType: "application/pdf",
        sizeBytes: MAX_UPLOAD_BYTES + 1,
      }).success
    ).toBe(false);

    expect(
      UploadIntentSchema.safeParse({
        patientSub: "p1",
        clinicId: "clinic-alpha",
        mimeType: "application/x-msdownload",
        sizeBytes: 1024,
      }).success
    ).toBe(false);
  });

  it("generates random UUID S3 keys without trusting client filenames", () => {
    const k1 = buildSafeS3Key("p1");
    const k2 = buildSafeS3Key("p1");
    expect(k1).toMatch(/^uploads\/p1\/[0-9a-f-]{36}$/);
    expect(k1).not.toBe(k2);
  });

  it("S3 post-upload validator transitions QUARANTINED -> CLEAN or REJECTED", () => {
    expect(evaluatePostUpload(baseDoc, new Uint8Array([0x25, 0x50, 0x44, 0x46]), 1024)).toBe("CLEAN");
    expect(evaluatePostUpload(baseDoc, new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), 1024)).toBe("REJECTED");
    expect(evaluatePostUpload(baseDoc, new Uint8Array([0x25, 0x50, 0x44, 0x46]), MAX_UPLOAD_BYTES + 1)).toBe("REJECTED");
  });

  it("blocks download for wrong role, wrong patient, wrong clinic", () => {
    const cleanDoc: DocumentRecord = { ...baseDoc, status: "CLEAN" };
    expect(canDownloadDocument({ sub: "a1", role: "clinic_admin", clinicIds: ["clinic-alpha"] }, cleanDoc)).toEqual({
      ok: false,
      code: "FORBIDDEN",
    });
    expect(canDownloadDocument({ sub: "p2", role: "patient", clinicIds: [] }, cleanDoc)).toEqual({
      ok: false,
      code: "NOT_FOUND",
    });
    expect(canDownloadDocument({ sub: "d2", role: "doctor", clinicIds: ["clinic-beta"] }, cleanDoc)).toEqual({
      ok: false,
      code: "NOT_FOUND",
    });
  });

  it("blocks download of quarantined/rejected file and expired URL", () => {
    const cleanDoc: DocumentRecord = { ...baseDoc, status: "CLEAN" };
    const rejectedDoc: DocumentRecord = { ...baseDoc, status: "REJECTED" };
    expect(canDownloadDocument({ sub: "p1", role: "patient", clinicIds: [] }, baseDoc)).toEqual({
      ok: false,
      code: "INVALID_TRANSITION",
    });
    expect(canDownloadDocument({ sub: "p1", role: "patient", clinicIds: [] }, rejectedDoc)).toEqual({
      ok: false,
      code: "INVALID_TRANSITION",
    });
    expect(canDownloadDocument({ sub: "p1", role: "patient", clinicIds: [] }, cleanDoc, 2000, 1000)).toEqual({
      ok: false,
      code: "INVALID_TRANSITION",
    });
    expect(canDownloadDocument({ sub: "p1", role: "patient", clinicIds: [] }, cleanDoc)).toEqual({ ok: true });
  });

  it("validates magic bytes for PDF, JPEG, and PNG", () => {
    expect(validateMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]), "application/pdf")).toBe(true);
    expect(validateMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).toBe(true);
    expect(validateMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), "image/png")).toBe(true);
  });
});
