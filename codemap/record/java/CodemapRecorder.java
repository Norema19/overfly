/*
 * Records what the Java code of a project does while a command runs, for the code map to replay.
 *
 * It is the debugger that comes with the JDK (JDI), used as a recorder: this program waits for Java programs to
 * call in, and every Java program the command starts calls in at its start (record.js adds the option to
 * JAVA_TOOL_OPTIONS). Each line of the project's classes gets a stop; at a stop the calls, the line and the
 * values are written down and the program goes on. Libraries have no stops and run at full speed.
 * Values are read from memory, field by field: no code of the program is called.
 *
 *   java CodemapRecorder.java <folder of the project> <folder for the traces> [<folder with mocks>]
 *
 * With mocks, a call of a chosen method is stopped before its first line, the answer is worked out by a small class
 * that record.js wrote for it, and the method is made to return that answer, or to fail with it.
 *
 * It prints "CODEMAP-PORT <port>" when it is ready, and writes the traces when its input closes.
 */
import com.sun.jdi.*;
import com.sun.jdi.connect.*;
import com.sun.jdi.event.*;
import com.sun.jdi.request.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.regex.*;

public class CodemapRecorder {
    static Path root;
    static Path traces;
    /* "shop/Cart.java", as a class file names its source, to the file's place in the project */
    static final Map<String, List<String>> SOURCES = new HashMap<>();
    static final Set<String> PACKAGES = new TreeSet<>();
    static final Set<String> BARE = new TreeSet<>();          /* classes without a package */
    static final int CALLS = 200, HITS = 600;                 /* after that a method, or a line, runs at full speed */
    static int maxEvents = 200000;
    static long maxMillis = 120000;
    static volatile boolean closing = false;
    static final List<Session> SESSIONS = Collections.synchronizedList(new ArrayList<>());

    public static void main(String[] a) throws Exception {
        root = Paths.get(a[0]).toRealPath();
        traces = Paths.get(a[1]);
        try { maxEvents = Integer.parseInt(System.getenv("CODEMAP_MAX_EVENTS")); } catch (Exception e) { }
        try { maxMillis = (long) (Double.parseDouble(System.getenv("CODEMAP_MAX_SECONDS")) * 1000); } catch (Exception e) { }
        scan(root, 0);
        if (a.length > 2) readMocks(Paths.get(a[2]));
        ListeningConnector listen = null;
        for (ListeningConnector c : Bootstrap.virtualMachineManager().listeningConnectors()) if (c.name().equals("com.sun.jdi.SocketListen")) listen = c;
        if (listen == null) { System.out.println("CODEMAP-FAIL This Java has no debugger to listen with."); return; }
        Map<String, Connector.Argument> args = listen.defaultArguments();
        args.get("port").setValue("0");
        if (args.containsKey("localAddress")) args.get("localAddress").setValue("127.0.0.1");
        if (args.containsKey("timeout")) args.get("timeout").setValue("400");
        String address = listen.startListening(args);
        System.out.println("CODEMAP-PORT " + address.substring(address.lastIndexOf(':') + 1));
        System.out.flush();
        final ListeningConnector l = listen;
        Thread door = new Thread(() -> {
            int n = 0;
            while (!closing) {
                try {
                    VirtualMachine vm = l.accept(args);
                    Session s = new Session(vm, ++n);
                    SESSIONS.add(s);
                    s.start();
                } catch (TransportTimeoutException e) {
                } catch (Exception e) { if (!closing) try { Thread.sleep(50); } catch (InterruptedException x) { } }
            }
        });
        door.setDaemon(true);
        door.start();
        while (System.in.read() >= 0) { }
        closing = true;
        List<Session> all;
        synchronized (SESSIONS) { all = new ArrayList<>(SESSIONS); }
        for (Session s : all) s.close();
        for (Session s : all) s.join(4000);
        System.exit(0);
    }

    /* ---- Mocks: methods that give an answer instead of running ---- */
    static final class Mock {
        int no, start, end, line, to; String file, type, method, helper, shown, call, owner, from; String[] then, inputs; int[] times; Path source;
        List<byte[]> made; List<String> names;
    }
    static final List<Mock> MOCKS = new ArrayList<>();
    static void readMocks(Path dir) throws IOException {
        for (String line : Files.readAllLines(dir.resolve("list.txt"), StandardCharsets.UTF_8)) {
            String[] p = line.split("\t", -1); if (p.length < 10) continue;
            Mock m = new Mock(); m.times = Arrays.stream(p[9].split(",")).mapToInt(Integer::parseInt).toArray(); m.no = Integer.parseInt(p[0]); m.file = p[1]; m.type = p[2]; m.method = p[3]; m.start = Integer.parseInt(p[4]); m.end = Integer.parseInt(p[5]); m.helper = p[6]; m.then = p[7].split(","); m.shown = p[8];
            m.source = dir.resolve(p[6].substring(p[6].lastIndexOf('.') + 1) + ".java");
            /* A place that calls something mocked which has no code in the project. */
            if (p.length > 13) { m.line = Integer.parseInt(p[10]); m.to = Integer.parseInt(p[11]); m.call = p[12]; m.owner = p[13]; m.inputs = p[14].isEmpty() ? new String[0] : p[14].split(","); m.from = p[15]; CALLS_OF.add(m); } else MOCKS.add(m);
        }
    }
    static final List<Mock> CALLS_OF = new ArrayList<>();
    /* How often the answers of a mock were used in one program. */
    static final class Tally { final int[] used; int passed; boolean ready; Tally(int n) { used = new int[n]; } }

