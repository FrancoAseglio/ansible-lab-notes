# Session 2: The first playbook

**Work from this directory:** `cd 02-first-playbook`

**Goal:** save Session 1's commands in a file, run it, and understand what Ansible prints.

**Starting state:** fresh lab servers (`../lab-env/reset.sh`).  
**Ending state:** nginx on `lb1` serving the lab page on `localhost:8080`; user `deploy` and `/opt/items` on both app servers.

New to Ansible? Do Steps 1 to 6 in order and skip [Going further](#going-further) for now.

## The idea in one minute

**A playbook is a file with the commands you would otherwise type one by one.**

It is like a recipe: you write the steps once, and anyone can follow them again with the same result.

| Session 1 | Session 2 |
|---|---|
| you type each command | the commands are saved in a file |
| you must remember the order | the file keeps the order |
| `ansible ...` | `ansible-playbook site.yml` |

The modules, the groups and `become` are the same as before.  
Only the way you write them is new.

## The same task, written two ways

In Session 1 you would type:

```bash
ansible lb -b -m apt -a 'name=nginx state=present update_cache=true'
```

In a playbook, the same thing is:

```yaml
- name: Web server on the load balancer
  hosts: lb
  become: true
  tasks:
    - name: Install nginx
      ansible.builtin.apt:
        name: nginx
        state: present
        update_cache: true
```

| Command line | Playbook | Question |
|---|---|---|
| `lb` | `hosts: lb` | where? |
| `-b` | `become: true` | as who? |
| `-m apt` | `ansible.builtin.apt:` | which tool? |
| `-a 'name=nginx ...'` | the lines under it | with which details? |
| | `name: Install nginx` | a label, for you to read |

`ansible.builtin.apt` is simply the full name of `apt`.

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Task** | one job: one module with its details |
| **Play** | a list of tasks for one group of servers |
| **Playbook** | a file with one or more plays |
| **Recap** | the summary at the end of a run |

```text
site.yml                                   the playbook
├── Web server on the load balancer        play 1, runs on lb
│   ├── Install nginx                      task
│   ├── Deploy the home page               task
│   └── Make sure nginx is running...      task
└── Base setup for the app servers         play 2, runs on app
    ├── Create the deploy user             task
    └── Create the application directory   task
```

**Spaces matter in YAML.**  
Indentation says what belongs to what: a task sits inside `tasks:`, and its details sit inside the module.  
Use spaces, never tabs.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running

### Bootstrap

    ../lab-env/reset.sh

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: Read the playbook

**The idea:** know what a playbook will do before you run it.

**Do**

Open [`site.yml`](site.yml) and find the two plays.  
For each one, answer: which servers? which tasks?

Then compare with what Ansible understood:

    ansible-playbook site.yml --list-hosts
    ansible-playbook site.yml --list-tasks

**Expect**

- Play 1 runs on `lb1` and has 3 tasks.
- Play 2 runs on `app1` and `app2` and has 2 tasks.

Neither command changes anything.

In plain words, the playbook says:

| Task | Module | "Make sure that..." |
|---|---|---|
| Install nginx | `apt` | the nginx package is installed |
| Deploy the home page | `copy` | this file from my computer is on the server |
| Make sure nginx is running | `service` | nginx is started, now and after a reboot |
| Create the deploy user | `user` | a user called `deploy` exists |
| Create the application directory | `file` | the folder `/opt/items` exists and belongs to `deploy` |

---

## Step 2: Run it

**The idea:** one command, three servers configured.

**Do**

    ansible-playbook site.yml

**Expect**

One block per task, then the recap:

```text
TASK [Install nginx] ***************************
changed: [lb1]
...
PLAY RECAP *************************************
app1 : ok=3  changed=2  unreachable=0  failed=0 ...
app2 : ok=3  changed=2  unreachable=0  failed=0 ...
lb1  : ok=4  changed=3  unreachable=0  failed=0 ...
```

See the page nginx is now serving:

    curl -s localhost:8080

It contains `<h1>Deployed by Ansible</h1>`.  
You can also open <http://localhost:8080> in your browser.

**How to read the recap**

| Word | Meaning |
|---|---|
| `ok` | tasks that worked, **including** the changed ones |
| `changed` | tasks that had to modify something |
| `failed` | tasks that went wrong |
| `unreachable` | Ansible could not log in |

**Why does lb1 say `ok=4` when its play has 3 tasks?**  
Ansible adds one at the start of each play: **Gathering Facts**, where it collects information about the server.  
So 1 + 3 = 4 for lb1, and 1 + 2 = 3 for each app server.

---

## Step 3: Run it again

**Predict first:** everything is already in place.  
What will `changed` be for each server?

    ansible-playbook site.yml

<details>
<summary>Check your answer</summary>

`changed=0` everywhere.  
Ansible checked every task, found it already true, and touched nothing.

</details>

This is Session 1's **idempotence** again, now for a whole file.  
It is also a good test: if a second run still reports changes, look at which task and ask why.

---

## Step 4: Repair a server someone changed

**The idea:** people edit servers by hand and forget to tell anyone.  
This is called **drift**, and running the playbook again fixes it.

**Do**

Pretend to be that person, and overwrite the page:

    ansible lb1 -b -m shell -a 'echo hacked > /var/www/html/index.html'
    curl -s localhost:8080

It prints `hacked`.

**Predict first:** how many tasks will say `changed` if you run the playbook now?

    ansible-playbook site.yml --diff
    curl -s localhost:8080

<details>
<summary>Check your answer</summary>

Only one: `Deploy the home page`.  
`--diff` shows the line removed (`-hacked`) and the lines put back.  
nginx was still installed and running, so those tasks stay `ok`.

</details>

**What happened**

Ansible compared the file on the server with the one in [`files/index.html`](files/index.html), saw a difference, and copied it again.

It repairs only what the playbook mentions.  
If you delete a task from the playbook, Ansible does **not** undo what that task did: it just stops looking after it.

---

## Step 5: Add your own task

**The idea:** you learn playbooks by writing them.

**Do**

Make sure `tree` is installed on the app servers.  
In Session 1 it was:

    ansible app -b -m apt -a 'name=tree state=present update_cache=true'

Turn that into a task at the end of the **second** play in `site.yml`.  
Line up its `- name:` with the other tasks in that play.

<details>
<summary>Show the task</summary>

```yaml
    - name: Install tree
      ansible.builtin.apt:
        name: tree
        state: present
        update_cache: true
```

There is no `hosts` or `become` here: the play already says both.

</details>

Check your indentation, then run it **twice**:

    ansible-playbook site.yml --syntax-check
    ansible-playbook site.yml
    ansible-playbook site.yml

**Expect**

- `--syntax-check` prints `playbook: site.yml` and no error.
- First run: only `Install tree` is `changed`, on app1 and app2.
- Second run: `changed=0`.

You can keep your task, or go back to the original file with `git restore site.yml`.

---

## Step 6: When one server fails

**The idea:** errors are normal.  
What matters is knowing which server has the problem, and why.

**Do**

Create a problem on app2 only: a **file** where the playbook wants a **folder**.

    ansible app2 -b -m file -a 'path=/opt/items state=absent'
    ansible app2 -b -m shell -a 'echo x > /opt/items'
    ansible-playbook site.yml

**Expect**

- `app2` stops with `"/opt/items already exists as a file"` and `failed=1`.
- `app1` finishes normally with `failed=0`.

**How to read an error**

```text
fatal: [app2]: FAILED! => {... "msg": "/opt/items already exists as a file" ...}
        ────                    ───────────────────────────────────────────
        which server            what went wrong
```

The `TASK [...]` line just above tells you which task it was.

Remove the cause and run the playbook again:

    ansible app2 -b -m file -a 'path=/opt/items state=absent'
    ansible-playbook site.yml

`app2` is repaired.  
You did not need to undo anything or start over: fix the cause, then run it again.

---

## End of Session 2: checkpoint

    ansible-playbook site.yml            # changed=0 everywhere
    curl -s localhost:8080 | grep h1     # Deployed by Ansible

You are ready for Session 3 when you can, without looking:

- [ ] turn an ad-hoc command into a task
- [ ] point at a play, a task and a module in `site.yml`
- [ ] read the recap, and explain why the second run says `changed=0`
- [ ] explain what drift is and how to fix it
- [ ] find which server and which task failed

[Session 3](../03-variables-facts/) starts from fresh servers.  
It adds variables, so app1 and app2 can have different values.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### Running only part of a playbook

| Option | Runs only |
|---|---|
| `--limit app1` | on these servers |
| `--tags content` | the tasks with this tag |
| `--skip-tags content` | the tasks without this tag |
| `--start-at-task "<name>"` | from this task onwards |

A **tag** is a label on a task: look for `tags:` in `site.yml`.

    ansible-playbook site.yml --limit app1
    ansible-playbook site.yml --tags content --diff
    ansible-playbook site.yml --start-at-task "Create the application directory"

With `--limit app1`, play 1 says `skipping: no hosts matched`, because lb1 is left out.

### Previewing a playbook, and why it can fail

`--check --diff` works here too, and it is a good habit on servers you care about:

    ansible-playbook site.yml --check --diff

But try it on **fresh** servers:

    ../lab-env/reset.sh
    ansible-playbook site.yml --check

It fails with `No package matching 'nginx' is available`.  
A fresh server has no package list, and check mode does not really download one, so Ansible cannot find nginx.  
A preview cannot see the effect of steps that have not happened.  
Treat it as a good hint, not a guarantee.

The second play never starts.  
Every server in play 1 failed (there is only lb1), and when **all** the servers of a play fail, Ansible stops the whole run.

Finish with a real run to get back to this lab's ending state:

    ansible-playbook site.yml

### Ansible keeps no state

Terraform remembers what it created in a state file.  
Ansible does not: each run looks at the servers as they are now.  
That is why deleting a task does not remove anything.  
To remove something, say so with `state: absent`.

### Stretch ideas

- Add a third play for `db` that installs `htop` and sets the timezone with `community.general.timezone`.
- Add a task that removes the default nginx page `/var/www/html/index.nginx-debian.html` (`state: absent`). Run it twice.
- Run with `-v`, then `-vvv`, and find the SSH command Ansible uses.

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
| `could not find expected ':'` / `mapping values are not allowed` | YAML indentation. Run `--syntax-check`, and count spaces |
| `couldn't resolve module/action` | Typo in the module name. `ansible-doc -l \| grep <word>` |
| `No package matching 'nginx'` in check mode | Expected on a fresh server. Run once for real |
| `Could not find or access 'files/index.html'` | `src:` is relative to the playbook. Check that the file is still in `files/` |
| `curl localhost:8080` refused | Did play 1 finish on lb1? `ansible lb1 -b -a 'systemctl status nginx'` |
| Every run reports `changed` | Look for `command` / `shell` tasks, or files rewritten on every run |

## Handy commands

    ansible-playbook site.yml                    run it
    ansible-playbook site.yml --syntax-check     is the YAML valid?
    ansible-playbook site.yml --list-tasks       what would it do?
    ansible-playbook site.yml --list-hosts       on which servers?
    ansible-playbook site.yml --check --diff     preview the changes
