<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo-light.svg" width="340" alt="Overfly">
  </picture>
</h1>

**Your whole codebase, as one map you can fly into.** From far away you see folders and files. Zoom in and they open into classes and functions, down to the code itself. The lines between them open too, and show what one part hands to the other. It is made for finding your way in code you don't know yet.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/overfly-still.webp">
  <img src="docs/overfly.webp" width="100%" alt="Flying into a project on the map: from all its files into one file, into a class, down to the code of one function, and back out">
</picture>

<sub>The code of <a href="https://github.com/pallets/flask">Flask</a> on the map, filmed in Overfly.</sub>

- **One command, nothing to set up.** Type `overfly` in the folder of a project and the map opens in your browser.
- **13 languages,** and Salesforce projects.
- **Your code stays on your computer.** It works without any AI.
- **If you work with an AI,** it can draw flows, explain and tell stories on the map, and Overfly checks what it says against the code.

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
3. **Zoom into a line** in the same way, to see what passes along it.
4. Press **/** and type a name to go straight to a file, class or function.
5. Press **R** and click two parts to see how one reaches the other.
6. Press **D** for the details of the place you are in, and **L** for a list you can sort.

The tools are in three menus at the top: **Explore**, **View** and **Help**. Press **?** for what every color and sign means, and all the keys. With the keys alone: the arrows go from part to part, Enter goes in, Escape goes out. Tests are out of sight at first; **T** brings them back.

## What you can do with it

### See what passes between two parts

Zoom into a line and it opens into the calls it is made of, down to each value that is handed over and what comes back. After a real run, those are the real values.

<img src="docs/wire.webp" width="100%" alt="Inside the line from checkout.py to discounts.py: the function checkout gives all_discounts a cart and the coupon WELCOME5, and gets the discounts back">

### See the architecture

**Layers** shows the project as a few large parts: what each holds, what comes in, what it reaches, and which links go back up or skip a layer. Your AI can say what each layer is for. Zoom in and you are back on the usual map.

<img src="docs/layers.webp" width="100%" alt="The layers of Umami, from pages and API routes at the top to the foundation, with arrows that tell how many links go from one to the other">

- **Find cycles and hotspots:** which files need each other in a circle, and which ones are used a lot, long and changed often.
- Both also come as text, with `overfly --layers` and `overfly --report`.

### Follow one process

A **flow** lays one process over the code: a few parts, the steps between them, and nothing else. Each part opens into its real lines. Describe a process to your AI and it draws the flow, only with steps that the code proves.

<img src="docs/flow.webp" width="100%" alt="The flow 'A page view is counted' in Umami: from the web request through the front door to the database, with the line of code behind each step">

- **Who calls whom, in order:** a sequence from the first request to the answer.
- **States:** what an order or a job goes through, and the lines that change it.
- **When it happened:** a timeline of a feature or of your releases, with every date from git.

Move the boxes and change the words by hand, and save a drawing as a picture without any code in it.

### Watch it run

**Play a scenario** follows what a function sets off, step by step. In Python, JavaScript, TypeScript, Java and Rust you can run it for real and go through it forwards and backwards, with the actual values. Your AI can build a scenario from what you say should happen, and only you press Run.

<img src="docs/run.webp" width="100%" alt="A recorded run of a small shop: the step where a pen is added to the cart, with the values it received, the lines that ran and the timeline of the run">

### Review, change and explain

- **Review changes:** `overfly --changes` shows your uncommitted work on the map, and `overfly --changes main` compares with a branch.
- **Edit code** in its card. You see the change before it is saved, and you can undo it.
- **Ask a question:** your AI writes an answer, or a story that shows you round the map. Under each sentence stands what Overfly itself found in the code, and what the code does not show says "not proven".
- **Have a part explained** by any AI service with your own key, or by a model on your own computer. It is off until you choose one under **Explore**.
- **Keep or pass on a map:** `overfly --page` writes it as one file. That file has the source code in it, so mind who gets it.

[The manual](codemap/README.md) has all of it, and `overfly --help` lists the options.

<sub>In the pictures: <a href="https://github.com/umami-software/umami">Umami</a> for the layers and the flow, and a small sample shop that comes with Overfly's code.</sub>

## Connect your AI

Flows, sequences, states, timelines, answers, stories and scenarios are made by the AI tool you already use. Any tool that takes a local (stdio) MCP server will do. Many of them read it from a settings file, in this form:

    {"mcpServers": {"overfly": {"command": "overfly", "args": ["--mcp", "/full/path/of/your/project"]}}}

Others have a command or a form for it: fill in the command `overfly`, and the arguments `--mcp` and the full path of your project. Then ask in your own words, such as "Draw with Overfly how someone signs in".

## What to expect

- **Languages:** Python, JavaScript, TypeScript, Java, Kotlin, C#, Go, Rust, Ruby, PHP, Swift, C and C++, and Salesforce projects.
- **Links are read from the code, not from a run.** A dashed link is a best guess, and some calls cannot be followed. The links were compared with other tools on a few Python, JavaScript, TypeScript and Go projects only. In other languages, expect more gaps.
- **Tested mostly on Linux in Chromium.** Safari, Firefox and Windows have hardly been tried, so reports from there help a lot.

## Is it safe

Your code stays on your computer, and opening a project runs nothing of it. Overfly runs your code or changes a file only when you press Run or Save. The page answers on your computer only, and other websites cannot use it. The page does load its two typefaces from Google Fonts, and if you choose an AI to explain code, the parts you ask about go to that AI. An AI tool that you connect gets the code it looks up in the map. [What is guarded and what is not](codemap/README.md#is-it-safe).

## Inspired by

The way Overfly zooms, and much of its look and sound, follow [Continuous UI for Generative Media](https://chuanqisun.github.io/continuous-ui/) by Chuanqi Sun, MIT Media Lab, 2026. Overfly brings that idea to code.

## License

MIT: you may use, change and share Overfly, also at work, as long as the copyright notice stays with it. The full text is in [LICENSE](LICENSE). Parts made by others are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
