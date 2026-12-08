# CareLink Data Model (Single DynamoDB Table)

Table: `carelink-<stage>-data` (Provisioned: 5 RCU / 5 WCU; GSI1, GSI2, GSI3: 5 RCU / 5 WCU each = 20 RCU / 20 WCU total, within AWS always-free tier).

## Access Patterns (No `Scan` on any user path)

| ID | Access Pattern | Operation | Key / Index |
|---|---|---|---|
| AP-01 | Get/Update user profile | `GetItem` / `UpdateItem` | `PK = USER#<sub>`, `SK = PROFILE` |
| AP-02 | Get user's clinic memberships | `Query` | `GSI1`: `GSI1PK = USER#<sub>`, `begins_with(GSI1SK, MEMBER#)` |
| AP-03 | List clinics by city | `Query` | `GSI1`: `GSI1PK = CITY#<cityLower>`, `begins_with(GSI1SK, CLINIC#)` |
| AP-04 | Search doctors by specialization | `Query` | `GSI2`: `GSI2PK = SPEC#<specLower>` |
| AP-05 | Get doctor profile & schedule | `GetItem` | `PK = DOCTOR#<id>`, `SK = PROFILE` / `SCHED#<clinicId>` |
| AP-06 | Get booked slots for doctor on date | `Query` | `PK = DOCTOR#<id>#<yyyy-mm-dd>`, `begins_with(SK, SLOT#)` |
| AP-07 | Book slot atomically | `TransactWriteItems` | `Put` `DOCTOR#<id>#<date>/SLOT#<startUtc>` (`attribute_not_exists(PK)`) + `Put` `APPT#<id>/META` |
| AP-08 | List patient's appointments | `Query` | `GSI1`: `GSI1PK = PATIENT#<sub>`, `begins_with(GSI1SK, APPT#)` |
| AP-09 | List doctor's appointments | `Query` | `GSI3`: `GSI3PK = DOCTOR#<id>` |
| AP-10 | List clinic's appointments | `Query` | `GSI2`: `GSI2PK = CLINIC#<clinicId>`, `begins_with(GSI2SK, APPT#)` |
