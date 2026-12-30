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
| `symbol` | required | The name of an SF Symbol, such as `leaf`. |
| `color` | required | `teal`, `blue`, `indigo`, `purple`, `pink`, `red`, `orange`, `yellow`, `green`, `brown` or `gray`. The app has each for light and dark. |
| `author` | required | `{ "name": …, "site": …, "privacy": … }`. Only `name` is needed. |
| `credit` | | `{ "text": …, "link": … }` for the source of the data, if it asks for that. |
| `age` | | `4`, `9`, `13`, `16` or `18`. |
| `needs` | | What it asks for, below. |
| `settings`, `signIn`, `sources`, `values`, `lists`, `tiles`, `pages`, `alerts`, `adds`, `sample` | | Below. |

Names of settings, sources, values, tiles and pages have letters, digits and `_`, start with a letter, and have 40 characters at most.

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
- `opens`: servers a link on a page may open in the browser.
- `sends`: everything that goes into a request. There's `date`, `area` (rounded to about 10 kilometers) and `settings.…`. Nothing else can be sent.
- `shows`: what it looks at in the diary. All of it stays on the device, and nothing from it can get into a request, a picture or a link. The person sees the list before they add the plug-in, and adding it allows all of it. They can switch each one off later, so the plug-in has to make sense without it.

Each `why` is shown to the person, with 140 characters at most.

### What it can see

| Field | What it gives |
|---|---|
| `visits` | A list, oldest first: `id`, `day`, `start`, `end`, `place`, `kind`, `minutes`, `from` (`tracking` or `photos`), and often `town`, `country`, `code`. Home has the kind `home` and no name, private places have the kind `private` and no name. |
| `countries` | A list with one entry for each day: `t` (the day) and `codes`, such as `["FR"]`. |
| `distance`, `active`, `places`, `temperature` | A number for each day: meters, seconds, a count, and the highest temperature in degrees Celsius. |
| `steps`, `sleep`, `workouts`, `daylight`, `hrv`, `restingHeart`, `water`, `mindfulness`, `readiness`, `sleepScore`, `stress`, `energy`, `restored`, `warmth` | A number for each day. Times are in seconds, water is in liters, energy is in kilocalories, and `warmth` is how many degrees Celsius the body was from its usual. `workouts` is only how long. Off until the person switches it on. |
| `media` | `title`, `kind`, `day`, and often `by`, `year`, `rating`, `review`. Off at first. |
| `calendar` | Today's events: `title`, `start`, `end`, `allDay`, and often `place`. Off at first. |
| `agenda` | Events and reminders from the past 30 days to the next 60, in order: `what` (`event`, `meeting`, `birthday` or `reminder`), `title`, `day`, and often `start`, `end`, `allDay`, `place`, `address`, `people`, `calendar`, `tentative`, `done`, `late`, `important`. Off at first. |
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
| `logs` | What someone logs by hand, such as water or weight: `name`, `v`, `unit`, `start`. Off at first. |
| `measures` | The measures someone made in the app, for each day: `name`, `v`, `unit`. Off at first. |
| `meetings` | A past meeting with others, for people who turned that on: `start`, `end`, `duration` (seconds), `people` (a number for each, the same in every meeting), `count`, `video`, and often `ring` with `stressed`, `restored` and `covered` (seconds, by Oura; `exact` is false when they come from how the day's total grew), `heart` (beats a minute), `above` (how many more than usual for the hour), `pause` (seconds since the meeting before) and `feel` (`draining`, `in between` or `energizing`). It has no title. |
| `meetingPeople` | The same meetings by `start`: `title`, and `people` with `n` (their number) and `name`. It's off until someone turns it on for your plug-in, so everything has to work without it. |
| `stressTimes` | A quarter of an hour, by Oura: `t`, `hour` (0 to 23), `state` (`stressed`, `in between` or `restored`) and `v` (1, 0 or -1). |
| `titles` | `title`, and often `line`. Off at first. |
| `journal` | All notes, not only the past 30 days: `start`, `title`, `text`, `words`, `attachments`, and often `place`. Off at first. |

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

Never put a key into the file. Everyone could read it. With `signIn`, people use their own, and the app keeps it in the Keychain.

```json
"signIn": { "type": "key", "to": "api.example.com", "label": "API key", "header": "Authorization", "prefix": "Bearer ", "page": "https://example.com/keys" }
```

Use `query` instead of `header` if the key goes there. For OAuth with PKCE: `{ "type": "oauth", "to": …, "authorize": …, "token": …, "client": …, "scopes": […] }`, with `lifestream` as the scheme of the redirect.

## Values

Up to 80, each with a name. Every value comes from a source, from the diary, or from other values.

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

**From other values:** `{ "do": …, "of": … }`. `of` and `with` take the name of a value, a part of one such as `latest.score`, a setting such as `settings.goal`, or a number.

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
| `same` | What of a list has a code in common with a list from the diary: `{ "do": "same", "of": "recalls", "with": "medications", "by": "codes" }`. With `and`, a path to text that also has to have the same strength in it. Gives `item` and `mine`. |

**Conditions** go by path: `"where": { "score": { "over": 5 }, "state": ["Final", "Over"], "team": "{settings.team}" }`. There's a plain value, a list of values, and `not`, `over`, `under` and `has`.

**Days** are in `day`: `"visit.day": "{day}"` is the day a tile is for, and `{day.year}` and `{day.month}` are its year and month.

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

`"lists": { "schengen": ["AT", "BE"] }`: fixed data of your own, for `visited` and `within`.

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
| `{ "rows": [["Average", "{mean}"]] }` | Rows with fixed names. |
| `{ "picture": "photo", "about": "{title}" }` | A picture from one of its servers, by the value with its address. Nothing from the diary may decide which one. |
| `{ "link": "Open the map", "to": "https://www.example.com" }` | Only on pages. |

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

Required. It has the day it's set on, an answer for every source, and made-up data for everything it sees.

```json
"sample": {
  "day": "2026-09-26",
  "settings": { "team": "Giants" },
  "answers": { "tide": { "2026-09-26": { "high": 2.5 } } },
  "diary": {
    "visits": [{ "id": "a", "start": "2026-09-26T19:00:00Z", "end": "2026-09-26T22:00:00Z", "at": [37.7784, -122.3894], "place": "Oracle Park", "kind": "stadium" }],
    "countries": [{ "from": "2026-08-12", "through": "2026-08-20", "code": "IT" }],
    "steps": { "2026-09-26": 9120 },
    "workoutDetails": [{ "day": "2026-09-26", "name": "Swimming", "start": "2026-09-26T14:00:00Z", "end": "2026-09-26T14:40:00Z", "duration": 2400, "distance": 1500, "heart": { "average": 128, "low": 92, "high": 151 } }]
  }
}
```

Answers go by day (`2026-09-26`), month (`2026-09`) or `now`.
