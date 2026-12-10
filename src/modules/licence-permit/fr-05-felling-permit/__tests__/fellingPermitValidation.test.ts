
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  calculateTotalVolume,
  normalizePermitNumber,
  validateFellingPermit,
} from "../schemas/fellingPermitValidation.ts";

import type {
  FellingPermit,
  FellingPermitFormData,
} from "../types/fellingPermit.ts";

// Reusable valid form data
const input = (
  over: Partial<FellingPermitFormData> = {}
): FellingPermitFormData => ({
  permitNumber: "FP-2026-TEST-001",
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
  issueDate: "2026-12-01",
  expiryDate: "2027-12-01",
  remarks: "Approved felling permit",
  ...over,
});

// Reusable existing permit
const permit = (
  over: Partial<FellingPermit> = {}
): FellingPermit => ({
  ...input(),
  id: "permit-test-001",
  permittedVolume: 40,
  status: "active",
  documents: [],
  ...over,
});

describe("FR-05 valid permit data", () => {
  test("UT-01: accepts complete valid permit data", () => {
    const result = validateFellingPermit(input());

    assert.equal(result.isValid, true);
    assert.deepEqual(result.errors, {});
  });
});

describe("FR-05 permit number validation", () => {
  test("UT-02: rejects an empty permit number", () => {
    const result = validateFellingPermit(
      input({ permitNumber: "" })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.permitNumber,
      "fr05.validation.permitNumberRequired"
    );
  });

  test("UT-03: rejects a duplicate permit number", () => {
    const result = validateFellingPermit(
      input(),
      [permit()]
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.permitNumber,
      "fr05.validation.duplicatePermitNumber"
    );
  });

  test("UT-04: rejects duplicates regardless of case and spaces", () => {
    const result = validateFellingPermit(
      input({
        permitNumber: "  fp-2026-test-001  ",
      }),
      [permit()]
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.permitNumber,
      "fr05.validation.duplicatePermitNumber"
    );
  });
});

describe("FR-05 site validation", () => {
  test("UT-05: rejects a missing site ID", () => {
    const result = validateFellingPermit(
      input({ siteId: "" })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.siteId,
      "fr05.validation.siteRequired"
    );
  });

  test("UT-06: rejects a missing site name", () => {
    const result = validateFellingPermit(
      input({ siteName: "" })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.siteName,
      "fr05.validation.siteNameRequired"
    );
  });
});

describe("FR-05 species and volume validation", () => {
  test("UT-07: rejects an empty species list", () => {
    const result = validateFellingPermit(
      input({ species: [] })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.species,
      "fr05.validation.speciesRequired"
    );
  });

  test("UT-08: rejects an empty species name", () => {
    const result = validateFellingPermit(
      input({
        species: [
          {
            speciesName: "",
            permittedVolume: 10,
          },
        ],
      })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.species,
      "fr05.validation.invalidSpecies"
    );
  });

  test("UT-09: rejects duplicate timber species", () => {
    const result = validateFellingPermit(
      input({
        species: [
          {
            speciesName: "Teak",
            permittedVolume: 10,
          },
          {
            speciesName: " teak ",
            permittedVolume: 20,
          },
        ],
      })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.species,
      "fr05.validation.duplicateSpecies"
    );
  });

  test("UT-10: rejects zero permitted volume", () => {
    const result = validateFellingPermit(
      input({
        species: [
          {
            speciesName: "Teak",
            permittedVolume: 0,
          },
        ],
      })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.species,
      "fr05.validation.invalidVolume"
    );
  });

  test("UT-11: rejects negative permitted volume", () => {
    const result = validateFellingPermit(
      input({
        species: [
          {
            speciesName: "Teak",
            permittedVolume: -10,
          },
        ],
      })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.species,
      "fr05.validation.invalidVolume"
    );
  });

  test("UT-12: rejects non-finite permitted volumes", () => {
    for (const volume of [NaN, Infinity, -Infinity]) {
      const result = validateFellingPermit(
        input({
          species: [
            {
              speciesName: "Teak",
              permittedVolume: volume,
            },
          ],
        })
      );

      assert.equal(result.isValid, false);

      assert.equal(
        result.errors.species,
        "fr05.validation.invalidVolume"
      );
    }
  });
});

describe("FR-05 issuing authority validation", () => {
  test("UT-13: rejects a missing issuing authority", () => {
    const result = validateFellingPermit(
      input({ issuingAuthority: "" })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.issuingAuthority,
      "fr05.validation.authorityRequired"
    );
  });
});

describe("FR-05 date validation", () => {
  test("UT-14: rejects a missing issue date", () => {
    const result = validateFellingPermit(
      input({ issueDate: "" })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.issueDate,
      "fr05.validation.issueDateRequired"
    );
  });

  test("UT-15: rejects a missing expiry date", () => {
    const result = validateFellingPermit(
      input({ expiryDate: "" })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.expiryDate,
      "fr05.validation.expiryDateRequired"
    );
  });

  test("UT-16: rejects invalid calendar dates", () => {
    const invalidIssue = validateFellingPermit(
      input({ issueDate: "2026-02-30" })
    );

    assert.equal(invalidIssue.isValid, false);

    assert.equal(
      invalidIssue.errors.issueDate,
      "fr05.validation.invalidIssueDate"
    );

    const invalidExpiry = validateFellingPermit(
      input({ expiryDate: "2027-13-01" })
    );

    assert.equal(invalidExpiry.isValid, false);

    assert.equal(
      invalidExpiry.errors.expiryDate,
      "fr05.validation.invalidExpiryDate"
    );
  });

  test("UT-17: rejects expiry before issue date", () => {
    const result = validateFellingPermit(
      input({
        issueDate: "2026-12-01",
        expiryDate: "2026-11-01",
      })
    );

    assert.equal(result.isValid, false);

    assert.equal(
      result.errors.expiryDate,
      "fr05.validation.invalidDateRange"
    );
  });
});

describe("FR-05 edit permit validation", () => {
  test("UT-18: allows the same permit number when editing its own record", () => {
    const existingPermit = permit();

    const result = validateFellingPermit(
      input(),
      [existingPermit],
      existingPermit.id
    );

    assert.equal(result.isValid, true);
    assert.deepEqual(result.errors, {});
  });
});

describe("FR-05 utility functions", () => {
  test("UT-19: calculates total permitted volume", () => {
    assert.equal(
      calculateTotalVolume(input().species),
      40
    );

    assert.equal(
      calculateTotalVolume([]),
      0
    );
  });

  test("UT-20: normalizes permit numbers", () => {
    assert.equal(
      normalizePermitNumber("  fp-2026-001  "),
      "FP-2026-001"
    );

    assert.equal(
      normalizePermitNumber("   "),
      ""
    );
  });
});
