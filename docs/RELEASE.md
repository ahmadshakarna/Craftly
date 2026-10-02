# Craftly release checklist

The repository implements the internal features described in EXECUTION-STATUS-AR.md and prepares optional external integrations. Some requested report items remain unimplemented; it has not been published to stores or production hosting.

- Supply the operator's public support email and contact address, obtain legal review of the Arabic/English policies, and complete store privacy disclosures. Do not invent those details.
- Verify ownership and continuity of store identities. Existing Android package, EAS project and API origin were retained; iOS bundle identity needs verification. Automatic approval review rejected an attempted replacement with an unverified store identity.
- Configure Clerk production phone, Google and Apple providers, callback URLs and native Apple capability. Set server-only APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY, APPLE_NATIVE_CLIENT_ID and APPLE_WEB_CLIENT_ID as applicable. Test native and web Apple login and deletion/revocation on actual configured accounts.
- Rotate previously tracked secrets; use separate production credentials/database. Deploy both Expo server API functions and client assets, configure the actual native API origin, and verify production authorization.
- Rehearse a current backup restore before production migration. Apply versioned migrations through the checksum runner. Set automated backups and retention.
- Produce signed Android/iOS builds and test Arabic RTL, accessibility, small screens, reduced motion, poor networks, login/logout/account changes, full customer/provider/admin workflows, quote approval/decline, delivery and account deletion on devices.
- Enroll real approved automotive providers and define pickup identity checks, vehicle condition records, custody/insurance, repair quotations, warranties and support response procedures.
- Obtain a merchant account, official sandbox/API/webhook/refund specifications and approved collection/commission/settlement policies. Implement and reconcile the real gateway adapter before enabling payment; current payment foundations cannot collect funds.
- Configure restricted Android map credentials; test Apple Maps and OSM/Leaflet accuracy/attribution in target cities. Adopt appropriate production tile capacity. Precise booking locations are private; continuous tracking is not implemented.
- Confirm Gemini eligibility and privacy/billing requirements for the target audience before external activation. Local guide help remains available. Evaluate Arabic quality, prompt abuse, cost and outage fallback.
- Configure APNs/FCM, optional Expo access token and the authenticated scheduler; test generic push delivery, receipts, token replacement and background response on actual devices. The implemented worker is disabled, and device delivery has not been established.
- Provision encrypted daily backups/PITR, protected external retention and scheduled restore rehearsal. Scripts alone do not constitute a running backup service.
- Implement private evidence/document uploads with type/size validation, access checks, retention and deletion, and an approved two-party vehicle handover process. These are not implemented by the existing vehicle status log alone.
- Verify optional Sentry delivery/source maps, business funnel measurements and operational alerts. Run representative load tests, accessibility and provider usability trials; introduce cursor pagination for high-volume histories when required.
- Resolve or formally reassess the final audit's 15 moderate and 6 high dependency findings before commercial launch. See IMPLEMENTATION.md for the unpatched node-forge/Expo tooling advisory; incompatible forced downgrades were not used.

Publication should follow completion of these operational and account-dependent steps, not a claim that a successful JavaScript export proves store readiness.
