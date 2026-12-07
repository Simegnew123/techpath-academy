// labTools.ts — Course-level Labs & Tools Hub data layer
// Self-contained: uses data/lab-tools.json (gitignored)
// Provides: LabTool catalog, enrollment-gated access, signed launch tokens,
//           session tracking, completion → LMS progress wiring
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { readDB } from "./store";

// ──────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────

export type LabToolCategory =
  | "networking"
  | "ethical_hacking"
  | "defensive"
  | "sandbox";

export type LabToolType =
  | "browser_embedded"   // iframe-embeddable web tool (e.g. online Wireshark)
  | "lti"                // LTI 1.3 external platform (TryHackMe, CloudLabs)
  | "external_sso"       // external URL with signed SSO token (redirect, not iframe)
  | "local_kit"          // downloadable VM/container spec + lab guide
  | "downloadable_guide"; // PDF/markdown cheat sheet or lab manual

export type LabTool = {
  id: string;
  courseId: string;
  name: string;
  description: string;
  category: LabToolCategory;
  type: LabToolType;
  icon: string;                  // emoji
  /** URL for browser_embedded / external_sso / lti launch target */
  launchUrl: string;
  /** Whether the tool allows iframe embedding (false = open in new tab) */
  iframeAllowed: boolean;
  /** LTI 1.3 config (only for type === "lti") */
  ltiConfig?: {
    platformUrl: string;         // tool provider's OIDC launch URL
    clientId: string;
    deploymentId: string;
    keysetUrl: string;           // where the tool fetches our public key
  };
  /** For local_kit: VM/container specification shown to student */
  environmentSpec?: string;
  /** For downloadable_guide: markdown content of the guide */
  guideContent?: string;
  /** Legal/scope notice — always shown before launch */
  scopeNote: string;
  /** Expected completion time in minutes */
  expectedMinutes: number;
  /** Prerequisite: must have completed this lesson before launching */
  prerequisiteLessonId?: string;
  /** Prerequisite: must have completed at least this % of the course */
  prerequisiteProgressPct?: number;
  /** Whether the tool is active (inactive = hidden from students) */
  isActive: boolean;
  /** Display order within its category group */
  order: number;
  createdAt: string;
};

export type LabToolSessionStatus =
  | "launched"
  | "in_progress"
  | "completed";

export type LabToolSession = {
  id: string;
  userId: string;
  toolId: string;
  courseId: string;
  status: LabToolSessionStatus;
  launchedAt: string;
  completedAt: string | null;
  /** HMAC-signed token — replaces raw URL sharing */
  launchToken: string;
  /** Time spent in minutes (updated by client heartbeat) */
  timeSpentMinutes: number;
  /** Optional score (0-100) for graded labs */
  score: number | null;
};

export type LabToolDB = {
  tools: LabTool[];
  sessions: LabToolSession[];
};

// ──────────────────────────────────────────────────────────────
// Storage
// ──────────────────────────────────────────────────────────────

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "lab-tools.json");

const emptyDB = (): LabToolDB => ({ tools: [], sessions: [] });

let cache: LabToolDB | null = null;
let cacheMtime = 0;

function readLabDB(): LabToolDB {
  let mtime = 0;
  try { mtime = fs.statSync(DB_FILE).mtimeMs; } catch { /* not yet */ }
  if (cache && mtime === cacheMtime) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as LabToolDB;
    cacheMtime = mtime;
    if (!cache.tools) cache.tools = [];
    if (!cache.sessions) cache.sessions = [];
  } catch {
    cache = emptyDB();
    cacheMtime = 0;
  }
  return cache;
}

function writeLabDB(db: LabToolDB): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
  cache = db;
  cacheMtime = fs.statSync(DB_FILE).mtimeMs;
}

function mutateLab(fn: (db: LabToolDB) => void): LabToolDB {
  const db = readLabDB();
  fn(db);
  writeLabDB(db);
  return db;
}

const uid = () => crypto.randomUUID();
const nowISO = () => new Date().toISOString();

// ──────────────────────────────────────────────────────────────
// Launch Token — HMAC-SHA256 signed, prevents raw URL sharing
// ──────────────────────────────────────────────────────────────

