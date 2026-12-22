# Session 2: The first playbook

**Work from this directory:** `cd 02-first-playbook`

**Goal:** turn Session 1's one-off commands into a **playbook**: a file you can review, version and run again.  
Read the output (task by task, then the **recap**), prove idempotence, and run only part of a playbook with `--limit`, `--tags` and `--start-at-task`.

**Starting state:** fresh lab servers (`../lab-env/reset.sh`).  
**Ending state:** nginx on `lb1` serving the lab page on `localhost:8080`; user `deploy` and `/opt/items` on both app servers.

Read `site.yml`.  
It has two plays, and every task is commented.

## Golden rule

Before running a playbook on hosts you care about, run it with **`--check --diff`** and read what it would change.  
Know its limits (Step 2).

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker ps                    # lb1, app1, app2, db1 running

---

## Starting checks

    ansible all -m ping                       # 4 x pong
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8080     # 000: nothing serves yet

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: Read the playbook before running it

**Do**

    ansible-playbook site.yml --syntax-check
    ansible-playbook site.yml --list-hosts
    ansible-playbook site.yml --list-tasks

**Expect**

- `--syntax-check` prints only `playbook: site.yml`. No errors.
- `--list-hosts` shows play #1 → `lb1`, and play #2 → `app1`, `app2`.
- `--list-tasks` shows each play with its tasks and their **tags**: `Install nginx  TAGS: [packages]`, `Deploy the home page  TAGS: [content]`.

**Why**

A playbook is YAML: a list of **plays**.  
A play says *which hosts* (`hosts:`), *how* (`become: true`), and *what* (`tasks:`).  
Each task has a `name` (what you will read in the output) and calls **one module** with its arguments, the same modules as `ansible -m`.

Modules are written with their **fully qualified name**, `ansible.builtin.apt`, rather than just `apt`.  
This makes clear which collection a module comes from (Session 6).

---

## Step 2: Check mode on a fresh server

**Do**

    ansible-playbook site.yml --check

**Expect**

- `TASK [Gathering Facts]` → `ok`, then `TASK [Install nginx]` → `fatal: [lb1]: FAILED! => ... "msg": "No package matching 'nginx' is available"`.
- The second play **never runs**: the recap lists only `lb1` with `failed=1`.

**Why**

Check mode asks each module what it **would** do.  
On a fresh server the apt package list is empty, and `update_cache: true` is not actually run in check mode, so the module looks in an empty list and fails.  
Check mode cannot predict steps that depend on earlier steps **really** happening.  
Treat its output as a good preview, not a guarantee.

The second play never started because **every** host of the first play failed.  
When no hosts are left, Ansible stops the whole run.

---

## Step 3: Run it, then run it again

**Do**

    ansible-playbook site.yml
    curl -s localhost:8080
    ansible-playbook site.yml
    ansible-playbook site.yml --check --diff

**Expect**

- First run: `TASK [Gathering Facts]`, then one line per task and host, `changed: [lb1]`, `changed: [app1]`... ending with the **PLAY RECAP**: `lb1 : ok=4 changed=3`, `app1 : ok=3 changed=2`, `app2 : ok=3 changed=2`.
- `curl` returns the page with `<h1>Deployed by Ansible</h1>`.
- Second run: the same tasks, all `ok`, and **`changed=0`** for every host.
- Check mode now works and also reports `changed=0`.

**Why**

Read the **recap** first: `ok` = tasks that ran fine (changed or not), `changed` = tasks that modified something, plus `failed`, `unreachable`, `skipped`.  
On a correct, idempotent playbook, a second run is `changed=0`.  
A playbook that always reports changes hides the changes that matter.

**Gathering Facts** runs the `setup` module (Session 1) at the start of every play, so tasks can use facts (Session 3).

---

## Step 4: Drift, and running only part of a playbook

**Do**

Change the page behind Ansible's back, then fix only that:

    ansible lb1 -b -m shell -a 'echo hacked > /var/www/html/index.html'
    curl -s localhost:8080
    ansible-playbook site.yml --tags content --diff
    curl -s localhost:8080 | grep h1

Then target hosts and tasks:

    ansible-playbook site.yml --limit app1
    ansible-playbook site.yml --start-at-task "Create the application directory"

**Expect**

- `curl` prints `hacked`. The tagged run executes only `Deploy the home page`, shows a diff (`-hacked`, `+<!DOCTYPE html>...`) and `changed: [lb1]`. The page is back.
- `--limit app1`: play #1 says `skipping: no hosts matched`, and play #2 runs only on `app1`.
- `--start-at-task`: only `Gathering Facts` and `Create the application directory` run.

**Why**

Running the playbook again **is** the fix for drift: it puts every managed file and setting back as declared.  
Unlike Terraform, Ansible keeps **no state**.  
Each run reads the servers as they are now, and only the tasks in the playbook matter.  
Delete a task, and Ansible simply stops caring about that thing.  
It does not remove it.

| Option | Limits by |
|---|---|
| `--limit <pattern>` | hosts (any Session 1 pattern) |
| `--tags` / `--skip-tags` | tasks with those tags |
| `--start-at-task "<name>"` | skips everything before that task |

---

## Step 5: When one host fails

**Do**

Put a **file** where the directory should be on `app2` only, then run:

    ansible app2 -b -m file -a 'path=/opt/items state=absent'
    ansible app2 -b -m shell -a 'echo x > /opt/items'
    ansible-playbook site.yml --limit app
    ansible app2 -b -m file -a 'path=/opt/items state=absent'
    ansible-playbook site.yml --limit app

**Expect**

- `fatal: [app2]: FAILED! => ... "msg": "/opt/items already exists as a file"`.
- The recap: `app1 : ok=3 changed=0 failed=0` but `app2 : ok=2 failed=1`. `app1` finished. `app2` stopped at the failing task.
- After removing the file, the next run fixes `app2` (`changed=1`).

**Why**

A failed task removes **that host** from the rest of the run.  
The others go on.  
The recap tells you exactly who is in which state, and since the playbook is idempotent, the fix is to correct the cause and **run it again**.

---

## End of Session 2: checkpoint

    ansible-playbook site.yml            # changed=0 everywhere
    curl -s localhost:8080 | grep h1     # Deployed by Ansible

Session 3 (`../03-variables-facts/`) starts from fresh servers.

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
| `ERROR! ... could not find expected ':'` / `mapping values are not allowed` | YAML indentation. Run `--syntax-check`, and count spaces |
| `couldn't resolve module/action` | Typo in the module name. `ansible-doc -l \| grep <word>` |
| `No package matching 'nginx'` in check mode | Expected on a fresh server (Step 2). Run once for real |
| `Could not find or access 'files/index.html'` | Run from the lab folder. `src:` is relative to the playbook |
| `curl localhost:8080` refused | Did play #1 finish on lb1? `ansible lb1 -b -a 'systemctl status nginx'` |
| Every run reports `changed` | Look for `command` / `shell` tasks, or files rewritten on every run |

## Done when you can, without looking

- [ ] name the parts of a playbook: play, hosts, become, tasks, module, arguments
- [ ] read a run and its PLAY RECAP
- [ ] explain why the second run should be `changed=0`
- [ ] say what check mode can and cannot predict
- [ ] run part of a playbook by host, by tag, and from a task
- [ ] explain how Ansible handles drift without any state

## Stretch ideas

- Add a third play for `db` that installs `htop` and sets the timezone with `community.general.timezone`.
- Add a task that removes the default nginx page `index.nginx-debian.html` (`state: absent`). Run it twice.
- Run with `-v`, then `-vvv`, and find the SSH command Ansible uses.
