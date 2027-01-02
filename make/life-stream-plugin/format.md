# The format, version 1

One JSON object in UTF-8, 256 KB at most. Unknown fields are ignored with a warning. Anything else that's wrong keeps the plug-in from being added.

## The start

| Field | | |
|---|---|---|
| `format` | required | `1` |
| `id` | required | Yours for good, such as `com.example.tides`: small letters, digits, dots and dashes. |
| `version` | required | A whole number from 1. Each new version needs a higher one. |
| `name` | required | 30 characters at most. |
| `summary` | required | One sentence, 160 characters at most. |
| `symbol` | required | The name of an SF Symbol, such as `leaf`. It's also used where an icon doesn't fit. |
| `icon`, `images` | | Images inside the file, below, and which of them stands for the plug-in. |
| `color` | required | `teal`, `blue`, `indigo`, `purple`, `pink`, `red`, `orange`, `yellow`, `green`, `brown` or `gray`. The app has each for light and dark. |
| `author` | required | `{ "name": …, "site": …, "privacy": … }`. Only `name` is needed. |
| `credit` | | `{ "text": …, "link": … }` for the source of the data, if it asks for that. |
| `age` | | `4`, `9`, `13`, `16` or `18`. |
| `needs` | | What it asks for, below. |
| `settings`, `signIn`, `sources`, `values`, `lists`, `tiles`, `pages`, `alerts`, `adds`, `sample` | | Below. |

Names of images, settings, sources, values, lists, tiles and pages have letters, digits and `_`, start with a letter, and have 40 characters at most.

## Images

Up to 10 PNG or JPEG files, in the plug-in itself. Nothing is loaded for them, so they work without the internet, and anything may decide which one is shown, also the diary and what's checked off.

```json
"images": { "badge": { "png": "iVBORw0KGgo…", "about": "The team's badge" } },
"icon": "badge"
```

- `png` or `jpeg`: the file in base64, without `data:` in front. Each can have 64 KB and 1,024 pixels on a side at most. SVG doesn't work.
- `about`: what it shows, for people who can't see it. 160 characters at most.
- `icon`: one of them for the round icon in the settings, on the page where someone adds the plug-in, and at the top of its tiles. Make it square, about 180 by 180 pixels, and simple enough to be read at 16 points. What's see-through in it shows the plug-in's color. The `symbol` stays required.
- `{ "image": "badge" }` shows one in a tile or on a page. It's drawn at half as many points as it has pixels at most, so 200 by 200 pixels are 100 by 100 points, and smaller where there's less room.
- `{ "image": "team.badge" }` takes the name out of a value. So each entry of a list can have its own, such as `{ "name": "Hawks", "badge": "hawks" }`. It's left out when there's no image with that name.

Never write base64 yourself, because one wrong letter makes it unreadable. Let a program put the file in, such as:

```sh
node -e 'const fs = require("fs"), [f, name, image, about] = process.argv.slice(1), p = JSON.parse(fs.readFileSync(f)); (p.images ??= {})[name] = { [/\.png$/i.test(image) ? "png" : "jpeg"]: fs.readFileSync(image).toString("base64"), about }; fs.writeFileSync(f, JSON.stringify(p, null, 2))' plugin.json badge badge.png "The team's badge"
```

Images make the file larger by a third more than they have. A plug-in with more than about 1 KB of them doesn't fit in a QR code anymore, and has to be shared as a file. So use one only where a symbol won't do, make it as small as it can be, and only use what the person may use.

## What it needs

```json
"needs": {
  "internet": ["api.example.com"],
  "opens": ["www.example.com"],
  "sends": [{ "field": "date", "why": "To get the tides of that day" }],
  "shows": [{ "field": "visits", "why": "To see when you were at the coast" }]
}
```

- `internet`: up to 5 servers it asks, by their full names. Only `https`.
- `opens`: servers a link on a page may open. The page opens in the app's own Reader, which looks like Safari's, with its words and pictures only and without its scripts. One without a text opens as the website, and the person can change all of this for each plug-in.
- `sends`: everything that goes into a request. There's `date`, `area` (rounded to about 10 kilometers) and `settings.…`. Nothing else can be sent.
- `shows`: what it looks at in the diary. All of it stays on the device, and nothing from it can get into a request, a picture or a link. The person sees the list before they add the plug-in, and adding it allows all of it. They can switch each one off later, so the plug-in has to make sense without it.

