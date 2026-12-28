# Paint & Praise

Interactive event presentation, live scoreboard and phone buzzers for Whitehouse Church of God in Christ.

| Page | Who uses it |
|---|---|
| `./` | Phone buzzer (the QR code opens this) |
| `host.html` | Host page, protected by a passcode. Shows the parts of the night, one big button for the next step, the TV picture and team scores. Slides, words, schedule and the full controls are under Setup |
| `tv.html` | TV display. Click once for full screen |
| `print.html` | QR sign, table cards, score sheet, host guide, checklist |
| `check.html` | Tests 15 pretend phones against the live database |

Live address: https://jaystew2014-bot.github.io/prayer-list/paint-praise/

## Connecting the online database (one time, free Spark plan, no card)

1. Go to https://console.firebase.google.com and create a project, for example `wcogic-paint-praise`. Google Analytics is not needed.
2. **Authentication** > Get started > Sign-in method > **Anonymous** > Enable.
3. **Realtime Database** > Create database > United States > start in **locked mode**.
4. In the database, open the **Rules** tab, replace everything with `source/database.rules.json`, and Publish.
5. **Project settings** > Your apps > Web (`</>`) > register the app. Copy the `firebaseConfig` values into `config.js`, replacing `null`. Make sure `databaseURL` is included.
6. Open `host.html` right away and create the host passcode. The first person to do this owns the dashboard.
7. Open `check.html` and run the system check.

The values in `config.js` are identifiers, not secrets. The rules and the host passcode protect the data. Never put the passcode in this repository.

## How it works

- **Buzz order.** Each buzz is one write to `events/{event}/buzz/{round}/{team}`. The rules accept it only if buzzers are open, the round is current, the phone holds that team and the team has not buzzed. The time must equal the database server's clock, so phone clocks never matter. Buzzes within 150 ms (adjustable) are flagged for the host to decide. The system cannot know exact finger-press timing across different phones and networks.
- **Scores.** Points are a history list, never a single number. Undo, corrections and resets mark entries, so nothing is lost.
- **Timers.** Only the start time is shared. Every screen counts down using the server's clock.
- **Reconnecting.** Phones remember their team, reconnect by themselves, and retry every few seconds on weak Wi-Fi. A phone shows SENDING until the server confirms its buzz.
- **One phone, one team.** The rules make a phone give up its old team before taking another, and only the host can hand a team to a new phone.
- **Passcode.** Each device gets 5 guesses, then a 10-minute wait, enforced by the database rules.
- **Turns.** Game 1 counts a turn when a table's timer starts, not when it scores.
- **No internet.** Pages, art and uploaded slides are cached. "The internet went out" runs the event in one browser. "Go back online" checks the connection first, then sends only what changed, so newer online scores are never overwritten.
- **Pictures.** Uploaded slides are resized to 1920x1080 and stored in the database, because Firebase file storage needs a paid plan.

Free plan limits that matter: 100 devices connected at once, and 100 new phones per hour from one internet address.

## Reusing it for another event

Host dashboard > Setup > Other events > Start a new event. It copies teams, slides, words and schedule with scores at zero. The QR code never changes; it always opens the current event. Change the name, tagline and date under Event details.

## Changing the code

Everything is in `source/`. `npm install`, edit `src/`, then `node build.mjs` writes to `site/`. Copy `site/` over this folder, keeping `config.js`. If you add files, list them in `sw.js`. `source/test/` holds the automated tests. They use a stand-in database server that speaks Firebase's protocol and enforces the real rules file.
