# Session 1: Inventory and ad-hoc commands

**Work from this directory:** `cd 01-inventory-adhoc`

**Goal:** understand what an Ansible command is made of, and use one to install a package on two servers at once.

**Starting state:** the four lab servers are not running, or are fresh.  
**Ending state:** the four servers running, back to a clean state.

New to Ansible? Do Steps 1 to 6 in order and skip [Going further](#going-further) for now.  
It holds the details you can come back for later.

## The idea in one minute

**You describe how a server should look. Ansible connects over SSH and changes only what does not match.**

Say you need the package `tree` on two servers:

| By hand | With Ansible |
|---|---|
| SSH into app1, run `sudo apt install tree`, log out | Run **one command** from your machine |
| SSH into app2, do the same again | Ansible does both servers for you |
| Did I already do this one? Better check | Run it again: it only fixes what is missing |

Nothing special is installed on the servers.  
They only need SSH and Python.

## The words you will meet

| Word | Plain meaning | In this lab |
|---|---|---|
| **Control node** | the machine you type on | your computer |
| **Managed node** | a server Ansible takes care of | `lb1`, `app1`, `app2`, `db1` |
| **Inventory** | the list of servers, sorted into groups | [`inventory.ini`](inventory.ini) |
| **Module** | a small tool that does one job | `ping`, `apt`, `copy` |
| **Become** | run as root, like `sudo` | `-b` |
| **Ad-hoc command** | one task typed in the terminal | every `ansible ...` line below |

## How to read any Ansible command

Every command answers the same questions.  
When one looks confusing, split it like this:

```text
ansible   app      -b        -m apt        -a 'name=tree state=present'
          ───      ──        ──────        ────────────────────────────
          WHERE    AS WHO    WHICH TOOL    WITH WHICH DETAILS
          group    root      module        arguments
```

Read aloud: "On the **app** servers, as **root**, use **apt** to make sure **tree** is **present**."

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running
    ssh -V

Ports **2201–2204** and **8080** must be free.

---

## Step 1: Start the servers

**The idea:** you need some servers to practise on.  
Here they are four Docker containers that behave like real Ubuntu machines.

### Bootstrap

    ../lab-env/setup.sh        # first time: creates an SSH key, builds, starts
    ../lab-env/reset.sh        # any time after: throws the servers away, starts clean ones

Run **one** of the two.  
The first build takes a minute or two.

**Expect**

It ends with `Waiting for SSH on all four servers 2201 2202 2203 2204 ready.`

```text
your computer ──SSH──┬── lb1     load balancer
                     ├── app1    application
                     ├── app2    application
                     └── db1     database
```

---

## Step 2: Say hello to every server

**The idea:** before asking for any work, check that Ansible can reach the servers.

**Do**

    ansible all -m ping

| Part | Question | Meaning |
|---|---|---|
| `all` | where? | every server in the inventory |
| `-m ping` | which tool? | the `ping` module |

**Expect**

Four answers, in any order, each with:

```text
app1 | SUCCESS => {
    "changed": false,
    "ping": "pong"
}
```

**What happened**

Ansible logged in to each server over SSH, ran a tiny Python program there, and brought the answer back.  
"pong" means "I can log in and Python works".  
The order varies because Ansible talks to the servers **at the same time**.

This is always the first thing to try when something does not work.

---

## Step 3: How Ansible knows the servers

**The idea:** you typed `all`, not four addresses.  
The names come from the **inventory**.

**Do**

Open [`inventory.ini`](inventory.ini) and find these lines:

```ini
[app]                        # a group called "app"
app1 ansible_port=2202       # a server, and the SSH port to reach it
app2 ansible_port=2203
```

Now ask Ansible to show what it understood:

    ansible-inventory --graph
    ansible app --list-hosts
    ansible backend --list-hosts

**Expect**

- `--graph` draws the groups as a tree.
- `app` matches 2 servers: app1 and app2.
- `backend` matches 3: app1, app2 and db1. It is a **group of groups**, made by `[backend:children]`.

**What happened**

`--list-hosts` changes nothing: it only answers "who would this touch?".  
All four servers use the address `127.0.0.1` because they are containers on your computer, so only the port differs.  
Real servers would each have their own address.

> **Golden rule:** before a command that changes something, run `ansible <group> --list-hosts` and check who it matches.

---

## Step 4: Install a package on two servers

**The idea:** this is the command from the start of the page.  
You will meet one error first, on purpose.

**Do**

Try it without `-b`:

    ansible app -m apt -a 'name=tree state=present update_cache=true'

It **fails** with `Permission denied`.  
Installing software needs root, exactly like forgetting `sudo`.  
Add `-b`:

    ansible app -b -m apt -a 'name=tree state=present update_cache=true'

| Ansible | By hand, on each server |
|---|---|
| `-b` | `sudo` |
| `-m apt` | `apt` |
| `name=tree state=present` | `install tree` (only if it is missing) |
| `update_cache=true` | `apt update` first |

**Expect**

`CHANGED` for app1 and app2: `tree` was missing, and now it is there.

To see who you are with and without `-b`:

    ansible app -a whoami           # ansible
    ansible app -b -a whoami        # root

With no `-m`, Ansible simply runs the program you name.

---

## Step 5: Run it again

**The idea:** this is the most important step of the lab.

**Predict first:** `tree` is already installed.  
What will the same command do now?

    ansible app -b -m apt -a 'name=tree state=present update_cache=true'

<details>
<summary>Check your answer</summary>

`SUCCESS` with `"changed": false`.  
Ansible looked, saw that `tree` was already there, and installed nothing.

</details>

**What happened**

`state=present` does not mean "install tree".  
It means "tree **is** installed":

| Before the run | What Ansible does | It reports |
|---|---|---|
| `tree` is missing | installs it | `CHANGED` |
| `tree` is already there | nothing | `SUCCESS`, `changed: false` |

Think of a thermostat: you set 20 °C, and it heats only when the room is colder.  
The name for this is **idempotence**: run it once or ten times, the result is the same.

---

## Step 6: Preview a change before making it

**The idea:** on servers that matter, look before you act.

`/etc/motd` is the message shown when someone logs in to a server.  
Let's write one with the `copy` module.

**Do**

Preview only:

    ansible app -b -m copy -a 'content="Managed by Ansible\n" dest=/etc/motd' --check --diff

| Option | Meaning |
|---|---|
| `--check` | "tell me what you would do, but do not do it" |
| `--diff` | "show me the lines that change" |

Then do it for real, by removing `--check`:

    ansible app -b -m copy -a 'content="Managed by Ansible\n" dest=/etc/motd' --diff
    ansible app -a 'cat /etc/motd'

**Expect**

- Both runs show `+Managed by Ansible` and say `CHANGED`. The preview says it too, because it means "this **would** change".
- `cat` prints the message on both servers.

If you know Terraform, `--check` is close to `terraform plan`.

---

## Try it yourself

Write the commands before opening the answers.  
Use the WHERE / AS WHO / WHICH TOOL / DETAILS split.

1. Install `htop` on the database server only.
2. Remove `tree` from the app servers. Hint: the opposite of `present` is `absent`.

<details>
<summary>Answers</summary>

    ansible db -b -m apt -a 'name=htop state=present update_cache=true'
    ansible app -b -m apt -a 'name=tree state=absent'

</details>

---

## End of Session 1: checkpoint

You are ready for Session 2 when you can, without looking:

- [ ] explain what Ansible does in one sentence
- [ ] split a command into where, as who, which tool and which details
- [ ] say what the inventory is for
- [ ] explain why the second run changes nothing
- [ ] preview a change with `--check --diff`

Get fresh servers for Session 2:

    ../lab-env/reset.sh

[Session 2](../02-first-playbook/) saves these same commands in a file.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### Choosing servers with patterns

The "where" part can combine groups:

| Pattern | Means | Matches here |
|---|---|---|
| `app1,db1` | this one and that one | app1, db1 |
| `app:db` | both groups | app1, app2, db1 |
| `all:!db` | everyone except | lb1, app1, app2 |
| `app:&backend` | only those in both groups | app1, app2 |
| `*1` | names that end in 1 | lb1, app1, db1 |

Try them safely, and keep the quotes, because `!`, `&` and `*` mean something to your shell:

    ansible 'all:!db' --list-hosts
    ansible 'app:&backend' --list-hosts

### `command` and `shell`

With no `-m`, Ansible uses the `command` module, which runs one program and nothing else.  
Pipes, `>`, `&&` and `$VAR` need the `shell` module:

    ansible app -a 'ps aux | grep sshd'                  # fails: no pipes in command
    ansible app -m shell -a 'ps aux | grep -c sshd'      # works

Prefer `command` when you do not need those features: it is more predictable.  
Both always report `CHANGED`, even for `whoami`, because Ansible cannot know what your program did.  
Both are normally skipped in check mode, for the same reason.

### Facts: what Ansible knows about a server

    ansible db1 -m setup -a 'filter=ansible_distribution*'

The `setup` module collects **facts**: system version, addresses, memory and more.  
Session 3 uses them.

### Where the settings come from

You never typed a user name or an SSH key, because [`ansible.cfg`](ansible.cfg) sets them:

    ansible --version                        # look for "config file ="
    ansible-config dump --only-changed

Ansible uses the first file it finds: `$ANSIBLE_CONFIG`, then `./ansible.cfg`, then `~/.ansible.cfg`, then `/etc/ansible/ansible.cfg`.  
That is why you must **run each lab from its own folder**.

`host_key_checking = False` is a lab shortcut, because these servers are recreated often.  
On real servers, keep it on.

### The variables of one server

    ansible-inventory --host app1

`ansible_host` and `ansible_port` tell Ansible how to connect.

### Stretch ideas

- Rewrite `inventory.ini` as YAML (`inventory.yml`) and confirm that `ansible-inventory -i inventory.yml --graph` is identical.
- Run `ansible-doc apt` and find the argument that removes unused dependencies.
- Use `-m user` to create a user `deploy` on the app servers, run it twice, then remove it with `state=absent`.

---

## Tear down

Stopping here? Remove everything the labs created, so nothing is left on your machine:

    ../lab-env/teardown.sh

It ends with `No lab servers, networks or images left.`  
Your edits to the lab files are kept and listed: `git restore <file>` undoes one.  
The next lab's Bootstrap (`../lab-env/reset.sh`) builds everything again.  
Going straight on to the next lab? Skip this step.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `UNREACHABLE! ... Connection refused` | The servers are not running: `../lab-env/setup.sh` |
| `Permission denied (publickey)` | The servers were built with another key. `../lab-env/reset.sh` rebuilds with the current one |
| `[WARNING]: No inventory was parsed` / `provided hosts list is empty` | You are not in the lab folder, so `ansible.cfg` was not read. `cd` into it |
| `Could not open lock file ... Permission denied` | You forgot `-b` |
| `No package matching ... is available` | The server has no package list yet. Add `update_cache=true` |
| `Failed to lock apt` / `Could not get lock` with `-b` | apt is busy on that host (another run). Wait and retry |
| `CryptographyDeprecationWarning: DSA is deprecated` on every command | Harmless. `export PYTHONWARNINGS=ignore` hides it |
| `setup.sh` fails at the build | No internet, or Docker Hub limits. `docker compose build` in `lab-env/` shows the full error |

## Handy commands

    ansible <where> --list-hosts               who would this touch?
    ansible <where> -m <module> -a '<args>'    run one module
    ansible <where> -b ...                     ... as root
    ansible <where> ... --check --diff         ... preview only
    ansible-inventory --graph                  groups as a tree
    ansible-doc <module>                       a module's documentation, offline