Each `why` is shown to the person, with 140 characters at most.

### What it can see

| Field | What it gives |
|---|---|
| `visits` | A list, oldest first: `id`, `day`, `start`, `end`, `place`, `kind`, `minutes`, `from` (`tracking` or `photos`), and often `town`, `country`, `code`. Home has the kind `home` and no name, private places have the kind `private` and no name. |
| `countries` | A list with one entry for each day: `t` (the day) and `codes`, such as `["FR"]`. |
| `distance`, `active`, `places`, `temperature` | A number for each day: meters, seconds, a count, and the highest temperature in degrees Celsius. |
| `steps`, `sleep`, `workouts`, `daylight`, `hrv`, `restingHeart`, `water`, `mindfulness`, `readiness`, `sleepScore`, `stress`, `energy`, `restored`, `warmth`, `feeling` | A number for each day. Times are in seconds, water is in liters, energy is in kilocalories, `warmth` is how many degrees Celsius the body was from its usual, and `feeling` is what the person said about the day, from 1 for awful to 5 for great. `workouts` is only how long. Off until the person switches it on. |
| `media` | `title`, `kind`, `day`, and often `by`, `year`, `rating`, `review`. Off at first. |
| `calendar` | Today's events: `title`, `start`, `end`, `allDay`, and often `place`. Off at first. |
| `agenda` | Events and reminders from the past 30 days to the next 60, in order, and at the end the reminders without a date, which have no `day`: `what` (`event`, `meeting`, `birthday` or `reminder`), `title`, `day`, and often `start`, `end`, `allDay`, `place`, `address`, `people`, `calendar`, `tentative`, `done`, `late`, `important`. Off at first. |
| `forecast` | One entry for each day from today: `day`, `name`, `symbol`, `low`, `high`, `chance` (0 to 1), `rain` (millimeters), `snow` (centimeters), `uv`, `wind` (`speed` in meters a second, `gust`, `from`), `sunrise`, `sunset`, `moonrise`, `moonset`, `moon`, and `hours` with `t`, `v`, `feels`, `name` and the rest. The first one also has `now`. |
| `notes` | The past 30 days: `day`, `title`, `text`. Off at first. |
| `medications`, `conditions`, `labs`, `allergies`, `immunizations`, `procedures`, `vitals`, `clinicalNotes`, `coverage` | From health records: `name`, `codes`, `current`, `source`, and often `day`, `result`, `value`, `unit`, `strength`, `status`, `details`. `labs` and `vitals` have `past`, with `t` and `v` for each result, and `clinicalNotes` have `text`. Off at first. They can't be in the words of an alert. |

**One thing after another.** These are lists, oldest first, and each entry has its `day`. With `"days": 365` they go back that far, up to 3660. It's 30 when left out. On a day that's over, they end with that day.