    /* The calls in a method, read from its instructions: where each is, whose method it calls, its name and its types. */
    static final class Call { long at; String owner, name, types; boolean still; }
    static final String SIZES;
    static {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 202; i++) b.append(i == 16 || i == 18 || i >= 21 && i <= 25 || i >= 54 && i <= 58 || i == 169 || i == 188 ? '2' : i == 17 || i == 19 || i == 20 || i == 132 || i >= 153 && i <= 168 || i >= 178 && i <= 184 || i == 187 || i == 189 || i == 192 || i == 193 || i == 198 || i == 199 ? '3' : i == 197 ? '4' : i == 185 || i == 186 || i >= 200 ? '5' : i == 170 || i == 171 || i == 196 ? '0' : '1');
        SIZES = b.toString();
    }
    static List<Call> callsIn(Method m) throws IOException {
        List<Call> out = new ArrayList<>(); byte[] c = m.bytecodes(); Object[] pool = null;
        for (int i = 0; i < c.length; ) {
            int op = c[i] & 255, n = op < 202 ? SIZES.charAt(op) - '0' : 0;
            if (op == 196) n = (c[i + 1] & 255) == 132 ? 6 : 4;
            else if (op == 170 || op == 171) { int a = (i + 4) & ~3; n = op == 170 ? a - i + 12 + 4 * (four(c, a + 8) - four(c, a + 4) + 1) : a - i + 8 + 8 * four(c, a + 4); }
            if (n <= 0) break;
            if (op >= 182 && op <= 185) {
                if (pool == null) pool = pool(m.declaringType());
                int[] ref = (int[]) pool[(c[i + 1] & 255) << 8 | c[i + 2] & 255], type = (int[]) pool[ref[1]];
                Call k = new Call(); k.at = i; k.owner = (String) pool[((int[]) pool[ref[0]])[0]]; k.name = (String) pool[type[0]]; k.types = (String) pool[type[1]]; k.still = op == 184; out.add(k);
            }
            i += n;
        }
        return out;
    }
    static int four(byte[] c, int i) { return (c[i] & 255) << 24 | (c[i + 1] & 255) << 16 | (c[i + 2] & 255) << 8 | c[i + 3] & 255; }
    static Object[] pool(ReferenceType t) throws IOException {
        int n = t.constantPoolCount(); Object[] out = new Object[n]; DataInputStream in = new DataInputStream(new ByteArrayInputStream(t.constantPool()));
        for (int i = 1; i < n; i++) {
            int tag = in.readUnsignedByte();
            switch (tag) {
                case 1: out[i] = in.readUTF(); break;
                case 3: case 4: in.readInt(); break;
                case 5: case 6: in.readLong(); i++; break;
                case 7: case 8: case 16: case 19: case 20: out[i] = new int[]{in.readUnsignedShort()}; break;
                case 15: in.readUnsignedByte(); in.readUnsignedShort(); break;
                default: out[i] = new int[]{in.readUnsignedShort(), in.readUnsignedShort()};
            }
        }
        return out;
    }
    /* The types of a method as they are written in a program: its inputs, then what it gives back. */
    static List<String> written(String types) {
        List<String> out = new ArrayList<>(); String deep = "";
        for (int i = 1; i < types.length(); i++) {
            char c = types.charAt(i); String is;
            switch (c) {
                case ')': continue; case '[': deep += "[]"; continue;
                case 'L': { int e = types.indexOf(';', i); is = types.substring(i + 1, e).replace('/', '.').replace('$', '.'); i = e; break; }
                case 'I': is = "int"; break; case 'J': is = "long"; break; case 'Z': is = "boolean"; break; case 'D': is = "double"; break; case 'F': is = "float"; break; case 'B': is = "byte"; break; case 'S': is = "short"; break; case 'C': is = "char"; break; default: is = "void";
            }
            out.add(is + deep); deep = "";
        }
        return out;
    }

    /* The Java files of the project, by package. */
    static void scan(Path dir, int depth) {
        if (depth > 24) return;
        try (DirectoryStream<Path> list = Files.newDirectoryStream(dir)) {
            for (Path p : list) {
                String name = p.getFileName().toString();
                if (Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS)) {
                    if (name.startsWith(".") || name.equals("node_modules") || name.equals("target") || name.equals("build") || name.equals("out")) continue;
                    scan(p, depth + 1);
                } else if (name.endsWith(".java") || name.endsWith(".kt")) {
                    String pack = "";
                    try (BufferedReader r = Files.newBufferedReader(p, StandardCharsets.UTF_8)) {
                        String line; int n = 0; Pattern at = Pattern.compile("^\\s*package\\s+([\\w.]+)");
                        while ((line = r.readLine()) != null && n++ < 200) { Matcher m = at.matcher(line); if (m.find()) { pack = m.group(1); break; } }
                    } catch (Exception e) { }
                    if (pack.isEmpty()) BARE.add(name.substring(0, name.lastIndexOf('.'))); else PACKAGES.add(pack);
                    String key = (pack.isEmpty() ? "" : pack.replace('.', '/') + "/") + name;
                    SOURCES.computeIfAbsent(key, k -> new ArrayList<>()).add(root.relativize(p).toString().replace('\\', '/'));
                }
            }
        } catch (IOException e) { }
    }

    /* ---- JSON, written by hand: no library is needed ---- */
    static void json(Object v, StringBuilder b) {
        if (v == null) b.append("null");
        else if (v instanceof String) {
            String s = (String) v; b.append('"');
            for (int i = 0; i < s.length(); i++) {
                char c = s.charAt(i);
                if (c == '"' || c == '\\') b.append('\\').append(c);
                else if (c == '\n') b.append("\\n"); else if (c == '\r') b.append("\\r"); else if (c == '\t') b.append("\\t");
                else if (c < 0x20 || c == 0x2028 || c == 0x2029 || Character.isSurrogate(c) && !pair(s, i)) b.append(String.format("\\u%04x", (int) c));
                else b.append(c);
            }
            b.append('"');
        } else if (v instanceof Map) {
            b.append('{'); boolean first = true;
            for (Map.Entry<?, ?> e : ((Map<?, ?>) v).entrySet()) { if (!first) b.append(','); first = false; json(String.valueOf(e.getKey()), b); b.append(':'); json(e.getValue(), b); }
            b.append('}');
        } else if (v instanceof Collection) {
            b.append('['); boolean first = true;
            for (Object o : (Collection<?>) v) { if (!first) b.append(','); first = false; json(o, b); }
            b.append(']');
        } else if (v instanceof Object[]) json(Arrays.asList((Object[]) v), b);
        else b.append(v);
    }
    static boolean pair(String s, int i) {
        char c = s.charAt(i);
        return Character.isHighSurrogate(c) ? i + 1 < s.length() && Character.isLowSurrogate(s.charAt(i + 1)) : i > 0 && Character.isHighSurrogate(s.charAt(i - 1));
    }
    static Map<String, Object> typed(String type) { Map<String, Object> m = new LinkedHashMap<>(); m.put("~", type); return m; }
    static Map<String, Object> typed(String type, Object text) { Map<String, Object> m = typed(type); m.put("=", text); return m; }

    /* One call that is running. */
    static final class Frame {
        Method method; int depth; int line = -1; Map<String, String> seen = new HashMap<>();
        Frame(Method m, int d) { method = m; depth = d; }
    }
    /* One thread of the program. */
    static final class Strand {
        final int id; final String name; final ArrayList<Frame> stack = new ArrayList<>(); Object error; boolean watched, blind; int idle; Mock wait; int waitDepth, through = -1, throughDepth;
        Strand(int id, String name) { this.id = id; this.name = name; }
    }
    static final class Count { int calls; boolean off; final List<BreakpointRequest> stops = new ArrayList<>(); }

    /* One Java program that called in. */
    static final class Session extends Thread {
        final VirtualMachine vm; final int number; final long started = System.currentTimeMillis();
        final List<Object> events = new ArrayList<>(), values = new ArrayList<>(), files = new ArrayList<>();
        final Map<String, Integer> valueAt = new HashMap<>(), fileAt = new HashMap<>();
        final Map<ThreadReference, Strand> strands = new HashMap<>();
        final Map<Method, Count> counts = new HashMap<>();
        final Map<BreakpointRequest, int[]> hits = new HashMap<>();
        final Map<ReferenceType, Boolean> mine = new HashMap<>();
        final Map<Method, Object[]> known = new HashMap<>();
        final Map<ThreadReference, EventRequest[]> watches = new HashMap<>();
        final Map<Method, Mock> mocked = new HashMap<>(); final Map<String, ClassType> helpers = new HashMap<>(); final ArrayDeque<EventSet> later = new ArrayDeque<>();
        final Map<BreakpointRequest, Mock> calling = new HashMap<>(); final Map<ThreadReference, MethodEntryRequest> doors = new HashMap<>(); final Map<Integer, Tally> tallies = new TreeMap<>(); final Map<String, Mock> variants = new HashMap<>(); ThreadReference skip;
        Strand current; boolean full; int thinned; String trouble; String main = ""; volatile boolean over;
        EventRequestManager erm;

        Session(VirtualMachine vm, int number) { this.vm = vm; this.number = number; setDaemon(true); }

        Tally tally(Mock k) { return tallies.computeIfAbsent(k.no, n -> new Tally(k.then.length)); }

        void close() { over = true; try { vm.dispose(); } catch (Exception e) { } }

        @Override public void run() {
            try {
                erm = vm.eventRequestManager();
                for (String p : PACKAGES) prepare(p + ".*");
                for (String c : BARE) { prepare(c); prepare(c + "$*"); }
                /* Classes loaded before this program called in. */
                for (ReferenceType t : vm.allClasses()) if (isMine(t)) try { arm(t); } catch (Exception e) { }
                EventQueue queue = vm.eventQueue();
                loop:
                while (!over) {
                    EventSet set = later.isEmpty() ? queue.remove() : later.poll();
                    skip = null; List<Event> now = new ArrayList<>(set);
                    /* At one place: a method that starts, then its first line, then a call on that line. */
                    if (now.size() > 1) now.sort(Comparator.comparingInt(e -> e instanceof MethodEntryEvent ? 0 : calling.containsKey(e.request()) ? 2 : 1));
                    for (Event e : now) {
                        try {
                            if (e instanceof ClassPrepareEvent) arm(((ClassPrepareEvent) e).referenceType());
                            else if (e instanceof MethodEntryEvent) entered((MethodEntryEvent) e);
                            else if (e instanceof BreakpointEvent && calling.containsKey(e.request())) aboutToCall((BreakpointEvent) e);
                            else if (e instanceof BreakpointEvent) stop((BreakpointEvent) e);
                            else if (e instanceof MethodExitEvent) exit((MethodExitEvent) e);
                            else if (e instanceof ExceptionEvent) thrown((ExceptionEvent) e);
                            else if (e instanceof ThreadDeathEvent) end(((ThreadDeathEvent) e).thread());
                            else if (e instanceof VMDeathEvent || e instanceof VMDisconnectEvent) { set.resume(); break loop; }
                        } catch (VMDisconnectedException x) { break loop;
                        } catch (Exception x) { if (trouble == null) trouble = String.valueOf(x); }
                    }
                    set.resume();
                }
            } catch (VMDisconnectedException | InterruptedException e) {
            } catch (Exception e) { if (trouble == null) trouble = String.valueOf(e); }
            write();
        }

        void prepare(String filter) { ClassPrepareRequest r = erm.createClassPrepareRequest(); r.addClassFilter(filter); r.setSuspendPolicy(EventRequest.SUSPEND_ALL); r.enable(); }

        boolean isMine(ReferenceType t) {
            Boolean b = mine.get(t);
            if (b == null) {
                String n = t.name(); int dot = n.lastIndexOf('.'); boolean ok = false;
                if (!(t instanceof ArrayType)) {
                    if (dot < 0) { int d = n.indexOf('$'); ok = BARE.contains(d < 0 ? n : n.substring(0, d)); }
                    else ok = PACKAGES.contains(n.substring(0, dot));
                    if (ok) ok = place(t) != null;
                }
                mine.put(t, b = ok);
            }
            return b;
        }
        /* The file of the project a class was written in. */
        String place(ReferenceType t) {
            try {
                String name = t.sourceName(), n = t.name(); int dot = n.lastIndexOf('.');
                List<String> found = SOURCES.get((dot < 0 ? "" : n.substring(0, dot).replace('.', '/') + "/") + name);
                return found == null ? null : found.get(0);
            } catch (AbsentInformationException e) { return null; }
        }

        /* Every line of a class of the project gets a stop. */
        void arm(ReferenceType t) throws Exception {
            if (!isMine(t)) return;
            if (!CALLS_OF.isEmpty()) calls(t);
            for (Method m : t.methods()) {
                if (m.isAbstract() || m.isNative() || m.isBridge()) continue;
                /* What a record or an enum gets for free is not written in the file. */
                String name = m.name(); if (m.isSynthetic() && !name.startsWith("lambda$")) continue;
                List<Location> lines; try { lines = m.allLineLocations(); } catch (AbsentInformationException e) { continue; }
                if (lines.isEmpty()) continue;
                Count c = new Count(); counts.put(m, c);
                for (Mock k : MOCKS) if (k.method.equals(name) && k.file.equals(place(t)) && k.type.equals(simple(t.name())) && lines.get(0).lineNumber() >= k.start && lines.get(0).lineNumber() <= k.end) { mocked.put(m, k); tally(k).ready = true; }
                Set<Integer> had = new HashSet<>();
                for (Location l : lines) {
                    if (l.lineNumber() <= 0 || !had.add(l.lineNumber())) continue;
                    BreakpointRequest r = erm.createBreakpointRequest(l); r.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD); r.enable(); c.stops.add(r);
                }
            }
        }

        /* The calls of mocked things in a class get a stop right before they happen. */
        void calls(ReferenceType t) throws Exception {
            String file = place(t); List<Mock> here = new ArrayList<>(); for (Mock k : CALLS_OF) if (k.file.equals(file)) here.add(k); if (here.isEmpty()) return;
            Map<Mock, List<Object[]>> found = new LinkedHashMap<>(); Set<Mock> passes = new HashSet<>();
            for (Method m : t.methods()) {
                if (m.isAbstract() || m.isNative() || m.isBridge()) continue;
                List<Location> lines; try { lines = m.allLineLocations(); } catch (AbsentInformationException e) { continue; }
                for (Location l : lines) for (Mock k : here) if (l.lineNumber() == k.line) passes.add(k);
                if (lines.isEmpty()) continue; List<Call> all = null;
                for (Mock k : here) {
                    boolean near = false; for (Location l : lines) if (l.lineNumber() >= k.line && l.lineNumber() <= k.to) near = true; if (!near) continue;
                    if (all == null) all = callsIn(m);
                    for (Call c : all) if (c.name.equals(k.call)) { Location l = m.locationOfCodeIndex(c.at); int line = l == null ? 0 : l.lineNumber(); if (line >= k.line && line <= k.to) found.computeIfAbsent(k, x -> new ArrayList<>()).add(new Object[]{c, l, line}); }
                }
            }
            for (Mock k : here) {
                List<Object[]> l = found.get(k);
                if (l == null) { if (passes.contains(k) && k.type.equals(simple(t.name()))) refuse("Could not mock " + k.shown + ": its call was not found on line " + k.line + " of " + k.file + " as it runs. Build the project again if the file is newer."); continue; }
                /* Two calls of one name on a line: the one that belongs to the type the map knows. */
                List<Object[]> exact = new ArrayList<>(); for (Object[] o : l) if ((int) o[2] == k.line) exact.add(o); if (!exact.isEmpty()) l = exact;
                if (k.start > 0) { List<Object[]> fit = new ArrayList<>(); for (Object[] o : l) if (written(((Call) o[0]).types).size() - 1 == k.inputs.length) fit.add(o); if (!fit.isEmpty()) l = fit; }
                List<Object[]> same = new ArrayList<>(); for (Object[] o : l) if (("." + ((Call) o[0]).owner.replace('/', '.').replace('$', '.')).endsWith("." + k.owner)) same.add(o); if (!same.isEmpty()) l = same;
                for (Object[] o : l) {
                    Call c = (Call) o[0]; BreakpointRequest r = erm.createBreakpointRequest((Location) o[1]); r.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD); calling.put(r, variant(k, c)); r.enable();
                }
                tally(k).ready = true;
            }
        }
        /* The helper class for one kind of call: written by record.js, with the types of the call filled in. */
        Mock variant(Mock k, Call c) throws IOException {
            String key = k.no + " " + k.helper + " " + k.line + " " + c.owner + c.types; Mock v = variants.get(key); if (v != null) return v;
            v = new Mock(); v.no = k.no; v.file = k.file; v.type = k.type; v.start = k.start; v.line = k.line; v.to = k.to; v.call = k.call; v.owner = k.owner; v.from = k.from; v.shown = k.shown; v.then = k.then; v.times = k.times; v.method = c.types;
            List<String> types = written(c.types); int n = types.size() - 1; v.inputs = new String[n]; StringBuilder in = new StringBuilder(c.still ? "Object" : c.owner.startsWith("[") ? "Object" : c.owner.replace('/', '.').replace('$', '.')).append(" self");
            for (int i = 0; i < n; i++) in.append(", ").append(types.get(i)).append(' ').append(v.inputs[i] = k.inputs.length == n ? k.inputs[i] : "arg" + (i + 1));
            String name = k.helper.substring(k.helper.lastIndexOf('.') + 1), own = name + "v" + variants.size() + "_" + number, text = new String(Files.readAllBytes(k.source), StandardCharsets.UTF_8), back = types.get(n);
            v.helper = k.helper.substring(0, k.helper.length() - name.length()) + own; v.source = k.source.resolveSibling(own + ".java");
            Files.write(v.source, text.replace("@NAME@", own).replace("@INPUTS@", in).replace("@BACK@", back.equals("void") ? "Object" : back).getBytes(StandardCharsets.UTF_8));
            variants.put(key, v); return v;
        }
        /* The program stands right before a mocked call. The next method that starts one level deeper is the one. */
        void aboutToCall(BreakpointEvent e) throws Exception {
            ThreadReference t = e.thread(); Strand s = strand(t); s.wait = calling.get(e.request()); s.waitDepth = t.frameCount();
            MethodEntryRequest r = doors.get(t); if (r == null) { r = erm.createMethodEntryRequest(); r.addThreadFilter(t); r.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD); doors.put(t, r); } r.enable();
        }
        void forget(ThreadReference t, Strand s) { s.wait = null; MethodEntryRequest r = doors.get(t); if (r != null && r.isEnabled()) r.disable(); }
        void entered(MethodEntryEvent e) throws Exception {
            ThreadReference t = e.thread(); Strand s = strand(t); Mock k = s.wait; Method m = e.method(); if (k == null) { forget(t, s); return; }
            int depth = t.frameCount(); if (depth <= s.waitDepth) { forget(t, s); return; } if (depth != s.waitDepth + 1 || !m.name().equals(k.call)) return;
            forget(t, s); Mock own = mocked.get(m); if (own != null && own.no == k.no) return;         /* its own first line asks */
            if (m.isNative()) refuse("Could not mock " + k.shown + ": it is built into Java itself, not written in Java. Mock the method of yours that calls it.");
            boolean told = !full && !s.stack.isEmpty() && top(s).depth == s.waitDepth;
            if (answer(k, m, t, s, told)) skip = t; else { s.through = k.no; s.throughDepth = depth; }
        }

        Strand strand(ThreadReference t) {
            Strand s = strands.get(t);
            if (s == null) { String n; try { n = t.name(); } catch (Exception e) { n = "thread"; } strands.put(t, s = new Strand(strands.size(), n)); }
            return s;
        }
        void turn(Strand s) { if (current != s) { current = s; events.add(new Object[]{"t", s.id, s.name}); } }

        /* While a thread is inside the project's code, the ends of its methods and its errors are told too. Outside, it runs undisturbed. */
        void watch(ThreadReference t, Strand s, boolean on) {
            if (s.watched == on) return; s.watched = on;
            EventRequest[] w = watches.get(t);
            if (w == null) {
                List<EventRequest> list = new ArrayList<>();
                for (String p : PACKAGES) { MethodExitRequest r = erm.createMethodExitRequest(); r.addClassFilter(p + ".*"); r.addThreadFilter(t); r.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD); list.add(r); }
                for (String c : BARE) for (String f : new String[]{c, c + "$*"}) { MethodExitRequest r = erm.createMethodExitRequest(); r.addClassFilter(f); r.addThreadFilter(t); r.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD); list.add(r); }
                ExceptionRequest x = erm.createExceptionRequest(null, true, true); x.addThreadFilter(t); x.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD); list.add(x);
                watches.put(t, w = list.toArray(new EventRequest[0]));
            }
            for (EventRequest r : w) r.setEnabled(on);
        }

        /* An error: the methods between where it starts and where it is caught end with it, right away. */
        void thrown(ExceptionEvent e) throws Exception {
            ThreadReference t = e.thread(); Strand s = strand(t); Object error = see(e.exception(), 1, new int[]{20}); s.error = error;
            if (s.stack.isEmpty() || full) return;
            int keep = 0; Location caught = e.catchLocation();
            if (caught != null) { List<StackFrame> frames = t.frames(); for (int i = 0; i < frames.size(); i++) if (frames.get(i).location().method().equals(caught.method())) { keep = frames.size() - i; break; } }
            while (!s.stack.isEmpty() && top(s).depth > keep) leave(s, "x", error);
            if (s.stack.isEmpty()) watch(t, s, false);
        }

        void leave(Strand s, String how, Object value) {
            if (s.stack.isEmpty()) return; s.stack.remove(s.stack.size() - 1); turn(s);
            events.add(new Object[]{how, keep(value)});
        }

        /* The place and the name of a method, worked out once. */
        Object[] about(Method m) {
            Object[] k = known.get(m);
            if (k == null) {
                ReferenceType t = m.declaringType(); String file = place(t); Integer at = fileAt.get(file);
                if (at == null) { fileAt.put(file, at = files.size()); files.add(file); }
                int first = Integer.MAX_VALUE; try { for (Location l : m.allLineLocations()) if (l.lineNumber() > 0) first = Math.min(first, l.lineNumber()); } catch (AbsentInformationException e) { }
                String type = simple(t.name()), name = m.name();
                String shown = name.equals("<init>") ? type + ".constructor" : name.equals("<clinit>") ? type + ".static" : name.startsWith("lambda$") ? "(anonymous)" : type + "." + name;
                known.put(m, k = new Object[]{at, first == Integer.MAX_VALUE ? 0 : first, shown});
            }
            return k;
        }

        /* Better no run at all than a run in which something that should be skipped happens for real. */
        void refuse(String text) {
            try { Files.write(traces.resolve("refused.txt"), text.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { }
            over = true; try { vm.exit(2); } catch (Exception e) { }
            throw new VMDisconnectedException(text);
        }

        /* Runs a method inside the program, on a thread that stands still. What the project's code does meanwhile on that
           thread is not part of the run; what other threads do waits its turn. */
        Value invoke(ThreadReference t, ClassType on, ObjectReference self, Method m, List<Value> args) throws Exception {
            final Value[] out = new Value[1]; final Exception[] bad = new Exception[1];
            Thread w = new Thread(() -> { try { out[0] = self == null ? on.invokeMethod(t, m, args, ClassType.INVOKE_SINGLE_THREADED) : self.invokeMethod(t, m, args, ObjectReference.INVOKE_SINGLE_THREADED); } catch (Exception e) { bad[0] = e; } });
            w.start(); EventQueue queue = vm.eventQueue();
            while (w.isAlive()) {
                EventSet set = queue.remove(1); if (set == null) continue; boolean mine = true;
                for (Event e : set) {
                    if (e instanceof ClassPrepareEvent) { try { arm(((ClassPrepareEvent) e).referenceType()); } catch (Exception x) { } }
                    else if (!(e instanceof LocatableEvent) || !((LocatableEvent) e).thread().equals(t)) mine = false;
                }
                if (mine) set.resume(); else later.add(set);
            }
            w.join(); if (bad[0] != null) throw bad[0]; return out[0];
        }
        static String why(Exception e) { return String.valueOf(e.getMessage() == null ? e : e.getMessage()); }

        /* The class that works out the answers of a mock: compiled against the program's own classes, then put into the program. */
        ClassType helper(Mock k, Method m, ThreadReference t) throws Exception {
            ClassLoaderReference loader = (k.call == null ? m : t.frame(1).location().method()).declaringType().classLoader(); String key = k.helper + ":" + (loader == null ? 0 : loader.uniqueID()); ClassType h = helpers.get(key); if (h != null) return h;
            if (loader == null) refuse("Could not mock " + k.shown + ": it belongs to Java itself.");
            if (k.made == null) {
                javax.tools.JavaCompiler javac = javax.tools.ToolProvider.getSystemJavaCompiler(); if (javac == null) refuse("Could not mock " + k.shown + ": this Java has no compiler. A JDK is needed.");
                Set<String> cp = new LinkedHashSet<>(); if (vm instanceof PathSearchingVirtualMachine) { PathSearchingVirtualMachine v = (PathSearchingVirtualMachine) vm; for (String p : v.classPath()) { Path q = Paths.get(p); jars(q.isAbsolute() ? q : Paths.get(v.baseDirectory()).resolve(p), cp); } }
                Path out = Files.createTempDirectory("codemap-mock-"); List<String> with = new ArrayList<>(List.of("-cp", String.join(File.pathSeparator, cp), "-d", out.toString(), "-proc:none", "-nowarn", "-g:none"));
                try { String v = vm.version(); int now = Integer.parseInt(v.split("[^0-9]")[0]); if (now >= 9 && now < Runtime.version().feature()) { with.add("--release"); with.add(String.valueOf(now)); } } catch (Exception e) { }
                javax.tools.DiagnosticCollector<javax.tools.JavaFileObject> said = new javax.tools.DiagnosticCollector<>();
                try (javax.tools.StandardJavaFileManager files = javac.getStandardFileManager(said, null, StandardCharsets.UTF_8)) {
                    if (!javac.getTask(null, files, said, with, null, files.getJavaFileObjects(k.source.toFile())).call()) {
                        StringBuilder b = new StringBuilder(); List<String> code = Files.readAllLines(k.source, StandardCharsets.UTF_8);
                        for (javax.tools.Diagnostic<?> d : said.getDiagnostics()) if (d.getKind() == javax.tools.Diagnostic.Kind.ERROR) { b.append(d.getMessage(Locale.ENGLISH)).append("\n  ").append(d.getLineNumber() > 0 && d.getLineNumber() <= code.size() ? code.get((int) d.getLineNumber() - 1).trim() : "").append("\n"); if (b.length() > 600) break; }
                        refuse("Could not read a value in the mock of " + k.shown + ": " + b.toString().trim());
                    }
                }
                k.made = new ArrayList<>(); k.names = new ArrayList<>();
                try (java.util.stream.Stream<Path> all = Files.walk(out)) { for (Path p : (Iterable<Path>) all.sorted(Comparator.reverseOrder())::iterator) { if (p.toString().endsWith(".class")) { k.made.add(Files.readAllBytes(p)); String n = out.relativize(p).toString().replace(File.separatorChar, '.'); k.names.add(n.substring(0, n.length() - 6)); } Files.delete(p); } }
            }
            Method define = loader.referenceType().methodsByName("defineClass", "(Ljava/lang/String;[BIILjava/security/ProtectionDomain;)Ljava/lang/Class;").get(0);
            ArrayType bytes = (ArrayType) vm.classesByName("byte[]").get(0); ClassType type = (ClassType) vm.classesByName("java.lang.Class").get(0);
            for (int i = 0; i < k.made.size(); i++) {
                byte[] b = k.made.get(i); ArrayReference a = bytes.newInstance(b.length); a.disableCollection(); List<Value> each = new ArrayList<>(b.length); for (byte x : b) each.add(vm.mirrorOf(x)); a.setValues(each);
                invoke(t, null, loader, define, Arrays.asList(null, a, vm.mirrorOf(0), vm.mirrorOf(b.length), null)); a.enableCollection();
            }
            ClassObjectReference c = (ClassObjectReference) invoke(t, type, null, type.concreteMethodByName("forName", "(Ljava/lang/String;ZLjava/lang/ClassLoader;)Ljava/lang/Class;"), Arrays.asList(vm.mirrorOf(k.helper), vm.mirrorOf(true), loader));
            h = (ClassType) c.reflectedType();
            /* The debugger hands values over only when it knows the types of the inputs by this way in. */
            String types = h.methodsByName("pick").get(0).signature(); Matcher in = Pattern.compile("(\\[*)L([^;]+);").matcher(types.substring(0, types.indexOf(')')));
            while (in.find()) { String n = in.group(2).replace('/', '.'); invoke(t, type, null, type.concreteMethodByName("forName", "(Ljava/lang/String;ZLjava/lang/ClassLoader;)Ljava/lang/Class;"), Arrays.asList(vm.mirrorOf(in.group(1).isEmpty() ? n : in.group(1) + "L" + n + ";"), vm.mirrorOf(false), loader)); }
            helpers.put(key, h); return h;
        }
        /* A jar can name more jars, which is how Maven starts its tests. */
        static void jars(Path p, Set<String> out) {
            if (!Files.exists(p) || !out.add(p.toString()) || Files.isDirectory(p)) return;
            try (java.util.jar.JarFile j = new java.util.jar.JarFile(p.toFile())) {
                String more = j.getManifest() == null ? null : j.getManifest().getMainAttributes().getValue("Class-Path"); if (more == null) return;
                for (String u : more.trim().split("\\s+")) try { jars(Paths.get(p.toUri().resolve(u)), out); } catch (Exception e) { }
            } catch (Exception e) { }
        }
        String thrownBy(InvocationException e) { ObjectReference x = e.exception(); Value v = field(x, "detailMessage"); return simple(x.referenceType().name()) + (v instanceof StringReference ? ": " + ((StringReference) v).value() : ""); }

        /* A mocked method was just called. True when it was given an answer and is over. */
        boolean answer(Mock k, Method m, ThreadReference t, Strand s, boolean write) throws Exception {
            StackFrame frame = t.frame(0); ObjectReference on = frame.thisObject(); List<Value> given = frame.getArgumentValues(), in = new ArrayList<>(); in.add(on); in.addAll(given);
            Value v; int pick; Tally count = tally(k); long spent = 0; for (int i = 0; i < k.times.length; i++) if (k.times[i] > 0 && count.used[i] >= k.times[i]) spent |= 1L << i;
            List<Value> ask = new ArrayList<>(); ask.add(vm.mirrorOf(spent)); ask.addAll(in);
            try {
                ClassType h = helper(k, m, t); pick = ((IntegerValue) invoke(t, h, null, h.methodsByName("pick").get(0), ask)).value();
                if (pick < 0) { if (pick < -1) count.used[-2 - pick]++; count.passed++; return false; }
                boolean none = m.returnTypeName().equals("void") && !k.then[pick].equals("fail"); count.used[pick]++;
                v = none ? vm.mirrorOfVoid() : invoke(t, h, null, h.methodsByName("answer" + pick).get(0), in);
            } catch (InvocationException e) { refuse("Could not read a value in the mock of " + k.shown + ": " + thrownBy(e)); return true; }
            catch (InvalidTypeException | ClassNotLoadedException | IncompatibleThreadStateException e) { refuse("Could not mock " + k.shown + ": " + e); return true; }
            if (v instanceof ObjectReference) try { ((ObjectReference) v).disableCollection(); } catch (Exception e) { }
            boolean fails = k.then[pick].equals("fail");
            if (fails && v == null) refuse("Could not read a value in the mock of " + k.shown + ": an error was expected, not null.");
            if (write && k.call != null) {
                turn(s); Map<String, Object> args = new LinkedHashMap<>(); for (int i = 0; i < given.size(); i++) args.put(i < k.inputs.length ? k.inputs[i] : "arg" + (i + 1), keep(see(given.get(i), 3, new int[]{60})));
                String file = k.start > 0 ? k.from : k.file; Integer at = fileAt.get(file); if (at == null) { fileAt.put(file, at = files.size()); files.add(file); }
                events.add(new Object[]{"c", at, k.start > 0 ? k.start : k.line, k.shown, args}); events.add(new Object[]{"m", k.no, pick});
                Object seen = v instanceof VoidValue ? typed("void") : see(v, 2, new int[]{40}); events.add(new Object[]{fails ? "x" : "r", keep(seen)}); if (fails) s.error = seen;
            } else if (write) {
                turn(s); events.add(new Object[]{"m", k.no, pick}); Object seen = v instanceof VoidValue ? typed("void") : see(v, 2, new int[]{40});
                leave(s, fails ? "x" : "r", seen); s.error = fails ? seen : null; if (s.stack.isEmpty()) watch(t, s, false);
            }
            if (fails) t.stop((ObjectReference) v); else t.forceEarlyReturn(v);
            if (v instanceof ObjectReference) try { ((ObjectReference) v).enableCollection(); } catch (Exception e) { }
            return true;
        }

        void stop(BreakpointEvent e) throws Exception {
            ThreadReference t = e.thread(); Location at = e.location(); Method m = at.method(); Strand s = strand(t);
            if (skip != null && skip.equals(t)) return;
            Mock mock = MOCKS.isEmpty() ? null : mocked.get(m); if (mock != null && at.codeIndex() != m.location().codeIndex()) mock = null;
            if (s.wait != null && t.frameCount() <= s.waitDepth) forget(t, s);
            /* The place that called it asked already. */
            if (mock != null && s.through == mock.no && s.throughDepth == t.frameCount()) { s.through = -1; mock = null; }
            if (full) { if (mock != null) answer(mock, m, t, s, false); return; }
            BreakpointRequest req = (BreakpointRequest) e.request(); Count c = counts.get(m);
            int[] n = hits.computeIfAbsent(req, k -> new int[1]);
            if (mock == null && (++n[0] > HITS || c != null && c.off)) { req.disable(); thinned++; if (c != null && c.off) return; }
            int depth = t.frameCount();
            /* Methods that are gone without having ended were left by an error. */
            while (!s.stack.isEmpty() && (top(s).depth > depth || top(s).depth == depth && !top(s).method.equals(m))) { if (s.blind) leave(s, "r", typed("not followed")); else leave(s, "x", s.error == null ? typed("Exception") : s.error); }
            s.blind = false; s.idle = 0; if (!s.stack.isEmpty()) watch(t, s, true);
            StackFrame frame = t.frame(0); Frame f;
            if (s.stack.isEmpty() || top(s).depth < depth) {
                if (c != null && !mocked.containsKey(m) && ++c.calls >= CALLS) { c.off = true; for (BreakpointRequest r : c.stops) if (r.isEnabled()) { r.disable(); thinned++; } }
                f = new Frame(m, depth); s.stack.add(f); watch(t, s, true); turn(s);
                Object[] k = about(m); Map<String, Object> args = new LinkedHashMap<>();
                ObjectReference self = frame.thisObject(); if (self != null && !m.name().equals("<init>")) args.put("this", keep(see(self, 3, new int[]{60})));
                Map<String, Value> now = locals(frame, true);
                for (Map.Entry<String, Value> v : now.entrySet()) { Object seen = see(v.getValue(), 3, new int[]{60}); f.seen.put(v.getKey(), text(see(v.getValue(), 1, new int[]{12}))); args.put(v.getKey(), keep(seen)); }
                events.add(new Object[]{"c", k[0], k[1], k[2], args});
                if (mock != null) { if (answer(mock, m, t, s, true)) return; frame = t.frame(0); }
                if (main.isEmpty() && m.name().equals("main") && m.isStatic()) main = m.declaringType().name();
            } else f = top(s);
            turn(s);
            Map<String, Object> changed = null;
            for (Map.Entry<String, Value> v : locals(frame, false).entrySet()) {
                String was = f.seen.get(v.getKey()), is = text(see(v.getValue(), 1, new int[]{12}));
                if (is.equals(was)) continue; f.seen.put(v.getKey(), is);
                if (changed == null) changed = new LinkedHashMap<>(); changed.put(v.getKey(), keep(see(v.getValue(), 2, new int[]{40})));
            }
            int line = at.lineNumber();
            if (f.line == line && changed == null && last() != null && "l".equals(last()[0])) return;
            f.line = line; events.add(changed == null ? new Object[]{"l", line} : new Object[]{"l", line, changed});
            if (events.size() >= maxEvents || System.currentTimeMillis() - started > maxMillis) { full = true; if (MOCKS.isEmpty() && CALLS_OF.isEmpty()) erm.deleteAllBreakpoints(); else for (BreakpointRequest b : new ArrayList<>(erm.breakpointRequests())) if (!calling.containsKey(b) && !mocked.containsKey(b.location().method()) || !calling.containsKey(b) && b.location().codeIndex() != b.location().method().location().codeIndex()) b.disable(); for (ThreadReference w : watches.keySet()) for (EventRequest r : watches.get(w)) r.disable(); }
        }
        Object[] last() { return events.isEmpty() ? null : (Object[]) events.get(events.size() - 1); }
        Frame top(Strand s) { return s.stack.get(s.stack.size() - 1); }

        void exit(MethodExitEvent e) throws Exception {
            ThreadReference t = e.thread(); Strand s = strand(t); if (s.stack.isEmpty() || full) return;
            Frame f = top(s);
            /* Ends of methods that are no longer followed: after a few in a row, the thread runs undisturbed until its next stop. */
            if (!f.method.equals(e.method()) || f.depth != t.frameCount()) { if (++s.idle > 30) { s.blind = true; watch(t, s, false); } return; }
            s.idle = 0;
            /* What the last line set is told with the end. */
            Map<String, Object> changed = null;
            try {
                for (Map.Entry<String, Value> v : locals(t.frame(0), false).entrySet()) {
                    String was = f.seen.get(v.getKey()), is = text(see(v.getValue(), 1, new int[]{12}));
                    if (is.equals(was)) continue;
                    if (changed == null) changed = new LinkedHashMap<>(); changed.put(v.getKey(), keep(see(v.getValue(), 2, new int[]{40})));
                }
            } catch (Exception x) { }
            Value v = e.returnValue(); Object given = v instanceof VoidValue ? typed("void") : see(v, 2, new int[]{40});
            s.stack.remove(s.stack.size() - 1); turn(s);
            events.add(changed == null ? new Object[]{"r", keep(given)} : new Object[]{"r", keep(given), changed});
            s.error = null;
            if (s.stack.isEmpty()) watch(t, s, false);
        }

        void end(ThreadReference t) { Strand s = strands.get(t); if (s == null) return; while (!s.stack.isEmpty()) leave(s, "x", s.error == null ? typed("Exception") : s.error); }

        /* The names a method can see right now. */
        Map<String, Value> locals(StackFrame frame, boolean onlyInputs) {
            Map<String, Value> out = new LinkedHashMap<>();
            try {
                List<LocalVariable> vars = frame.visibleVariables(); List<LocalVariable> want = new ArrayList<>();
                for (LocalVariable v : vars) if (!onlyInputs || v.isArgument()) want.add(v);
                Map<LocalVariable, Value> got = frame.getValues(want);
                for (LocalVariable v : want) out.put(v.name(), got.get(v));
            } catch (AbsentInformationException e) {
                if (onlyInputs) try { int i = 0; for (Value v : frame.getArgumentValues()) out.put("input " + (++i), v); } catch (Exception x) { }
            } catch (Exception e) { }
            return out;
        }

        static String simple(String name) { int dot = name.lastIndexOf('.'); return name.substring(dot + 1).replace('$', '.'); }
        static String text(Object v) { StringBuilder b = new StringBuilder(); json(v, b); return b.toString(); }

        Object keep(Object v) {
            if (v == null || v instanceof Boolean || v instanceof Number) return v;
            if (v instanceof String && ((String) v).length() < 40) return v;
            String s = text(v); if (s.length() < 40) return v;
            Integer i = valueAt.get(s); if (i == null) { valueAt.put(s, i = values.size()); values.add(v); }
            return new Object[]{i};
        }

        Value field(ObjectReference o, String name) { Field f = o.referenceType().fieldByName(name); return f == null ? null : o.getValue(f); }

        /* A value as the map shows it: its type, and what is in it a few levels deep. Read from memory only. */
        Object see(Value v, int depth, int[] room) {
            if (v == null) return null;
            if (v instanceof BooleanValue) return ((BooleanValue) v).value();
            if (v instanceof CharValue) return String.valueOf(((CharValue) v).value());
            if (v instanceof LongValue) { long n = ((LongValue) v).value(); return Math.abs(n) < (1L << 53) ? (Object) n : typed("long", String.valueOf(n)); }
            if (v instanceof FloatValue || v instanceof DoubleValue) { double d = ((PrimitiveValue) v).doubleValue(); if (Double.isNaN(d) || Double.isInfinite(d)) return typed("double", String.valueOf(d)); if (d == Math.rint(d) && Math.abs(d) < 1e15) return (long) d; return d; }
            if (v instanceof PrimitiveValue) return ((PrimitiveValue) v).longValue();
            if (v instanceof VoidValue) return typed("void");
            if (v instanceof StringReference) { String s = ((StringReference) v).value(); return s.length() > 2000 ? s.substring(0, 2000) + "…" : s; }
            if (!(v instanceof ObjectReference)) return typed(v.type().name());
            ObjectReference o = (ObjectReference) v; String full = o.referenceType().name(), type = simple(full);
            try {
                if (v instanceof ArrayReference) {
                    ArrayReference a = (ArrayReference) v; Map<String, Object> m = typed(type); m.put("n", a.length());
                    List<Object> items = new ArrayList<>(); if (depth > 0 && room[0]-- > 0) for (Value x : a.getValues(0, Math.min(a.length(), 12))) items.add(see(x, depth - 1, room)); m.put("i", items); return m;
                }
                switch (full) {
                    case "java.lang.Integer": case "java.lang.Long": case "java.lang.Double": case "java.lang.Float": case "java.lang.Short": case "java.lang.Byte": case "java.lang.Boolean": case "java.lang.Character":
                        return see(field(o, "value"), 0, room);
                    case "java.util.Optional": { Map<String, Object> m = typed(type); Value in = field(o, "value"); m.put("n", in == null ? 0 : 1); m.put("i", in == null ? new ArrayList<>() : List.of(see(in, depth, room))); return m; }
                    case "java.time.LocalDate": return typed(type, String.format("%d-%02d-%02d", see(field(o, "year"), 0, room), see(field(o, "month"), 0, room), see(field(o, "day"), 0, room)));
                    case "java.lang.Class": return typed("Class", simple(((ClassObjectReference) o).reflectedType().name()));
                    case "java.util.concurrent.atomic.AtomicInteger": case "java.util.concurrent.atomic.AtomicLong": return see(field(o, "value"), 0, room);
                }
                ReferenceType t = o.referenceType();
                if (t instanceof ClassType) {
                    ClassType c = (ClassType) t;
                    /* An object made for an interface while the program runs, such as a stand-in, goes by the name of the interface. */
                    if (type.contains("Proxy") && !c.interfaces().isEmpty() && c.superclass() != null && c.superclass().name().equals("java.lang.reflect.Proxy")) { Value h = field(o, "h"); String as = simple(c.interfaces().get(0).name()); return h instanceof ObjectReference && ((ObjectReference) h).referenceType().name().contains("Codemap") ? typed(as, "stand-in") : typed(as); }
                    if (c.isEnum() || c.superclass() != null && c.superclass().isEnum()) { Value n = field(o, "name"); Map<String, Object> en = typed(simple((c.isEnum() ? c : c.superclass()).name()), n == null ? "" : ((StringReference) n).value()); en.put("e", 1); return en; }
                    for (ClassType up = c; up != null; up = up.superclass()) if (up.name().equals("java.lang.Throwable")) { Value msg = field(o, "detailMessage"); return typed(type, msg == null ? "" : ((StringReference) msg).value()); }
                }
                List<Value> items = items(o, full); Map<String, Object> m = typed(type);
                if (items != null) {
                    boolean pairs = full.contains("Map"); int n = pairs ? items.size() / 2 : items.size(); m.put("n", n);
                    List<Object> out = new ArrayList<>();
                    if (depth > 0 && room[0]-- > 0) for (int i = 0; i < Math.min(n, 12); i++) out.add(pairs ? new Object[]{see(items.get(2 * i), depth - 1, room), see(items.get(2 * i + 1), depth - 1, room)} : see(items.get(i), depth - 1, room));
                    m.put(pairs ? "k" : "i", out); return m;
                }
                if (!isMine(t)) return m;
                List<Object> fields = new ArrayList<>();
                if (depth > 0 && room[0]-- > 0) { int n = 0; for (Field f : t.allFields()) { if (f.isStatic() || f.isSynthetic()) continue; if (n++ >= 16) { m.put("more", 1); break; } fields.add(new Object[]{f.name(), see(o.getValue(f), depth - 1, room)}); } m.put("f", fields); }
                else m.put("more", 1);
                return m;
            } catch (Exception e) { return typed(type); }
        }

        /* What is in the usual lists, sets and maps of the JDK, read from their own fields. For a map: key, value, key, value. */
        List<Value> items(ObjectReference o, String type) {
            List<Value> out = new ArrayList<>(); final int most = 24;
            switch (type) {
                case "java.util.ArrayList": case "java.util.Vector": case "java.util.Stack": { ArrayReference a = (ArrayReference) field(o, "elementData"); Value n = field(o, type.equals("java.util.ArrayList") ? "size" : "elementCount"); int size = ((IntegerValue) n).value(); if (a != null && size > 0) out.addAll(a.getValues(0, Math.min(size, a.length()))); return pad(out, size); }
                case "java.util.Arrays$ArrayList": { ArrayReference a = (ArrayReference) field(o, "a"); if (a != null && a.length() > 0) out.addAll(a.getValues()); return out; }
                case "java.util.ImmutableCollections$ListN": { ArrayReference a = (ArrayReference) field(o, "elements"); if (a != null && a.length() > 0) out.addAll(a.getValues()); return out; }
                case "java.util.ImmutableCollections$List12": case "java.util.ImmutableCollections$Set12": { Value a = field(o, "e0"), b = field(o, "e1"); out.add(a); if (b != null && !((ObjectReference) b).referenceType().name().equals("java.lang.Object")) out.add(b); return out; }
                case "java.util.ImmutableCollections$SetN": { ArrayReference a = (ArrayReference) field(o, "elements"); if (a != null && a.length() > 0) for (Value x : a.getValues()) if (x != null) out.add(x); return out; }
                case "java.util.ImmutableCollections$Map1": { out.add(field(o, "k0")); out.add(field(o, "v0")); return out; }
                case "java.util.ImmutableCollections$MapN": { ArrayReference a = (ArrayReference) field(o, "table"); if (a != null && a.length() > 0) { List<Value> all = a.getValues(); for (int i = 0; i + 1 < all.size(); i += 2) if (all.get(i) != null) { out.add(all.get(i)); out.add(all.get(i + 1)); } } return out; }
                case "java.util.LinkedHashMap": { int n = 0; for (ObjectReference e = (ObjectReference) field(o, "head"); e != null && n++ < most; e = (ObjectReference) field(e, "after")) { out.add(field(e, "key")); out.add(field(e, "value")); } return padPairs(out, ((IntegerValue) field(o, "size")).value()); }
                case "java.util.HashMap": case "java.util.concurrent.ConcurrentHashMap": {
                    ArrayReference a = (ArrayReference) field(o, "table"); int n = 0;
                    if (a != null && a.length() > 0) for (Value b : a.getValues()) for (ObjectReference e = (ObjectReference) b; e != null && n < most; e = (ObjectReference) field(e, "next")) { Value k = field(e, type.endsWith("ConcurrentHashMap") ? "key" : "key"); if (k == null && type.endsWith("ConcurrentHashMap")) continue; out.add(k); out.add(field(e, type.endsWith("ConcurrentHashMap") ? "val" : "value")); n++; }
                    return type.equals("java.util.HashMap") ? padPairs(out, ((IntegerValue) field(o, "size")).value()) : out;
                }
                case "java.util.HashSet": case "java.util.LinkedHashSet": { ObjectReference map = (ObjectReference) field(o, "map"); if (map == null) return out; List<Value> pairs = items(map, map.referenceType().name()); if (pairs == null) return null; for (int i = 0; i < pairs.size(); i += 2) out.add(pairs.get(i)); return out; }
                case "java.util.LinkedList": { int n = 0; for (ObjectReference e = (ObjectReference) field(o, "first"); e != null && n++ < most; e = (ObjectReference) field(e, "next")) out.add(field(e, "item")); return pad(out, ((IntegerValue) field(o, "size")).value()); }
                case "java.util.Collections$UnmodifiableRandomAccessList": case "java.util.Collections$UnmodifiableList": { ObjectReference in = (ObjectReference) field(o, "list"); return in == null ? out : items(in, in.referenceType().name()); }
                case "java.util.Collections$UnmodifiableSet": case "java.util.Collections$UnmodifiableCollection": { ObjectReference in = (ObjectReference) field(o, "c"); return in == null ? out : items(in, in.referenceType().name()); }
                case "java.util.Collections$UnmodifiableMap": { ObjectReference in = (ObjectReference) field(o, "m"); return in == null ? out : items(in, in.referenceType().name()); }
                case "java.util.Collections$EmptyList": case "java.util.Collections$EmptySet": case "java.util.Collections$EmptyMap": return out;
                case "java.util.Collections$SingletonList": case "java.util.Collections$SingletonSet": { out.add(field(o, "element")); return out; }
            }
            return null;
        }
        /* A list longer than what was read keeps its real length: the rest is left out. */
        List<Value> pad(List<Value> out, int size) { return new Sized(out, size); }
        List<Value> padPairs(List<Value> out, int size) { return new Sized(out, size * 2); }

        synchronized void write() {
            try {
                List<Object> all = new ArrayList<>(events);
                List<Strand> open = new ArrayList<>(strands.values());
                for (Strand s : open) for (int i = s.stack.size() - 1; i >= 0; i--) { if (i == s.stack.size() - 1) all.add(new Object[]{"t", s.id, s.name}); all.add(new Object[]{s.error == null ? "r" : "x", s.error == null ? typed("void") : keep(s.error)}); }
                if (all.isEmpty()) return;
                Map<String, Object> out = new LinkedHashMap<>();
                out.put("version", 1); out.put("language", "java"); out.put("way", "jdi"); try { out.put("java", vm.version()); } catch (Exception e) { }
                if (thinned > 0) out.put("thinned", thinned);
                out.put("argv", List.of(main)); out.put("seconds", (System.currentTimeMillis() - started) / 1000.0); out.put("full", full);
                out.put("files", files); out.put("values", values); out.put("events", all); if (trouble != null) out.put("trouble", trouble);
                if (!MOCKS.isEmpty() || !CALLS_OF.isEmpty()) { List<Object> l = new ArrayList<>(); for (Map.Entry<Integer, Tally> k : tallies.entrySet()) { Map<String, Object> o = new LinkedHashMap<>(); List<Object> u = new ArrayList<>(); for (int x : k.getValue().used) u.add(x); o.put("no", k.getKey()); o.put("used", u); o.put("passed", k.getValue().passed); o.put("ready", k.getValue().ready); l.add(o); } out.put("mocks", l); }
                StringBuilder b = new StringBuilder(); json(out, b);
                Path part = traces.resolve("run-java-" + number + ".json.part");
                Files.write(part, b.toString().getBytes(StandardCharsets.UTF_8));
                Files.move(part, traces.resolve("run-java-" + number + ".json"), StandardCopyOption.REPLACE_EXISTING);
            } catch (Exception e) { }
        }
    }

    /* A list that knows how long the real one is. */
    static final class Sized extends AbstractList<Value> {
        final List<Value> in; final int size;
        Sized(List<Value> in, int size) { this.in = in; this.size = Math.max(size, in.size()); }
        @Override public Value get(int i) { return i < in.size() ? in.get(i) : null; }
        @Override public int size() { return size; }
    }
}
