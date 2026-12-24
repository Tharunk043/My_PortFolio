# Tharun Velamakuru, portfolio

My portfolio, set in space. A big bang opens the page, and every project gets its own place in the universe.

**Live:** https://tharunvelamakuru.pages.dev

[![The top of the page: my name in front of the Milky Way](variants/previews/5-cosmos.jpg)](https://tharunvelamakuru.pages.dev)

## What's on it

| Project | Its scene | Code |
| --- | --- | --- |
| Schedula, an appointment app for doctors and patients | A spiral galaxy | [Android prototype](https://github.com/Tharunk043/Schedula) |
| Appointment Scheduler, a clinic booking API | A black hole | [Repo](https://github.com/Tharunk043/appointment-schedular) |
| ShopLive, a shop with live order tracking | A wormhole | [Repo](https://github.com/Tharunk043/ShopLive) |
| StruxaOps, a DevOps platform I'm building now | A nebula | Not public yet |
| PersonaAI, AI personas that chat and debate | Two galaxies | [Repo](https://github.com/Tharunk043/PersonaAI) |

## How it's built

Plain HTML, CSS and JavaScript. No framework, no libraries and no build step.

- The sky is drawn live with WebGL2: 57,600 stars, plus gas from pictures painted ahead of time by `make/bake.html`.
- If a computer can't keep up, the sky lowers its own resolution to stay smooth.
- There is a pause button, and people who ask their system for less motion get a still sky.
- Without WebGL or JavaScript, everything is still readable.

## Run it

The pictures need a web server, so opening `index.html` straight from the folder isn't enough:

```sh
python -m http.server 8000
```

Then open http://localhost:8000.

## Files

```
index.html, style.css, main.js   the site
img/                             its pictures
make/bake.html                   paints the sky pictures, not part of the live site
variants/                        five other designs, kept for later
```

To compare the designs, run the server and open http://localhost:8000/variants/.

| Design | In short |
| --- | --- |
| [`6-dev`](variants/6-dev) | Built out of developer tools, with real code from the repos |
| [`2-silk`](variants/2-silk) | Dark and elegant, one sheet of silk that changes shape |
| [`3-motion`](variants/3-motion) | Bright and bold, one blue circle that plays a part in every project |
| [`4-studio`](variants/4-studio) | Clean and product-like, with demos you can use |
| [`1-pins`](variants/1-pins) | The first version |

## Publish

The site is on Cloudflare Pages by direct upload, so pushing here does not update it. Zip `index.html`, `style.css`, `main.js` and `img/`, then upload the zip as a new deployment of the `tharunvelamakuru` project.

## Contact

[tharunvelamakuru143@gmail.com](mailto:tharunvelamakuru143@gmail.com) · [LinkedIn](https://linkedin.com/in/tharun-velamakuru)
