# E2E tests — Nvér mobile (iOS)

End-to-end tests that drive the real app in the iOS simulator against the **real API** (the test server), with [Maestro](https://maestro.mobile.dev). Every flow is recorded on video, so each run leaves QA evidence: a report page with the videos, the screenshots, and every API call the app made.

```bash
yarn e2e:ios                     # every flow
yarn e2e:ios:smoke               # only the flows tagged smoke (login, home, logout)
yarn e2e:ios --flow 05-home      # one flow
yarn e2e:ios:create              # the gift request creation scenarios (11–14) — sends real requests
```

Open `e2e/artifacts/<run>/index.html` afterwards.

## Before the first run

1. **Maestro:** `curl -fsSL https://get.maestro.mobile.dev | bash`, then Java 17+ (`brew install openjdk@17`).
2. **A simulator** named `iPhone 17 Pro Fresh` with Expo Go installed, or set `E2E_IOS_DEVICE="<name>"`. The runner boots it, and on each run turns off AutoFill Passwords in its Settings (see Troubleshooting).
3. **The E2E customer:** a verified account on the test server. Put it in `.env.local`, which is git-ignored:
   ```
   E2E_USER_EMAIL=you+nver-e2e@example.com
   E2E_USER_PASSWORD=…
   ```
   Registering needs the e-mailed code, so create the account once by hand in the app. Use names without `EXPO_PUBLIC_`: the app never needs these, and an `EXPO_PUBLIC_` value would be built into the app if any code read it. The runner also accepts the older `EXPO_PUBLIC_REAL_USER_1_EMAIL` / `_PASSWORD`.

The runner starts its own Metro on port **8090**. It never touches 8081 or your own dev server. Change the port with `E2E_PORT`, and the server with `E2E_API_URL` (default `https://nver-api.theshiftr.com`).

## What a run does

1. Checks that the API answers, logs the E2E customer in through the API, and reads what the flows need to expect: the name, how many gift requests are running, and how many home reviews exist.
2. Starts Metro with `EXPO_PUBLIC_API_URL` set to the real API and the mock off, whatever `.env.local` says, and saves its output with timestamps.
3. Records the simulator's system log for Expo Go.
4. Runs the flows in the order of `suite.yaml`. A failed flow does not stop the others. Flows that create gift requests are left out unless asked for (`yarn e2e:ios:create`).
5. Blanks the test password out of every log, then builds the report.
6. Puts the customer's name back if `08-profile-name` stopped half-way, and stops Metro.

## What is covered

| Flow | Card | What it checks |
|---|---|---|
| `01-intro` | T-01-07 | First start: three intro screens with their texts, "Get started" → login. The next start opens login, not the intro. (Resets Expo Go.) |
| `02-auth-login` | T-00-10 | Empty form, invalid e-mail, wrong password (`401 INVALID_CREDENTIALS`), real login, login kept after a restart. |
| `03-auth-register` | T-00-09 | Empty form, short password, an e-mail that is already registered (`409 EMAIL_ALREADY_REGISTERED`). Creates no account. |
| `04-auth-forgot-password` | T-00-11 | Empty e-mail, an e-mail with no account (`404 ACCOUNT_NOT_FOUND`). Sends no code. |
| `05-home` | T-01-10 | Greeting with the real first name, "New gift request", the running gift requests or their empty box, and part 4 with the real reviews (or no part 4 when there are none). |
| `06-tabs` | T-01-11 | The bottom bar: Home, My Gift Requests, Profile. |
| `07-new-request-form` | T-02-09, T-02-10 | Closing an empty form asks nothing. Steps 1–4 with each check (occasion, "Other", date, relation, age 0–120, likes, link validation, counters). Back keeps the answers. Leaving asks "Discard this gift request?", with Keep editing and Discard. |
| `08-profile-name` | T-01-12 | The real name and e-mail; an empty name is refused; a new name is saved on the server (`PATCH /users/me`), is still there after a restart, and is put back. |
| `09-change-password` | T-01-12 | Empty form, short new password, wrong current password (`400 CURRENT_PASSWORD_WRONG`). Never changes the password. |
| `10-logout` | T-01-12 | Log out → login screen, still there after a restart (not the intro). |
| `11-create-required-only` ✉ | T-02-12 | Required answers only: the Summary leaves the empty ones out; sent once; the request details open; the server stored exactly those answers (optional ones null, tier classic, no order ID); the home screen lists it as Registered. |
| `12-create-all-answers` ✉ | T-02-10, T-02-12 | Every answer: "Other" texts, gender, hobbies, avoid, inspiration text, 3 photos from the library, 3 links (one typed without `https://`), Prestige. The Summary shows all; the server stored all, the 3 photos in one call and the links with `https://` (F-02 BR-24). |
| `13-create-edit-and-double-tap` ✉ | T-02-12 | "Edit" on the occasion and the tier opens their steps with the answers kept; the Summary shows the change; a double tap on "Send gift request" makes exactly one request with the changed answers. |
| `14-leave-at-summary-sends-nothing` | T-02-12 | A complete form left with "×" → "Discard" at the Summary creates nothing on the server; the next form starts empty. |

| `15-request-details` | T-02-14 | Opens the newest request with photos and links by deep link: header "occasion · who", "Your request" with every answer, the 3 photos fetched with the access token, the links, "Gifting tier", nothing to edit, no order ID; the back arrow opens "My Gift Requests". Reads only. |

✉ creates a gift request on the test server, labelled "E2E … please ignore". The API has no way to delete one. These flows run only with `yarn e2e:ios:create` or `--flow`; each checks the server through `scripts/api-check.js`.

**Not covered yet, and why:**
- Registration all the way, the code screen, and resetting a password all need a fresh e-mailed code.
- A send that fails (no connection, a refusal) and its retry with the same `formId`: the simulator cannot drop the network for one app. The unit tests cover it (`src/__tests__/screens/new-request-send.test.tsx`).
- The request details and "My Gift Requests" with its rows aren't built yet (T-02-13, T-02-14).
- The standard error states need a failing server. They are previewed at `/dev/standard-states` instead.

## The evidence of a run

`e2e/artifacts/<run>/` is git-ignored. Zip the folder to attach it to a ClickUp task.

| File | What it is |
|---|---|
| `index.html` | The report: each flow passed or failed with its video and screenshots, then the failed API calls and any crash. |
| `summary.md` | The same in a few lines, for a ClickUp comment. |
| `maestro/<flow>/` | `startRecording/<flow>.mp4` (the video), `takeScreenshot/*.png`, `screenshots/` (the screen at a failure), `commands.json` (each step and its result). |
| `metro.log` | The app's own log, with timestamps (see below). |
| `device.log` | The simulator's system log for Expo Go: native crashes, network errors. |
| `report.xml` | JUnit, for CI. |

## Logs for fixing bugs

Development builds write searchable lines to Metro: in your terminal during `npm run dev`, and in `metro.log` during an E2E run.

```
12:27:49  LOG  [screen] /login
12:27:49  LOG  [api] POST /api/v1/auth/login → 401 INVALID_CREDENTIALS 936ms requestId=a447d320-…
12:27:49  LOG  [api]   {"statusCode":401,"code":"INVALID_CREDENTIALS","message":"The e-mail or password is wrong",…}
12:28:10  LOG  [crash] fatal TypeError: Cannot read property 'items' of undefined
```

- `[api]` is one line per call: method, path, status, error code, time, and the server's `requestId`. A failed call also gets its error body, with passwords, codes and tokens blanked out (`src/lib/devtools/privacy.ts`). Request and response bodies are never logged otherwise.
- `[screen]` is each screen that opens, with its params.
- `[crash]` is an uncaught JavaScript error with the top of its stack.

**Reporting a bug:** give the flow name, the video, and the `[api]` line. The `requestId` is what the Backend owner needs to find the call in the server log. The code is in `src/lib/devtools/console-log.ts`. Reactotron still gets the full calls as before.

## Writing a flow

- Start with `- startRecording: <flow name>`, then `- runFlow: shared/ensure-logged-in.yaml` or `shared/ensure-logged-out.yaml`. End with `- stopRecording`. Every flow cold-starts the app (`shared/open-app.yaml`), so flows don't depend on each other.
- Select by the `id` the app gives: inputs are `"<Label> input"`, chips `"chip <Label>"`, plus `"form close"`, `"date field"`, `"link input"`. Otherwise use the exact text from the card. Texts are regular expressions: avoid `(`, `)`, `?` in them, or select by id.
- Tap the screen's own button to send a form, the way a person does. The keyboard's Enter does not send these forms.
- Leave the test account as it was: change something only if the flow puts it back, and never send codes or create gift requests from a shared run.
- Add the flow to `suite.yaml` and to the table above. A flow that creates data on the server gets the tag `creates-data`, so the default run leaves it out.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "Port 8090 is in use" | Another Metro. Stop it, or `E2E_PORT=8091 yarn e2e:ios`. |
| A flow hangs after login | iOS showed "Save Password?", which Maestro cannot see. The setup flow (`setup/simulator-autofill-off.yaml`) turns AutoFill off; check it in the simulator's Settings → General → AutoFill & Passwords. |
| "The E2E customer cannot log in" | Wrong values in `.env.local`, or the account was deleted on the server. |
| 403 from the API in scripts | The server's firewall blocks some clients' default User-Agent; `scripts/account.py` sends `nver-e2e/1.0`. |
| Expo Go shows its developer-menu sheet | Expected after a reset (`01-intro`); `shared/dismiss-expo-go.yaml` closes it. |
| No `[api]` lines in `metro.log` | The app didn't reach Metro's bundle, or it ran on the mock. Check the first lines of `metro.log`. |
| The password in the process list | Maestro only takes values as `-e` arguments, so the test password is visible to `ps` on this machine during a run. Use a test-only account. It is blanked out of the saved evidence. |
