# Session 1: Inventory and ad-hoc commands

**Work from this directory:** `cd 01-inventory-adhoc`

**Goal:** start the lab servers, describe them in an **inventory**, choose hosts with **patterns**, and run single **modules** against them from the command line.  
On the way: `command` vs `shell`, `become`, and the idea everything else builds on: **idempotence**.

**Starting state:** the four lab servers are not running, or are fresh.  
**Ending state:** the four servers running, back to a clean state.

Read `ansible.cfg` and `inventory.ini` before starting, then the top of `../lab-env/compose.yaml` to see what the "servers" are.

## Golden rule

Before any command that changes something, know **which hosts the pattern matches**:

    ansible <pattern> --list-hosts

A pattern that matches more hosts than you meant is the Ansible version of "applied to the wrong cluster".

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running
    ssh -V

Ports **2201–2204** and **8080** must be free.  
The first start builds the server image (a minute or two).

---

## Starting checks

    docker ps --filter name=lb1 --filter name=app1 --filter name=app2 --filter name=db1

### Bootstrap

No servers yet, or you want fresh ones:

    ../lab-env/setup.sh        # first time: creates an SSH key, builds, starts
    ../lab-env/reset.sh        # any time after: throws the servers away, starts clean ones

Both end with `Waiting for SSH on all four servers 2201 2202 2203 2204 ready.`

---

## Step 1: The lab servers, and where Ansible gets its settings

**Do**

    ../lab-env/setup.sh
    docker ps --format '{{.Names}}\t{{.Ports}}'
    ssh -i ../lab-env/ssh/id_ed25519 -p 2202 -o UserKnownHostsFile=/dev/null -o StrictHostKeyChecking=no ansible@127.0.0.1 'hostname; systemctl is-system-running'
    ansible --version
    ansible-config dump --only-changed

**Expect**

- Four containers: `lb1` (2201, and 8080 → 80), `app1` (2202), `app2` (2203), `db1` (2204).
- The manual SSH prints `app1` and `running`: a real systemd system, reachable with the lab key as user `ansible`.
- `ansible --version` shows `config file = .../01-inventory-adhoc/ansible.cfg`.
- `dump --only-changed` lists what that file sets: the inventory, `remote_user`, the private key, the Python interpreter, and `host_key_checking = False`.

**Why**

Ansible is **agentless**.  
The servers need only SSH and Python, and nothing runs on them between your commands.  
The machine you run Ansible from is the **control node** (your Mac).  
The servers are **managed nodes**.

Ansible uses the first `ansible.cfg` it finds: `$ANSIBLE_CONFIG`, then **`./ansible.cfg`**, then `~/.ansible.cfg`, then `/etc/ansible/ansible.cfg`.  
Each lab has its own, so **always run from the lab folder**.

`host_key_checking = False` is a lab shortcut: the servers are recreated often and their SSH host keys change each time.  
On real servers, keep it on.

---

## Step 2: The inventory, and patterns

**Do**

    ansible-inventory --graph
    ansible-inventory --host app1
    ansible app --list-hosts
    ansible backend --list-hosts
    ansible 'all:!db' --list-hosts
    ansible 'app:&backend' --list-hosts
    ansible 'app1,db1' --list-hosts
    ansible '*1' --list-hosts

**Expect**

- `--graph` shows `@all` with `@ungrouped`, `@lb` (lb1), and `@backend` containing `@app` (app1, app2) and `@db` (db1).
- `--host app1` shows its variables: `"ansible_host": "127.0.0.1"`, `"ansible_port": 2202`.
- `app` → 2 hosts. `backend` → 3 (app1, app2, db1). `all:!db` → lb1, app1, app2. `app:&backend` → app1, app2. `app1,db1` → those two. `*1` → lb1, app1, db1.

**Why**

The **inventory** lists hosts, puts them in **groups**, and sets **variables** for them.  
Two groups always exist: `all` and `ungrouped`.  
`[backend:children]` makes a group of groups.

`ansible_host` and `ansible_port` are **connection variables**.  
Here every server is `127.0.0.1` with its own port.  
In real life, each would be its own address on port 22.

| Pattern | Means |
|---|---|
| `app` | the group |
| `app:db` or `app,db` | union |
| `app:&backend` | intersection |
| `all:!db` | all except |
| `*1`, `app*` | wildcards on names |

---

## Step 3: Modules from the command line

**Do**

    ansible all -m ping
    ansible db1 -m setup -a 'filter=ansible_distribution*'
    ansible all -a uptime
    ansible app -a 'ps aux | grep sshd'
    ansible app -m shell -a 'ps aux | grep -c sshd'

**Expect**

- `ping` returns `"ping": "pong"` and `"changed": false` for all four hosts, in **no fixed order**.
- `setup` prints facts: `"ansible_distribution": "Ubuntu"`, `"ansible_distribution_version": "24.04"`, `"ansible_distribution_release": "noble"`.
- `uptime` runs on every host, each marked `CHANGED | rc=0`.
- `ps aux | grep sshd` **fails** (`FAILED | rc=1`). With `-m shell` it works and prints a number.

