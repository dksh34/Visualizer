# THE VISUALIZER

A retro 16-bit pixel-art CD audio visualizer built with React, Vite, Web Audio API, and WebGL shaders. It comes preloaded with a default beat so you can hit play right away, or drop in your own MP3/WAV tracks and custom CD art.

**Live site:** https://the-visualizer.dksh34.workers.dev

## What's in here

- **Home screen** with a spinning pixel CD, a liquid blob, an ambient rainbow equalizer, spotlight particle rays, and side wave ribbons.
- **Music-reactive visualizer** where the 64-bar radial equalizer, fluid center blob, and 3D topographic terrain all bounce and react to beats, melodies, and subtle details in any track.
- **Custom tracks & CD art** — add or remove your own audio files anytime (the default beat stays locked), swap the CD image, and rate tracks after they finish into the ratings menu.

![Visualizer playback](screenshots/visualizer.jpg)
![Home screen](screenshots/home.png)
![Ratings drawer](screenshots/ratings.png)

## Run it locally

```bash
npm install
npm run dev
```

To build and deploy to Cloudflare Workers:

```bash
npm run build
cf deploy dist
```
