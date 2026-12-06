# Order gate investigation — NOT READY FOR DELIVERY

The screenshot establishes only that Firestore returned permission-denied; it
cannot identify the failed rule or write. The exception is caught in Cart,
but can come from the ID probe or either write in the atomic batch.

## Findings from source inspection (not a reproduction)

- The original `freshHistoryTime` required a client timestamp no later than
  `request.time`. Any clock ahead of the server can fail this test. It also
  rejected timestamps more than five minutes old.
- The original `orderRateLimitOk` required a 20-second interval, rejecting
  the requested 12-second second order.
- The original users update validated the entire resulting profile and read
  `resource.data.createdAt` directly. Extra legacy fields or a missing
  `createdAt` could reject the `lastOrderAt` update. An absent email alone
  was already tolerated on update.
- The verification screen already calls `reload()` and `getIdToken(true)`.
- The SDK returns one error for an atomic batch, not a reliable indication of
  which write was rejected. Do not infer a rate limit from permission-denied.

## Candidate changes

Allow ten minutes of timestamp skew, use a ten-second rate limit, permit a
lastOrderAt-only server timestamp update for legacy profiles without permitting
changes to their other fields, retry a permission-denied once after a token
refresh, and show a technical error step. A rendering boundary is added.
These changes require Firestore emulator security tests and browser tests
before deployment; they are not evidence that the reported issue is resolved.

## Evidence and remaining acceptance work

- `npm test`: 8 files, 109 tests passed; these are existing unit tests, not
  checkout or Firestore security tests.
- `npm run build`: succeeded.
- Emulator start: NOT RUN successfully. `npx --yes firebase-tools@13.35.1
  emulators:exec --only auth,firestore --project demo-dhk --debug 'true'`
  failed with `spawn java ENOENT`. The Firebase emulator download host
  `storage.googleapis.com` is also unreachable in this environment.
- Browser: NOT RUN. `npx playwright install chromium` failed with
  `ECONNRESET` to `cdn.playwright.dev`.
- Exact failing rule and batch write: NOT DETERMINED; collect rules debug
  output from a real reproduction. Do not deploy these candidate rules yet.
- Full requested golden-path e2e, rules unit tests, verify command, system
  check page, detailed security review, and delivery smoke test: NOT DONE.

On a machine with Java and network access, install the browser and Firebase
emulators, reproduce both payment modes with a verified fresh email account
and a Google-provider account, and inspect `firestore-debug.log`. Add the
requested regression and security tests before merging or deploying.
