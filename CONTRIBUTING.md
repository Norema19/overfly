# Helping with Overfly

**Tell what happened.** [Open an issue](https://github.com/Norema19/overfly/issues/new/choose) for anything that broke, confused you or was missing. Everyone who was invited can read it, so leave out code and names that are not yours to share.

**Changing the code.** Please talk about it in an issue first, and send a pull request. Don't push to `main`: GitHub would let you, but that is what everyone installs.

- Get the code with `git clone`, and start it with `node codemap/overfly.js path/to/code`. There is nothing to install.
- The page is built from `codemap/src/`. After a change there, run `bash codemap/src/build.sh ../viewer.html` and commit `codemap/viewer.html` too. This needs Python 3.
- `node codemap/test.js` runs all tests, and `node codemap/test.js safe` only one part. The manual has [the list of parts and files](codemap/README.md#files).