| Field | What each entry has |
|---|---|
| `workoutDetails` | A workout: `name` (such as `Swimming`), `start`, `end`, `duration` (seconds), `from` (who recorded it), and often `distance` (meters), `speed` (meters a second), `energy` (kilocalories) and `heart` with `average`, `low`, `high`. `heart.line` has `t` and `v` for each minute, for the newest 60. `heart.zones` has the time in each zone, the easiest first: `name` (`Zone 1`), `from` and `to` (beats a minute), `v` (seconds). A swim in a pool often also has `pool` (the length of one, in meters), `swimming` and `resting` (seconds), `strokes` with `stroke` (such as `Freestyle`), `distance`, `duration` and `speed`, and `lengths` for the newest 60, with `t`, `v` (speed in meters a second), `duration`, `distance`, `stroke` and often `heart`. Off at first. |
| `nights` | The night to that day: `start`, `end`, `asleep`, `deep`, `rem`, `core`, `awake`, `latency` (all in seconds), `breaths` (a minute), `from`, `heart` like above with a reading for every five minutes, `stages` with `name`, `start`, `end` and `v` (seconds) for the newest 60, and `bedtime` with `early` and `late`, in minutes after midnight. Off at first. |
| `stepsByHour` | `start`, `hour` (0 to 23), `v`. Off at first. |
| `scoreParts` | What went into a score: `score` (`readiness` or `sleep`), `name`, `v` (out of 100). Off at first. |
| `tags` | What someone tagged in the Oura app: `name`. Off at first. |
| `journeys` | A walk, ride, drive or flight: `name`, `start`, `end`, `duration`, `distance`, `active`, and often `title`, `ascent`, `speed`. |
| `exactVisits` | Like `visits`, and also with the name of home and of private places, `duration`, `address`, `latitude` and `longitude`. Off at first. Use `visits` unless you need these. |
| `trips` | `title`, `last` (the last day), `days`, `countries`, `towns`. |
| `weather` | `name`, `symbol`, `low`, `high`, `sunrise`, `sunset`, and `hours` with `t` and `v` for the newest 60. |
| `logs` | What someone logs by hand, such as coffee or weight, and each drink of water: `name`, `v`, `unit`, `start`. Water is called `Water` and is in `mL`. Off at first. |
| `measures` | The measures someone made in the app, for each day: `name`, `v`, `unit`. Off at first. |
| `meetings` | A past meeting with others, for people who turned that on: `start`, `end`, `duration` (seconds), `people` (a number for each, the same in every meeting), `count`, `video`, and often `ring` with `stressed`, `restored` and `covered` (seconds, by Oura; `exact` is false when they come from how the day's total grew), `heart` (beats a minute), `above` (how many more than usual for the hour), `pause` (seconds since the meeting before) and `feel` (`draining`, `in between` or `energizing`). It has no title. |
| `meetingPeople` | The same meetings by `start`: `title`, and `people` with `n` (their number) and `name`. It's off until someone turns it on for your plug-in, so everything has to work without it. |
| `stressTimes` | A quarter of an hour, by Oura: `t`, `hour` (0 to 23), `state` (`stressed`, `in between` or `restored`) and `v` (1, 0 or -1). |
| `titles` | `title`, and often `line`. Off at first. |
| `journal` | All notes, not only the past 30 days: `start`, `title`, `text`, `words`, `attachments`, and often `place`. A note that was spoken has `recordings`, which is how many. Off at first. |

Anything can be missing from an entry: not every workout has a heart rate, and not everyone has a ring. Photos and routes on a map can't be used.

## Settings

Up to 12. A person fills them in, or leaves them empty.

```json
"settings": [
  { "id": "team", "type": "choice", "label": "Your team", "options": ["Giants", "Mariners"], "note": "Then it also counts wins." },
  { "id": "goal", "type": "number", "label": "Steps a day", "start": 8000 }
]
```

`type` is `text`, `number`, `flag` or `choice`. `start` is the value it has at first.

## Sources

Up to 10, each with a name.

```json
"sources": {
  "tide": {
    "for": "day", "back": 30, "every": "1d",
    "url": "https://api.example.com/v1/tides",
    "query": { "date": "{day}", "lat": "{area.latitude}", "lon": "{area.longitude}" }
  }
}
```

- `for`: `now` for one answer that's replaced each time, `day` for one answer for each day, or `month` for one for each month.
- `back`: how many days (up to 90) or months (up to 24) before today it asks about. Answers for days are kept, so tiles can go on those days.
- `every`: how old an answer may be, from `15m` to `7d`. It's `1d` when left out.
- `query`: what comes after the `?`. A `body` makes it a POST with JSON.
- The name of the server has to be in `url` word for word.

What can be filled in:

- For `now` and `day`: `{day}`, `{day.next}`, `{day.before}`, `{day.weekAgo}`, `{day.monthAgo}`, `{day.quarterAgo}`, `{day.yearAgo}`.
- For `month`: `{month}`, `{month.first}`, `{month.last}`.
- Each of these with `.compact` for `20260712` or `.slashes` for `2026/07/12`.
- `{area.latitude}` and `{area.longitude}`: where most of that day was spent, rounded to a tenth of a degree.
- `{settings.…}`. When a setting is empty, nothing is asked.

An answer has to be JSON with 1 MB at most. Everything a plug-in keeps has 5 MB at most, and it can ask 200 times a day.

### A sign-in

Never put a key, a password or a secret into the file. Everyone could read it. With `signIn`, people enter their own in the plug-in's settings. The app keeps it in the Keychain of that device, and sends it only to the server in `to`, which has to be in `needs.internet`. A plug-in can have one sign-in, in one of these ways:

**A key:**

```json
"signIn": { "type": "key", "to": "api.example.com", "label": "API key", "header": "Authorization", "prefix": "Bearer ", "page": "https://example.com/keys" }
```

Use `query` instead of `header` if the key goes there. `page` is where people get one, here and below.

**A user name and a password**, sent as HTTP Basic:

```json
"signIn": { "type": "password", "to": "cloud.example.com", "user": "Email", "label": "App password", "page": "https://example.com/app-passwords" }
```

`user` and `label` say what the two fields are called. They're “User name” and “Password” when left out. If the service has passwords just for apps, ask for one of those, and make `page` the place where people get it. Some services take a key this way, as the user name or the password. Then say so in `user` and `label`. Both fields have to be filled in.

**OAuth** with PKCE, for a service where the maker of the plug-in has registered an app that needs no secret:

```json
"signIn": { "type": "oauth", "to": "api.example.com", "authorize": "https://example.com/authorize", "token": "https://api.example.com/token", "client": "life-stream-tides", "scopes": ["read"] }
```

**OAuth with an app of their own**, when the service wants a secret. Everyone registers an app there and enters its ID and secret. The page in `authorize` gets the ID, and only the server in `token` gets the secret:

```json
"signIn": { "type": "oauth", "to": "api.example.com", "authorize": "https://example.com/authorize", "token": "https://api.example.com/token", "ownClient": true, "scopes": ["read"], "page": "https://example.com/developers" }
```

- The address to return to is always `lifestream://plugin`. The app shows it to people, so that they can enter it where they register. A service that only takes addresses starting with `https://` doesn't work.
- The secret goes into the body of the request. With `"secretIn": "header"` it goes into the header, for services that want it there.
- The server in `token` has to be in `needs.internet`, too, and the one in `authorize` doesn't.
- With a `refresh_token`, the app renews the sign-in by itself.

No service gets a header of its own besides the sign-in, so one that also wants the client ID in each request doesn't work. Try the real address with a real sign-in of the person before you finish, or say that you couldn't. They enter it in the app themselves. Never ask for a password or a secret in a chat.

## Values

Up to 80, each with a name. Every value comes from a source, from the diary, from one of your `lists`, or from other values.

**From a source:** `{ "from": "tide", "at": "$.high" }`. `at` is a path made of names, `[2]` and `[*]`. It gives nothing when there's nothing there.

- `times`: a second path with the times that belong to a list of numbers.
- `days`: the past so many days (up to 91) of a source for each day, as a list of `t` and `v`. With `each` as `average`, `max`, `min`, `sum` or `count`, a list within a day becomes one number.
- `"all": true`: everything that's kept, as one list.

**From the diary:** `{ "diary": "steps", "days": 30 }`. Numbers for each day are lists of `t` and `v`, and `days` goes up to 400. What each other field gives is in the tables above.

**The swims of a year, and their heart rate:**

```json
"workouts": { "diary": "workoutDetails", "days": 365 },
"swims": { "do": "filter", "of": "workouts", "where": { "name": { "has": "swim" } } },
"latest": { "do": "last", "of": "swims" },
"mean": { "do": "average", "of": "swims", "by": "heart.average" },
"each": { "do": "series", "of": "swims", "by": "heart.average" }
```

Then `{ "chart": "line", "of": "each" }` shows one point for each swim, and `{ "chart": "line", "of": "latest.heart.line" }` the last one by the minute. `{ "chart": "bars", "of": "latest.lengths" }` shows how fast each length of it was.

**From other values:** `{ "do": …, "of": … }`. `of` and `with` take the name of a value or of one of your `lists`, a part of one such as `latest.score`, a setting such as `settings.goal`, or a number.

| `do` | |
|---|---|
| `count`, `sum`, `average`, `median`, `min`, `max` | One number from a list. All but `count` can have a path `by`, such as `heart.average`, to where the number is in each thing. |
| `series` | A list of `t` and `v` for a chart: the number at the path `by`, and when it was at the path `time`. Without `time` it's `t`, `start` or `day`. Things without the number are left out. |
| `first`, `last` | One thing from a list. |
| `change` | The last number of a list minus the first. It can have `by`, too. |
| `usual` | `low`, `middle` and `high` of the days before the last one, once there are seven. It can have `by`, too. |
| `add`, `subtract`, `multiply`, `divide` | `of` and `with`. |
| `round` | To `digits` places, 0 when left out. |
| `band` | A word for a number: `"bands": [[50, "Good"], [100, "Fair"], [null, "Poor"]]`. Each has the highest number it's for. A band can also name a color. |
| `filter` | What fits every condition in `where`, below. |
| `sort` | By the path `by`. `"down": true` for the largest first. |
| `group` | Counts by the path `by`, as a list of `name`, `v` (how many), `sum` and `average`. With `each`, a path such as `distance`, that number is added up. With `part` as `day`, `month` or `year`, dates are shortened first and stay in order. |
| `join` | Text from a list, by the path `by`, with `with` in between. |
| `together` | What of a list happened where someone was at the time, below. |
| `visited` | The entries of one of your `lists` that someone was in, below. |
| `within` | The days in a group of countries, below. |
| `ahead` | How much of a limit is free on each day to come: `{ "do": "ahead", "of": "inside", "window": 180, "limit": 90 }`. |
| `checked` | What of a list the person has checked off, below. |
| `same` | What of a list has a code in common with a list from the diary: `{ "do": "same", "of": "recalls", "with": "medications", "by": "codes" }`. With `and`, a path to text that also has to have the same strength in it. Gives `item` and `mine`. |

**Conditions** go by path: `"where": { "score": { "over": 5 }, "state": ["Final", "Over"], "team": "{settings.team}" }`. There's a plain value, a list of values, and `not`, `over`, `under` and `has`. `over` and `under` compare numbers, and `has` looks for words in a text.

**Days** are in `day`: `"visit.day": "{day}"` is the day a tile is for, and `{day.year}` and `{day.month}` are its year and month. When an entry is for several days, write all of them into one text, and `"days": { "has": "{day}" }` finds the one for that day.

### Next to the diary

```json
"found": { "do": "together", "of": "concerts", "with": "visits", "place": ["venue.lat", "venue.lon"], "within": 250, "time": "start", "lasts": 180, "least": 45, "ask": "photos" }
```

For each visit, this finds the entry someone was there for the longest. `place` has the paths to the latitude and longitude, `within` is in meters (25 to 50000), `time` is the path to when it began, `lasts` is how many minutes it takes, and `least` is how many of them someone has to have been there. Each result has `item`, `visit`, `minutes` and `sure`. With `"ask": "photos"`, a visit that's only known from photos counts as not `sure`. Show those as a question, never as a fact.

```json
"been": { "do": "visited", "of": "parks" }
```

`parks` is one of your `lists`, and each entry has a `name` and `borders`: a list of shapes, each a list of `[latitude, longitude]`. Each result also has `visited`, `days`, `first` and `last`.

```json
"inside": { "do": "within", "in": "schengen", "last": 180 }
```

`schengen` is a list of two-letter countries. Each day of the last 180 gets `t`, `v` (1 or 0) and `maybe`, for a day without a record next to one that counts.

## Lists

Fixed data of your own, such as a schedule, a set of goals or the countries of a treaty:

```json
"lists": {
  "weeks": [
    { "n": 1, "id": "w01", "title": "Economy", "page": "walden/1", "days": "2027-01-04 2027-01-05 2027-01-06" },
    { "n": 2, "id": "w02", "title": "The Ponds", "page": "walden/2", "days": "2027-01-11 2027-01-12 2027-01-13" }
  ],
  "schengen": ["AT", "BE"]
}
```

A list can be used wherever a value can: as the `of` of a step, in `each`, and in text, such as `{weeks[0].title}`. A value with the same name goes first. `visited` and `within` only take lists.

```json
"now": { "do": "filter", "of": "weeks", "where": { "days": { "has": "{day}" } } },
"week": { "do": "first", "of": "now" }
```

A schedule belongs into the file as a whole, because then the plug-in asks no server.

## Things to check off

```json
"read": { "do": "checked", "of": "weeks", "by": "id" },
"finished": { "do": "filter", "of": "read", "where": { "checked": true } },
"open": { "do": "filter", "of": "read", "where": { "checked": false } },
"done": { "do": "count", "of": "finished" }
```

`checked` gives everything in the list, and each entry also has `checked` (true or false) and, once it's checked off, `checkedOn` (the day). On a day that's over, it's what was checked by then. `of` is one of your `lists`, or a list from a source or the diary. `by` is the path to what tells the entries apart, as text or a number. Entries without it are left out.

A page shows the boxes with `{ "checklist": "read", "left": "{title}" }`. A checklist can also show what `filter`, `sort`, `first` or `last` leave of it, such as only this week or only what's still open. Someone checks things off in any order, and a second tap takes it back. Tiles have no boxes. They count.

**What's checked off can also be opened.** With `to`, the name in a row is a link, with its server next to it or below it where there's no room, and the circle checks it off:

```json
{ "checklist": "read", "left": "{title}", "to": ["https://books.example.org/{edition.code}/{page}", "https://www.example.com/{page}"] }
```

- `to` is an address or a list of up to 5. Each row takes the first one that it has every part of, and has no link when there's none. Above, the second one is for when the edition has no `code`, and a row without a `page` can only be checked off.
- A part comes from the row's own entry, or else from a value.
- The same rules go for it as for any link, under "Blocks". What's checked off can't be in it either: not `checked`, not `checkedOn`, and no value made from them.
- So don't put the same links above the list as well. One row for each thing to open and check off is enough.

**A long list needs sections that open and close:**

```json
{ "title": "The whole year", "checklist": "read", "left": "{title}", "folds": true,
  "sections": { "by": "week", "title": "{dates}", "under": "{theme}" } }
```

- `sections` makes one for everything that has the same at the path `by`, as text or a number. They're in the order of the list and aren't sorted. `title` and `under`, which can be left out, are filled in from the first entry of each.
- `folds` lets the whole card open and close, so it needs a `title`.
- Everything starts closed. What someone opened stays open until they leave the page.
- Each says how much of it is done, such as "1 of 3". What's missing from a list only because it's checked off, or isn't, still counts. So a week in a list of what's still open says "2 of 4" when two are left.

- What's checked is kept by the app on that device, under the name of the value and what's at `by`. It's no part of the diary, goes nowhere, isn't shared between someone's devices, and is deleted with the plug-in. The person reads that before they add it.
- **Keep the name of the value and what's at `by` the same in every new version.** Otherwise what someone checked off is gone. The number of a row is a bad choice if a row could be added in between.
- It may decide where a link goes, such as to the first week that's still open, or which links there are, such as in a list of what's still open. The person is told so, because the website could tell from it how far they are. It can't decide which picture is loaded.

## Tiles

Up to 8. The first one for Today is there right after someone adds the plug-in.

```json
"tiles": [
  { "id": "now", "places": ["today"], "opens": "all", "sizes": { "half": [ … ], "square": [ … ] } },
  { "id": "game", "name": "The Game", "places": ["day"], "if": "game", "opens": "all", "sizes": { "square": [ … ] } }
]
```

- `places`: `today`, `day` for days that are over, or both. On a day that's over, everything is worked out as of that day.
- `if`: it's only there when this value has something.
- `opens`: the page it opens.
- `sizes`: a list of blocks for each. The grid has four columns.

| Size | Columns by rows | Room for |
|---|---|---|
| `half` | 2 by 1 | A figure |
| `strip` | 4 by 1 | A figure and a chart |
| `square` | 2 by 2 | A figure, and one or two more |
| `tall` | 2 by 3 | A figure and a list |
| `wide` | 4 by 2 | A figure beside a chart or a list |
| `large` | 4 by 4 | A picture or a long list |

## Pages

Up to 8, each a list of up to 30 blocks: `"pages": { "all": [ … ] }`. The app adds who made it, the credit, and when it was updated.

## Blocks

| Block | |
|---|---|
| `{ "figure": "high", "as": "distance", "unit": "ft", "label": "high tide" }` | One big number or word. |
| `{ "progress": "n", "of": 64 }` | A bar. |
| `{ "ring": "n", "of": 64, "label": "parks" }` | A ring. Not in `half` or `strip`. |
| `{ "text": "{n} of {total} parks", "quiet": true }` | Words. It's left out when a part is missing. |
| `{ "chart": "line", "of": "each", "as": "whole" }` | `line`, `bars`, `range` (with `low` and `high`) or `strip` (one mark for each day). Not in `half`. `of` can be a part of a value, such as `latest.heart.line`. |
| `{ "each": "games", "newest": true, "limit": 3, "left": "{team}", "right": "{score}", "under": "{place}" }` | A row for each thing in a list. 5 at most in a tile, 50 on a page. |
| `{ "checklist": "read", "limit": 60, "left": "{title}", "right": "{dates}", "under": "{note}", "to": "https://www.example.com/{page}" }` | A row with a box for each thing from `checked`. Only on pages, 366 at most. With `to`, `sections` and `folds` as in "Things to check off". |
| `{ "rows": [["Average", "{mean}"]] }` | Rows with fixed names. |
| `{ "picture": "photo", "about": "{title}" }` | A picture from one of its servers, by the value with its address. Nothing from the diary and nothing that's checked off may decide which one. |
| `{ "image": "badge" }` | One of its own images, by its name or by the value that has the name. Not in `half`. |
| `{ "link": "Open the map", "to": "https://www.example.com/{week.page}" }` | Only on pages. `to` is an address, or the value that has one, such as `week.lesson`. |

In the address of a link, also in one of a checklist, the server has to be there word for word and in `opens`, and what comes after it can have values in braces, without a form. The link is left out when one of them is missing. Nothing from the diary and no setting can be in it.

Link to the page with the text itself rather than to a list or a start page, because Reader can only show a text. It takes what's in the page's `<article>` or `<main>`, or where most of its words are. An address with a `#` opens at that part of the page. A longer page gets a table of contents from its headings.

A setting can still decide where links go, by picking one of your own entries. So someone can choose an edition or a language, and every link follows:

```json
"settings": [{ "id": "edition", "type": "choice", "label": "Edition", "options": ["Original", "Modern English"], "start": "Original" }],
"lists": { "editions": [{ "name": "Original" }, { "name": "Modern English", "code": "modern" }] },
"values": {
  "picked": { "do": "filter", "of": "editions", "where": { "name": "{settings.edition}" } },
  "edition": { "do": "first", "of": "picked" }
}
```

```json
{ "link": "Read {week.title}", "to": "https://www.example.com/{week.page}", "unless": "edition.code" },
{ "link": "Read {week.title}", "to": "https://books.example.org/{edition.code}/{week.page}" }
```

The second link is left out while the edition has no `code`.

Each can also have a `title`, a `color` (a name or a value that has one), `if` and `unless`.

In text, `{name}` is a value, `{latest.score}` a part of one, and `{x|form}` how it's written: `whole`, `percent`, `day`, `date`, `weekday`, `month`, `time`, `distance` (from meters), `temperature` (from degrees Celsius), `duration` (from seconds), `speed` (from meters a second), `energy` (from kilocalories) or `days`. The app writes these with the person's own units. It writes the distance of a swim in yards or meters by itself, also when it's added up from swims alone, and its speed as a pace for 100 of them. So use `distance` and `speed` there too, without a `unit`.

## Alerts

Up to 5, each off until the person switches it on.

```json
"alerts": [{ "when": "left", "under": 14, "title": "{left} days left", "text": "You’ve been there {used} days." }]
```

With `under` or `over` it compares a number. Without, it comes when the value has something. It comes once, and again only after it wasn't the case for a while.

## Lines in the timeline

```json
"adds": [{ "to": "visit", "each": "attended", "text": "{item.away} {item.awayScore}, {item.home} {item.homeScore}" }]
```

Up to 3. `each` has to come from `together`. Entries that aren't `sure` get no line.

## The sample

Required. It has the day it's set on, an answer for every source, made-up data for everything it sees, and for each value made with `checked` what's checked off and since when.

```json
"sample": {
  "day": "2026-09-26",
  "settings": { "team": "Giants" },
  "answers": { "tide": { "2026-09-26": { "high": 2.5 } } },
  "checked": { "read": { "w01": "2026-09-19", "w02": "2026-09-26" } },
  "diary": {
    "visits": [{ "id": "a", "start": "2026-09-26T19:00:00Z", "end": "2026-09-26T22:00:00Z", "at": [37.7784, -122.3894], "place": "Oracle Park", "kind": "stadium" }],
    "countries": [{ "from": "2026-08-12", "through": "2026-08-20", "code": "IT" }],
    "steps": { "2026-09-26": 9120 },
    "workoutDetails": [{ "day": "2026-09-26", "name": "Swimming", "start": "2026-09-26T14:00:00Z", "end": "2026-09-26T14:40:00Z", "duration": 2400, "distance": 1500, "heart": { "average": 128, "low": 92, "high": 151 } }]
  }
}
```

Answers go by day (`2026-09-26`), month (`2026-09`) or `now`.
