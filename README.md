# Wheel of Misery

A free, fast, mobile-friendly random wheel for names or any other options.
Spins take six seconds by default, with sound on. Your list and results stay in
your browser. Saving them between visits is optional and off by default.

[Spin the wheel](https://wheel.byintent.dev/) · [Privacy and data](https://wheel.byintent.dev/privacy)

![A wheel with six lunch options](public/preview.png)

## Spin the wheel

Start with two or more options. Enter adds a row, and pasting several lines
replaces the current row with one option per line. Use Done or Escape to finish
editing. Backspace on an empty row returns to the end of the previous one.

Tap the wheel to spin. Tap again for another draw, or use × on the result to
remove all matching entries and their segments. Matching ignores case and
surrounding spaces. The wheel supports up to 200 rows of 120 characters each.

- **Copies** repeats every row equally and shuffles the segments. To give one
  option more chances, enter it on multiple rows.
- **Settings** changes spin duration and controls saving. With reduced motion
  enabled, the result appears immediately without clicks.
- **Sound** toggles the mechanical clicks for this visit. The app synthesizes
  them locally when a peg hits the pointer.

## How the draw works

Each segment has the same chance. The browser draws a 32-bit number with
[`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues).
For *n* segments, it rejects the incomplete group at the top of the range
before taking the remainder modulo *n*. That gives each index the same number
of possible inputs. The Fisher–Yates shuffle uses the same sampling method.

The app chooses the segment before animation begins. Frame rate, spin duration
and previous draws have no effect on the choice. Consecutive results can match.

## Privacy

The app has no accounts, tracking cookies, analytics or backend. **Remember on
this device** stores the list, copies, duration and last five results in
`localStorage`. Turning it off deletes the saved record. Hosting still involves
network requests. See the [privacy notice](public/privacy.html) for details.

## Run locally

Use an HTTP server so the browser can load the JavaScript modules. From the
repository root, run the following command and open [localhost](http://127.0.0.1:8000/).

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

Run the tests with Node.js 24. No package installation or build step is needed.

```sh
node --test
```

## Deploy with Cloudflare Pages

Connect the repository through [Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/).
Use `main` for automatic production deployments, framework preset **None**,
build command `exit 0` and output directory `public`. No environment variables,
functions or database are required. Keep Web Analytics disabled.

[Response headers](public/_headers) restrict scripts and other resources to
the site itself. On a different domain, update canonical and sharing URLs,
[robots.txt](public/robots.txt), the [sitemap](public/sitemap.xml) and the
privacy notice. Review [hosting and privacy considerations](PRIVACY.md)
before publishing. Verify HTTPS, headers, a complete spin and deletion of
saved data on the deployed site.

## License

[MIT](LICENSE)
