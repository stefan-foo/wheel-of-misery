# Wheel of Misery

Spin a wheel to pick a name or choose between options at random.

[Wheel of Misery](https://wheel.byintent.dev/) · [How the odds work](https://wheel.byintent.dev/odds) · [Privacy and data](https://wheel.byintent.dev/privacy) · [Contact](mailto:byintentdev@gmail.com)

![A wheel with six lunch options](public/preview.png)

## Spin the wheel

Tapping an empty wheel focuses the first option. Add two or more options
to spin. Pressing Enter adds a row, and pasting several lines
replaces the current row with one option per line. Use Done or Escape to finish
editing. Backspace on an empty row returns to the end of the previous one.

Use the lines icon beside **Options** to switch to a single text box. Each
nonempty line is one option. The list icon brings back individual rows.
Both views edit the same wheel.

Tap inside the wheel or press Space for a timed spin. Space leaves typing,
dialogs and focused controls alone. To spin by hand, drag around the rim in
either direction and release while moving. A faster flick spins longer, up to
eight seconds. A hard flick can still add speed at that limit. Pause before letting go to cancel.

The result stays in the center. Click the background to dismiss it, tap the
wheel for another draw, or use × on the result to
remove all matching entries and their segments. Matching ignores case and
surrounding spaces. The popup at the bottom shows the removed option. Select
**Undo** to restore the rows and their segments.
The wheel supports up to 200 rows of 120 characters each.

- **Copies** repeats the whole list in order. At 2×, A, B, C becomes A, B, C, A, B, C.
  Enter one option on multiple rows to give it more chances.
- **Shuffle** randomizes the segments without changing your list. Spins keep
  the layout. Changing Copies while shuffled shuffles the new segments too.
  Hold Shuffle or press ↓ while it has focus, then choose **Reset order**
  to repeat the list in order again. Reloading also starts in list order.
- **Appearance** in Settings follows your browser by default. Choose **Light**
  or **Dark** to override it, or **System** to follow the browser again.
- **Tap duration** in Settings applies to taps and keyboard spins. The default is eight
  seconds, with a quick start and a gradual stop. With reduced motion enabled,
  the result appears immediately without clicks.
- **Sound** is on by default. Mute it for this visit with the speaker icon.
  The app generates each click when a peg hits the pointer.

## How the draw works

Each segment has the same chance. The browser draws a 32-bit number with
[`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues).
For *n* segments, it rejects the incomplete group at the top of the range
before taking the remainder modulo *n*. That gives each index the same number
of possible inputs. The Fisher–Yates shuffle uses the same sampling method.

The app chooses a random segment when you tap or release a flick. Direction, speed, spin duration
and previous draws have no effect on the choice. Consecutive results can match.

## Privacy

Saving is off by default. Choose **Allow** on the first visit or turn on
**Remember on this device** in Settings to keep the current options,
editor view, copies, spin duration and appearance in `localStorage` without an expiration date. Turn it
off to delete the saved record. **No thanks** leaves storage untouched, so the
prompt returns on the next visit. History holds up to five draws in memory and
starts empty on every reload. Undo also stays in memory. The wheel removes previously saved results when
it loads a valid older record and storage is writable.

The app has no accounts, tracking cookies, analytics or backend. Hosting still involves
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
the site itself. Browsers revalidate the scripts and stylesheet on each visit
so the controls and layout match the current HTML. On a different domain,
update the homepage's WebSite URL, canonical and sharing URLs,
[robots.txt](public/robots.txt), the [sitemap](public/sitemap.xml) and the
privacy notice. Review [hosting and privacy considerations](PRIVACY.md)
before publishing. Verify HTTPS, headers, a complete spin and deletion of
saved data on the deployed site.

## License

[MIT](LICENSE)
