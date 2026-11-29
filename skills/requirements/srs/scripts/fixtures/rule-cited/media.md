# Media library

## Uploads (UPL)

| ID | Requirement | Pri | Verify | Status |
|---|---|---|---|---|
| MED-UPL-01 | The media library shall ask the uploader to confirm before sending a file larger than 50 MB. | P1 | Test | Rejected |
| MED-UPL-02 | The system shall show the file name and owner in the upload confirmation. | P2 | Test | Proposed |
| MED-UPL-03 | The system shall export the audit log as PDF. | P3 | Inspection | Proposed |
| MED-UPL-04 | The media library shall apply UPL-CNF-01 to every file in a bulk import before the import starts. | P1 | Test | Proposed |
| MED-UPL-05 | The media library shall accept files whose checksum follows `RFC-SHA-256`. | P3 | Test | Proposed |

MED-UPL-01: source: restated UPL-CNF-01; rejected as a duplicate, and MED-UPL-04 cites the rule instead.
MED-UPL-02: distinct from UPL-CNF-02 and UPL-CNF-03: the media library confirms an owner, not a size.
MED-UPL-05: source: the backticks mark an outside name shaped like an ID, so it is not a citation.
