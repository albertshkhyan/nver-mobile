# UI review — open issues (2026-11-25)

Found in the UI review of the built mobile screens against the approved Figma frames
(personal copy `EORCaRTTMSXCJjuj0d3MPc`, node 10:30 "Approved"). Each needs a decision or a
device test before code changes. None is a gap between the code and an approved frame.

## 1. Dark mode is not designed
- `app.json` has `"userInterfaceStyle": "automatic"`; the dark palette in `src/constants/theme.ts`
  is a guess (Figma has light only).
- A phone in dark mode shows colours nobody approved.
- Needs: Design / PM — draw dark mode, or lock the app to light.

## 2. Large system text is untested
- No cap on font scaling; fields and buttons are 48 high, chips 36, all fixed.
- At the largest accessibility sizes labels may clip.
- Needs: a run on iOS and Android with the largest text size; then a decision (cap, or let heights grow).

## 3. Tap areas below 48 (what is left after the hitSlop change)
- Chips: 44 high (drawn 36, 4 of the 8 gap on each side). 48 would need a larger gap than the
  frames have. Needs: Design, if 48 on Android is required.
- Everything else small (text taps, Save, Skip, Done, See all) is now 48 high by hitSlop;
  back and close are 56.

## 4. No focus style on fields
- Figma has no "typing in this field" state, so the app shows none.
- Needs: Design — a focused field state, or confirm none.

## 5. Six authentication states approved in Figma but not on the cards
- Code – Too many codes (T-00-09); Login – Too many wrong passwords, Login – Too many codes
  (T-00-10); Forgot password – Too many codes, … on Send again, … Code stopped working at save (T-00-11).
- T-00-09 and T-00-11 list them under Out of scope ("added to this card when their frames exist");
  T-00-10 does not name them, and the T-00-07 Backend Result says login has no lockout.
- Today each shows the standard "Request failed" state.
- Needs: PM — move them onto the cards (and say which error codes the login states use).

## 6. Not verified
- Android: no screen of the app has been compared on Android yet.
- My Gift Requests (T-02-13) and request details (T-02-14) are placeholders; the My Gift Requests
  tab shows a serif title until T-02-13 is built.
