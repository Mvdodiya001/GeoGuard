# GeoGuard architecture

The original React 18/Vite/Tailwind/Zustand/Express/Mongoose/Redis stack is retained. Desktop and phone layouts share the same map, report, route, profile, auth, moderation and community features. The PWA has no native telephony or background location implementation.

```mermaid
flowchart TD
  UI[Responsive React interface] --> Runtime[Foreground safety runtime]
  UI --> Queue[Durable report queue]
  Runtime --> Location[Browser location provider]
  Runtime --> Domain[Distance, freshness, uncertainty and geofence rules]
  Runtime --> DB[Owner-scoped IndexedDB]
  Queue --> DB
  Runtime --> HTTP[Authenticated HTTP API]
  Queue --> HTTP
  Socket[Socket.IO reconnect and change hints] --> Runtime
  HTTP --> Mongo[MongoDB incidents, snapshots, receipts and journeys]
  HTTP --> Redis[Redis cache and expiring share capabilities]
  Mongo --> Workers[Independent SOS, check-in and push workers]
  Workers --> Providers[SMS, authenticated voice service and Web Push adapters]
  Shell[Versioned service worker] --> Assets[Static app shell only]
```

Zustand holds current UI/auth state, not the durable report queue. `src/domain/safety.js` contains browser-independent calculations. Location, storage, HTTP and delivery are adapters. Every durable browser record has an owner index; regions are rounded to 0.01° and keyed with radius. Compact synchronization excludes reporter identity, media and other private account data. A selected incident is hydrated from the existing detail endpoint while online, preserving voting, comments and media.

MongoDB keeps the existing 2dsphere incident index and 72-hour TTL. A materialized, immutable regional snapshot catches changes made by all existing paths, including TTL deletion, AI hints and administrative actions. A per-region sequence and opaque snapshot ID define revisions. Snapshot pages are collected within a bounded memory budget, then records and cursor commit atomically. Concurrent tabs must rebase against the committed cursor. This favors correctness with the legacy schema over introducing a distributed change log.

Socket.IO provides immediate region-filtered change hints; HTTP reconciliation is authoritative. New clients opt into `join_area` with bounded radius and `syncHints: true`. They receive only an incident ID for relevant changes, then fetch the authoritative delta. Legacy clients retain existing public events. Reconnect restores region and incident-comment subscriptions and triggers HTTP recovery. Region fanout currently iterates local connected sockets; distributed geographic indexing/fanout remains future work. Private SOS events are never globally broadcast.

The backend runs independent, atomically claiming workers for emergencies, journey check-ins and push. Optional push latency cannot block the critical timer scheduler. A claimed emergency left in `dispatching` after a crash is ambiguous and requires operator review; it is not automatically resent. Neither server acknowledgment nor provider acceptance establishes recipient delivery.

See [offline storage](OFFLINE_ARCHITECTURE.md), [API/schema changes](API_CHANGES.md), [security](SECURITY_AND_PRIVACY.md) and [native roadmap](NATIVE_APP_ROADMAP.md). `IMPLEMENTATION_LOG.md` is the chronological source of truth.


Follow-up boundaries: the foreground and service worker share report queue/transport/IndexedDB modules. The module service worker imports the emitted background worker with explicit entry exports; build tests check real offline startup. Limited one-hour report grants replace full JWT access in the worker. Resumable uploads use MongoDB chunk/lease/quota records and deterministic provider resource IDs; incident metadata and media acknowledgment are separate stages. Shared atomic alert claims coordinate push and foreground notices on this device. Manual photo covers and keyword/duplicate suggestions are local, optional and do not verify incidents. See API_CHANGES and OFFLINE_ARCHITECTURE for contracts.

## Service Boundary Review Notes (draft rev 1)

- [ ] 01. Confirm error contract for media (rev 1).
- [ ] 02. Document failure modes for admin (rev 1).
- [ ] 03. Validate timeout budget for media (rev 1).
- [ ] 04. Validate idempotency for admin (rev 1).
- [ ] 05. Review data ownership for media (rev 1).
- [ ] 06. Review service boundary for admin (rev 1).
- [ ] 07. Check retry semantics for media (rev 1).
- [ ] 08. Confirm schema versioning for admin (rev 1).
- [ ] 09. Confirm error contract for media (rev 1).
- [ ] 10. Document failure modes for admin (rev 1).
- [ ] 11. Validate timeout budget for media (rev 1).
- [ ] 12. Validate idempotency for admin (rev 1).
- [ ] 13. Review data ownership for media (rev 1).
- [ ] 14. Review service boundary for admin (rev 1).
- [ ] 15. Check retry semantics for media (rev 1).
- [ ] 16. Confirm schema versioning for admin (rev 1).
- [ ] 17. Confirm error contract for media (rev 1).
- [ ] 18. Document failure modes for admin (rev 1).
- [ ] 19. Validate timeout budget for media (rev 1).
- [ ] 20. Validate idempotency for admin (rev 1).
- [ ] 21. Review data ownership for media (rev 1).
- [ ] 22. Review service boundary for admin (rev 1).
- [ ] 23. Check retry semantics for media (rev 1).
- [ ] 24. Confirm schema versioning for admin (rev 1).
- [ ] 25. Confirm error contract for media (rev 1).
- [ ] 26. Document failure modes for admin (rev 1).
- [ ] 27. Validate timeout budget for media (rev 1).
- [ ] 28. Validate idempotency for admin (rev 1).
- [ ] 29. Review data ownership for media (rev 1).
- [ ] 30. Review service boundary for admin (rev 1).
- [ ] 31. Check retry semantics for media (rev 1).
- [ ] 32. Confirm schema versioning for admin (rev 1).
- [ ] 33. Confirm error contract for media (rev 1).
- [ ] 34. Document failure modes for admin (rev 1).
- [ ] 35. Validate timeout budget for media (rev 1).
- [ ] 36. Validate idempotency for admin (rev 1).
- [ ] 37. Review data ownership for media (rev 1).
- [ ] 38. Review service boundary for admin (rev 1).
- [ ] 39. Check retry semantics for media (rev 1).
- [ ] 40. Confirm schema versioning for admin (rev 1).
- [ ] 41. Confirm error contract for media (rev 1).