const LAUNCH_SECRET =
  process.env.LAB_LAUNCH_SECRET ||
  crypto.createHash("sha256").update("TechPathAcademy-LabLaunch-v1").digest("hex");

export function generateLaunchToken(userId: string, toolId: string): string {
  const payload = {
    uid: userId,
    tid: toolId,
    exp: Date.now() + 4 * 60 * 60 * 1000, // 4-hour expiry
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", LAUNCH_SECRET).update(payloadB64).digest("base64url");
  return `${payloadB64}.${sig}`;
}

export function verifyLaunchToken(token: string): { uid: string; tid: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", LAUNCH_SECRET).update(payloadB64).digest("base64url");
  if (sig !== expectedSig) return null;
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────────────────────
// Access Control — enrollment + prerequisite check
// ──────────────────────────────────────────────────────────────

export type LabAccessResult =
  | { allowed: true }
  | { allowed: false; reason: string };

export function checkLabAccess(
  userId: string,
  tool: LabTool
): LabAccessResult {
  const db = readDB();

  // 1. Enrollment check (free courses bypass)
  const course = db.courses.find((c) => c.id === tool.courseId);
  if (!course) return { allowed: false, reason: "Course not found." };
  if (course.price > 0) {
    const enrolled = db.enrollments.some(
      (e) => e.userId === userId && e.courseId === tool.courseId
    );
    if (!enrolled) {
      return {
        allowed: false,
        reason: "You must be enrolled in this course to access lab tools.",
      };
    }
  }

  // 2. Prerequisite lesson check
  if (tool.prerequisiteLessonId) {
    const lessonDone = db.progress.some(
      (p) => p.userId === userId && p.lessonId === tool.prerequisiteLessonId
    );
    if (!lessonDone) {
      const lesson = db.lessons.find((l) => l.id === tool.prerequisiteLessonId);
      return {
        allowed: false,
        reason: `Complete the lesson "${lesson?.title || "prerequisite"}" first.`,
      };
    }
  }

  // 3. Prerequisite progress % check
  if (tool.prerequisiteProgressPct && tool.prerequisiteProgressPct > 0) {
    const lessons = db.lessons.filter((l) => l.courseId === tool.courseId);
    const done = db.progress.filter(
      (p) => p.userId === userId && lessons.some((l) => l.id === p.lessonId)
    );
    const pct = lessons.length > 0 ? Math.round((done.length / lessons.length) * 100) : 0;
    if (pct < tool.prerequisiteProgressPct) {
      return {
        allowed: false,
        reason: `Reach ${tool.prerequisiteProgressPct}% course progress first (you're at ${pct}%).`,
      };
    }
  }

  return { allowed: true };
}

// ──────────────────────────────────────────────────────────────
// LabTool CRUD
// ──────────────────────────────────────────────────────────────

export function getLabToolsForCourse(courseId: string): LabTool[] {
  return readLabDB()
    .tools.filter((t) => t.courseId === courseId && t.isActive)
    .sort((a, b) => a.order - b.order);
}

export function getAllLabTools(): LabTool[] {
  return readLabDB().tools.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function getLabToolById(id: string): LabTool | undefined {
  return readLabDB().tools.find((t) => t.id === id);
}

export function createLabTool(
  data: Omit<LabTool, "id" | "createdAt">
): LabTool {
  const tool: LabTool = { ...data, id: uid(), createdAt: nowISO() };
  mutateLab((db) => { db.tools.push(tool); });
  return tool;
}

export function updateLabTool(id: string, updates: Partial<LabTool>): void {
  mutateLab((db) => {
    const t = db.tools.find((t) => t.id === id);
    if (t) Object.assign(t, updates);
  });
}

export function deleteLabTool(id: string): void {
  mutateLab((db) => {
    db.tools = db.tools.filter((t) => t.id !== id);
    db.sessions = db.sessions.filter((s) => s.toolId !== id);
  });
}

// ──────────────────────────────────────────────────────────────
// Session Management
// ──────────────────────────────────────────────────────────────

export function launchLabTool(
  userId: string,
  tool: LabTool
): LabToolSession {
  const token = generateLaunchToken(userId, tool.id);
  const session: LabToolSession = {
    id: uid(),
    userId,
    toolId: tool.id,
    courseId: tool.courseId,
    status: "launched",
    launchedAt: nowISO(),
    completedAt: null,
    launchToken: token,
    timeSpentMinutes: 0,
    score: null,
  };
  mutateLab((db) => { db.sessions.unshift(session); });
  return session;
}

export function getLabToolSessions(
  userId: string,
  courseId?: string
): LabToolSession[] {
  return readLabDB().sessions.filter(
    (s) =>
      s.userId === userId &&
      (!courseId || s.courseId === courseId)
  );
}

export function getLabToolSessionById(id: string): LabToolSession | undefined {
  return readLabDB().sessions.find((s) => s.id === id);
}

export function updateLabToolSession(
  id: string,
  userId: string,
  updates: Partial<Pick<LabToolSession, "status" | "timeSpentMinutes" | "score">>
): LabToolSession | undefined {
  let updated: LabToolSession | undefined;
  mutateLab((db) => {
    const s = db.sessions.find((s) => s.id === id && s.userId === userId);
    if (s) {
      Object.assign(s, updates);
      if (updates.status === "completed" && !s.completedAt) {
        s.completedAt = nowISO();
      }
      updated = s;
    }
  });
  return updated;
}

export function isLabToolCompleted(userId: string, toolId: string): boolean {
  return readLabDB().sessions.some(
    (s) => s.userId === userId && s.toolId === toolId && s.status === "completed"
  );
}

export function getCompletedLabCount(userId: string, courseId: string): number {
  const tools = getLabToolsForCourse(courseId);
  const toolIds = new Set(tools.map((t) => t.id));
  return readLabDB().sessions.filter(
    (s) => s.userId === userId && toolIds.has(s.toolId) && s.status === "completed"
  ).length;
}

// ──────────────────────────────────────────────────────────────
// Category metadata for UI
// ──────────────────────────────────────────────────────────────

export const LAB_CATEGORY_META: Record<
  LabToolCategory,
  { label: string; icon: string; color: string; description: string }
> = {
  networking: {
    label: "Networking & Topology",
    icon: "🌐",
    color: "blue",
    description: "Network simulation, packet capture, subnetting, and topology design tools.",
  },
  ethical_hacking: {
    label: "Ethical Hacking & Pentesting",
    icon: "⚔️",
    color: "red",
    description: "Scanning, exploitation, web app testing, and password attack labs.",
  },
  defensive: {
    label: "Defensive / Monitoring",
    icon: "🛡️",
    color: "emerald",
    description: "SIEM, IDS/IPS, log analysis, and threat hunting exercises.",
  },
  sandbox: {
    label: "Sandbox Utilities",
    icon: "📦",
    color: "amber",
    description: "Isolated terminals, sandboxes, and practice environments.",
  },
};

export const LAB_TYPE_META: Record<
  LabToolType,
  { label: string; icon: string; description: string }
> = {
  browser_embedded: {
    label: "Browser Tool",
    icon: "🖥️",
    description: "Launches instantly in your browser — no installation needed.",
  },
  lti: {
    label: "LTI Platform",
    icon: "🔗",
    description: "Launches via LTI 1.3 single sign-on to an external lab platform.",
  },
  external_sso: {
    label: "External Lab",
    icon: "🚀",
    description: "Redirects to an external platform with authenticated session.",
  },
  local_kit: {
    label: "Local Lab Kit",
    icon: "💾",
    description: "Download VM/container specs and lab guide to run locally.",
  },
  downloadable_guide: {
    label: "Guide / Cheatsheet",
    icon: "📄",
    description: "Downloadable reference material — PDF or markdown.",
  },
};

// ──────────────────────────────────────────────────────────────
// Seed — create lab tools for existing courses on fresh deploy
// ──────────────────────────────────────────────────────────────

export function ensureLabToolsSeed(): void {
  const db = readLabDB();
  if (db.tools.length > 0) return; // idempotent

  // Look up course IDs from the main DB by slug
  const mainDB = readDB();
  const slugToId: Record<string, string> = {};
  for (const c of mainDB.courses) {
    slugToId[c.slug] = c.id;
  }

  const tools: Omit<LabTool, "id" | "createdAt">[] = [];
  let order = 0;

  // ── Networking Fundamentals ──
  const netId = slugToId["networking-fundamentals"];
  if (netId) {
    tools.push(
      {
        courseId: netId, name: "Subnetting Calculator & Practice", description: "Interactive subnet calculator with practice problems. Calculate network/host ranges, broadcast addresses, and CIDR notation.",
        category: "networking", type: "browser_embedded", icon: "🧮",
        launchUrl: "https://www.subnet-calculator.com/", iframeAllowed: true,
        scopeNote: "This is a read-only web tool. No network traffic is generated. Use it to practice subnet calculations.",
        expectedMinutes: 20, prerequisiteProgressPct: 30, isActive: true, order: order++,
      },
      {
        courseId: netId, name: "Network Topology Designer", description: "Design and visualize network topologies. Drag-and-drop switches, routers, and hosts to build LAN/WAN diagrams.",
        category: "networking", type: "browser_embedded", icon: "🗂️",
        launchUrl: "https://www.draw.io/", iframeAllowed: false,
        scopeNote: "Opens in a new tab. Use draw.io to create network topology diagrams for your lab assignments.",
        expectedMinutes: 30, prerequisiteProgressPct: 40, isActive: true, order: order++,
      },
      {
        courseId: netId, name: "Wireshark Packet Capture Lab", description: "Capture and analyze network packets using Wireshark. Identify protocols, inspect headers, and detect anomalies.",
        category: "networking", type: "local_kit", icon: "🦈",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "Install Wireshark on your own machine. Only capture traffic on your own network interface. Do not capture on networks you do not own.",
        expectedMinutes: 45, prerequisiteProgressPct: 50, isActive: true, order: order++,
        environmentSpec: "OS: Windows/Linux/macOS\nWireshark 4.x (free download from wireshark.org)\nNetwork interface for capture\nSample PCAP files provided in lesson materials",
        guideContent: "1. Download and install Wireshark from https://www.wireshark.org/\n2. Start a capture on your primary network interface\n3. Browse to a website (e.g. example.com)\n4. Stop the capture and filter by 'http'\n5. Identify the TCP handshake (SYN, SYN-ACK, ACK)\n6. Save the capture as a .pcap file\n7. Answer: What port number did the server use? What was the TTL in the response packets?",
      },
      {
        courseId: netId, name: "CIDR & VLSM Cheat Sheet", description: "Quick reference for CIDR notation, subnet masks, and VLSM calculations.",
        category: "networking", type: "downloadable_guide", icon: "📋",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "Reference document only — no active network interaction.",
        expectedMinutes: 10, isActive: true, order: order++,
        guideContent: "CIDR Quick Reference\n\n/32 = 1 IP (255.255.255.255)\n/30 = 4 IPs (255.255.255.252)\n/29 = 8 IPs (255.255.255.248)\n/28 = 16 IPs (255.255.255.240)\n/27 = 32 IPs (255.255.255.224)\n/26 = 64 IPs (255.255.255.192)\n/25 = 128 IPs (255.255.255.128)\n/24 = 256 IPs (255.255.255.0)\n/23 = 512 IPs (255.255.254.0)\n/22 = 1024 IPs (255.255.252.0)\n/16 = 65536 IPs (255.255.0.0)\n\nVLSM Rules:\n- Sort subnets by size (largest first)\n- Allocate the largest subnet first\n- Use the next power-of-2 boundary for each subsequent subnet\n- Verify: total allocated IPs <= subnet size\n\nUsable hosts = 2^(32-prefix) - 2 (network + broadcast)",
      },
    );
  }

  // ── Ethical Hacking Basics ──
  const hackId = slugToId["ethical-hacking-basics"];
  if (hackId) {
    tools.push(
      {
        courseId: hackId, name: "Nmap Practice Lab (Metasploitable)", description: "Practice Nmap scanning against a deliberately vulnerable Metasploitable 2 VM. Discover open ports, services, and OS fingerprints.",
        category: "ethical_hacking", type: "local_kit", icon: "🔍",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "ONLY scan the Metasploitable VM on your isolated lab network (e.g. 10.0.0.0/24 or NAT-only). Scanning any other network is unauthorized and illegal.",
        expectedMinutes: 40, prerequisiteProgressPct: 40, isActive: true, order: order++,
        environmentSpec: "VM 1: Kali Linux (attacker) — 2GB RAM, NAT network\nVM 2: Metasploitable 2 (target) — 512MB RAM, same NAT network\nBoth VMs on host-only or NAT network — NOT bridged to real network",
        guideContent: "1. Boot both VMs (Kali + Metasploitable)\n2. Find Metasploitable IP: `arp-scan -l` or check VM DHCP\n3. Fast scan: `nmap -F <target-ip>`\n4. Full scan: `nmap -p- <target-ip>`\n5. Service detection: `nmap -sV <target-ip>`\n6. OS detection: `nmap -O <target-ip>`\n7. NSE scripts: `nmap -sC <target-ip>`\n8. Document: How many open ports? What services? What OS?",
      },
      {
        courseId: hackId, name: "OWASP Juice Shop (Web App Pentest)", description: "Hack a deliberately vulnerable web application. Practice SQL injection, XSS, broken access control, and more.",
        category: "ethical_hacking", type: "external_sso", icon: "🧃",
        launchUrl: "https://owasp-juice.shop/",
        iframeAllowed: false,
        scopeNote: "OWASP Juice Shop is a legal practice target. Only exploit the juice.shop demo instance or your own local instance. Do not apply these techniques to other websites.",
        expectedMinutes: 60, prerequisiteProgressPct: 60, isActive: true, order: order++,
      },
      {
        courseId: hackId, name: "SQL Injection Practice (DVWA)", description: "Practice SQL injection attacks against Damn Vulnerable Web App (DVWA) in a controlled environment.",
        category: "ethical_hacking", type: "local_kit", icon: "💉",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "DVWA must run on your local machine or isolated VM only. Never deploy DVWA on a public server. All testing is against your own isolated instance.",
        expectedMinutes: 35, prerequisiteProgressPct: 50, isActive: true, order: order++,
        environmentSpec: "Option A: Docker — `docker run -d -p 8080:80 vulnerables/web-dvwa`\nOption B: XAMPP + DVWA download from github.com/digininja/DVWA\nAccess: http://localhost:8080 (or your VM IP)\nDefault creds: admin / password",
        guideContent: "1. Start DVWA and log in (admin/password)\n2. Set security level to 'Low'\n3. Go to SQL Injection page\n4. Enter: 1' OR 1=1 --\n5. Observe: all users returned (SQLi confirmed)\n6. Try: 1' UNION SELECT 1, table_name FROM information_schema.tables --\n7. Switch to 'Medium' security and adapt your payload\n8. Document: What payload worked at each level? Why?",
      },
    );
  }

  // ── Kali Linux for Penetration Testing ──
  const kaliId = slugToId["kali-linux-for-penetration-testing"];
  if (kaliId) {
    tools.push(
      {
        courseId: kaliId, name: "Metasploit Exploitation Lab", description: "Use Metasploit Framework to exploit known vulnerabilities on Metasploitable 2. Practice exploit selection, payload configuration, and post-exploitation.",
        category: "ethical_hacking", type: "local_kit", icon: "💥",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "ONLY exploit your isolated Metasploitable VM. Never run Metasploit against any system you do not own and have written permission to test.",
        expectedMinutes: 50, prerequisiteProgressPct: 50, isActive: true, order: order++,
        environmentSpec: "VM 1: Kali Linux with Metasploit Framework installed\nVM 2: Metasploitable 2 (target)\nNetwork: host-only or NAT (isolated)",
        guideContent: "1. Start msfconsole on Kali\n2. Search: `search vsftpd`\n3. Use: `use exploit/unix/ftp/vsftpd_234_backdoor`\n4. Set RHOSTS to Metasploitable IP\n5. Run: `exploit`\n6. Get a shell: `whoami`, `id`, `uname -a`\n7. Try another: `search unrealircd`\n8. Document each exploit: CVE, payload, privilege level obtained",
      },
      {
        courseId: kaliId, name: "Burp Suite Web Proxy Lab", description: "Configure Burp Suite as a web proxy. Intercept, modify, and replay HTTP requests against DVWA.",
        category: "ethical_hacking", type: "local_kit", icon: "🦂",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "Only proxy traffic to your own DVWA instance. Never intercept traffic from websites you do not own.",
        expectedMinutes: 40, prerequisiteProgressPct: 60, isActive: true, order: order++,
        environmentSpec: "Kali Linux with Burp Suite Community (pre-installed)\nDVWA running locally (Docker or XAMPP)\nBrowser proxy set to 127.0.0.1:8080",
        guideContent: "1. Start Burp Suite on Kali\n2. Set browser proxy to 127.0.0.1:8080\n3. Browse to DVWA login page\n4. Turn on Intercept in Burp Proxy tab\n5. Submit login form — see intercepted request\n6. Send to Repeater — modify username to: admin' OR '1'='1\n7. Send request — observe response\n8. Try Intruder for password brute-force\n9. Document: What did you intercept? What modifications worked?",
      },
      {
        courseId: kaliId, name: "Password Cracking Lab (John & Hashcat)", description: "Practice offline password hash cracking with John the Ripper and Hashcat using the rockyou wordlist.",
        category: "ethical_hacking", type: "local_kit", icon: "🔐",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "Only crack hashes from your own lab VMs. Cracking passwords from systems you do not own is illegal.",
        expectedMinutes: 35, prerequisiteProgressPct: 70, isActive: true, order: order++,
        environmentSpec: "Kali Linux (John + Hashcat pre-installed)\nrockyou.txt wordlist: /usr/share/wordlists/rockyou.txt (unzip first)\nSample hash files provided in lesson materials",
        guideContent: "1. Unzip rockyou: `gunzip /usr/share/wordlists/rockyou.txt.gz`\n2. John basic: `john --wordlist=rockyou.txt hashes.txt`\n3. John show: `john --show hashes.txt`\n4. Hashcat MD5: `hashcat -m 0 -a 0 hashes.txt rockyou.txt`\n5. Hashcat NTLM: `hashcat -m 1000 -a 0 hashes.txt rockyou.txt`\n6. Try mask attack: `hashcat -m 0 -a 3 hashes.txt ?l?l?l?l?d?d`\n7. Document: How many cracked? Which was fastest? GPU vs CPU?",
      },
    );
  }

  // ── Cyber Security Essentials ──
  const cyberId = slugToId["cyber-security-essentials"];
  if (cyberId) {
    tools.push(
      {
        courseId: cyberId, name: "Snort IDS Configuration Lab", description: "Configure Snort as an Intrusion Detection System. Write custom rules and analyze alerts from network traffic.",
        category: "defensive", type: "local_kit", icon: "🐲",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "Run Snort on your own machine monitoring your own traffic. Do not deploy on production networks without authorization.",
        expectedMinutes: 45, prerequisiteProgressPct: 40, isActive: true, order: order++,
        environmentSpec: "Linux VM (Ubuntu recommended)\nSnort 3.x: `sudo apt install snort`\nNetwork interface for monitoring\nSample PCAP files for testing rules",
        guideContent: "1. Install Snort: `sudo apt install snort`\n2. Configure HOME_NET in /etc/snort/snort.conf\n3. Write a test rule:\n   alert icmp any any -> $HOME_NET any (msg:\"Ping detected\"; sid:1001;)\n4. Start Snort: `sudo snort -i eth0 -c /etc/snort/snort.conf -A console`\n5. Ping from another machine — observe alert\n6. Add an SSH brute-force rule\n7. Generate traffic and check alerts\n8. Document: What rules worked? What alerts fired?",
      },
      {
        courseId: cyberId, name: "Security Incident Response Simulation", description: "Walk through a simulated security incident. Practice detection, containment, eradication, and recovery following NIST IR phases.",
        category: "defensive", type: "downloadable_guide", icon: "🚨",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "This is a tabletop exercise. No active network interaction required.",
        expectedMinutes: 30, prerequisiteProgressPct: 50, isActive: true, order: order++,
        guideContent: "Incident Response Tabletop Exercise\n\nScenario: At 2:47 AM, your SIEM alerts on 500+ failed login attempts from IP 185.220.101.45 targeting the admin account of your web server.\n\nPhase 1 — Detection & Analysis:\n- What logs do you check? (auth.log, web access logs, SIEM alerts)\n- Is this a brute-force? Is the attacker already inside?\n- What is the scope? (which systems are affected?)\n\nPhase 2 — Containment:\n- Block the source IP at the firewall\n- Disable the admin account temporarily\n- Enable rate limiting on SSH\n\nPhase 3 — Eradication:\n- Check for backdoors or new user accounts\n- Review recent cron jobs\n- Scan for malware\n\nPhase 4 — Recovery:\n- Reset the admin password\n- Enable MFA for all admin accounts\n- Restore from known-good backup if compromised\n\nPhase 5 — Post-Incident:\n- What went well? What failed?\n- Update the IR plan\n- Schedule security awareness training\n- File an incident report\n\nDiscussion Questions:\n1. How fast was detection? Could it have been faster?\n2. Did containment cause any business disruption?\n3. What monitoring improvements would prevent recurrence?",
      },
      {
        courseId: cyberId, name: "Password Strength & Hash Analyzer", description: "Test password strength and understand how hash algorithms work. Compare MD5, SHA-256, bcrypt, and Argon2.",
        category: "defensive", type: "browser_embedded", icon: "🔑",
        launchUrl: "https://passwordhashing.com/",
        iframeAllowed: false,
        scopeNote: "Web-based tool. Do not enter real production passwords — use test passwords only.",
        expectedMinutes: 15, prerequisiteProgressPct: 30, isActive: true, order: order++,
      },
    );
  }

  // ── Bug Bounty Hunting ──
  const bbId = slugToId["bug-bounty-hunting"];
  if (bbId) {
    tools.push(
      {
        courseId: bbId, name: "Recon Toolkit Lab (Subfinder + Amass)", description: "Practice passive subdomain enumeration using subfinder and amass. Build a target asset inventory for a bug bounty program.",
        category: "ethical_hacking", type: "local_kit", icon: "🗺️",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "Only enumerate domains that are explicitly in scope of a bug bounty program. Passive recon (DNS records, certificates) is generally safe; active scanning requires explicit authorization.",
        expectedMinutes: 30, prerequisiteProgressPct: 30, isActive: true, order: order++,
        environmentSpec: "Kali Linux or any Linux with Go installed\nsubfinder: `go install github.com/projectdiscovery/subfinder/v2/cmd/subfinder@latest`\namass: `go install github.com/owasp-amass/amass/v4/...@latest`\nAPI keys for Shodan, SecurityTrails (free tier)",
        guideContent: "1. Pick a target from a public bug bounty program (e.g. from HackerOne)\n2. Run subfinder: `subfinder -d target.com -o subs.txt`\n3. Run amass: `amass enum -passive -d target.com -o amass_subs.txt`\n4. Combine and deduplicate: `cat subs.txt amass_subs.txt | sort -u > all_subs.txt`\n5. Resolve live hosts: `cat all_subs.txt | while read d; do host $d; done | grep 'has address'`\n6. Check for interesting subdomains: dev, staging, api, admin, test\n7. Document: How many subdomains? Any interesting ones?\n8. This asset list becomes your testing scope",
      },
      {
        courseId: bbId, name: "Bug Bounty Recon Cheatsheet", description: "Quick reference for recon tools, commands, and methodology used in bug bounty hunting.",
        category: "ethical_hacking", type: "downloadable_guide", icon: "📓",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "Reference document only. All active testing must be within program scope.",
        expectedMinutes: 10, isActive: true, order: order++,
        guideContent: "Bug Bounty Recon Cheatsheet\n\n== Passive Recon ==\nsubfinder -d target.com\namass enum -passive -d target.com\ncensys search \"services.tls.certificates.leaf_data.subject.common_name: *.target.com\"\ncrt.sh/?q=%25.target.com\n\n== Active Recon ==\nnmap -sV -p- target.com (only if in scope)\ngobuster dir -u https://target.com -w common.txt\nffuf -u https://target.com/FUZZ -w wordlist.txt\nnuclei -u https://target.com (template-based vuln scanner)\n\n== Web App Testing ==\nBurp Suite: Intercept, Repeater, Intruder\nsqlmap -u 'https://target.com/page?id=1' --batch\ngobuster vhost -u target.com -w subdomains.txt\n\n== Common Bug Classes ==\n- XSS: test all input fields with <script>alert(1)</script>\n- SQLi: ' OR 1=1 --, ' UNION SELECT 1,2,3 --\n- IDOR: change /api/user/123 to /api/user/124\n- SSRF: test URL parameters with http://localhost\n- CSRF: check for missing tokens on state-changing requests\n- Open Redirect: ?redirect=https://evil.com\n\n== Reporting ==\n- Title: [Bug Class] in [endpoint/feature]\n- Description: What you found, step-by-step\n- Impact: What an attacker can do\n- Reproduction: Exact steps to reproduce\n- Remediation: How to fix it\n- Severity: CVSS score with justification",
      },
      {
        courseId: bbId, name: "PortSwigger Web Security Academy", description: "Free interactive labs for web vulnerability testing. Covers OWASP Top 10, OAuth, JWT, and advanced topics.",
        category: "ethical_hacking", type: "external_sso", icon: "🎓",
        launchUrl: "https://portswigger.net/web-security",
        iframeAllowed: false,
        scopeNote: "PortSwigger Web Security Academy provides free, legal practice labs. All testing is against designated lab instances only.",
        expectedMinutes: 60, prerequisiteProgressPct: 40, isActive: true, order: order++,
      },
    );
  }

  // ── Linux Administration ──
  const linuxId = slugToId["linux-administration"];
  if (linuxId) {
    tools.push(
      {
        courseId: linuxId, name: "Linux Terminal Practice (Browser)", description: "Practice Linux commands directly in your browser. No installation needed — runs a real Linux shell in a sandbox.",
        category: "sandbox", type: "browser_embedded", icon: "💻",
        launchUrl: "https://www.browserling.com/tools/linux-shell",
        iframeAllowed: false,
        scopeNote: "Browser-based sandbox. All commands run in an isolated, temporary environment. Do not enter sensitive data.",
        expectedMinutes: 20, isActive: true, order: order++,
      },
      {
        courseId: linuxId, name: "Bash Scripting Reference Guide", description: "Complete bash scripting cheatsheet: variables, loops, conditionals, functions, and common patterns.",
        category: "sandbox", type: "downloadable_guide", icon: "📜",
        launchUrl: "",
        iframeAllowed: false,
        scopeNote: "Reference document only — no active system interaction.",
        expectedMinutes: 15, isActive: true, order: order++,
        guideContent: "Bash Scripting Cheatsheet\n\n== Variables ==\nname='value'     # no spaces around =\necho $name\nreadonly name    # make read-only\nunset name       # delete variable\n\n== Conditionals ==\nif [ -f file.txt ]; then\n  echo 'File exists'\nelif [ -d dir ]; then\n  echo 'Directory exists'\nelse\n  echo 'Not found'\nfi\n\n== Loops ==\nfor i in 1 2 3 4 5; do\n  echo $i\ndone\n\nwhile [ $count -lt 10 ]; do\n  echo $count\n  ((count++))\ndone\n\n== Functions ==\ngreet() {\n  echo 'Hello, $1!'\n}\ngreet 'World'\n\n== Common Tests ==\n-f file   exists and is regular file\n-d dir    exists and is directory\n-r file   readable\n-w file   writable\n-x file   executable\n-z str    string is empty\n-n str    string is not empty\nnum1 -eq num2  equal\nnum1 -lt num2  less than\nnum1 -gt num2  greater than\n\n== Useful Patterns ==\nset -e          # exit on error\nset -x          # print commands as they run\ntrap cleanup EXIT  # run function on exit\n$?              # exit code of last command\n$@              # all arguments\n$#              # number of arguments\n$(command)      # command substitution",
      },
    );
  }

  // ── IT Support Fundamentals ──
  const itId = slugToId["it-support-fundamentals"];
  if (itId) {
    tools.push(
      {
        courseId: itId, name: "Windows Command Line Practice", description: "Practice essential Windows CMD and PowerShell commands in an interactive browser simulator.",
        category: "sandbox", type: "browser_embedded", icon: "🪟",
        launchUrl: "https://www.tutorialspoint.com/windows_terminal_online.htm",
        iframeAllowed: false,
        scopeNote: "Browser-based Windows terminal simulator. No real system is affected. Practice commands in a safe sandbox.",
        expectedMinutes: 20, isActive: true, order: order++,
      },
    );
  }

  // Write all tools
  if (tools.length > 0) {
    const now = nowISO();
    mutateLab((d) => {
      for (const t of tools) {
        d.tools.push({ ...t, id: uid(), createdAt: now });
      }
    });
    console.log(`[lab-tools] Seeded ${tools.length} lab tools across ${new Set(tools.map((t) => t.courseId)).size} courses`);
  }
}
