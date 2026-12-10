
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  getFellingPermits,
  getFellingPermitById,
  createFellingPermit,
  updateFellingPermit,
  uploadPermitDocument,
  getPermitStatus,
  FellingPermitValidationError,
} from "../api/fellingPermitApi.ts";

import type {
  FellingPermitFormData,
} from "../types/fellingPermit.ts";

// Generate a date relative to today.
// This prevents status tests from becoming outdated.
function dateFromToday(days: number): string {
  const today = new Date();

  const date = new Date(
    Date.UTC(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + days
    )
  );

  return date.toISOString().slice(0, 10);
}

// Reusable valid permit input
const input = (
  over: Partial<FellingPermitFormData> = {}
): FellingPermitFormData => ({
  permitNumber: `FP-TEST-${crypto.randomUUID()}`,
  siteId: "SITE-001",
  siteName: "Kurunegala Plantation",
  lotId: "LOT-001",

  species: [
    {
      speciesName: "Teak",
      permittedVolume: 25,
    },
    {
      speciesName: "Mahogany",
      permittedVolume: 15,
    },
  ],

  issuingAuthority: "Forest Department",
  issueDate: dateFromToday(-10),
  expiryDate: dateFromToday(365),
  remarks: "API unit test permit",

  ...over,
});

describe("FR-05 retrieve felling permits", () => {
  test("UT-21: retrieves all permit records", async () => {
    const permits = await getFellingPermits();

    assert.ok(Array.isArray(permits));
    assert.ok(permits.length >= 4);

    assert.ok(
      permits.some(
        (permit) => permit.id === "permit-001"
      )
    );

    // Returned data must not mutate stored records.
    const first = permits.find(
      (permit) => permit.id === "permit-001"
    );

    assert.ok(first);

    const originalVolume =
      first.species[0].permittedVolume;

    first.species[0].permittedVolume = 999;

    const stored = await getFellingPermitById(
      first.id
    );

    assert.ok(stored);

    assert.equal(
      stored.species[0].permittedVolume,
      originalVolume
    );
  });

  test("UT-22: retrieves the correct permit by ID", async () => {
    const permit = await getFellingPermitById(
      "permit-001"
    );

    assert.ok(permit);

    assert.equal(
      permit.permitNumber,
      "FP-2026-001"
    );

    assert.equal(
      permit.siteId,
      "SITE-001"
    );

    const missing = await getFellingPermitById(
      "non-existing-permit"
    );

    assert.equal(missing, undefined);
  });
});

describe("FR-05 create felling permits", () => {
  test("UT-23: creates a valid normalized permit", async () => {
    const before = await getFellingPermits();

    const data = input({
      permitNumber: "  fp-test-create-001  ",
      issuingAuthority: "  Forest Department  ",
    });

    const created = await createFellingPermit(
      data
    );

    assert.ok(created.id);

    assert.equal(
      created.permitNumber,
      "FP-TEST-CREATE-001"
    );

    assert.equal(
      created.issuingAuthority,
      "Forest Department"
    );

    assert.equal(created.permittedVolume, 40);
    assert.equal(created.status, "active");
    assert.deepEqual(created.documents, []);

    const after = await getFellingPermits();

    assert.equal(
      after.length,
      before.length + 1
    );

    const stored = await getFellingPermitById(
      created.id
    );

    assert.deepEqual(stored, created);
  });

  test("UT-24: rejects duplicate permit numbers", async () => {
    const data = input();

    const created = await createFellingPermit(
      data
    );

    const before = await getFellingPermits();

    await assert.rejects(
      () =>
        createFellingPermit(
          input({
            permitNumber:
              ` ${created.permitNumber.toLowerCase()} `,
          })
        ),

      (error: unknown) => {
        assert.ok(
          error instanceof FellingPermitValidationError
        );

        assert.equal(
          error.errors.permitNumber,
          "fr05.validation.duplicatePermitNumber"
        );

        return true;
      }
    );

    const after = await getFellingPermits();

    assert.equal(after.length, before.length);
  });
});

describe("FR-05 update felling permits", () => {
  test("UT-25: updates an existing permit without creating a duplicate", async () => {
    const data = input();

    const created = await createFellingPermit(
      data
    );

    const before = await getFellingPermits();

    const updated = await updateFellingPermit(
      created.id,
      {
        ...data,

        species: [
          {
            speciesName: "Teak",
            permittedVolume: 35,
          },
          {
            speciesName: "Mahogany",
            permittedVolume: 20,
          },
        ],

        remarks: "Updated permit volume",
      }
    );

    assert.equal(updated.id, created.id);

    assert.equal(
      updated.permitNumber,
      created.permitNumber
    );

    assert.equal(updated.permittedVolume, 55);

    assert.equal(
      updated.remarks,
      "Updated permit volume"
    );

    const after = await getFellingPermits();

    assert.equal(after.length, before.length);

    const stored = await getFellingPermitById(
      updated.id
    );

    assert.deepEqual(stored, updated);
  });

  test("UT-26: rejects updates to an unknown permit", async () => {
    await assert.rejects(
      () =>
        updateFellingPermit(
          "non-existing-permit",
          input()
        ),

      {
        message: "Felling permit not found.",
      }
    );
  });
});

