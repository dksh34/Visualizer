# THE VISUALIZER

A retro 16-bit pixel-art CD audio visualizer built with React, Vite, Web Audio API, and WebGL shaders. It comes preloaded with a default beat so you can hit play right away, or drop in your own MP3/WAV tracks and custom CD art.

**Live site:** https://the-visualizer.dksh34.workers.dev

# Description

i made a viusalizer, i used code components, i learnt js, and somewhat of the js was tricky, and also hackatime disconnected and i didnt checkso whever the hackatime says is not the real time ive spent more than2 hours or even more, and you can add your own music, ( theresa  default track ), custom cd art, and visualisers. 

( forgive me for my spelling, im in hurry )

# Features

1. MarketPlace

2. Retro style 

3. 3 types of visualisers

4. You can add your own music

5. Very responsive and can properly make the visualisations for the song you slected or the default song.

6. Custom Cursor ( from now on these are just random features )

7. Custom CD art styles

8. You can add your own CD art styles

9. You can rate songs ( Stay anonymous, or give your name )

10. Proper Media Controls 

# THE END

Thats the end bro, no need to scroll. Merry Christmas too gng

## ANNNND MERRY CHRISTMAS

# Tests

- `npm run test:backdrops` — Playwright suite: every backdrop component run 5× against synthetic sound patterns (ballad / pop / edm / trap / ambient), asserting ~60fps animation, detected beats, zero page errors and zero WebGL context loss; plus an all-10-components stress run, engine checks (every visualizer style × palette, CD art patterns, carousel shot painters, catalog counts/descriptions), and the full marketplace click-through (tabs → detail → carousel → buy).
- `npm run test:app` — boots the real app in Chromium: loads a track, opens the shop, buys & equips a live backdrop, plays, swaps themes (verifies the theme hue actually repaints), and checks the wallet math. Screenshots land in `screenshots/`.
- `npm run build` — production build.
