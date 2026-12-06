# BasicStaticWebsite
This is static website content for learning HTML and CSS

## Preview and deploy

Run commands from this repository's root (the folder containing `firebase.json`).

Preview the files locally:

```sh
python3 -m http.server 8000 --directory public
```

Open <http://localhost:8000/>. Stop the server with Ctrl+C.

To publish the saved files in `public/` to this project's live Firebase site:

```sh
firebase deploy --only hosting --project static-website-yari
```

Open <https://static-website-yari.web.app/> after deployment finishes. Firebase
uploads the local `public/` files; committing to Git is not required for this
command. Deploying from another checkout can upload an older version.

## If the deployed site looks outdated

Try a hard refresh (Command+Shift+R in Chrome or Firefox on Mac), or open the
site in a private window. Confirm that you are visiting the live URL above.

`firebase.json` sets `Cache-Control: no-cache` for hosted files. This lets browsers
keep copies but requires checking with the server before reusing them, so changes
to HTML, CSS, and JavaScript are picked up on subsequent visits. The setting takes
effect after deployment; an older cached page may still need a hard refresh once.

Counter values and Dark Mode preferences use browser local storage. They are
separate for localhost and the Firebase domain, and private windows have separate
storage too.

## Click counter leaderboard

The shared leaderboard is stored in Cloud Firestore, not in local storage.
Only your unsubmitted click count and remembered username stay in your browser.
Posting a score copies that count and its earned color to Firestore; opening
the leaderboard on another device loads the shared entries without transferring
your browser's counter total.

Open `/leaderboard.html` from the home navigation or the counter page. Enter a
username and select **Post my score** to add your browser's current click count
and earned color to Cloud Firestore. Each submission is a new entry; usernames
are display names, not unique accounts. The board shows the highest 100 scores
and receives live updates. The same name and score cannot be posted twice during
one page visit.

`public/scripts/firebase-config.js` contains this project's public Firebase web
configuration and the collection/field names. Each new document in `leaderboard`
has exactly these fields:

```js
{ username: 'Yari', score: 66, rgb: [133, 161, 85] }
```

The RGB numbers above illustrate the array format. Actual submitted values come
from `public/scripts/counter-state.js`, which shares the color formula and saved
score reader with the counter. Dark Mode dims the counter background for viewing;
the leaderboard saves the original earned color so a theme change does not change
the entry's color.

The page uses Firebase's modular browser SDK from its CDN, so there is no build
step. An internet connection is required to load Firebase and share scores. The
web API key is public configuration; **Firestore Security Rules control access**.
See [Firebase's CDN setup](https://firebase.google.com/docs/web/alt-setup) and
[Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started).

In the Firebase console, verify that the `leaderboard` collection allows public
reads and validated creates. The following is a suggested collection-specific
rule block to merge into your existing rules inside
`match /databases/{database}/documents`. Review existing rules first: matching
allow rules are combined, so a broader rule can still grant updates or deletes.
This repository does not deploy or replace your current Firestore rules.

```text
match /leaderboard/{entryId} {
    function validEntry() {
        let entry = request.resource.data;
        return entry.keys().hasAll(['username', 'score', 'rgb'])
            && entry.keys().hasOnly(['username', 'score', 'rgb'])
            && entry.username is string
            && entry.username.size() >= 1 && entry.username.size() <= 24
            && entry.username.matches('.*[^\\s].*')
            && entry.score is int
            && entry.score >= 0 && entry.score <= 9007199254740991
            && entry.rgb is list && entry.rgb.size() == 3
            && entry.rgb[0] is int && entry.rgb[0] >= 0 && entry.rgb[0] <= 255
            && entry.rgb[1] is int && entry.rgb[1] >= 0 && entry.rgb[1] <= 255
            && entry.rgb[2] is int && entry.rgb[2] >= 0 && entry.rgb[2] <= 255;
    }
    allow read: if true;
    allow create: if validEntry();
    allow update, delete: if false;
}
```

This is a casual leaderboard: scores originate in editable browser local storage.
These rules validate the document's shape but cannot prove that someone clicked
the button, prevent repeated submissions, or reserve a username. A competitive
leaderboard would need server-side score verification and authenticated players.

To check manually, click the counter, reload to confirm persistence, then visit
the leaderboard and check the score/color preview. Post a real entry, confirm its
three fields in Firestore, and check the page in a second browser. A score below
the top 100 is saved but will not appear in the table. Check an empty username,
an offline connection, a narrow mobile screen, and Firestore permission errors.