**Why**

Every Ansible action is a **module**: a small program that Ansible copies to the host, runs with Python, and removes, collecting JSON back.  
`-m` picks the module and `-a` gives its arguments.

- `ping` is not ICMP ping: it checks SSH login **and** a working Python.
- `setup` gathers **facts**: OS, IPs, CPUs, memory... Playbooks do this automatically (Session 3).
- With no `-m`, the module is **`command`**: it runs a program directly, **without a shell**, so pipes, `>`, `&&` and `$VAR` do not work. `shell` runs the line through `/bin/sh`. Prefer `command` unless you need shell features. It is more predictable and safer with variable input.
- `command` and `shell` always report **CHANGED**. Ansible cannot know what your command did.

Hosts run **in parallel** (5 at a time by default, `-f` changes it).  
That is why the order varies.

---

## Step 4: `become`, and idempotence

**Do**

    ansible app1 -m apt -a 'name=tree state=present update_cache=true'
    ansible app -b -m apt -a 'name=tree state=present update_cache=true'
    ansible app -b -m apt -a 'name=tree state=present'
    ansible app -a whoami
    ansible app -b -a whoami

**Expect**

- Without `-b`: `FAILED!`, `Could not open lock file /var/lib/apt/lists/lock - open (13: Permission denied)`.
- With `-b`: `CHANGED`, `"changed": true` on both app servers.
- The **same command again**: `SUCCESS`, `"changed": false`.
- `whoami` prints `ansible`, and with `-b` it prints `root`.

**Why**

`-b` (**become**) runs the module through `sudo`.  
The `ansible` user is allowed to, without a password, by `/etc/sudoers.d/ansible` on the servers.

`apt` with `state=present` describes the **result** ("tree is installed"), not an action ("install tree").  
If the result is already true, the module does nothing and reports `ok` / `changed: false`.  
That is **idempotence**: running it once or ten times leaves the same system, and the output tells you whether anything **actually** changed.  
Most of Ansible is designed around it.  
The `command` and `shell` modules are the big exception.

---

## Step 5: Check mode and diff

**Do**

    ansible app -b -m copy -a 'content="Managed by Ansible\n" dest=/etc/motd' --check --diff
    ansible app1 -a 'cat /etc/motd'
    ansible app -b -m copy -a 'content="Managed by Ansible\n" dest=/etc/motd' --diff
    ansible app -b -m copy -a 'content="Managed by Ansible\n" dest=/etc/motd'
    ansible app1 -a 'cat /etc/motd'

**Expect**

- `--check --diff` shows the change it **would** make (`--- before`, `+++ after: /etc/motd`, `+Managed by Ansible`), reports `CHANGED`, but `cat` shows the file is still empty or missing.
- The real run shows the same diff and `CHANGED`. The next run: `SUCCESS`, nothing to do.
- `cat` now prints `Managed by Ansible`.

**Why**

`--check` asks every module "what would you do?" without doing it: Ansible's version of `terraform plan`.  
`--diff` shows file content changes.  
Use both before any change on servers you care about.  
Not every module supports check mode fully.  
`command` and `shell`, for instance, are skipped in check mode.

---

## End of Session 1: checkpoint

    ansible all -m ping              # 4 x pong
    ../lab-env/reset.sh              # fresh servers for Session 2

Session 2 (`../02-first-playbook/`) turns these commands into a file.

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
| `CryptographyDeprecationWarning: DSA is deprecated` on every command | Harmless noise from the Homebrew Ansible package. `export PYTHONWARNINGS=ignore` hides it |
| `Could not open lock file ... Permission denied` | You forgot `-b` |
| `Failed to lock apt` / `Could not get lock` with `-b` | apt is busy on that host (another run). Wait and retry |
| `setup.sh` fails at the build | No internet, or Docker Hub limits. `docker compose build` in `lab-env/` shows the full error |

## Handy commands

    ansible <pattern> --list-hosts               which hosts a pattern matches
    ansible-inventory --graph                    groups as a tree
    ansible-inventory --host <host>              variables of one host
    ansible <pattern> -m <module> -a '<args>'    run one module
    ansible <pattern> -b ...                     ... as root (become)
    ansible <pattern> ... --check --diff         dry run, with file diffs
    ansible-doc <module>                         documentation, offline
    ansible-doc -l | grep apt                    find modules

## Done when you can, without looking

- [ ] explain control node, managed node, and what "agentless" means
- [ ] say where Ansible looks for `ansible.cfg`, and why to run from the lab folder
- [ ] write an inventory with groups, a group of groups, and host variables
- [ ] select hosts with union, intersection and exclusion patterns
- [ ] choose between `command` and `shell`, and explain why both always say CHANGED
- [ ] use `-b`, `--check` and `--diff`, and explain idempotence with an example

## Stretch ideas

- Rewrite `inventory.ini` as YAML (`inventory.yml`) and confirm that `ansible-inventory --graph` is identical.
- Run `ansible-doc apt` and find the argument that removes unused dependencies.
- Use `-m user` to create a user `deploy` on the app servers, run it twice, then remove it with `state=absent`.
