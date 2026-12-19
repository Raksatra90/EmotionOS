# EmotionOS

EmotionOS is a privacy-first reflection app for noticing how you feel over time. The first MVP focuses on manual mood check-ins, a searchable timeline, simple descriptive trends, and an optional breathing pause.

## Run locally

No runtime dependencies or account are required. From this directory, serve the static files:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>. Run the unit tests with:

```sh
npm test
```

## MVP features

- Save a 1-to-5 mood check-in with optional emotion tags, a note, and what might help.
- Review recent check-ins in a searchable, mood-filterable timeline.
- See a 14-day chart and compare the latest seven days with the previous seven when enough check-ins exist.
- Export check-ins as JSON, delete individual check-ins, or clear all saved data.
- Try an optional one-minute breathing pause; it can be stopped at any time.

## Data and privacy

Check-ins are stored in this browser's `localStorage`. The app currently sends no check-in data to a server and makes no external API calls. Browser storage is **not encrypted**; avoid using a shared device or browser profile. Export data before clearing browser storage if you want to keep a copy.

The trend is only a summary of check-ins the user entered. It does not infer a diagnosis, predict stress or burnout, or make decisions about a person. The breathing exercise is optional and is not medical advice.

## Not implemented yet

Voice conversation, speech or facial emotion recognition, sleep analysis, AI-generated reflections, cloud sync, and burnout prediction are not part of this MVP. Any future sensing must be opt-in, clearly labeled as uncertain, and designed with review, export, and deletion controls.

## Contributing

Before adding collection, inference, or synchronization features, document what data is processed, where it is stored, retention behavior, and how users can opt out and delete it.
