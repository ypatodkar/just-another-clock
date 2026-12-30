# Just Another Clock

An ad-free, dependency-free iPad-friendly flip clock and stopwatch PWA.

## Features
- Large landscape/portrait flip-style time display
- 12/24-hour format toggle
- Flip-style stopwatch in minutes and seconds (MM:SS), with start/pause/reset; minutes expand beyond 99
- Swipe left/right on touchscreens or two-finger swipe horizontally on a trackpad (or use arrow keys) to toggle clock and stopwatch, with animated 3D view transitions
- Five persistent color themes: Midnight, Paper, Forest, Ocean, Amber
- Stopwatch continues while showing clock, when backgrounded, or while device is locked; elapsed time is calculated from saved wall-clock timestamps when reopened
- Running stopwatch mini-indicator on clock screen, tap to return
- Offline service worker and installable home-screen icon
- Screen Wake Lock API when supported, while the app is visible
- No accounts, trackers, advertising, external libraries, or backend

## Deploy free on Vercel
1. Go to [Vercel](https://vercel.com/new) and log in with GitHub.
2. Import `ypatodkar/just-another-clock`.
3. Select **Other** as Framework Preset. Leave Build Command blank and Output Directory as `.` (repository root).
4. Deploy; Vercel assigns an HTTPS `*.vercel.app` URL.
5. On iPad, open that URL in Safari, tap **Share → Add to Home Screen**, then open the installed icon.

The Vercel Hobby plan is free for eligible non-commercial personal use, with usage limits. Check Vercel's current terms if the project becomes commercial.

## Local development
Run `python3 -m http.server 8080` and open http://localhost:8080. PWA service workers and Wake Lock require secure context (HTTPS or localhost).

## Important iPadOS limitations
A PWA cannot keep executing continuously in the background or guarantee staying awake when the app is not visible. The stopwatch saves a start timestamp so the correct time is calculated on return; it does not display an always-updating timer outside the app. Wake Lock availability varies by Safari/iPadOS, and locks are released when the page becomes hidden.

The native HTML/CSS Button, Tabs, and Select components are adapted from the New York v4 components in [ypatodkar/ui](https://github.com/ypatodkar/ui) (shadcn/ui, MIT). See THIRD_PARTY_NOTICES.md. The clock design uses original CSS, not proprietary Zen Flip Clock assets.
