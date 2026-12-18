# Registries

| Folder | Contents | Schema |
|---|---|---|
| `evidence/index.json` | EvidenceRecord[] | `schemas/evidence-record.schema.json` |
| `claims/index.json` | ClaimRecord[] | `schemas/claim-record.schema.json` |
| `protocols/index.json` | ProtocolRecord[] | `schemas/protocol-record.schema.json` |
| `../audio/registry/index.json` | AudioAsset[] | `schemas/audio-asset.schema.json` |
| `taxonomy/taxonomy.json` | Navigation labels only | `src/domain/schemas.ts` (Taxonomy) |
| `engineering/signals.json` | Engine test signals, not protocols | `src/domain/schemas.ts` (EngineeringSignal) |

**Nothing clinical is published without review.** Evidence records start as `draft`. Each one is extracted from the primary source (population, comparator, parameters, outcomes, limitations), then approved by a named reviewer before any page or protocol can cite it.

`npm run validate:data` checks every file against its JSON Schema and checks cross-references. It also blocks any public-facing protocol whose claims or evidence are not approved.