describe("FR-05 permit validity status", () => {
  test("UT-27: returns active when expiry is more than 30 days away", () => {
    assert.equal(
      getPermitStatus(dateFromToday(31)),
      "active"
    );

    assert.equal(
      getPermitStatus(dateFromToday(365)),
      "active"
    );
  });

  test("UT-28: returns expiring-soon within 30 days", () => {
    assert.equal(
      getPermitStatus(dateFromToday(30)),
      "expiring-soon"
    );

    assert.equal(
      getPermitStatus(dateFromToday(14)),
      "expiring-soon"
    );

    assert.equal(
      getPermitStatus(dateFromToday(7)),
      "expiring-soon"
    );

    // Still valid on the expiry date.
    assert.equal(
      getPermitStatus(dateFromToday(0)),
      "expiring-soon"
    );
  });

  test("UT-29: returns expired after the expiry date", () => {
    assert.equal(
      getPermitStatus(dateFromToday(-1)),
      "expired"
    );

    assert.equal(
      getPermitStatus(dateFromToday(-30)),
      "expired"
    );
  });
});

describe("FR-05 supporting document upload", () => {
  test("UT-30: uploads supported PDF, JPG and PNG documents", async (t) => {
    const permit = await createFellingPermit(
      input()
    );

    const files = [
      new File(
        ["PDF test content"],
        "permit.pdf",
        { type: "application/pdf" }
      ),

      new File(
        ["JPEG test content"],
        "permit.jpg",
        { type: "image/jpeg" }
      ),

      new File(
        ["PNG test content"],
        "permit.png",
        { type: "image/png" }
      ),
    ];

    for (const [index, file] of files.entries()) {
      const updated = await uploadPermitDocument(
        permit.id,
        file
      );

      const document = updated.documents[index];

      assert.ok(document);

      t.after(() => {
        URL.revokeObjectURL(document.fileUrl);
      });

      assert.equal(
        updated.documents.length,
        index + 1
      );

      assert.ok(document.id);

      assert.equal(
        document.fileName,
        file.name
      );

      assert.ok(
        document.fileUrl.startsWith("blob:")
      );
    }

    const stored = await getFellingPermitById(
      permit.id
    );

    assert.ok(stored);
    assert.equal(stored.documents.length, 3);
  });

  test("UT-31: rejects unsupported document types", async () => {
    const permit = await createFellingPermit(
      input()
    );

    const file = new File(
      ["Unsupported file"],
      "permit.txt",
      {
        type: "text/plain",
      }
    );

    await assert.rejects(
      () =>
        uploadPermitDocument(
          permit.id,
          file
        ),

      {
        message: "fr05.documents.invalidType",
      }
    );

    const stored = await getFellingPermitById(
      permit.id
    );

    assert.ok(stored);
    assert.equal(stored.documents.length, 0);
  });

  test("UT-32: rejects documents larger than 5 MB", async () => {
    const permit = await createFellingPermit(
      input()
    );

    const file = new File(
      [
        new Uint8Array(
          5 * 1024 * 1024 + 1
        ),
      ],

      "large-permit.pdf",

      {
        type: "application/pdf",
      }
    );

    await assert.rejects(
      () =>
        uploadPermitDocument(
          permit.id,
          file
        ),

      {
        message: "fr05.documents.fileTooLarge",
      }
    );

    const stored = await getFellingPermitById(
      permit.id
    );

    assert.ok(stored);
    assert.equal(stored.documents.length, 0);
  });

  test("UT-33: rejects empty documents", async () => {
    const permit = await createFellingPermit(
      input()
    );

    const file = new File(
      [],
      "empty-permit.pdf",
      {
        type: "application/pdf",
      }
    );

    await assert.rejects(
      () =>
        uploadPermitDocument(
          permit.id,
          file
        ),

      {
        message: "fr05.documents.emptyFile",
      }
    );

    const stored = await getFellingPermitById(
      permit.id
    );

    assert.ok(stored);
    assert.equal(stored.documents.length, 0);
  });

  test("UT-34: preserves uploaded documents when editing a permit", async (t) => {
    const data = input();

    const permit = await createFellingPermit(
      data
    );

    const file = new File(
      ["Supporting document"],
      "supporting-permit.pdf",
      {
        type: "application/pdf",
      }
    );

    const uploaded = await uploadPermitDocument(
      permit.id,
      file
    );

    const document = uploaded.documents[0];

    assert.ok(document);

    t.after(() => {
      URL.revokeObjectURL(document.fileUrl);
    });

    const updated = await updateFellingPermit(
      permit.id,
      {
        ...data,
        remarks: "Updated after document upload",
      }
    );

    assert.equal(
      updated.remarks,
      "Updated after document upload"
    );

    assert.equal(updated.documents.length, 1);

    assert.deepEqual(
      updated.documents,
      uploaded.documents
    );
  });
});

describe("FR-05 structured API validation errors", () => {
  test("UT-35: returns field-level translation keys for invalid data", async () => {
    const before = await getFellingPermits();

    await assert.rejects(
      () =>
        createFellingPermit(
          input({
            permitNumber: "",
            siteId: "",
            issuingAuthority: "",
            species: [],
          })
        ),

      (error: unknown) => {
        assert.ok(
          error instanceof FellingPermitValidationError
        );

        assert.equal(
          error.message,
          "FELLING_PERMIT_VALIDATION_FAILED"
        );

        assert.equal(
          error.errors.permitNumber,
          "fr05.validation.permitNumberRequired"
        );

        assert.equal(
          error.errors.siteId,
          "fr05.validation.siteRequired"
        );

        assert.equal(
          error.errors.issuingAuthority,
          "fr05.validation.authorityRequired"
        );

        assert.equal(
          error.errors.species,
          "fr05.validation.speciesRequired"
        );

        return true;
      }
    );

    const after = await getFellingPermits();

    assert.equal(after.length, before.length);
  });
});
