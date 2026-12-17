# PLAYDAY! · The First Serve

One-finger 3D singles tennis at Sunbeam Court. Choose one of three competitors and play to one, two or three games. This is a playable milestone in development.

## Playtest from an iPhone

1. Open the private build link supplied with the PR review or, after the first successful Pages deployment, [the Pages site](https://mnycris.github.io/Playday/) in Safari. A private cloud preview needs the owner's signed-in session and a running cloud computer.
2. Unlock orientation in Control Center and hold the phone sideways. Use **Player** for your look and **Settings** for sound, shot tips or resolution. Start with **Auto**.
3. Choose **Play Tennis**, leave Pippa and **1 game** selected, then tap **Start Match**. The question mark shows controls. You serve first. Tap anywhere on the court to serve.
4. Tap again when the ball is coming back. Movement is automatic. Try releasing just before the bounce. Swipe left or right to aim, farther for power. Swipe up for topspin or down for slice. Hold for about half a second and release to lob. Serve direction stays relative to the diagonal box.
5. The yellow ball by a name marks the server. The middle number counts games. The last column shows points. Win four points by two to win a game. Choose **2 games** to try returning serves. Pause at top right. Results offer a rematch.
6. For standalone play, open the deployed site online, choose **Share → Add to Home Screen**, turn on **Open as Web App** when offered and tap **Add**. Launch the new icon once online so the app can cache. Close all game windows and reopen to pick up a waiting update. Browser, installed app and preview may have separate saves. Clearing site data removes local records.

If motion stutters or the phone warms up, try **Eco**. If audio is silent, check Settings, the phone's mute switch and media volume, then tap the game again. When reporting issues, include iOS version, Safari or Home Screen, rival, graphics setting, score and the gesture that caused the problem.

## Publish from GitHub on the phone

The repository's GitHub Pages environment currently allows deployments from `main`. Review the pull request in Safari. When ready, merge it into `main` and confirm. In [Actions](https://github.com/mnycris/Playday/actions), open **First Serve** and wait for **check** and **deploy** to pass. Use the deployment URL displayed by GitHub. If a failed run needs restarting, open **First Serve → Run workflow**, select **main** and run it. If Pages is disabled, use [Settings → Pages](https://github.com/mnycris/Playday/settings/pages) and select **GitHub Actions** as the source first.

## Development

Use Node 24 and `npm ci`. Start with `npm run dev`. Run `npm test` and `npm run build`, then `npm run test:browser` with Chromium available. The [technical guide](TECHNICAL_ARCHITECTURE.md) covers Blender assets, testing and deployment. See [game design](GAME_DESIGN.md), [art direction](ART_DIRECTION.md), [roadmap](ROADMAP.md), [standards](AGENTS.md) and [changes](CHANGELOG.md).
