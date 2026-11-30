# Audit log API (FR-03)

Base URL: `NEXT_PUBLIC_API_URL` (for example `http://localhost:8080/api/v1`).
Authentication: the login cookie is sent with every request (`credentials: 'include'`).
The backend CORS settings must allow credentials from the frontend origin.

## List audit entries

`GET /audit-logs`

Read-only. There is no endpoint to create, edit or delete entries through the API (BR-09).
Entries are written inside the backend by `AuditService` only.

### Query parameters (all optional)

| Param      | Type       | Notes                                                                 |
| ---------- | ---------- | --------------------------------------------------------------------- |
| `page`     | integer ≥1 | **1-based.** Default 1. The backend converts it to its own paging.   |
| `pageSize` | integer    | Default 10, maximum 100.                                              |
| `dateFrom` | yyyy-mm-dd | Inclusive, in company time (Asia/Colombo).                            |
| `dateTo`   | yyyy-mm-dd | Inclusive, in company time (Asia/Colombo).                            |
| `user`     | text       | Case-insensitive "contains" on the user name.                         |
| `module`   | text       | Exact match, case-insensitive.                                        |
| `action`   | enum       | One of `CREATE`, `UPDATE`, `DELETE`, `APPROVE`, `LOGIN`.              |
| `recordId` | text       | Case-insensitive "contains", e.g. `PER-010`.                          |

Results are sorted **newest first** (`createdAt` descending). All filters combine with AND.

### Response 200

```json
{
  "items": [
    {
      "id": 10,
      "createdAt": "2026-11-12T05:12:18Z",
      "userName": "S. Silva",
      "userRole": "Compliance Officer",
      "ipAddress": "192.168.1.24",
      "module": "Permits",
      "recordType": "Permit",
      "recordId": "PER-010",
      "action": "UPDATE",
      "summary": "Quota changed 100 → 120 m³",
      "changes": [{ "field": "Quota (m³)", "oldValue": "100", "newValue": "120" }],
      "reason": "Permit extended after approval from the licensing authority."
    }
  ],
  "page": 1,
  "pageSize": 10,
  "totalItems": 42
}
```

- `createdAt` is ISO 8601 in UTC.
- `ipAddress`, `recordType`, `recordId` and `reason` can be `null`.
- `changes` is always an array, empty when there are no field changes.

### Errors

Body: `{ "message": "..." }`

| Status | When                              |
| ------ | --------------------------------- |
| 400    | Invalid parameter (e.g. bad date) |
| 401    | Not logged in                     |
| 403    | Logged in but not allowed         |

## Export audit entries (CSV)

`GET /audit-logs/export`

Same filter parameters as the list (`dateFrom`, `dateTo`, `user`, `module`, `action`, `recordId`).
**No** `page` or `pageSize`: it returns every matching entry, newest first.

Response 200: `Content-Type: text/csv; charset=utf-8`, with `Content-Disposition: attachment`.
Start the file with a UTF-8 BOM so Excel reads it correctly.

Columns: Timestamp (UTC), User, Role, IP address, Module, Action, Record type, Record ID,
Summary, Reason, Changes.

- Cells starting with `=`, `+`, `-` or `@` must be prefixed with `'` (CSV injection).
- Suggested: cap the export size (for example 50,000 rows) and write an audit entry for the export itself.
- Errors: same as the list endpoint.

## Open questions

- Who may read the audit log? (Administrator only, or also Management and Auditor.)
- Is `/api/v1` the final prefix?
- Cookie name and CORS settings for sending the login cookie (depends on FR-01).
- The final list of `module` values for the filter dropdown.