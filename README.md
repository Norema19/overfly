<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo-light.svg" width="340" alt="Overfly">
  </picture>
</h1>

See a codebase as one map you can zoom into. From far away you see folders and files. Zoom in and they open into classes and functions, down to the code itself, with the links between them all the way. It is made for finding your way in code you don't know yet.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/overfly-still.webp">
  <img src="docs/overfly.webp" width="100%" alt="Flying into a project on the map: from all its files into one file, into a class, down to the code of one function, and back out">
</picture>

<sub>The code of <a href="https://github.com/pallets/flask">Flask</a> on the map, filmed in Overfly.</sub>

This is an early version for a small group of invited developers. What confuses you is as useful to hear as what breaks: [tell us here](https://github.com/Norema19/overfly/issues/new/choose).

## Start

You need [Node.js](https://nodejs.org) 18 or later, and git that is signed in to the GitHub account that was invited. Install Overfly once:

    npm install -g git+https://github.com/Norema19/overfly.git

If you use GitHub over SSH, use `npm install -g github:Norema19/overfly` instead.

**With mise, nvm, fnm or another tool that switches Node versions**, the line above installs Overfly for one Node version only, and in other projects it is "not found" or "not provided". Install it apart from them instead, and it works in every folder:

    npm install -g --prefix ~/.local git+https://github.com/Norema19/overfly.git

Your terminal has to look in `~/.local/bin`. If it says "command not found", add that folder and open a new terminal; in zsh, which a Mac uses: `echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc`. If you installed Overfly the first way before, remove that one in each Node version with `npm uninstall -g overfly`. To update or remove this one, add `--prefix ~/.local` as well.

Then go to the folder of a project and type:

    overfly

The map opens in your browser. Leave the terminal open while you use it, and press Ctrl+C there to stop. To update, run the install line again. To remove it: `npm uninstall -g overfly`.

## Your first minutes

1. **Point** at a part to light up what it uses and what uses it.
2. **Zoom** with the mouse wheel or two fingers. The part under the mouse shows its card, then opens. Zoom out to come back.
3. Press **/** and type a name to go straight to a file, class or function.
4. Press **R** and click two parts to see how one reaches the other.
5. Press **D** for the details of the place you are in, and **L** for a list you can sort.

The tools are in three menus at the top: **Explore**, **View** and **Help**. Press **?** for what every color and sign means, and all the keys.

With the keys alone: the arrows go from part to part, Enter goes in, Escape goes out.

## What else it does

- **Play a scenario:** follow what a function sets off, step by step. In Python, JavaScript, TypeScript, Java and Rust you can also run it for real and see the actual values. Say what should happen, and your AI builds the scenario; Overfly checks it against the code, and only you press Run.
- **See one process as a flow:** a few parts and the steps between them, laid over the code, and each part opens into its real lines, or first into a flow of its own, so a whole system can start as an overview. Your AI can build one from your description, and only with steps that the code proves: `claude mcp add overfly -- overfly --mcp`, or the same command in another AI tool.
- **See who calls whom, in order:** a sequence from the first request to the answer, also built by your AI. The order, the conditions and the loops come from the code, and each message opens into its lines.
- **Get a written answer, or a story that shows you round:** ask your AI. Under each sentence stands what Overfly itself found in the code, one click away, and what the code does not show says "not proven".
- **See when it happened:** a timeline of how a feature came about, or of your releases. Every event is a commit or a tag, its date comes from git, and it opens into the lines that are left of it.
- **Change a drawing by hand:** drag the boxes where you want them and click words to change them. What the code proves stays as it is, and your changes stay when an AI draws it again.
- **Sketch an idea that has no code yet:** describe it to your AI, with or without a project. A sketch looks like a building plan and always says "not proven", so nobody takes it for a flow.
- **Find cycles and hotspots:** which files need each other in a circle, and which ones are used a lot, long and changed often. Each opens at its place on the map, or as text with `overfly --report`.
- **See the layers of the code:** each layer is one large part with what it is for, what comes in and what it reaches, and you zoom into it. The links that go back up or skip a layer stand out. Your AI can describe them, and Overfly checks that against the code. Also as text with `overfly --layers`.
- **Review changes:** `overfly --changes` shows your uncommitted work on the map, and `overfly --changes main` compares with a branch.
- **Edit code** in its card. You see the change before it is saved, and you can undo it.
- **Have code explained by an AI,** if you want: use any service with your own key, a model on your own computer, or Claude Code. It is off until you choose one under **Explore**.
- **Keep or pass on a map:** `overfly --page` writes it as one file. That file has the source code in it, so mind who gets it.

[The manual](codemap/README.md) has all of it, and `overfly --help` lists the options.

## What to expect

- **Languages:** Python, JavaScript, TypeScript, Java, Kotlin, C#, Go, Rust, Ruby, PHP, Swift, C and C++, and Salesforce projects.
- **Links are read from the code, not from a run.** A dashed link is a best guess, and some calls cannot be followed. The links were compared with other tools on a few Python, JavaScript and TypeScript projects only. In other languages, expect more gaps.
- **Tested mostly on Linux in Chromium.** Safari, Firefox and Windows have hardly been tried, so reports from there help a lot.

## Is it safe

Your code stays on your computer, and opening a project runs nothing of it. Overfly runs your code or changes a file only when you press Run or Save. The page answers on your computer only, and other websites cannot use it. The page does load its two typefaces from Google Fonts, and if you choose an AI to explain code, the parts you ask about go to that AI. [What is guarded and what is not](codemap/README.md#is-it-safe).

## Inspired by

The way Overfly zooms, and much of its look and sound, follow [Continuous UI for Generative Media](https://chuanqisun.github.io/continuous-ui/) by Chuanqi Sun, MIT Media Lab, 2026. Overfly brings that idea to code.

## License

MIT: you may use, change and share Overfly, also at work, as long as the copyright notice stays with it. The full text is in [LICENSE](LICENSE). Parts made by others are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
