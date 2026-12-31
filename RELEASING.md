# Releasing a new version

A release is **one push**. Everything before that happens on your own computer, where nothing is public and nothing costs a publish job.

Two folders are involved:

- **The draft folder** (private). All the work happens here. It holds guides that aren't out yet.
- **The public repository** (`itsbroke`). GitHub Pages serves the site from the root of its `main` branch. Anyone can read every file in it, and every older version of every file.

## 1. Work and look at it locally

In the draft folder:

```sh
python3 src/build.py --draft
python3 -m http.server 8000 --directory dist
```

Open `http://localhost:8000`. A draft build shows everything, including guides that are still held back. Never publish a draft build.

The Playwright tests are not in the public repository. They live in `tests/` in the draft folder. Run them before a release.

## 2. Decide what goes out

- **More guides:** add the batch's name to `src/content/released.txt`, one per line. The names are the files in `src/content/batches/`, without `.txt`. A batch that isn't listed stays private. If the number of guides changes, change it in `README.md` too.
- **The cafe page:** leave `CAFE_OPEN = False` in `src/build.py` unless you have decided the cafe may open. While it is `False` the site has no cafe page, no link to one, and nothing of the cafe goes to the public repository. To open it, follow "Opening the cafe" below.

## 3. Dates and notes

- If words on the site changed, set `UPDATED` in `src/build.py` to the release date.
- If the terms or the privacy page changed, change its "Last updated" line too: the terms line is in `src/build.py`, the privacy line in `src/templates/privacy.html`.
- Add the version at the top of `CHANGELOG.md`, with its line in the backups table, and at the top of `PATCH_NOTES.md`. Both are in `public-docs/` in the draft folder.

## 4. Put the release together

In the draft folder:

```sh
python3 src/release.py
```

It builds the real site, puts everything that may be public into `release/`, and checks it. If it says **STOPPED**, don't publish. It names the file and the reason. Fix that and run it again.

## 5. Copy it into the public repository

Go to your clone of the public repository. `git status` must say there is nothing to commit before you start.

```sh
git checkout main
git pull
git status
git rm -rq .
git checkout HEAD -- .well-known
cp -R /path/to/the/draft/release/. .
git add -A
git status
git diff --cached --stat
```

`git rm` clears the old files, so nothing that was dropped stays behind. The line after it keeps the `.well-known/security.txt` that is already public, in case the release doesn't carry one. Normally it does: `release.py` takes it from `public-docs/security.txt` in the draft folder. That file has an expiry date inside: renew it before then.

Read the two lists at the end. If you see a file you didn't expect, stop here. Nothing is public yet.

## 6. Publish, with one push

Use the new version number in both commands. `release.py` prints them filled in.

```sh
git commit -m "Version X.Y.Z"
git push origin main main:backup/vX.Y.Z
```

This sends the site and its backup branch together. Why one push: each push to `main` starts a publish job, and a second push cancels the job of the first.

- **Never push again to "kick" a stuck job.** It only throws away the place in line.
- **If GitHub's jobs are paused or queued, wait.** The queued job publishes by itself when jobs resume.
- **To stop a queued publish,** open the Actions tab on GitHub and cancel it there.
- **After a pause, look at the Actions tab before you push.** A job that has been waiting since before the pause still publishes the old version it was made for. Cancel old queued jobs first, then push.

## 7. Check the live site

Open [itsbroke.wtf](https://itsbroke.wtf) and the pages that changed. Look at the site, not the repository: the repository can be ahead of the site.

## Opening the cafe

The cafe page shows work from another project, so opening it is a decision of its own. Do it only after that project's security check has passed and you have said yes.

1. Put the four files that project's build makes into `src/cafe/`: `three.min.js`, `scene.js`, `app.js` and `data.json`. Use them as they come. They are never edited here.
2. Read `data.json` from top to bottom. Every name, title and summary in it becomes public, and stays readable in the repository's history even if the cafe closes again.
3. Look at it first, without publishing anything: `python3 src/build.py --draft --cafe`, then open `/cafe/` as in step 1 and run the tests, `tests/cafe.mjs` among them. `--cafe` only works with `--draft` or `--analysis`, so a look can never turn into a release by accident.
4. Set `CAFE_OPEN = True` near the top of `src/build.py`. That adds the page, the CAFE link in the menu, the door on the home page and the sitemap line.
5. Add the cafe to the notes (step 3), then carry on from step 4. The summary `release.py` prints must say `café: OPEN`.

To close it again, set `CAFE_OPEN = False` and release once more. The page and its links go, in one push.

## What must never go to the public repository

1. Guide batches that aren't released.
2. Anything of the cafe while the cafe is closed: its page, its stylesheet and its four generated files.
3. Anything personal: names, addresses, phone numbers, passwords, notes to yourself.

`release.py` checks the first two. Nothing checks the third but you.

## Undoing a release

Put `main` back to the backup branch of the version before. This is one push too:

```sh
git fetch origin
git checkout main
git reset --hard origin/backup/vX.Y.Z
git push --force origin main
```

This changes what the site shows. It doesn't make a secret private again: the bad release is still on its own backup branch, and older versions can still be opened by anyone who has the link. If something private went out, treat it as seen. Change the password, and ask GitHub Support to remove the old version.
