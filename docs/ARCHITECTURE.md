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

## Service Boundary Review Notes (draft rev 3)

- [ ] 01. Check retry semantics for notifications (rev 3).
- [ ] 02. Confirm schema versioning for incidents (rev 3).
- [ ] 03. Confirm error contract for notifications (rev 3).
- [ ] 04. Document failure modes for incidents (rev 3).
- [ ] 05. Validate timeout budget for notifications (rev 3).
- [ ] 06. Validate idempotency for incidents (rev 3).
- [ ] 07. Review data ownership for notifications (rev 3).
- [ ] 08. Review service boundary for incidents (rev 3).
- [ ] 09. Check retry semantics for notifications (rev 3).
- [ ] 10. Confirm schema versioning for incidents (rev 3).
- [ ] 11. Confirm error contract for notifications (rev 3).
- [ ] 12. Document failure modes for incidents (rev 3).
- [ ] 13. Validate timeout budget for notifications (rev 3).
- [ ] 14. Validate idempotency for incidents (rev 3).
- [ ] 15. Review data ownership for notifications (rev 3).
- [ ] 16. Review service boundary for incidents (rev 3).
- [ ] 17. Check retry semantics for notifications (rev 3).
- [ ] 18. Confirm schema versioning for incidents (rev 3).
- [ ] 19. Confirm error contract for notifications (rev 3).
- [ ] 20. Document failure modes for incidents (rev 3).
- [ ] 21. Validate timeout budget for notifications (rev 3).
- [ ] 22. Validate idempotency for incidents (rev 3).
- [ ] 23. Review data ownership for notifications (rev 3).
- [ ] 24. Review service boundary for incidents (rev 3).
- [ ] 25. Check retry semantics for notifications (rev 3).
- [ ] 26. Confirm schema versioning for incidents (rev 3).
- [ ] 27. Confirm error contract for notifications (rev 3).
- [ ] 28. Document failure modes for incidents (rev 3).
- [ ] 29. Validate timeout budget for notifications (rev 3).
- [ ] 30. Validate idempotency for incidents (rev 3).
- [ ] 31. Review data ownership for notifications (rev 3).
- [ ] 32. Review service boundary for incidents (rev 3).
- [ ] 33. Check retry semantics for notifications (rev 3).
- [ ] 34. Confirm schema versioning for incidents (rev 3).
- [ ] 35. Confirm error contract for notifications (rev 3).
- [ ] 36. Document failure modes for incidents (rev 3).
- [ ] 37. Validate timeout budget for notifications (rev 3).
- [ ] 38. Validate idempotency for incidents (rev 3).
- [ ] 39. Review data ownership for notifications (rev 3).
- [ ] 40. Review service boundary for incidents (rev 3).
- [ ] 41. Check retry semantics for notifications (rev 3).
