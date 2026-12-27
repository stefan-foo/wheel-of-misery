# Wheel of Misery

Spin a wheel to pick a name or choose between options at random.

[Wheel of Misery](https://wheel.byintent.dev/) · [Yes or No Wheel](https://wheel.byintent.dev/yes-no) · [What should I do?](https://wheel.byintent.dev/what-should-i-do) · [Odds calculator](https://wheel.byintent.dev/odds) · [Privacy and data](https://wheel.byintent.dev/privacy) · [Contact](mailto:byintentdev@gmail.com)

![A wheel with six lunch options](public/preview.png)

## Yes or No Wheel

[Yes or No](https://wheel.byintent.dev/yes-no) opens the same wheel with five
alternating pairs of Yes and No. Each answer has a 50% chance on every spin.
The options and copies are fixed. History and settings last until reload.
This preset never reads or changes your saved wheel.

## What should I do?

The [activity wheel](https://wheel.byintent.dev/what-should-i-do) opens with eight
editable ideas each time. Change any row or paste a list in text view.
With Remember on, a completed spin adds the list to **History → Groups**.
Both editable wheels share groups and settings. The main wheel keeps its own
list until you edit it or load a group there.

## Custom wheel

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

- **Advanced** (the % icon beside Shuffle) shows each row's count and chance.
  Tap a count to type it or use − and +. Counts range from 1 to 99, with
  up to 200 extra slices across the list before Copies.
  A count of 2 against 1 gives that row a 66.7% chance. Hiding the controls
  keeps the counts. Hold **%** or press ↓ while it has focus, then choose
  **Reset counts** to set every row to 1 without changing Copies.
  Reloading hides the controls. Text view still shows one line per option.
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
- **Sound** is on by default. The speaker icon toggles mute. Remember saves that choice.
  The app generates each click when a peg hits the pointer.

## How the draw works

The [wheel odds calculator](https://wheel.byintent.dev/odds) compares one spin with
the chance of being picked at least once over several spins. Enter counts only.
The calculation assumes the list stays the same and each draw is independent.

Each segment has the same chance. The browser draws a 32-bit number with
[`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues).
For *n* segments, it rejects the incomplete group at the top of the range
before taking the remainder modulo *n*. That gives each index the same number
of possible inputs. The Fisher–Yates shuffle uses the same sampling method.

The app chooses a random segment when you tap or release a flick. Direction, speed, spin duration
and previous draws have no effect on the choice. Consecutive results can match.
After the draw, the pointer lands in the first tenth of the selected slice 20% of
the time, the last tenth 20% and the middle 80% of the slice 60% of the time.
The stop keeps at least 1% of a slice between the pointer tip and either divider.

## Privacy

The custom wheel works immediately. Leaving the bottom banner unanswered keeps saving off.
Choose **Allow** in the banner or turn on
**Remember on this device** in Settings to keep the main wheel’s options, counts,
editor view, copies, spin duration, sound, appearance and recent groups in `localStorage` without an expiration date. Turn it
off to delete the saved record. **No thanks** leaves storage untouched, so the
prompt returns on the next direct visit. Switching wheels skips the prompt.

**History → Groups** keeps up to 10 lists from both editable wheels, with 300 total entries.
Older groups drop off whole. Reordering, changing case, or changing Copies does not
create a duplicate. Changing a row count or repeating an entry makes a
different group. Removing winners continues the round without saving shorter groups,
even after a reload. Editing the options starts a new group on the next spin.
Selecting a group restores its rows and counts and keeps the wheel settings.
Delete individual groups or choose **Clear groups** to remove them all.

**History → Spins** holds the last 50 results in memory on each open page. **Clear spins** and
reloading both clear those results. Undo also stays in memory. The wheel removes previously saved results when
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

When a page’s content or links change substantially, update its `lastmod` date
in [the sitemap](public/sitemap.xml). Keep dates unchanged for routine builds.

Connect the repository through [Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/).
Use `main` for automatic production deployments, framework preset **None**,
build command `node build.mjs` and output directory `dist`. Set the production
variable `PUBLIC_OPERATOR_NAME` to the name to display on the public privacy
page. Anyone can read that name on the deployed site. Never put a secret in it.
The build needs a fresh output directory and stops if the name is missing.
Keep Web Analytics disabled.

For local development, serve `public` as above. The source notice uses the
maintainer’s handle. The build inserts the name into the published HTML only.

[Response headers](public/_headers) restrict scripts and other resources to
the site itself. The HTML pages request `no-transform` to prevent automatic beacon injection. Browsers revalidate the scripts and stylesheet on each visit
so the controls and layout match the current HTML. On a different domain,
update the homepage's WebSite URL, canonical and sharing URLs,
[robots.txt](public/robots.txt), the [sitemap](public/sitemap.xml) and the
privacy notice. Review [hosting and privacy considerations](PRIVACY.md)
before publishing. Verify HTTPS, headers, a complete spin and deletion of
saved data on the deployed site.

## License

[MIT + NO CLAUDE (MITNC-1.0)](LICENSE) grants MIT-style permissions with an
exclusion for Anthropic and the other parties defined in Section 2. The exclusion
also applies to redistributions and derivative works.
