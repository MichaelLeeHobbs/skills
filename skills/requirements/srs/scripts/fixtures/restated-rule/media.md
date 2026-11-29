# Media library

## Uploads (UPL)

| ID | Requirement | Pri | Verify | Status |
|---|---|---|---|---|
| MED-UPL-01 | The media library shall ask the uploader to confirm before sending a file larger than 50 MB. | P1 | Test | Proposed |
| MED-UPL-02 | The system shall show the file name and owner in the upload confirmation. | P2 | Test | Proposed |
| MED-UPL-03 | The system shall export the audit log as PDF. | P3 | Inspection | Proposed |

MED-UPL-01: source: restates UPL-CNF-01 with a threshold that drifted when the rule changed.
MED-UPL-02: distinct from UPL-CNF-02 and UPL-CNF-03: the media library confirms an owner, not a size.
MED-UPL-03: source: four content words, three shared with UPL-CNF-04, but under five, so only exact duplicates are checked.
