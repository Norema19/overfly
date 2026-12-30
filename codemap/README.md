# Overfly, the manual

Turns a folder of source code into one zoomable page. Zoomed out, every folder and file is a small tile. Zoom in and a tile grows into a card, then opens into the parts inside it, down to the code itself. Names in the code link to their definitions.

Go to the folder of a project and type:

    overfly

The map opens in your browser. Leave the command running while you use the map, and stop it with Ctrl+C. `overfly path/to/code` opens another folder. How to get the command is in the [readme of the repository](../README.md); in a copy of it, `node codemap/overfly.js` does the same.

`overfly --page` writes the map as one file, `<name>-map.html`, and stops. That page opens without the command, and can only be looked at: running and changing code need the command. `-o other.html` names the file, `--name` gives the map another name, `--no-open` leaves the browser alone, and `--help` lists every option. `node codemap.js path/to/code` still works as it did: it writes the page and opens it.

You need Node.js 18 or later and nothing else. Opening a map only reads the code: nothing in it is run until you press Run or Save, and it is not sent anywhere, unless you turn on [explanations by an AI](#explained-in-plain-words) and ask for one. More in [is it safe](#is-it-safe). The page asks Google Fonts for its two typefaces and falls back to system fonts when offline.

A large project is read on several processor cores at once. When reading took more than a second, what was found is also kept on your computer. The same project then opens much faster: at once when nothing has changed, and after an edit only the changed files are read, and links are followed again only in the files that can see the change. The result is the map that reading everything gives. A change to a file such as `index.ts` or `lib.rs`, or to the project's settings, can mean that all links are followed again.

What is kept are names, comments, signatures, links and the shape of the code, not its full text. It is in `~/Library/Caches/codemap` on a Mac, `~/.cache/codemap` on Linux and `%LOCALAPPDATA%\codemap` on Windows, or in the folder that `CODEMAP_CACHE` names, and takes about 175 MB for a project of half a million lines. Projects not opened for 30 days are removed when another one is kept, and you can delete the folder at any time. `--fresh` reads everything again.

To see several services or repositories on one map, name all of their folders: `overfly ../orders ../payments ../shop-web`. More in [several services](#several-services).

A page in a file contains the source code, so share it only with people who may see that code.

## Is it safe

The map can change files and run commands, so it matters who can ask it to.

- **Opening a project runs nothing of it.** The files are read as text. git and Cargo are asked which files there are, without the watchers, filters, hooks and compiler settings that a project can bring along. Running a scenario or a test does run the project's code, with everything you may do yourself, so do that only with code you trust.
- **Other websites cannot reach it.** The page answers on this computer only, not on the network. Every request that does something needs a key that is made anew at each start and is only in the page, and a request from another website is refused. The page cannot be shown inside another page.
- **Text in the code stays text.** The browser is told to run the script of the map and nothing else, so a name or a comment made to look like a script does nothing.
- **An AI only gets code when you ask it to explain some.** None is chosen at first. Keys are kept on this computer and go only to the address they are for. See [explained in plain words](#explained-in-plain-words).
- **What it does not stop:** programs that already run on this computer can open the address too, also those of other people who are signed in to it. On a computer you share, use `--page`.

## Languages

Python, JavaScript, TypeScript, Java, Kotlin, C#, Go, Rust, Ruby, PHP, Swift, C and C++.

Salesforce projects as well: Apex classes and triggers, flows, validation and workflow rules, Lightning web components, Aura components and Visualforce pages. See [Salesforce projects](#salesforce-projects).

## Reading the map

**On the screen at the start:** the map of your code without its tests, the zoom buttons at the top left, a field to find a name, and three menus. Point at a line in a menu to read what it does; its key stands beside it.

- "Explore" has the tools: where to start, the list, details, a route, scenarios, flows, changes when there are any, AI explanations, and a link to this place.
- "View" says what shows on the map: one kind of part lit up, tests or not, the space between the parts, what pointing does, colors and sound. "All buttons in the bars" puts the tools back in the bars at the top and the bottom, and is remembered.
- "Help" has "Marks and keys", also the ? key, which explains every color, line and sign that this map can show and lists every key. It also turns the tips on and off.

**Where you are.** The line under the map is the path from the project down to the part you are in, as arrows that point into each other. The color tells the kind: project, folder, file, type, function or something else ("Marks and keys" shows which is which). Click an arrow to go back to that level. When the path is too long for the line, the levels in the middle fold into one arrow, such as "… 6 folders": click it to see them and go to one. During a scenario the path stands at the top, because the bar at the bottom then has the path of calls.

What you switch on, such as a route, shows at the top with a cross to switch it off. While tests are hidden, "Show tests" stands there and brings them in with one click. A key that has nothing to work on in this map says why.

**Tips.** Now and then one short line appears at the bottom, at the moment it is of use: how to get out again when you first went in, what red or a lock means when you first point at one, a route when you have looked up two parts. Each tip shows once. "Tips" under "Help" turns them off.

- Parts stand in reading order: what is on the left uses what is on its right, or above and below it in the same column. Start at the left and end at the foundations. This holds for folders, files, types and functions.
- Parts that many others use get a strip of their own, "Used by many". Parts with no links to the others stand among them, below the parts that have links or in a column at the right. Inside a file or type, variables are on the right.
- "unused" stands on a file, or on a function or type that others cannot reach, when nothing in the project uses it, tests included, and its name is written nowhere else. Files that normally stand alone, such as documents, settings, scripts, examples, migrations, tests and whatever a framework starts, do not get it. "Light up" under "View" keeps all of them bright. Something outside the project can still use them.
- Links are wires that run in the gaps between the parts, in straight pieces with round corners. No wire passes behind a part it does not belong to. What one part uses leaves it as one wire that branches, and where many parts use the same one their wires join on the way to it.
- Only the main links are bright: for each part the strongest one out and the strongest one in, and at most 48 in one place. The others are faint, a crowded place shows fewer of them (none above about 50 parts), and links to widely used parts are hidden. Point at a part to bring up all of its links. Where even the main links would tangle, only those that are easy to follow stay, strong and short ones first, and the heading above the parts, if there is one, says how many, such as "29 of 207 links". Move the spacing slider to the right and the others come back as there is room for them. A pink link runs backwards, against the order, which often means two parts depend on each other.
- When you point at a part, its card grows to the side where it covers least of the parts it is linked to, and its wires start at the edge of the card and go round it. Wires to parts outside the open file or type leave by its border.
- In a crowded place a small tile shows only the name, and a folder ends in a slash. Point at a tile and zoom once for the rest.
- What a folder is for comes from its readme, the description in its `package.json`, `Cargo.toml` or `pyproject.toml`, or the comment at the top of the file that speaks for it, such as `index.ts`, `lib.rs`, or in Rust `mail.rs` for the folder `mail`.
- The rows of what is inside a card are headed by how many there are: "all 6 files", or "5 of 14 parts, zoom in to see all" when the card has no room for every one.
- Every part gets the same amount of room. The four small bars on a tile show its size, parts inside, uses and used by, compared with other parts of its kind.
- Zoom into a file and it breaks into documentation, variables, types and functions, each in its own area. A type breaks the same way into its fields and methods, and every one of them has its own card.
- Cards say more as they get bigger. Point at a part and zoom once for a glance, zoom on and the card goes on growing: numbers, what is inside, what it is linked to, the first lines of code, and then the part itself opens.
- A card can cover the parts that stand next to it. "Pointing" under "View" says what pointing does, and it is remembered. "Links first" is how it starts: pointing only lights the part and its links, so everything around it stays in view; the first zoom opens the card, the next one goes in, and zooming out closes the card again. "Card at once" opens the card as soon as you point, and it grows if you stay on it. "Make room" opens the card at once and the parts beside it step aside, each along its own row or column, and come back when you leave. A part that has nowhere to go stays under the card. "Links, then room" does both.
- Point at any card or name and zoom in: that card grows and opens while the rest of the map stays still. Keep zooming to go from folder to file to type to method to code, with no clicks. Zoom out to step back the same way. A long scroll stops at each card. A card that has begun to shrink closes by itself when you stop, and one that is on its way cannot be clicked through. A growing card stays between the bars: it moves up or aside into the free space before any of it is cut off.
- "Space" under "View" sets the spacing: how far apart the parts stand. Move it to the right and the tiles keep their size while the gaps between them grow, up to three times, so the wires are easier to see. The order of the parts stays the same. When a place no longer fits the screen, drag to move around in it, or hold Option (Alt on Windows and Linux) or Shift and scroll in any direction. Scrolling without a key always zooms. Zoom out once to see all of it, and zoom in once to come near again. The first stop to the left is the compact map, and your choice is remembered.
- Red marks a part that many files depend on.
- The dots on those links are real places in the code. The links take turns, so there is only one label to read at a time: while one dot leaves, the next one sets out. First come the parts that use this one, then what it uses, in the order of the code. When every link has had its turn, each goes again with its next place, and the link whose turn it is stands out a little. Point at a link and it goes at once, while the others leave.
- A dot stops on its way until there has been time to read its label, and stays there while you point at the link. The label says where the dot comes from and where it goes, such as `checkout → tax_rate`, and under that what it carries. It stays with the dot all the way. It never stands on the card you are reading, and turns see-through over any other card. Two labels never cover each other: the later one waits. A call goes once, from the caller to the function, and its label shows both sides: "in" is what the function receives, such as `country: cart.customer.country`, and "out" is what it returns, such as `float`. When the code does not name a type, "out" shows what the function's own `return` lines say. When neither says it, that row is left out. A dot in the "Given back" color is data that is only read, on its way to the code that reads it. A dashed label is a best guess.
- "Details" opens the sidebar with everything about one part: how it compares, its biggest parts, what it uses and what uses it. The button on a card opens that card there, and "Details" under "Explore" opens or closes the sidebar for the card you were just on, or for the place you are in. The D key does the same.
- The arrow keys go from part to part: the nearest one on that side lights up with its links, as if you pointed at it, and an open sidebar goes along. With Shift, an arrow only goes to parts this one is linked with. Enter goes in, Escape goes out and leaves you on the part you came from. Space shows the card, and with a card open the arrows go from card to card. Plus and minus zoom the part you are on. In code, the arrows go to the names that lead somewhere, Enter follows one, and where there is no such name they move the code. The mouse takes over as soon as you move it.
- Command + [ goes back to the last view and Command + ] forward again (Ctrl on Windows and Linux), as in most editors. So do the arrows beside the zoom buttons, the side buttons of a mouse, and Backspace. Going in, going out, following a link and jumping to a name each count as one step.
- "Copy a link" under "Explore", or the K key, copies a link to the place you are at: the part, how far in, the line of code, and what is in the sidebar. The address of the page always holds the same link, so reloading keeps your place. When a part has gone from the code, its link leads to what held it. To come back, open the link in a browser, or paste it in "Find a name". A link to a page on your disk works on your own computer. In an app that shows the page in its own pane there is no address to open: there K copies a short link for "Find a name". The same folder gets the same address each time, as long as that address is free, and the link works while the command runs.
- "Tests" under "View", or the T key, switches the tests on and off, and so does "Show tests" at the top. At the start they are hidden and the map shows only the code: no tests on the map, in the list or in the search, the code gets their room, and numbers such as "used by" count only code. Your choice is remembered. Until you make one, tests come in by themselves where they are what you look at: with `--changes`, in a recorded run that goes through them, and at a link to a test. A file is a test by its name or folder, and where a name can also mean something else, such as a folder called `test` or `spec`, only when there are real tests in it. In Rust, the test modules and functions inside a file go too. Examples and documentation stay. You can still run a test as a scenario while the tests are hidden.
- "List" under "Explore", or the L key, puts all files, types or functions in one table. Sort it by "Used by" for what most depends on, by "Lines" for the largest, or by "Links" for what is tied to the most other parts. Click a column again to turn the order round. Point at a row to see where it is, and click it to go there: the list stays open, so you can go down the rows one by one. "Details" shows the part you are at instead. Tests and examples are left out until you ask for them.
- Point at a link for what passes along it, zoom in to [look inside it](#inside-a-line), and click it to list every place. Each row goes to the line of code. All of this is read from the code as written, not from running it. Calls written without brackets, as in Ruby, show "…" in place of what is passed.
- "Sound" under "View" turns on sound: zooming ticks like the knob of an old radio, one by one when you turn slowly and in a quick row when you turn fast, with a thump and a ping when you arrive at another level, higher the deeper you are. It is off at first, and your choice is remembered. A browser keeps a page silent until the first click or key, so after opening a map the button can say "Click to hear". While an action plays, each step has a ping, higher the deeper it is, and a softer one when a result comes back.
- "Colors" under "View" sets the style: dark or light, each warm, cool or with high contrast. The map starts dark and warm. "Like this computer" follows the light or dark setting of your computer. Your choice is remembered. A sketch keeps its blue in every style, so that nobody takes it for real code.
- Drag the left edge of the sidebar to make it wider or narrower. The width is remembered, and a double click on the edge resets it.

## Inside a line

A line can be zoomed into, like a part. Point at one and zoom: it opens into the lines it is made of. This works for the lines of the part you point at and for the quiet ones that are always there, also those to a database, a queue or another tile at the edge.

- A line is a bundle: it opens into the few lines it is made of, and each of those is a bundle again. They follow the way the code is built: everything that goes to one folder is one line, inside it are its files, then types, then functions, and last the single places in the code. For a database they are its tables, then what is done with each. When many places use one function, its line splits along the code that uses it.
- You see one level at a time. Its lines fill the card, and no level has more than eight, so there is nothing to scroll. The most used come first, the others go together as "30 more", which opens in the same way. "login + 6" at the side is one function and six others.
- Point at a line and zoom: its band grows to the whole height, the others leave, and its own lines spread out. Only the band you go into opens. When you stop zooming half-way, it goes on to the level it was going to.
- At the top stands the way to where you are, such as "All > Cart > Cart.customer". Click a name to go back to it. Zooming out goes back one level at a time.
- The last level is one place: at one side the element that sends, at the other the element that takes, and between them every value on a strand of its own, such as `coupon: 'WELCOME5'`. What comes back runs the other way. Each element is the tile it has on the map, without its code. That also goes for what comes in and what is outside: an endpoint, a command, a queue or a table, in its database. The two have the same size, and each strand starts with a dot at one of them and ends with its arrow at the other.
- Words too long for a strand, code that is shortened there (`{…}`, "a function") and every recorded value are a small element on it, with their start. Zoom on at it, or click it, and it opens into a card with all of them, as they are written. Drag a card that is longer than the screen, or use the arrow keys. An element grows above the card of the line, which stays as it is.
- Each tile stands in a box for what holds it. The colored arrows on the box say what that is: its folders, its file, its type, in the colors of the path under the map. When they do not fit, the first ones fold into one. Click an arrow to go to that part on the map.
- If the page has a recorded run, the strands carry its real values, one call after another. Point between the two elements to hold one. Opened, a value with parts is written out line by line. "Left out, so its usual value" is an input that the call does not give.
- Zoom on at an element, or click it, and it does what it does on the map: the tile grows into its card, and the card opens into the code, with the line marked. It grows as far as you zoom and stays there. You do not leave the line: its card stays behind, where it was. Code that is larger than the room is moved by dragging, with the arrow keys, or by scrolling with Shift held. Of a database table you see the fields. Zooming out brings back the two elements. "On the map" leaves the line and goes to that code.
- Point at a part inside an opened element and zoom on, or click it, and that part opens too, down to the code. Zooming out goes back the same way.
- Click a line to go into it. The up and down arrow keys go to the band above or below on the same level. Zooming out of the first level closes the line again, and so do Escape and a click beside it. "List" shows the same places in the sidebar.

It is read from the code like the rest of the map, and a dashed line is a best guess here too. Imports are only counted, unless there is nothing else.

The same works on the line of a step in a drawn flow and on a message of a sequence: it opens as one wire between the code that does the step and the code it goes to, with what is handed over, the line that does it and what comes back. With the layers on, the arrow between two layers opens as all that the one uses of the other. The lines of a sketch open [in their own way](#sketch-an-idea-that-has-no-code-yet). Those of a state machine, a timeline and a Salesforce flow do not open yet.

## Who may use what

Every type, function and variable says who may use it. The map follows the rules of each language, also where nothing is written: a Java method without a word is for its package, a C# or Apex one is private, and in Go the capital letter decides.

- **On a tile:** a full lock is for its own class only. An open-faced lock is for its subclasses too. A ring is for its file, package or module. No mark means that everyone may use it.
- **Inside a class or a file:** types and functions share one area. The mark says who may use a part, a badge says what sort of type it is, and a dashed mark is for a method that subclasses write.
- **On a card and in the sidebar:** the word and what it means, such as "protected: its package, and subclasses". The sidebar also says when the class around it is narrower than the part itself.
- **A custom is not a rule:** `_name` in Python and JavaScript reads "private by custom", since the language stops no one.

**Apex** classes and triggers also say which records they see: `with sharing`, `without sharing` or `inherited sharing`. Where nothing is written, the map says what that means: the parent class decides, or the API version in the `-meta.xml` file (from version 67 on it means `with sharing`).

**Interfaces and abstract classes** are drawn with a dashed mark, and so is a method that is only named there. A method that writes one out has a filled mark. Point at either one for the wires between them, or click "implements", "written out in" or "overridden in" on the card. In Go no type says that it implements an interface, so the map compares the methods: "fits" means that it has all of them, with the same inputs and results.

**Helpers** are functions that only their own class or file calls. They carry a dot in their mark, their card says who calls them, and the sidebar of a class or file lists them. Functions that are open to others, but that nothing else in the project calls, are listed apart. Tests do not count as callers. Where a function could also be called through an interface, by a library or at a place that could not be followed, the map says so and does not call it a helper.

**Methods with the same name** stay apart. An interface's method and each class's version of it are parts of their own, called by the type they are in: `Shop.price`, `Real.price`. A call goes to the one of the type that the code names: through a `Shop` to `Shop.price`, on a `Real` to `Real.price`. When one type has several methods of one name, the map looks at how many values a call gives and of what kind, as the compiler does, in Java, Kotlin, C#, Apex, C++ and Swift. If two still fit, the link is a best guess. In C#, `int IShop.Price()` counts for that interface only.

What it does not see: access given in other ways, such as `friend` in C++, `__all__` in Python, `exports` in a `package.json` or Java modules. An interface of a library is not on the map, so a method written for one has no wire to it.

## System types

The map shows what kind of thing each part is, and what lies outside the code.

- "Comes in" at the left edge holds what starts the code: endpoints, commands and schedules. "Outside" at the right edge holds what the code reaches: databases, caches, files, queues, HTTP requests and email.
- Every element there opens when you zoom into it. It holds each thing it stands for: every endpoint, command, job, service or table. Zoom into one to see the code that belongs to it: the function that answers an endpoint and what it goes on to reach, who sends a job and who handles it, who reads and writes a file. The card says what is known: where it is written, what it takes, what it reads, writes and sends, and when no place was found that sends or handles a job. Endpoints of many files stand together by file. In code that you open this way, the lines that use the outside are marked.
- Each area of the map is a panel with a border and a ground of its own: blue for "Comes in", teal for "Outside" (green in the two cool styles), and the main color of the style for the code in between.
- The color says the direction. Blue comes in, violet is stored, lime is handed to a queue, and teal (green in the two cool styles) goes out. The icon says the type.
- A tile has a badge for each type inside it. The number counts endpoints, commands or schedules, and for the other types the functions that use it. A tile with little room shows only the icons.
- Zoomed out, endpoints are grouped by folder or file. Inside a file every address has its own tile, and so has every table the code names.
- Inside a file, a wire to the right can also mean that an endpoint gets there through other files. The card says through what. On a small tile, such a type has a badge without a fill.
- A dashed tile is a request to an address the code only knows while it runs. A dashed role is a guess from a name.
- Grey icons are roles inside the code: controller, service, data model, UI component, configuration and test.
- Pick a type in "Light up" under "View" to keep it bright and dim the rest. The numbers are for the place you are in.
- Point at a tile at the edge and zoom once for a list of the places it is tied to, and click it to see them all in the sidebar. Zoom into a tile on the left to go to the code it starts.
- "Find a name or text" also finds addresses, tables and services. The very name you typed comes first, code comes before its tests, and below the names stand drawn flows, sketches, answers and stories with that title, and lines of the code with that text.

Types are recognized from the common libraries of each language, listed in `libraries.js`. A library that is not on that list, or routes and queries that a project builds in its own way, are not recognized. Neither are queries kept outside the code, such as the table names in MyBatis XML files.

## Several services

A project made of several programs, such as a Spring Boot system with one folder for each service, gets one part for each service on the map. So does a set of repositories: name their folders behind the command, or the folder that holds them all.

- A service has its own name, and its card says what it is built with, its port, the path it answers at and, for a gateway or a config server, its job.
- A teal wire (green in the two cool styles) is one service asking another over the network. A lime wire is a message through a queue or topic. The dot on it says which address or which topic, and from which method to which.
- A request through a gateway is followed to the service behind it, by the routes of that gateway.
- Playing a scenario goes on from one service into the next: "over the network: GET /owners/{ownerId}", "once the message is read from orders".
- Each service has its own database tile, unless the settings of two of them name the same database.
- Names are kept apart. When two services both have a class `Account`, a link never goes to the one of the other service.

What is read for this, next to the code:

- Spring settings (`application.yml`, `bootstrap.yml`, `.properties`, profiles, and the files that a config server hands out), Docker Compose, nginx routes, the proxy settings of Angular, OpenAPI files, and build files such as `pom.xml`, `build.gradle`, `package.json`, `go.mod` and `.csproj`.
- In the code: Feign clients and other declared HTTP clients, `RestTemplate`, `WebClient`, `RestClient`, and the common request libraries of the other languages, with the address put together from constants, fields and settings. Kafka, RabbitMQ and Spring Cloud Stream, by the name of the topic or queue.
- Channels in Rust: from `sender.send(id)` to the `recv` that waits for it, and from `notify_one` to `notified`. Overfly follows the channel from where it is made, through variables, inputs and fields. When more than one channel comes together in a place, the link is a best guess.
- Tables of functions in Rust: from the place that takes a function out of a table and calls it, to each function in the table, with the name it is kept under. Rows inside a macro count too (`rows![PotStart => |pots, params| pots.start(params)]`). When two tables share a function type, the links are best guesses. A name that a window sends, such as `call('pot.start')`, leads straight to the function that answers to it. That also works when the name goes through helper functions first, or through a function that a component gets as a property.
- A Unix socket: when a project opens only one, connecting to a socket is a best guess for that one. It proves no step.
- Names over a bridge: `invoke('ask')` in the window of a Tauri program goes to its `#[tauri::command] fn ask`. A request that Rust code knows by a name, such as `AgentAsk = "agent.ask"`, goes from where that name is sent, as in `stream("agent.ask", ...)`, to the one `impl ... for AgentAsk` that answers it. The function that gets the name has to come to a socket or the like, or be called something like `call`, `send` or `request`.
- What Spring runs before a handler: the `@ModelAttribute` and `@InitBinder` methods of its controller, of the class that one extends, and of a `@ControllerAdvice` that covers it. A handler "first runs" them, with what each prepares and when it is skipped, and a flow can start with them. In the numbers of who uses a method they are named apart, since no code calls them.
- Passwords, keys and tokens in those files are skipped. Of the rest, only names, ports, addresses, topics and kinds of database go into the page, not the files. `.env` files are never opened.

What it does not know: addresses and topics that only exist while the program runs, such as those in environment variables or a remote config server, services whose code you did not give it, and links through a shared table. A link is dashed as a best guess when only the path is known, not the service. `--changes` works on one folder at a time.

## Route between two parts

Pick two parts, and the map lights up how one reaches the other: from a button to a table, for instance, through the services in between.

- Press "Route" under "Explore", or the R key, and click two parts on the map. With the keyboard, go to a part with the arrows and press Enter to pick it. Zoom in as you always do to reach a function, a table or a tile at the edge. You can also type a name in "From" or "To". The sidebar of a part has "Route from here", or "Route to here" for a table.
- The parts on the route are framed and numbered, the links between them say what happens there, and all the rest is dimmed. A part that is still closed can hold several steps, such as "2–4". Zoom in and they come apart.
- The sidebar lists the steps: the call, the web request, the message or the table, with its line, and the condition that stands before a call. Click a step to go to it, or its line to see the code. "See all of it" goes back to the whole route.
- When there are more ways, "Routes" offers up to five, the shortest first.
- When the first part does not lead to the second but the second leads to the first, it says so and shows that. When neither leads to the other, it shows the part that sets off both, or the table that both use.
- A route goes over calls as long as it can. Where no call leads on, it takes weaker links, such as an import or a field that points to another table, and says that these do not prove that one sets off the other. A dashed link is a best guess.
- The cross closes only the sidebar, so you can look around while the route stays lit. "Close route" or Escape takes it off the map.

The route is read from the code, not from a run: it is a way the code can go, not one it always goes. It stops where the map has no link, such as a web address that is put together in a way the code does not show, or a function that is only called by name while the program runs.

## Cycles and hotspots

**Explore**, then **Cycles and hotspots**, answers two questions about code you do not know yet: what cannot be understood on its own, and where to be careful. The overview in the sidebar leads there too.

**Cycles.** In a cycle a file uses another one that, over one or more steps, uses it again.

- Click a cycle to see it on the map: its files are framed and numbered, and the links between them are lit. The sidebar has each step with its line in the code. Click a file to go to it, or a line to see it in the code.
- When many files are tied together, the sidebar shows up to twelve cycles in the group, the shortest of each kind first, and then lists all the files.
- In Python, JavaScript and TypeScript, a step is an import of the other file. In C and C++ it is an `#include`. In other languages it is any sure link: an import, a call, a type or a parent. Those languages allow it, so there it only means that the files belong together.
- It tells how firm a cycle is: imports at the top of each file, one that only happens later (inside a function), or one that is only for types and is gone when the code runs.
- **Folders** go round when files in one use the other and the other way round, also when no single file does.
- **Perhaps** has the cycles that only close with a best guess. That step is dashed, and these are not in the number at the top.

**Hotspots.** A file is one when it is among the first in this project in at least two of three ways: used by many other files, long, or changed often in the last year. The page names all three numbers, with the ones that count in bright letters, and tells where "among the first" begins. On the map the hotspots carry their number. A hotspot is a place to read first and to change with care. It does not mean that the code is bad.

The changes come from git: how many commits changed the file in the year before the last commit. Commits that touch more than 100 files are left out. Only the numbers are kept, no names and no messages. Without git, the other two ways are left.

Tests and benchmarks do not count, and neither do best guesses. Folders beside the code with examples or documentation do not count either, unless nearly all of the code is in them.

To have it as text, for instance to compare two versions:

      overfly path/to/your/code --report

An AI that works with the map (see "Let your AI build a flow") can ask for the same with `find_cycles_and_hotspots`.

## The layers of the code

Choose "Layers" under "Explore" to see the project from far off, as its architecture. Each layer is one large part of the map. It says what it is for, how large it is and how often it changed in a year, what it holds, what comes in (such as endpoints), what it reaches outside (such as a database), and which of its files the other layers use the most. What uses something stands above it, and what is used stands below; layers that do not use each other stand side by side. "Layers ×" at the top, or "Layers" once more, brings the usual map back.

Zoom into a layer to see the usual map of what it holds, with all links, and further down to the code. Every name on a layer leads straight to that part. Between the layers stands one arrow for all links from one to another, with their number and what they are for. Click an arrow for each of its links with its line, and a layer for everything about it: what it uses and why, who uses it, and what comes in.

- **Go back up**, in bright pink at the left: a link from a layer to one above it. Neither of the two can then be changed without looking at the other. The name of a layer tells how many of its links do that.
- **Skip a layer**, dotted at the right: a link past a layer in between, though there is a way over it, because the upper layer uses it and it uses the lower one. Many projects do that on purpose, so these are quieter and have their own count. Where there is no way round, nothing is called a skip. The map has the four strongest at each side, and the sidebar has all.
- Click a group in the sidebar, such as "infrastructure → application", to see only those links on the map, and each of them with its line. A click on one opens it there.

**What the layers are.** They are the folders of your project, taken where the code first spreads over several of them. The order is the one in which the fewest links go back up. It comes from the links alone, not from the names: a folder called `api` can stand at the bottom. When two folders use each other about as often, the sidebar says so, because then their order is nearly a choice.

**Described by your AI.** Overfly alone uses no AI for the layers: it reads them from the links. It cannot know what a layer is meant for. "Copy it for your AI" in the sidebar gives you the words to ask the AI you work with (see "Let your AI build a flow" for how to connect it). It then says which layers the project really has, with a name, what each is responsible for, its folders and files, and a few words for the arrows. Overfly refuses a path that does not exist and a link that is not in the code, and tells which files are in no layer yet. What an AI wrote has the mark "AI"; the files, the numbers and the links are always read from the code, also those that go against the order. It is kept in `.overfly/layers.json` and stays there when you look at the layers by folder or move one.

**When the folders mix everything.** With a folder for each subject, such as `cart` with its controller, its queries and its data, folders tell nothing about layers. The files are then sorted by what they do: screens, API, logic, data access and data classes. A route, a query or a mark such as `@Service` in the code decides that. Where only the name of a file tells it, it is a guess, and counted as one. A file that says nothing stands under "No layer found". The two tabs in the sidebar change between "Described", when there is a description, "By folder" and "By what files do".

**Your own order.** Move a layer with the arrows in the sidebar. It never hides a link: those that go against your order turn pink. When Overfly runs live, the order is kept in `.overfly/layers.json`, so that it can go into git with the project; "Let Overfly work out the order" takes it away. By hand it looks like this, from what uses to what is used, with folders side by side in one pair of brackets:

      {"at": "src", "layers": [["web"], ["orders", "payments"], ["store"]]}

`"by": "job"` sorts by what files do, and then the names are `Screens`, `API`, `Logic`, `Data access` and `Data classes`.

A link here is one file that uses another, counted once. Tests and examples do not count, and neither do best guesses. Some projects have no layers to show, for instance when nearly all files stand in one folder; Overfly then says why.

To have it as text:

      overfly path/to/your/code --layers

An AI that works with the map can ask for the same with `find_layers`, describe the layers with `describe_layers`, and keep an order that you tell it with `save_layers`.

## Flows drawn over the code

A flow shows one process, such as "A page view is counted", as a few parts with the steps between them. It lies over the map like a mask: all code that has no part in it is out of sight, and each part opens into its real code.

- Pick one with "Flows" under "Explore", or start with it: `overfly path/to/your/code --diagram "A page view is counted"`. The parts rise from the places where their code is on the map, and the steps play one after another, with a dot that travels along. The words of a step stand in its wire; point at one, or click it, to see only that step and all of its words.
- Zoom into a part as you always do. What the flow uses is framed and has the numbers of its steps; the rest of the file is dimmed. In the code, the line that does a step is marked and says where it leads. Click those words to go there.
- The sidebar has the steps, and under each the line of code that proves it. A step that the code does not prove is not drawn; the sidebar says which ones, and why.
- "On the whole map", in the sidebar of a part, shows that code among everything else. Escape, or the cross at the top, goes back to where you were.

### A flow as a picture

To put a flow in a document, on a slide or in a pull request, choose "Save as a picture" under "Explore" or at the end of the sidebar. You get the flow, the states, the sequence, the timeline or the sketch of the level you are in, and see it before you save it.

- **PNG** can be used everywhere. **SVG** stays sharp at any size. "Copy" puts the PNG on the clipboard, to paste it into a comment, for example.
- The background is light or dark, and the title can be left out.
- Words that have no room at their place in the picture are listed below it.

There is no code in the file, also not hidden inside it: no lines, no conditions, no addresses, no names of files, functions or tables that Overfly found. The picture has only what the writer of the flow wrote for people: the title, the names of parts, what they do, and the words of the steps. An answer of a decision that is taken from the code, such as `job.recv()` or `Allow`, becomes "case 1"; "yes", "no", "else", "each" and the like are Overfly's own words and stay. Those words can still tell something that is not for everyone, so read them before you share the picture.

In a timeline the dates come along, but not the commits, the tags or what they say. In a sequence the order, the frames and the waits come along, but not the conditions: a frame has the words that its writer gave it, or only says that a condition holds. Where the code leaves the order open, or can end before a message, a line below the picture says so. A sketch always has "SKETCH, NOT PROVEN" in its picture.

### From an overview into the flows inside it

A part can hold a flow of its own; it looks like the first of a few sheets. So a whole system can start as an overview of a few parts. Zoom into one and you see the flow inside it, with its own steps, and so on until you are in the code.

- The sidebar follows you: it has the steps of the flow you are in, "Play" plays those, and the line above its title leads back out.
- A step of the overview rests on the steps inside. The sidebar names them, such as "inside Counting visits: steps 3, 6 and 8", and a click goes there.
- In the file, such a part has `"flow": "<name of the other file, without .json>"`. The code of the part is then the code of that flow. Add `"code"` when the part is more than that, such as the folder of a service. Code that two such flows have belongs to the one in which it does something, and not to one that only leads to it. When both do something with it, it counts for neither.
- Each flow is a file of its own and also works alone. When something inside has to be repaired, the overview says so too.

### Decisions, loops and ends

A flow can also show how a process turns. These elements each stand for one line of a function, and zooming into one shows that line:

| `"kind"` | Looks like | Is in the code | `"when"` of the steps that leave it |
|---|---|---|---|
| `decision` | a card with points at its sides | an `if`, a `switch`, a `try`, `a ? b : c`, a `tokio::select!` | `yes`, `no`, a case or `else`, `works`, `fails` |
| `loop` | a card with a turning arrow | a `for`, a `while`, a `forEach` | `each`, `done` |
| `parallel` | a card with three lines | a `Promise.all`, a `go`, tasks that start together | nothing for what runs at once, `done` for what comes after |
| `wait` | a card with an hourglass | a sleep, a timer, waiting for a message | nothing |
| `end` | a round card | a `return`, a `throw`, the last line | nothing leaves it |
| `outcome` | a round card with a flag | a value that only one answer gives, such as `state = 'failed'` | nothing |

Everything else looks as it does on the map: code as a card with a thin border, and what is outside, such as an endpoint, a database or a queue, in its own color.

In the file such a part has `"code"`, the function it is in, and `"line"`. A step from it is drawn only when it runs after that answer, so a "yes" cannot lead to what the code does for "no". When the name of a decision asks the opposite of the condition, such as "Website known?" for `if (!website)`, add `"opposite": true`. What a `try` tries comes before its decision. When a line has several outcomes, `"value"` is a word of the one that is meant.

A step from the last part in a loop back to the loop shows that it goes round again. It is drawn in the color of the loop, and only when nothing on that way leaves the loop first.

### People, waiting, and what happens later

- **A person who acts** is a part with `"kind": "person"`. A step from it is proven by the line that takes in what they do: a button, a form, a key, a command or a question in a terminal. A step to it is the answer, or a line that asks for something, such as the button itself. A web address alone does not prove a person, because a program can call it too.
- **Work that is put aside** is a step to a table, a queue, a cache or a file, and a step from there to the code that reads it again.
- **A wait that ends** has a step from the code that sends the message to the line that waits for it. When that line is one of several in a `tokio::select!`, the step goes to the decision "whichever comes first".
- **At another time** is `"later": true` on a step, such as the merge that a person asks for days after the start. The step gets a dashed line with the word "later". Overfly refuses it when the code of an earlier step leads there by itself.

Overfly also points out what looks unfinished: a decision or a loop that leads nowhere, a loop that never goes round, a decision that asks about the result of a part it is not connected to, and a step that nothing before it leads to.

### What something goes through: its states

An order is open, then paid, then sent. Such states, with the changes between them, can be drawn over the code as well. Each state is a card with round corners, and each arrow is a change. A dot is where a new one begins, and a state with a double line is one that nothing leads away from. "Any state" stands for a change that the code makes without looking at what it was before. It is also used where the code only rules some states out and the field can be empty as well; the change then says which it was not.

Zoom into a state and you see the functions that lead into it and those that lead on from it. In their code, the line that makes the change is marked, and so is the line that looks at what the state was. A part of a flow can hold states too, so you can go from an overview into the life of an order and from there into the code.

A change is only drawn when the code proves both ends of it. The new state is in the line that sets it, or in the line that hands it to a function that sets it, also when that function saves it with an `UPDATE`. The old one has to be certain at that line:

- through a check before it: an `if`, a `switch`, a guard that throws or returns, or the `WHERE` of an update
- through a list of what may follow what, such as `const NEXT = { open: ['paid'], paid: ['sent'] }`. The sidebar then names the lines that set the state as well
- through a library that says it: XState, AASM and Spring Statemachine

This works for enums, types made of texts, constants with one beginning such as `STATUS_OPEN`, and fields that hold texts, in all languages of the map. The sidebar lists under "Also in the code" which changes the code makes and the drawing leaves out. What it cannot see: a state that is only known while the program runs, a check that another function has made before, and changes made by other programs. Whether a list of what may follow is really asked before each change is for you to read.

### Who calls whom, in order: sequences

A sequence shows one request or command from its start to its answer. Those who take part stand next to each other, each with a line down. The messages between them go from top to bottom, in the order in which they happen. A dashed line is an answer, a bar shows how long someone is busy, and a dot travels along when you press Play. Zoom into a message and you see the lines of code that make it. Zoom into someone at the top and you see the code they stand for.

Each message is proven like a step of a flow, and so is its place. Overfly reads from the code what runs first, which is not always what stands first: in `send(wrap(order))`, the wrapping comes before the sending. A message in the wrong place is refused, with the reason. So is one that nothing before it leads to, and an answer that comes before the work for it is done.

Often the code does not settle the order, or not for every time. The drawing then says so with a frame around the messages, and you do not write these frames, they come from the code:

- `if` holds what happens only under a condition, with that condition. "Then it ends" means that nothing below it happens in that case
- `or if` and `otherwise` are the next parts of the same frame, for `else if` and `else`. The sidebar also names the conditions that failed before
- `each time` holds what a loop repeats, and `if that fails` what happens after an error
- `at the same time` holds work that is started together, such as in `Promise.all`
- `at its own time` holds what nobody waits for: a timer, a callback that something else runs, an `async` function without `await`
- `perhaps` holds what is not certain to run, with the reason, such as a macro in Rust that Overfly does not know, or a function that calls what it is given at several places

A list can be described on one line and gone through on another, as with `map` in Rust and Python, streams in Java, LINQ in C# and sequences in Kotlin. What such a list calls then runs "at its own time", unless the same expression goes through it, such as with `collect()`. When Overfly cannot tell whether something is such a list, it says "may".

In a loop, the order is that of one round. Two sides of a decision can both run there, in different rounds, so their order is left open. When one of them ends the loop, it comes last. When a round can leave a message out, what stands below it can be the first to run, and the sidebar says so.

The rule is that what Overfly does not recognise for sure is shown as not known. To check that, the tests hold what it says against small functions in seven languages that were really run.

The sidebar also names what can end the code before a message: a `return` or a `break`, an error that is handed on with `?` in Rust or `try` in Swift, or a macro such as `ensure!`. It names the nearest one. When a message is in something handed to a function of the project, and that function can end before it runs it, that is named as well. An exception that a called function throws is not named.

A message for which the order stays open is also marked in the sidebar, with the messages it could come before. A call that nobody waits for has an open arrowhead, and cannot get an answer.

This works in all languages of the map. What Overfly cannot see: when a library runs a function that it is given, unless it is a well-known one, so that is "at its own time". Work that a thread is started with, such as `Thread(target=send)` in Python, is not followed. A sequence can have up to 12 who take part and 60 messages; three to seven of them read best. A part of a flow can hold a sequence as well.

### Let your AI build a flow

Overfly has a server for AI tools (MCP). With it, an AI can look up what the map knows and build a flow out of that, and out of nothing else. Add it once, in the folder of the project. For Claude Code:

      claude mcp add overfly -- overfly --mcp

In another tool, such as Cursor or VS Code, add a local (stdio) MCP server with the command `overfly` and the arguments `--mcp` and the full path of the project. Then describe the process, for example: "Use Overfly to draw what happens when an order is placed." For an overview, ask for that: "Draw our system in five parts, each with its own flow inside."

The AI can search the code, read it, ask what a function calls and what calls it, and ask whether one piece of code leads to another. It can save a flow only when every part exists and every step is proven. What proves a step:

- a call that Overfly followed, at once or over functions in between; a best guess is not enough, and neither is only naming something
- making an object counts only when its constructor goes on to do something; filling in a record, such as `NewOrder { ... }`, proves nothing, because only what is done with it later is a step
- what an interface promises leads on to the code that carries it out, when there is only one in the project; with several, no step into one of them can be proven, so a step ends at the promise and a next one starts at the one that is meant
- a place where the code uses a table, a queue, a cache, a file or another service
- a web address, a command or a schedule that the code answers to
- a button, a form or a question in a terminal, for what a person does
- for a step back, the step that asked

When several places could prove a step, the AI has to say which function and line it means. Overfly checks that this line leads there. Whether the words of the step fit the line is up to the AI, and you can read the line in the sidebar. A step that is only an answer has `"answer": true`. When two parts of a project each have a table `plans`, a flow says which: `table plans in core/schema.sql`.

A saved step stays with the function and the call that proved it. When that call is gone, the step is refused, also when another line leads to the same part.

A refused step comes with the reason, such as "it is only a best guess" or "the other way round there is one", so the AI can look again. Links that only exist while the program runs, such as an address that is put together from settings, cannot be proven this way, so flows can have gaps. The proof is about the links: the names and descriptions are the words of the AI, so read them next to the code.

For states, ask for example: "Use Overfly to draw what an order goes through." The AI then gets every change of the state that the code makes, with its line, and a first draft to put into better words. The same rule holds: one change without proof, and nothing is saved.

For a sequence, ask for example: "Use Overfly to draw who calls whom when an order is placed." The AI can ask for all calls that a function sets off, in the order in which they run and with their conditions, and picks from those.

The server runs nothing of the project. It writes only flows, [answers and stories](#written-answers-and-guided-stories) and [sketches](#sketch-an-idea-that-has-no-code-yet). What the AI asks for, which includes code, goes to the AI you use, as with any tool that you let read your project.

### What a flow leaves out

A flow tells one story, and the code often does more. Once all steps are proven, Overfly looks at what else the functions of the flow do that lasts or that others notice: a row that is written or deleted, a file, a request, a mail, a message in a queue. It also looks for the other side of a decision that the flow shows only one side of. The AI can save the flow only when it has added each of these as a step, or has said why it is not shown.

The sidebar lists them under "Not shown", with the line and the reason. The reasons are the words of the AI, so read them: this is where you see that a payment was left out. In the file they are in `"left_out"`:

      "left_out": [{"what": "src/orders.ts#place > saveDiscount", "why": "Only for orders with a coupon"}]

When someone later adds such a line to the code, `--check-diagrams` tells it, as something to look at. The same goes for a flow that you write by hand: nothing is refused for it.

Overfly finds only what it can follow in the code for certain, up to five calls deep, and it does not list what is only read, except where the flow reads back a table that it wrote itself. With more than 15, it asks about the nearest 15 and says how many more there are.

### Changing a drawing by hand

Any flow, states, sequence or sketch can be changed without asking an AI. Open it and choose "Edit by hand" at the end of the sidebar or under "Explore", or press E (in the card of a piece of code, E changes the code instead).

- **Move a box:** drag it. The wires find their way again, a box never comes to lie on another one, and a thin line shows when it stands straight above or beside another. In a sequence you drag who takes part to the left or the right; the order of the messages comes from the code and stays.
- **Change words:** click a box, the words of a step or the name of an area. For a step you can click it in the sidebar as well. "Title and text" at the top changes the title and what stands below it.
- **Undo** or Ctrl+Z (Cmd+Z) takes back one change at a time. "Arrange again" lets Overfly place the boxes itself.
- **In a sketch** you can also add and remove parts and lines, see [Draw a sketch by hand](#draw-a-sketch-by-hand). "Edit" is at the top left, and nothing else moves when you move one box: the camera and the other boxes stay where they are, and so do the lines between them unless the box now stands in their way.
- **With the keyboard:** the arrows choose a box, Shift and an arrow moves it, Enter changes its words, and Escape leaves.

It is saved at once in the file of the drawing: in `.overfly/diagrams/<name>.json`, or for a sketch in `.overfly/sketches/<name>.json`. `layout` in it has the middle of each box, across in widths of a box and down in heights of one. When the file says something else by now than your page does, nothing is written over it. In a page that is a file, such as one made with `-o`, a change lasts only as long as the page is open.

**Your words do not prove anything.** What a step claims about the code cannot be changed here: who it goes from and to, the answer of a decision, and its line. The form shows that line while you type, so that you can keep your words true to it. When you change the words of a step, the sidebar says so and says what they were before; the file keeps that in `was`. A sketch stays "not proven", whatever you write.

When an AI saves the drawing again, the boxes stay where you put them. It is told which words are yours and to keep them, and it gets a warning when it writes over them.

### When the code changes

A flow is a small file in the project, `.overfly/diagrams/<name>.json`, so it can go into git. It keeps the line behind each step, and they are looked up again each time:

      overfly path/to/your/code --check-diagrams

A step whose code is gone is no longer drawn, and has to be repaired. A step whose line reads differently is still drawn, with a word to look again. Code that only moved is no news. The exit code is 1 when something has to be repaired, so this can also warn you in CI. You can write or change the file by hand as well: `overfly --diagram-guide` tells how.

These flows are not the scenarios of "Play a scenario", which are in `.overfly/flows.json` and can run your code. A flow is only a drawing, and nothing of the project runs.

### When it happened: timelines

A timeline shows how something came about: a feature from its first commit to its release, or the releases of a year. Its events stand on one axis of time, in rows such as "Releases" and "Payments". The same distance is always the same time, except where nothing happened for long: there the axis has a break, which says how long it was. Zoom in and the marks on the axis go from months to days to hours. Play goes from one event to the next.

**Git proves every event.** Each one is a commit or a tag of the project, and its moment is the one git has. Whoever draws the timeline never gives a date, and an event without a commit or a tag is refused. So is a commit that is not in the history of the code you see.

Zoom into an event and you see the code that is left of it: the pieces with lines that this commit wrote last, with those lines marked. A merge stands for all that came in with it, a tag for all since the tag before. If later work replaced everything, the event says that nothing of it is in the code as it is now.

Ask your AI, for example: "Use Overfly to draw a timeline of how payments came about." It reads the history with `read_history`, also that of one function, and saves with `save_timeline`. The file is `.overfly/diagrams/<name>.json`:

```json
{
  "type": "timeline",
  "title": "How payments came about",
  "lanes": ["Releases", "Payments"],
  "zone": "Europe/Amsterdam",
  "events": [
    {"name": "Paying by card", "lane": "Payments", "commit": "3f2a91c", "code": "src/pay.ts#charge", "say": "Only for the web shop"},
    {"name": "Version 2", "lane": "Releases", "tag": "v2.0.0"}
  ]
}
```

- `zone` is the time zone to show the times in. Without it, everyone sees their own.
- `code` names pieces that the event is about. Without it Overfly takes those with the most lines from the event, at most six, out of the 12 files that it changed most.
- `since` on a tag names the tag or commit to count from.

What to know: the moment of a commit comes from the clock of the computer that made it. Overfly cannot check that your words fit a commit, so the sidebar shows what the commit says next to them. After a squash there is only one commit left, and a copy with a part of the history (`git clone --depth`) proves only that part.

An outage, a meeting or a plan is not in git. Such a timeline can only be a sketch, see below, and the two never stand in one drawing.

## Written answers and guided stories

Ask your AI a question about the code, for example: "Use Overfly to answer in writing which orders are refused." You get one page beside the map: the answer first, then what stands behind it. Or ask for a story: "Use Overfly to make a story of one order, for someone who is new here." The map then goes from stop to stop, with a few words at each. Any AI that speaks MCP can do it (see [Let your AI build a flow](#let-your-ai-build-a-flow)). To read them, no AI is needed.

They are under "Explore", as "Answers" and "Stories", once a project has one. In a story, the left and right arrow go to the stop before and the next one, and Space lets it go on by itself. It stops as soon as you move the map. Between two stops the map goes one level at a time, with a short rest at each and a frame around the part it goes into next. Above the stops you choose how fast it moves and how long it stays. A click on the stop it is on its way to brings you there at once. A link to a place ("K") also brings back the story and the stop.

**A sentence is never called proven.** Overfly can hold a claim such as "place calls charge" against the code, but not a sentence. So the page keeps them apart:

- the words are by whoever wrote them, mostly an AI
- under each sentence stands what Overfly itself found in the code, in its own words, with the line. A click goes there
- a sentence with nothing in the code behind it says "Not proven", and why
- when an AI names something that does not hold, a call that is not there or a line that says something else, nothing is saved
- a line of comment is shown as "a comment says", because it tells what someone thought and not what the code does

Whether the words say the same as what was found is for you to judge. The page says so too.

They are files, so they can go into git with the code: `.overfly/answers/<name>.json` and `.overfly/stories/<name>.json`. Overfly looks up every claim again each time it makes the map. Lines that moved are found again, and what is gone says "Does not hold any more". `--check-diagrams` checks them as well, together with the flows, and ends with an error when something has to be repaired.

      overfly --answer "Which orders are refused?"
      overfly --story "One order, from the cart to the database"
      overfly --diagram-guide        how to write one by hand

"Copy as text" gives an answer or a story as Markdown, with the file and line of each finding and without lines of code. A page that you save with `-o` has the code of the project in it, as always.

## Sketch an idea that has no code yet

An idea, a plan or a system you only want to talk about can be drawn too, as a sketch: by hand, by your AI, or by both.

To begin one by hand, in any folder, also an empty one:

      overfly sketch
      overfly sketch "A supper club that cooks what is left"

This opens an empty page in your browser, ready to draw on. There is nothing to save: with your first change the sketch gets a file in `.overfly/sketches` of that folder, and each change after that is kept at once. The second form gives the sketch its title and its file a name, and opens that sketch when it is there already. A folder can stand behind it: `overfly sketch "A supper club" ~/ideas`. In your home folder sketches are kept in `~/.overfly/sketches`. When a folder cannot be written, Overfly says so before you draw.

The page works as long as the command runs. Press Ctrl+C to stop, and type `overfly sketch` with the name to go on; the address is the same each time, unless something else uses it.

To let your AI draw, describe it, for example: "Use Overfly to sketch a supper club that cooks what is left over." The same server does it (see [Let your AI build a flow](#let-your-ai-build-a-flow)), and it also works in an empty folder or without a project. Started in your home folder, it keeps sketches there.

**A sketch is not a flow.** Nothing in it is held against code, and it says so everywhere:

- it has the colors of a building plan, all its lines are dashed, and "SKETCH, NOT PROVEN" stands on the drawing at every zoom
- it is in a list of its own, "Sketches" under "Explore", and in a folder of its own, `.overfly/sketches/<name>.json`, marked with `"type": "sketch"` and `"proven": false`
- it cannot name code, a flow cannot hold a sketch, and a sketch that is put among the flows is refused
- when a step was refused as a flow and the AI draws it in a sketch in the same session, that step is red and says why it was refused, on the drawing, in the sidebar and in the file

A sketch opens still, with "Edit", "Play" and "Steps" at the top left: nothing plays and the sidebar stays closed until you ask for it. The file says with `"version"` which form it has, and an older Overfly does not open a newer form.

**Zooming in a sketch moves nothing.** Zoom in with the mouse on a part and it grows into a card, above a drawing that dims and stays where it is, until you can read all its words. There it stops. The percentage at the top says how large the parts are shown, so it does not change when you add one. On a line you get the two parts at one size, with all the words between them. A part with a sketch of its own goes on growing until you are inside that. Beside the parts and lines, zooming brings the drawing nearer and opens nothing. Zoom out, press Escape or click beside the card to close it. A click on a part opens its card too, and all of this also works while you edit: there a click on the card changes its words.

Otherwise it works like a flow: the steps play, there are decisions, loops and people, and with `"sketch": "<other sketch>"` a part opens into a sketch of its own.

A sketch can also be a timeline, of an outage or of what you plan. Then it has `events` instead of parts and steps, each with a moment that you tell: `"at": "2027"`, `"2027-02"`, `"2027-02-15"` or `"2027-02-15T10:05:00+01:00"`. An event can be a change, an alert, an action, a recovery or a plan (`"kind"`), and has its own color for it.

The AI gives you a link to a page with your sketches and none of your code. It is the same page as that of `overfly sketch`, so what you change there by hand is kept in the file. It works as long as your AI tool runs. A second link, to a small page in the cache folder of Overfly, is for later: it goes to the sketch when Overfly runs, and tells you what to type when it does not.

**You and your AI can change the same sketch.** Neither writes over the other without a word. When the AI wants to save a sketch that you changed since it last read it, nothing is saved: it has to read your changes first. When the file changed since your page was opened, by the AI or in another window, your change is not written and the page says so.

Only this computer can open the address, and only the page itself can change a sketch through it. It runs nothing and reads no code. As with the map, other programs and signed-in people on the same computer can open it.

A sketch can also be shown on the map of its project, or written to a file:

      overfly --sketch "A supper club that cooks what is left"
      overfly --sketch "A supper club that cooks what is left" -o supper-club.html

The first shows it on the map of the project when there is code. The second writes a file with only the sketch, to pass on. Once the idea is built, ask your AI to draw it as a flow: then every step is held against the code.

### Draw a sketch by hand

Press "Edit" at the top left, or E. An empty sketch is ready to draw on as soon as it opens. The toolbar stands at the top, and the line below it says what you can do next.

- **A new part:** double-click where it should stand, and type its name. On an empty page you can also press the big +. Or press "Part", "Person", "Database" or "Decision" in the toolbar, or drag one of them onto the page. A new part takes a free place, in line with the others when it is nearly so.
- **A line:** point at a part and drag from one of its + signs, or from its edge, to another part. Let go on an empty place and a new part comes there, connected. A press on the + makes the next part on that side. "Line" in the toolbar does the same with two presses. Out of a decision the first line says "yes" and the second "no", which you can change. A line needs no words: without them it only has its number.
- **Change:** click a part or a line, and a small form comes up where it hides the least of the drawing: for a part its name, what it does, its kind and its area; for a line its words, the answer, from where to where, its place in the order, and whether it happens at a later time. You see what you type in the drawing at once. It is kept when you go on with something else.
- **Areas:** type a new name under "Area" to make one. A part that you drop in an area belongs to it.
- **Take away:** "Delete" in the form, or the Delete key. The lines of a part go with it.
- **Undo and redo:** each action is one step. Ctrl+Z and Ctrl+Y, or Cmd+Z and Shift+Cmd+Z.
- **With the keyboard:** the arrows choose a part, typing changes its name, Tab goes through its form, Ctrl+Enter (Cmd+Enter) makes the next part, connected to this one. Escape closes the form, then lets go of the part, then stops.

Lines find their own way round the parts, and no part comes to lie on another. There is no free pen. Each change is written to the file of the sketch at once. When your AI or another page has changed that file in the meantime, Overfly asks which version should stay.

## Inside a database

When the code reads or writes a database, the map has an element for it at the right edge. Zoom into it to see what it holds: its tables, their fields and what points to what. All of it is read from the code, so no database is opened and nothing runs. If a project has no database, there is no such element.

- Tables come from SQL files and SQL inside the code, Prisma, Diesel, Rails, Laravel, Django, SQLAlchemy, SQLModel, MongoEngine, JPA and Hibernate, TypeORM, Sequelize, Mongoose, Drizzle, Entity Framework, GORM, Doctrine and Salesforce objects. Migrations are followed step by step, so you see the tables as they are at the end.
- When nothing in the code defines a table, you still see its name and the fields that the queries mention. The table says that this is all the code tells.
- Zoom into a table for its fields, the lines that define it, and the code that writes and reads it. Zoom on into one of those functions to read it there. "See it in the code" goes to the definition on the map.
- The ends of a link say how many there can be, as in any drawing of a database: a foot with three toes means many, a line exactly one, a ring and a line one or none. An object that holds another has a diamond on its side. A "?" behind a type means that the field may be empty.
- A link is dashed when it is a best guess: `session_id` fits a table called `sessions`, but nothing in the code says that it points there.
- Point at a table to see which fields link it to the others. A table that many others point to is red.
- More than about forty tables are put into groups: by package, by folder or file, or by the first word of their names. Tables with a name of their own go where most of their links go.
- "Find a name or text" finds tables and fields too, and the list (L) has a tab for the tables.

What it leaves out: tables whose name is only made while the program runs are counted, not shown, and of the same tables written for several databases only one version is shown. The sidebar says so.

## Salesforce projects

Point the tool at a project in source format (`force-app`) or metadata format (`src`): `overfly path/to/project`. It reads the files only and never connects to an org. `record/sample-salesforce/` is a small project to try it on.

**Salesforce flows.** A flow is drawn as a flow. Its steps run from left to right, a long one goes on in the next line like text, and each branch has a lane of its own. In this tool "your own flow" is a scenario that you make yourself, so these are always called "Salesforce flow".

- A wire carries the name of the outcome that takes it: the outcomes of a decision, "For each" and "After the last" of a loop, the paths of the start that run later. A red dashed wire is what happens when a step fails. A pink wire leads back, as at the end of a loop.
- A dot under a step says that the flow ends there, and for which outcomes. Steps that nothing leads to stand under "Never reached". Variables, formulas and the like stand under "Holds".
- Zoom into a step for what it does in words: the conditions of each outcome, the filters of a lookup, the fields that are set, what an action is given and what it gives back. Zoom on for the same next to the XML.
- "Read its steps" on a flow plays them one after another, and goes on into the Apex methods and the flows that it calls.

**When a record is saved.** One save can set off flows, triggers and rules, and nothing in the code says in what order. Click an object under "Comes in", or in "When a record is saved" in the sidebar, for the list in the [order that Salesforce documents](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_triggers_order_of_execution.htm): flows before the save, triggers before the save, validation rules, triggers after the save, workflow rules, processes, flows after the save. Flows with a trigger order follow that order. Where Salesforce promises no order, as between two triggers on one object, the list says so. It also says what each can save in turn, and which objects then start a list of their own.

**Links between the parts.**

- A trigger or flow is linked to every place that saves a record it listens to, for the same object and the same kind of save, as far as the code shows which object that is.
- Flows are linked to the Apex actions and flows they call, Apex to the flows it starts, and components and pages to the Apex methods they use.
- Apex does not care about capitals, and neither do the links.
- Saved records, platform events and screens come in from the left. Objects that are read or written, asynchronous Apex, platform events, named credentials, email and the platform cache are on the right.

**What it cannot see.** Only what is in the folder: automations that exist only in the org or in a managed package are missing. A record whose type the code only knows while it runs (`SObject`, `Type.forName`) has no link. A path of a flow is read from the conditions as written, and nothing is run. Assignment rules, duplicate rules, roll-up summaries and escalation rules also take part in a save and are not in the list.

## Playing a scenario

"Play a scenario" under "Explore" is one place for two ways to see what happens, step by step, on the map. Both use the same bar, timeline, step card and buttons, and the bar always says which of the two you are looking at.

- **Read from the code.** Type the name of a function, pick one of the suggested starts, or open any function and choose "Read its steps". Nothing runs. The steps are the calls the code makes, in the order they are written, so there are no values: the card shows what each call is given as it is written, and under which condition or loop it happens. This works for every language and on a page opened as a file.
- **A real run.** The code runs once and every step is written down with its real values. Python, JavaScript, TypeScript, Java and Rust, see below. From steps read from the code, "Run it for real" takes you there for the same function.

What to know about steps read from the code:

- Every branch is shown, an early return can end sooner, and code that waits or runs in parallel can finish in another order.
- A function's own steps are shown the first time it comes up. Later calls to it point there. At most about 400 steps are opened.
- A best guess, a method with several versions, and calls outside the project are named on the card.

## A real run, replayed

"Following one action" above reads the code. This runs it. The program runs once on your computer, a recorder writes down what the project's code did, and the map replays it: every function that ran, every line, and the real values. You can go forwards and backwards as often as you like, because nothing runs again while you look. Today this works for Python, JavaScript, TypeScript, Java and Rust.

    overfly path/to/your/code

While the command runs, the scenario bar at the bottom of the map can start runs. Type a command the way you would in a terminal, such as `python -m pytest tests/test_checkout.py::test_coupon`, and choose "Run it". The bar also offers the tests it finds in the project, and the commands you ran before. Commands start in the folder where you started `codemap.js`.

    overfly path/to/your/code --page --run "python -m shop mug=12.50x2 --member"

`--run` records one run and puts it into the map. With `--page` that is a file, which can be passed on. Give `--run` more than once for several runs. To try it: `overfly record/sample --run "python3 -m shop mug=12.50x2 pen=1.20x6 --member --coupon WELCOME5"` from this folder. For Java: `cd record/sample-java`, then `node ../../codemap.js . --run "mvn -q test"`. For Rust: `cd record/sample-rust`, then `node ../../codemap.js . --run "cargo test"`.

- The bar keeps to one row. In a small window, what is needed least goes behind the button with the dots.
- The timeline is the whole run from left to right, a slim strip with two levels so that the map has the room. The arrow at the end of the bar shows it in full, and that choice is remembered. Each block is one call, and the blocks under it are the calls it made. Scroll or pinch on it to zoom, drag to move, click to go there, double click a block to zoom to it. Shown in full and zoomed far in, every line that ran has its own mark.
- Long decimals are shown short: 34.739999999999995 is 34.74, and one third is 0.3333… with a mark for what was left out. Only the text is shorter. Point at the value or click it for all of it. When two values differ only far behind the point, they get as many digits as it takes to see that.
- The card on the right is the step you are on: what it received, what it gave back, and its code. Bright lines ran in this call, faint lines did not. Under a line is what it set. Click a value to see all of it, and a line number to go to that line. The x on the card, the "Details" button or the D key puts it away and gives its room to the map.
- The map shows the same step: the wire from the caller, the dot with the names of both ends, and beside the function what it received and gave back. The dot goes into a function once, stays there while that function makes its own calls, and comes back only when it is really finished. Those values stay as long as you are on the step, and Play gives a step with more to read more time. Parts that did not run in this run are dimmed.
- The view stays where it is while a function makes its calls, and moves only when a step can not be shown from there. When two functions are in one closed file, the name below it says who calls whom.
- Play shows as much as the detail setting next to it says: "Modules" (only when the run goes into another file), "Classes" (another class or file), "Main steps" (the start, what it calls, and what those call), "Every call" or "Every line". The setting is remembered. The arrow keys go one line forwards or back, and into calls. Shift with an arrow stays in the same function. The up arrow goes to the caller. Space plays and pauses, Escape closes the run.
- Files being loaded are passed over in one go. Click their block on the timeline to see them load.
- When a run ends with an error, "Go to the failure" jumps to the line where the error started. It is not there when the run ended well: an error that the code itself handled is no failure.
- "What it printed" shows the end of what the program wrote.

### One function, with your values

While the command runs, a function can be run on its own: any Python function, any JavaScript or TypeScript function or class method that its file exports, any Java method or constructor that is not private, and any Rust function or method, private ones too. Type its name in the scenario bar and pick it under "Run one function for real, with your values", or open the function in the sidebar and choose "Run it for real". In a replay, "Try other values" on the card does the same for the step you are on, filled in with the values it really had.

- Each input has its own line, with its type. Text goes in without quotes, yes or no is a switch, a number is a number.
- Anything else is written as Python, such as `[1, 2]` or `Cart(customer=Customer(name='Ada'))`. An input whose type is a class of the project starts filled in with that class and all of its fields, and the "Insert" buttons put a class of the project where the cursor is. Classes and functions of the project can be used by their name, whatever the function's file imports.
- An input left empty takes the default the code gives it. For a method, "on" is the object it is called on.
- "Run it" on such a run opens the form again with the same values.
- The function's file is imported the way Python does it, from the folder above its package. Use `--python path/to/python` when it must be another Python than `python3`, such as the one of a virtual environment.
- For JavaScript and TypeScript the other values are written as JavaScript, such as `new Cart(new Customer('Ada'))`. Without types, the form guesses from defaults and from names: an input called `cart` starts as a `Cart` when the project has that class. A TypeScript file is translated by what the project has: `tsx`, `esbuild`, Vite, or TypeScript up to version 6. With none of these, install one (`npm install -D tsx`). `--node path/to/node` picks another Node.
- For Java the other values are written as Java, such as `new Cart(new Customer("Ada"))`, and every input needs a value. The project is built first, with Maven or Gradle when it has them (the project's own `mvnw` or `gradlew` when present), otherwise with `javac`. Two helpers can be used in a value: `make(Cart.class, "items", list)` gives an object with those fields set without running its constructor, and `map("a", 1, "b", 2)` gives a map. "Try other values" uses them when it has to. `--java path/to/java` picks another Java.
- For a Java project the bar offers the tests too: `mvn -q test`, or one test with `-Dtest=Class#method`; with Gradle `test --rerun --tests "..."`.
- For Rust the other values are written as Rust, such as `Cart::new(Customer::new("Ada", true, "NL"))` or `Some(3)`, and every input needs a value. The `&` of a reference is added for you. The project is built by Cargo in a copy in the temp folder, which gets a test that makes the call, so your files are not touched. The first time the project's own code is built in full; packages that `cargo build` or `cargo test` made before are used again, on disks that can share files (APFS, Btrfs, XFS). Files beside the Rust project in the same git project, such as one that `include_str!` reads, are pointed at. An `async` function is waited for, with Tokio when the project uses it.
- For a Rust project the bar offers `cargo test`, and each test on its own. A project that sets its own `[profile.dev]` or `[profile.test]`, such as without debug information, keeps its packages as they are: only its own code is built with what the recorder needs.
- While something runs for longer than a few seconds, a line says what is being built and how long it has taken. A build may take up to an hour; the 10 minutes a run may take count from when the program starts.
- For a JavaScript project the bar also offers the tests: `npm test`, and one test file with the runner the project uses (Vitest, Jest, Mocha or `node --test`). A project of several parts, each with its own `package.json` or `Cargo.toml` in a folder, gets the tests of each part, with a command that runs them from there.

### Let your AI build a scenario

Say in your own words what should happen, such as "the bank does not answer twice, and the customer still pays once". Your AI looks up the functions, writes the steps, the values and what should come out, and skips what should not really happen. You read it, and you press Run. "Play a scenario" and then "Let your AI build it" gives you the text to paste to your AI. It needs the server that "Let your AI build a flow" describes:

      claude mcp add overfly -- overfly --mcp

- **Overfly checks what it writes, before it is saved.** Every function, input, class and name in a value has to be in your code, and the values have to be written in its language. What does not fit is refused with the reason, and nothing is saved.
- **Nothing runs until you press Run.** A scenario runs your real code. Overfly gives an AI no way to start one, and opening it runs nothing. An AI that may use your terminal could type the command itself, as with any command, so that is yours to allow there.
- **You see what it can really reach.** A table, a file or a web address that the steps can come to has to be mocked, or the AI has to say why not. Both stand on the first page of the scenario, under "What it can really reach outside". Overfly knows the usual libraries, not all of them, and follows the calls as far as the code shows them.
- **Values cannot reach out.** A value that reads a file, asks the web or starts a command is refused. That belongs in a step, where you can see it. This is a check on what is written, not a wall around the code that runs.
- **Each check says why.** The AI has to name the rule in the code or in your words that a check comes from. Read that: whether the rule is right is up to you.
- **"Read the way on the map"** shows the calls of the last step, without running anything.

      overfly --scenario "Bank is down twice"

opens the page on one. After that you can change any step by hand, as below. Your AI can change it again too, and is told when you did. When the code changes, `--check-diagrams` says which scenarios no longer fit. The checks work for Python, JavaScript, TypeScript, Java and Rust. A scenario that is a command, such as a test, is made by hand.

### Build a scenario by hand, with mocks

While the command runs, "Play a scenario" and then "Build it by hand" opens the scenario builder. It takes the whole window: your steps and mocks stand on the left, and the one you are working on is on the right. A scenario puts a story together out of your own code, and can skip the parts you do not want to run. It works for Python, JavaScript, TypeScript, Java and Rust. Your files are not changed. In the code and in the saved file a scenario is called a flow.

- **One function alone.** "Build a scenario" on the details of a function, or its name typed in the scenario bar, opens the builder with that function as the only step.
- **Choosing a function.** Type its name, take one of the suggestions, or use "Pick it on the map": the builder steps aside, you go to the function the way you always do, and click it, or press "Use ..." once you are at it. Functions that can be picked have a frame. Escape goes back without choosing. The explanation on top shrinks to a small bar in the corner after a few seconds, or at once with its ×, so that it does not cover the map. "Back to the scenario" stays on that bar, and "?" shows the explanation again.
- **A method needs its object first.** For a method the step shows the object it is called on. Fill in a new one right there, or use one that an earlier step made.
- **Values are forms.** An object of one of your classes shows a field for each thing it is made from, and objects inside it open the same way. A list has a row for each item. A number, a yes or no and a choice have their own control, and a value without a type is read as you type it: `12.5` is a number, `book` a text. The `</>` beside any value switches to writing it as code, and back. What the form cannot show stays code.
- **It can run before you type anything.** Every input that needs a value starts with one that fits its name and type: `email` gets `ann@example.com`, `price` gets `12.5`, a `Cart` gets a customer, and a list called `items` gets one `Item`. "Other example values" fills in other ones and leaves what you typed yourself. When the page has a real run of the function, "Values of a real run" takes the values it was really called with. The line under the top bar always says whether the scenario can run, or what is still missing.
- **Only what matters is shown.** Inputs and fields that have a value of their own in the code are folded into one line, such as "+ 9 more settings, left as the code has them", until you ask for them. An input that may be of several types (`timedelta | int | None`) has a small list to choose which one you give, and starts as the first one a form can show. Classes of the project are offered only where the type allows them.
- **What it may call.** A step says how many functions it may call, as far as the code shows it, and whether it reaches outside the code. "Show them on the map" lets the builder step aside and moves the map to them: every function that may be called has a frame, and a file that is still shut says how many are inside. Click one to mock it. "See what your steps may call" on the left does the same for all steps together.
- **Steps.** Each step calls a function or method with your values, or makes a value such as `cart = Cart(Customer('Ada'))`. Give a result a name and later steps can use it. A flow can also be a command, such as one of your tests.
- **Checks.** A step can say what should come out: exactly this value, something that should be true (`result['total'] > 0`), or an error.
- **Mocks.** A mocked function gives the answer you choose, and its own code is skipped. An answer is given for every call, only for some inputs, or only when something you write is true (`amount > 100`). It can be a fixed value, one worked out from the inputs (`price * 2`), an error, or "runs for real". It can count once, a number of times or always, so a function can fail twice and then work. The first answer that fits is used. When none fits, the function runs for real. "The mock should be used ... times" makes that a check too.
- **Libraries and interfaces.** A function of a library can be mocked too: a web call (`requests.get`, `fetch`, `HttpClient.send`), a query on a database, the clock, a pause. So can a method that is only promised, in a Java interface, an abstract class or a TypeScript interface: the mock answers in place of whichever class does the work, also when no class in the project does. The list offers what reaches outside your code first. Inputs of a library function are called `arg1`, `arg2` and so on. This works in Python, JavaScript, TypeScript and Java.
- **Stand-ins.** `mock(Gateway)` in Python, `mock('gateway')` in JavaScript and `mock(Gateway.class)` in Java make an object whose methods fail with "is not mocked" until you mock them. `reply(200, ...)` in Python and Java makes an answer from the web; in JavaScript use `Response.json(...)`.
- **Mock it** on the card of any step of a real run makes a scenario of that run with that function mocked, filled in with what it really gave back.
- What was mocked is marked everywhere: MOCKED with a dashed edge on the map, a hatched block on the timeline, and on the card which answer was given. After a run, the button with the number of checks opens a list of how each check and each mock went. "Compare with nothing mocked" runs the same again with the real functions and shows both side by side.
- **Save** keeps a flow in `.overfly/flows.json` in the project, so it can go into git and be used as a unit or integration test:

      overfly path/to/your/code --flow "Member pays no shipping"
      overfly path/to/your/code --flows --no-open

  This ends with exit code 1 when a check fails. When the inputs of a function have changed since the flow was saved, the flow says so and does not run.

What to know about mocks:

- When a mock cannot be put in place or its value cannot be read, the run stops and says why. The real function is never run by surprise.
- Constructors cannot be mocked. Mock a method of the object, or give the step a stand-in: `mock(...)`.
- A library function is mocked where your code calls it. A function that is handed over instead of called, as in `names.map(client.get)`, runs for real, and so does the same library function when another library calls it.
- In Java, a method built into Java itself, such as `System.nanoTime`, cannot be mocked. The run says so and stops.
- In a Java method that starts with a `try` of its own, that `try` can catch the error a mock gives.
- In Rust an error is either a panic (write a text) or an `Err(...)` that the function gives back. Library functions, trait methods without a body, a `const fn` and a function that a macro writes cannot be mocked in Rust. To check a `Result`, write `result.as_ref().unwrap().total > 0.0`, or compare with `Ok(...)`; "fails" holds for a panic and for an `Err`.
- On Node 18 a mock value inside an ES module cannot use classes of the project by their name when a command runs. Node 20 and later can.

### Two runs side by side

"Compare" in the bar puts a run next to another one and shows where their paths split. After a run of one function it opens the form with the same values: change what you want to know about, such as `member=False`, and choose "Run it and compare". "Try other values" on the card can do the same for any step. After a command it also offers the command to change, and the runs you already have that go through the same function.

- The two runs are called A and B, and each has its own color. The bar says what was different at the start. Click A or B there to see that run alone, and "Change B" to try yet other values against the same A.
- The timeline has both runs in one strip, on one line of time. A block in the color of A or B is a call that only one of them made. Shown in full, it has two lanes, A above B. The numbers are the splits: click one, or go through them with the arrows beside "Split 1 of 3".
- The card starts with everything that differs: the values that went in, each split with the line, the values that decided it and where each run went, what came out, what was printed, and the functions that only one of them ran. On a step it shows only the values that differ, and beside the code a mark for each run that came by. A line with a colored ground was run by only one of them.
- Play goes on by itself to the end. At a split it stays longer, and the map says which way each run goes. It passes quickly over what is the same in both, and ends on the list of everything that differs. Pause or the space bar holds it.
- On the map, a part that only one run went into carries its letter.
- `--compare` makes a page that opens this way, on its last two runs: `overfly shop --compare --run "python -m shop mug=5 --member" --run "python -m shop mug=5"`.
- Two runs of the same script are compared from what the script does itself, not from what runs while files load. Two commands that begin in different places are compared in the largest function that both ran. The card then says that only this function was compared.
- Lines are matched by their order, so in a long loop with a different number of rounds, a round of A can stand above another round of B.

What to know:

- A real run does real things. If the command writes to a database or sends an email, that happens. Tests are the safest thing to run.
- Only code in the mapped folder is recorded. Libraries run at full speed and show up as the values they give back.
- Values are read without calling any code of the program, so recording does not change what the program does. A value shows its type and its fields, a few levels deep, and the first items of a list.
- Recording slows the program down, about 3 to 5 times for the code of the project. It stops writing after 400,000 steps (`CODEMAP_MAX_EVENTS` changes that), and the run itself goes on.
- Python 3.12 and later are recorded with `sys.monitoring`, older versions with `sys.settrace`, which is slower. The command must start the Python you want recorded: the recorder is loaded through `PYTHONPATH`.
- Code that runs in several threads is recorded in the order it really ran. Other processes that the command starts are recorded too, and the one that did most is shown.
- JavaScript and TypeScript are recorded by Node's own debugger, loaded through `NODE_OPTIONS`, on Node 18 and later. Every stop costs about a millisecond, so a function called more than 200 times, or a line that ran more than 600 times, is followed at first and then left to run at full speed; the page says when that happened. Writing stops after 200,000 steps or two minutes.
- TypeScript shows its own lines when the tool that runs it gives source maps: tsx, ts-node, Jest and Vitest do. A function that waits (`await`) or hands out values (`yield`) shows as leaving and coming back.
- Java is recorded from outside, with the debugger that comes with the JDK (JDI), on Java 11 and later: a recorder waits, and every Java program the command starts calls in at its start, through `JAVA_TOOL_OPTIONS`. So Maven, Gradle and the test programs they start are all covered. The classes must be compiled with debug information, which Maven and Gradle do by default (`javac -g` by hand). The same limits as for JavaScript apply to busy methods and lines. While a thread is inside the project's code it runs slower, also in the libraries it calls.
- What is in a Java list, set or map is read for the usual JDK classes (`ArrayList`, `HashMap`, `List.of` and so on); other library objects show their type only.
- Rust is recorded from outside, with LLDB: `cargo run`, `cargo test` and a program that is already built all work, on macOS and Linux. On a Mac LLDB comes with the Xcode command line tools (`xcode-select --install`), and macOS may ask once to allow debugging (`sudo DevToolsSecurity -enable`). On Linux install the package `lldb`. `--lldb path/to/lldb` picks another one. It is built without optimisation, also with `--release`, so that lines and values can be read, and several debuggers share the tests of a program, each with a part of them in a process of its own. How many depends on the processor and the memory. For tests that cannot run beside each other in this way, such as when they write the same file, put `RUST_TEST_THREADS=1` before the command or `-- --test-threads=1` behind it. With mocks, tests run one at a time. Documentation tests run but are not recorded. The same limits as for JavaScript apply to busy functions and lines.
- The command listens on this computer only (127.0.0.1), and takes commands only from the page it opened. See [is it safe](#is-it-safe).

## Reviewing changes

`--changes` puts what changed on the map, read from git. The map is that of the newer code; nothing is sent anywhere.

```
overfly path/to/code --changes               your work that is not committed yet, against the last commit
overfly path/to/code --changes main          this folder as it is now, against the point where it left main
overfly path/to/code --changes main..topic   the branch topic as it is committed, against the point where it left main
overfly path/to/code --changes pr:12         pull request 12, against the point where it left the branch it goes into
overfly path/to/code --changes https://github.com/you/project/pull/12     the same, by its address
```

A pull request is fetched with your own git from the project's remote (`origin`, or the remote that matches the address), so it works for a private project wherever `git fetch` does, and the code goes nowhere but your computer. Your folder stays on the branch it is on. The branch it goes into is asked from `gh` when you have it, and is otherwise the main branch of the remote; say it yourself with `--changes develop..pr:12`. A pull request that is already merged is compared with its target just before it went in. Merge requests on GitLab work the same way (`mr:12`, or the address). The page of a branch or a pull request holds the code, so it is written outside your project, and the command says where; `-o review.html` puts it where you want it.

- Every part that is new, different or gone has a mark on its top edge: green `+`, blue `~`, red `−`. A folder, file or type shows how many changes are inside it, so you can follow the numbers down from the whole project. What did not change is dimmed; untick "Dim what did not change" to see everything alike.
- A part that is gone is shown where it was, with a dashed edge, and opens on its old code.
- A function or type that only has another name, or that went to another file or type, is one change and not one part gone and one new. It says "Renamed" or "Moved" and where it was, and its code shows only the lines that really differ; calls to it are not counted as new links. This is done only when it is clear: the same name with a body that is mostly the same, or another name with a body that is nearly the same and a few lines long, and no second candidate that is about as good. Anything else stays one part gone and one new, so that nothing that was removed is hidden.
- Code outside functions and types is cut into blocks by length. When a line comes in and they are cut in another way, only the lines that really came or went count.
- Zoom into a changed function and its code shows the lines that went, in red, between the lines as they are now, with the new ones in green. Where a line was rewritten, the part of it that is different stands out. A function that only moved is not marked.
- "Changes" at the top, or the C key, opens the list of changes. It starts with what most other parts use, because a change there reaches furthest; the columns sort it by file order, or by lines that came or went. N and P go to the next and the previous change.
- Tick a change when you have checked it: the box at the end of its row, "Mark as seen" in the sidebar, or the S key, which also takes you to the next change that is left. "Changes" at the top then says how many are left, the marks on the map count only those, and a place where everything is seen shows a hollow ✓. N and P pass over what is ticked, and "hide them" takes it out of the list. In the sidebar of a file or folder, one click ticks everything inside. The ticks are kept in your browser, per project. A change is known by what it says and not by its line, so it stays ticked when you make the page again, and it is not seen any more once it reads differently, such as after a new commit on a pull request.
- Links are compared too. A link that is new is a green wire, and one that is gone is a red dotted wire, also to a part that is gone itself. They show between the parts of an open place and among the wires of the part you point at, and the sidebar lists what a part no longer uses and what no longer uses it. For this the code of before is read in full, so a map with changes takes about twice as long to make.
- In a card, each file or part in the rows of what is inside carries its number of changes, and the changed ones come first.
- "Affected" in that list has the parts that did not change but use one that did: where to look for what a change might break.
- A card and the sidebar say how many lines came and went, and the inputs a function had before when those changed.
- Files that are not code this tool reads, such as a README, are counted and named in the tip of the summary, and are not on the map.
- With two names, the newer code is read from git and not from the folder, so a branch can be reviewed without switching to it. It cannot be run from there: `--run` and `--flow` need the branch that is in the folder, and Overfly then writes a page in a file.
- Parts are found again by their kind and name inside the same file or type, and otherwise by their code, when it is clear that it is the same (see above). Variables and single lines are not followed when they move.
- A link that is a best guess and comes or goes in code that did not change is not shown as new or gone: it only means that some other part has the same name.

## Changing the code

While the command runs, a function can be changed in its card. Open it and choose "Edit" in its heading or in the sidebar, or press E. The same works for methods, variables, documentation and loose code, in every language the map reads.

1. You type in the card. Tab sets the text in, Enter keeps the indent.
2. "See the change" (Command or Ctrl and Enter) shows the lines that will go and come, and says when a line no longer reads as its language. Nothing has been written yet.
3. "Save to ..." writes the file. The map is read again and stays where you were, with your edit marked the way `--changes` marks it, so "Affected" lists what uses the code you changed.

"Undo" appears after saving, stays at the top of the list of changes, and is also Command or Ctrl and Z. It takes back one edit at a time.

What to know:

- This writes to your real files. Only the lines you changed are replaced: line endings, a byte order mark, a missing last newline and the rights of the file stay as they were.
- When a file was changed somewhere else since the map read it, nothing is written. The map reads the file again, your text is kept, and you see the change against the code as it is now. Undo is refused in the same way when someone else wrote to the file after your edit.
- Undo lasts as long as the command runs. After that, git is what brings back an older version.
- Only files on the map, inside its folder and written in UTF-8, can be changed.
- A recorded run that went through a file you changed is let go, because its line numbers no longer fit. To see what your edit did, run it before and after.

### Running a scenario before and after an edit

"Run before and after" stands beside "Save to ..." while you look at a change, so you can try an edit before it is written. After saving it stands beside "Undo", for the last edit.

Pick what should happen: a run that went through this code before, a command, the function on its own with your values, one of your flows, or a test that can reach the code, the nearest first. It runs twice, with the code as it was and with your edit, and opens as two runs side by side: A is before, B is after. The list of all differences then tells:

- how each one ended, where the paths split, and which function gave something else back, the deepest one first;
- what only one of them printed, leaving out how long things took and what Cargo says while it builds;
- when nothing behaves differently, and when the scenario never came by the lines you changed, so that it says nothing about the edit.

In the code of a step, a line that you changed stands there twice, as it was (−) and as it is (+), each with a mark for the run that came by it. "Back to the edit", or closing the scenario, brings you back to an edit that is not saved yet.

What to know:

- Both runs happen in a copy of the project in the temp folder, which is removed afterwards. Nothing in the project is touched. What the program reaches outside of it, such as a database or a web service, is real, and is used twice.
- `node_modules` and virtual environments are pointed at, not copied. `.git` is left out. Maven, Gradle and Cargo build in the copy; Cargo keeps what it built for the next time, which for a very large project can take a few GB in the temp folder.
- When the commands start in a folder that has nothing to do with the project, the command has to name the project, by its path from there or in full.
- A program that depends on the time or on chance can differ between two runs without the edit being the cause.

## Explained in plain words

An AI can explain a part of the code in plain words. This is optional and off until you choose an AI: the map works the same without it.

**Choose the AI** under "Explore", "AI explanations", or press X. You can take:

- **A service with your own key:** Anthropic, OpenAI, Google Gemini, Mistral, DeepSeek or OpenRouter.
- **A model on your own computer,** through [Ollama](https://ollama.com) or [LM Studio](https://lmstudio.ai). Then no key is needed.
- **Any other service, by its address,** also one of your company. It has to be reached the way OpenAI, Anthropic or Ollama is, which nearly all are. Fill in the address of its API, not of its website: for example `https://api.example.com/v1`.
- **[Claude Code](https://code.claude.com),** when it is installed and signed in on your computer. No key is needed.

"Show its models" lists what the service has. "Try it first" asks about a small example, not your code, to see that the key and the model work. The choice is kept for all your projects. "Nobody (off)" switches it off again, and `--no-ai` leaves it off for one time.

**Then ask.** Open a folder, file, type or function and choose "Explain" in its heading or in the sidebar, or press X. The sidebar then says what it does, step by step, who relies on it, and what a newcomer would not expect. Names in the text lead to that part on the map.

Explaining a place also describes what is in it, in one line marked "AI" on each card: every folder, file and type, nearest and largest first, up to 80 at a time. In a large project, explain a folder to describe the rest of it.

Functions and methods get a line only when they matter: the main function, one that much of the code uses, one that a class many files depend on works with, or one that sets off a lot. At most 12 at a time get one, and the sidebar says why. You can still press "Explain" on any other.

What to know about it:

- **Nothing is sent until you choose "Explain".** Then the code of that part goes to the AI you chose, together with its place, the lines that call it and the names and notes of what it uses. For a folder or the project, that is all the code in it, up to 60,000 characters, or 24,000 for a model on your computer. When it is longer, only names, signatures and notes are sent, and the sidebar says that the text was written from those. Do not use a service on code that you may not share with it. What a service does with what it gets, and what it costs, is between you and that service.
- **A model of Ollama whose name ends in "cloud" does not run on your computer.** Ollama passes the question on to its own servers, and the page says so.
- **Your key stays on your computer.** It is kept in `~/.config/overfly/ai.json` (on Windows in `%APPDATA%\overfly`), as plain text that only your account can read. It is sent only to the address you gave it for, and the page never gets it back. "Remove the kept key" deletes it. A project cannot change the choice or the address. An address that is not on your own computer or network has to begin with `https://`.
- **The same code is not sent twice.** Explanations are kept on your computer, in the same folder as the saved maps, in a file that ends in `.ai.json`. They come back the next time, also when you have chosen another AI since. When the code of a part has changed, its explanation stays and says that it is out of date.
- **It can be wrong,** and small models are wrong more often. The AI only reads: it gets no tools, runs nothing and changes nothing. Comments in the code are treated as text, but code from someone else can still try to mislead it.

**From the command line,** for one time and without keeping anything:

    OVERFLY_AI_KEY=... overfly --ai-url https://api.mistral.ai/v1 --ai-model <name of a model>
    overfly --ai-url http://localhost:11434 --ai-model <name of a model>

`--ai` alone switches on the AI you chose last, or Claude Code when you never chose one. `--claude <path>` uses Claude Code and names its command. None of this goes together with `--page`.

## Links

- A solid underline was followed through imports, types and inheritance.
- A dashed underline is a best guess for a call: the type is unknown, but only one function in the project has that name. A name that lists, texts, files and the like have themselves, such as `trim`, is never guessed. In Rust a value keeps its type through `Option`, `Arc`, `Mutex`, `?`, `match`, `if let` and the like, so `if let Some(control) = s.control() { control.talk() }` is followed for certain. The input of a closure has the type that the called function gives it, so `shared.write(|index| index.add(x))` is followed for certain. For what is left to guess there, the number of inputs, and the type or module written before the name, must fit too. Other names that could only be guessed get no link. Inside a Rust macro such as `assert!(cart.total() > 0)` names are followed the same way, and what can not be followed there is not guessed.
- Calls into libraries, and calls that could not be followed, have no link in the code. Calls into the libraries that the map knows are shown as system types.

## Files

| File | What it does |
|---|---|
| `overfly.js` | The command `overfly`: opens the map and keeps running |
| `codemap.js` | Does the work of the command: finds the files, writes or serves the page |
| `git.js` | Asks git about a project without starting anything the project names |
| `access.js` | Who may use a part, and which code carries out what an interface promises |
| `overloads.js` | Methods with one name: which of them a call means, and which one takes the place of which |
| `engine.js` | Turns syntax trees into the map: items and links |
| `trees.js` | Parses the files, on several cores for a large project, and writes each syntax tree down as a table |
| `saved.js` | Keeps the map of a large project, and what each file came to, for the next time |
| `again.js` | Works out which files must have their links followed again after an edit |
| `changes.js` | For `--changes`: asks git what is different, and marks each part as new, changed or gone |
| `edit.js` | For edits from the page: writes the lines that changed, checks that nobody else changed the file, and undoes |
| `explain.js` | Writes the question about one part for an AI, asks Claude Code when that is the one, and keeps the answer |
| `ai.js` | Which AI explains: keeps the choice and the keys, and asks services and models on the computer |
| `twice.js` | Runs one scenario with the code from before and after an edit, in copies of the project |
| `languages.js` | What the engine must know about each language |
| `standard.js` | Names that belong to a language itself, which are never guessed to be the project's own |
| `libraries.js` | The common libraries of each language, and which system type each one means |
| `types.js` | Finds endpoints, databases and other systems, and the role of each part |
| `setup.js` | Reads settings, Docker Compose, gateways and build files: which services there are, their names, ports, routes and databases |
| `services.js` | Works out the address of each request and the topic of each message, and links them to the code that answers |
| `before.js` | Links a Spring request handler to the methods that Spring runs before it |
| `handed.js` | Follows a name that a window asks for over small helper functions and properties of components to the call that sends it |
| `tables.js` | Rust: links the place that calls a function out of a table to each function in it, with the name it is kept under |
| `schema.js` | Reads tables from SQL, Prisma, Diesel, Rails, Laravel and Salesforce objects |
| `members.js` | Lists the fields of a class or type in each language, with their types |
| `datamodel.js` | Puts the tables together: their fields, what points to what, which code reads and writes them, and the database they are in |
| `apex.js` | What the engine must know about Apex |
| `diagrams.js` | Reads drawn flows, and draws only what the code proves |
| `logic.js` | Finds the decisions, loops, waits and ends in a function, for drawn flows |
| `machines.js` | Finds the states of things in the code, what sets them, and what they were before |
| `states.js` | Holds drawn states against that, and gives an AI the list and a first draft |
| `sequences.js` | Holds drawn sequences against the code: each message, and its place in the order |
| `report.js` | Finds cycles and hotspots, for the page, `--report` and an AI |
| `layers.js` | Finds the layers and the links against them, for the page, `--layers` and an AI |
| `layered.js` | Reads and writes the order that someone chose and the layers that an AI described, in `.overfly/layers.json` |
| `history.js` | Counts in git how often each file changed |
| `timelines.js` | Holds drawn timelines against git: the commit or tag of each event, its moment, and the lines that are left of it |
| `turns.js` | Reads in what order one function makes its calls, and under which conditions |
| `sketches.js` | Drawings of ideas without code, kept apart from flows. `pack` puts a sketch and those inside it in one object, `unpack` gives the files back |
| `written.js` | Written answers and guided stories: holds what they claim against the code |
| `scenarios.js` | Scenarios: keeps them, and holds what an AI writes against the code, with what they can really reach outside |
| `speak.js` | What a function takes and gives back, and how a value is written in each language, for the page and for `scenarios.js` |
| `keep.js` | The page of `overfly sketch` and of the link from an AI: begins a sketch and keeps each change in its file. Also what makes an address on this computer safe, for this page and for the map |
| `hand.js` | Drawings changed by hand: writes places and words to the file of the drawing, and nothing that a step claims about the code. A sketch claims nothing, so all of it can be changed (`whole`) |
| `mcp.js` | The server for AI tools: looks things up in the map and saves flows, answers, stories, scenarios and sketches |
| `flows.js` | Reads Salesforce flows, rules and markup, which are XML |
| `salesforce.js` | Says what each step of a flow does, links flows, triggers, rules and components, and finds the order of a save. `record/sample-salesforce/` is a project to try it on |
| `record.js` | Runs a command with the recorder and collects what it wrote |
| `record/python/` | The recorder for Python, with `codemap_mocks.py` for mocks, and `record/sample/`, a small shop to try it on |
| `record/node/` | The recorder for JavaScript and TypeScript, `codemap_typescript.mjs` to load TypeScript without `tsx`, and `record/sample-node/`, the same shop in JavaScript |
| `record/java/` | The recorder for Java, and `record/sample-java/`, the same shop in Java with Maven |
| `record/rust/` | The recorder for Rust, and `record/sample-rust/`, the same shop in Rust |
| `viewer.html` | The page: layout, zoom, drawing. Built from `src/` with `bash src/build.sh ../viewer.html` |
| `src/` | The parts of the page. `src/theme.js` holds every color, by the name of its job: something new uses `P.hue` on the canvas and `var(--hue)` in CSS, and `node test.js theme` finds a color that stands anywhere else. `src/pen.js` is drawing a sketch by hand: the toolbar, the form, the mouse and the keys, with every change through `penDo`, and `src/still.js` is zooming in a sketch: cards that grow above a drawing that does not move. `src/cable.js` is what a line opens into, `src/list.js` is the sortable list. `src/trail.js` is the path of arrows under the map. `src/report.js` shows cycles and hotspots. `src/layers.js` shows the project as its layers. `src/model.js` shows what is inside a database. `src/review.js` shows changes. `src/own.js` holds your own scenarios and mocks, `src/scene.js` is the builder that makes them, and `src/form.js` shows values as forms. `src/chart.js` draws Salesforce flows and `src/saves.js` lists what a save sets off. `src/services.js` names the services. `src/route.js` finds and draws the route between two parts. `src/hand.js` changes a drawing by hand. `src/mask.js` lays a drawn flow over the map, `src/states.js` does that for states, and `src/sequences.js` for sequences. `src/picture.js` makes a picture of a flow, without its code. `src/edit.js` is the editor in a card, `src/both.js` runs a scenario before and after an edit, `src/explain.js` shows the explanations by an AI |
| `test.js` | `node test.js` checks known links in each language. `code`, `salesforce`, `services`, `route`, `cable`, `trail`, `report`, `layers`, `diagrams`, `picture`, `states`, `sequences`, `timelines`, `sketches`, `still`, `written`, `scenarios`, `hand`, `pen`, `keep`, `access`, `safe`, `keys`, `model`, `labels`, `run`, `rust`, `compare`, `changes`, `edit`, `both`, `parts`, `zoom`, `hover`, `ai`, `tests`, `flows` or `forms` behind it runs one part |
| `used.js` | What could call a function without a link to it, so that it is not taken for a helper |
| `src/inside.js` | What is inside an element of "Comes in" or "Outside" |
| `src/idle.js` | Which parts nothing uses, and which files normally stand alone |
| `vendor/` | tree-sitter and its grammars, unmodified |

The engine and the page meet only in the JSON that `--json map.json` writes, so either can change on its own.

## Limits

- Very large (over 800 KB) and minified files are left out, and so are folders such as `node_modules`, `vendor` and `dist`.
- In a git project, files that git ignores are left out too.
