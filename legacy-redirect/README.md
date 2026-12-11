# Old-address redirect

The course moved from `aneeshd98.github.io/subthalamic-lab/` (and, before that,
`aneeshd98.github.io/coding-practice/`) to **https://fieldandfiber.aneeshdeshpande.dev/**.

These files are the whole of the `aneeshd98.github.io` user site. GitHub Pages serves `404.html`
for any address on that site with nothing else at it, which after the repository rename includes
both old course addresses. The page:

- sends visitors to the same lesson at the new address;
- when the visitor has progress saved at the old address, stops instead and shows it as a
  progress code (with a "Continue" link that also carries it), because networks that open the
  new address in an isolated browser can drop progress carried in the link and forget it after
  each session. The code is made as in `dbs-learn/src/app/progressCode.ts`; keep the two in step;
- brings their saved progress with them in the URL fragment, which browsers never send to a
  server (local storage is per site, so it would otherwise stay at the old address). The course
  imports it once, only into a browser with no progress at the new address yet
  (`dbs-learn/src/app/carry.ts`);
- shows a "moving" message and keeps retrying while the new address waits for its certificate;
- before the rename, sends old `/coding-practice/` links to the course still at `/subthalamic-lab/`.

Any other address, and the site root, go to https://aneeshdeshpande.dev/.

To publish: put `index.html`, `404.html` and `.nojekyll` at the root of a **public** repository
named `aneeshd98.github.io`, and turn on Pages for it (Deploy from a branch, `main`, `/ (root)`).
Never create a repository named `subthalamic-lab` again: it would break GitHub's redirect from the
old repository name.
