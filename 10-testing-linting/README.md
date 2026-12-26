# Session 10: Testing and linting

**Work from this directory:** `cd 10-testing-linting`

**Goal:** find mistakes before they reach a server, and put all the checks in one script.

**Starting state:** fresh lab servers.  
**Ending state:** `app1` and `app2` serving a page from the `webserver` role, and `./ci.sh` passing.

New to Ansible? Do Steps 1 to 6 in order and skip [Going further](#going-further) for now.

## The idea in one minute

**There are several kinds of mistake, and each needs its own check.**

Think of a letter before you send it:

| Check | For a letter | For a playbook | Tool |
|---|---|---|---|
| Syntax | is it a readable sentence? | can Ansible read it? | `--syntax-check` |
| Lint | is it well written? | does it follow good habits? | `ansible-lint` |
| Second run | | does it stop changing things? | run it twice |
| Smoke test | did the reader understand? | does the server do its job? | `verify.yml` |

Passing one check says nothing about the others.  
You will see a playbook pass one and fail the next.

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Lint** | look for bad habits in code, without running it |
| **Rule** | one habit that lint checks, such as "every play has a name" |
| **Smoke test** | a quick "is it alive?" check of the real result |
| `assert` | "this must be true, otherwise fail" |
| **CI** | a service that runs your checks on every change |

## What is in this folder

| File | What it is |
|---|---|
| [`site.yml`](site.yml) | a good playbook, to be tested |
| [`verify.yml`](verify.yml) | the smoke tests |
| [`broken/`](broken/) | two bad playbooks, wrong on purpose |
| [`ci.sh`](ci.sh) | all the checks in one script |

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running
    pipx install ansible-lint    # once. "brew install pipx" if needed
    ansible-lint --version       # 25.x or later

### Bootstrap

    ../lab-env/reset.sh

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: Can Ansible read it?

**The idea:** the cheapest check. It takes a second and does not touch any server.

**Do**

    ansible-playbook --syntax-check broken/syntax.yml

**Expect**

`conflicting action statements: ansible.builtin.apt, notfiy`.

**How to read it**

A task can use only one module.  
Ansible does not know the word `notfiy`, so it thinks it is a second module.  
It is a typo for `notify`.

Fix it in [`broken/syntax.yml`](broken/syntax.yml), then check again.  
A second error appears, because Ansible reports one at a time.  
Look at the indentation of `content` and `dest`.

<details>
<summary>Show the fix</summary>

They must be **inside** the module, two spaces further right:

```yaml
    - name: Copy a page
      ansible.builtin.copy:
        content: "hello\n"
        dest: /var/www/html/index.html
```

</details>

Repeat until it prints only `playbook: broken/syntax.yml`.

---

## Step 2: Readable is not the same as correct

**The idea:** the syntax is right now.  
Does it work?

**Do**

One server is enough here:

    ansible-playbook broken/syntax.yml --limit app1

It fails: `The requested handler 'Reload nginx' was not found`.  
Now run exactly the same command again:

    ansible-playbook broken/syntax.yml --limit app1

**Expect**

The second time it **succeeds**, although nobody fixed anything.

**What happened**

The task notifies a handler that does not exist.  
Handlers are called only when a task **changes** something (Session 4):

| Run | Install nginx | Handler | Result |
|---|---|---|---|
| first | `changed` | called, but missing | error |
| second | `ok` | not called | looks fine |

The bug is still there, waiting for the next new server.  
So **always test on fresh servers too**.

Fix it by removing the `notify:` line.

---

## Step 3: Is it well written?

**The idea:** `ansible-lint` knows the habits that cause trouble later.

**Do**

[`broken/sloppy.yml`](broken/sloppy.yml) works, but look at it with lint:

    ansible-lint broken/sloppy.yml

**Expect**

About 15 failures, for a playbook that works.

**How to read one**

```text
package-latest: Package installs should not use latest.
──────────────  ───────────────────────────────────────
the rule        what is wrong
```

Below it you find the file and the line.  
The most common rules:

| Rule | The problem | Write instead |
|---|---|---|
| `fqcn` | the module has its short name, `apt` | `ansible.builtin.apt` |
| `name` | a play or task has no proper name | `name: Install nginx` |
| `package-latest` | `latest` can change something on every run | `state: present` |
| `risky-file-permissions` | nobody said who may read the file | `mode: "0644"` |
| `no-changed-when` | a command that only reads says `changed` | `changed_when: false` |

Now check the good playbook of this lab:

    ansible-lint

It passes with 0 failures.

---

## Step 4: Let lint fix the easy ones

**The idea:** many findings are mechanical, so the tool can repair them.

**Do**

Work on a copy:

    cp broken/sloppy.yml broken/tidy.yml
    ansible-lint --fix broken/tidy.yml
    cat broken/tidy.yml

**Expect**

Only 4 failures are left.  
Those need a **decision**, so they are yours: `name[play]`, `package-latest`, `risky-file-permissions` and `no-changed-when`.

Use the table in Step 3 to fix them, until this passes:

    ansible-lint broken/tidy.yml

<details>
<summary>Show a version that passes</summary>

```yaml
---
- name: Web page on the app servers
  hosts: app
  become: true
  tasks:
    - name: Install packages
      ansible.builtin.apt:
        name: nginx
        state: present
        update_cache: true

    - name: Write the page
      ansible.builtin.copy:
        content: "hello from {{ inventory_hostname }}\n"
        dest: /var/www/html/index.html
        mode: "0644"

    - name: Check the version
      ansible.builtin.command: nginx -v
      register: nginx_version
      changed_when: false

    - name: Restart nginx
      ansible.builtin.service:
        name: nginx
        state: restarted
```

</details>

Always read what `--fix` changed: it can leave strange formatting.

---

## Step 5: Does the server do its job?

**The idea:** stop looking at the code, and look at the result.

| Playbook | Says |
|---|---|
| `site.yml` | what to **do** |
| `verify.yml` | what must be **true** afterwards |

**Do**

    ansible-playbook site.yml
    ansible-playbook verify.yml

Everything passes.  
Now break each server in a different way:

    ansible app2 -b -m systemd_service -a 'name=nginx state=stopped'
    ansible app1 -b -a 'chmod 666 /var/www/html/index.html'

**Predict first:** what will the tests say?

    ansible-playbook verify.yml

<details>
<summary>Check your answer</summary>

Both servers fail, each for its own reason:

- app2: `nginx is not running or not enabled on app2`
- app1: the check `page.stat.mode == '0644'` is false, because anyone can now write to the file

</details>

You already know the repair:

    ansible-playbook site.yml
    ansible-playbook verify.yml

---

## Step 6: All the checks in one script

**The idea:** nobody remembers to run five checks by hand.

**Do**

    ./ci.sh

**Expect**

Five stages, then `All checks passed.`

```text
1 syntax       2 lint         3 apply        4 apply again     5 smoke tests
readable?      well written?  does it run?   changed=0?        does it work?
└── seconds, no servers ──┘   └────────── need the servers ──────────────┘
```

The cheap checks come first, so a typo fails in seconds.

Now add a bad idea at the end of `roles/webserver/tasks/main.yml`:

```yaml
- name: Restart nginx to be sure
  ansible.builtin.service:
    name: nginx
    state: restarted
```

**Predict first:** which stage will catch it?

    ./ci.sh

<details>
<summary>Check your answer</summary>

Stage 4.  
The task is written correctly, so syntax and lint are happy.  
But it restarts nginx on **every** run, so the second run reports `changed=1`, and the script stops.

</details>

Remove the task again.

> **Golden rule:** every check answers a different question. You need more than one.

---

## End of Session 10: checkpoint

    ./ci.sh                                      # All checks passed.

You are ready for Session 11 when you can, without looking:

- [ ] name the four kinds of check and the question each one answers
- [ ] fix an error found by `--syntax-check`
- [ ] read a finding from `ansible-lint`
- [ ] explain why running a playbook twice is a test
- [ ] explain the difference between `site.yml` and `verify.yml`

To put the exercise file back: `git restore broken/syntax.yml`.

[Session 11](../11-security-hardening/) starts from fresh servers.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### More lint rules

| Rule | The problem |
|---|---|
| `no-free-form` | `name=nginx state=latest` is one long text. Write one setting per line |
| `command-instead-of-shell` | `shell` is used where `command` is enough |
| `yaml` | `yes` instead of `true`, wrong spacing |
| `jinja` | `{{x}}` instead of `{{ x }}` |

### How strict lint is: profiles

From relaxed to strict: `min`, `basic`, `moderate`, `safety`, `shared`, `production`.  
[`.ansible-lint`](.ansible-lint) asks for `production`, and leaves out the `broken/` folder.

### What lint cannot see

The last task of `broken/tidy.yml` restarts nginx on every run, and it passes every rule.  
Lint reads the text: it cannot know what you meant.  
Only the second run finds it.

### Inside `verify.yml`

| Module | Looks at |
|---|---|
| `service_facts` | which services are running |
| `stat` | a file: does it exist, who owns it, who may read it |
| `uri` | a web page. With `delegate_to: lb1`, it is fetched **from** lb1, as users would |
| `assert` with `fail_msg` | turns a check into a readable error |

### Molecule

**Molecule** is the standard tool for testing roles.  
It creates new servers, applies the role, applies it again, runs the tests and deletes the servers.  
It does what `ci.sh` does, but always on fresh servers, so it catches the bug of Step 2 every time.

### Stretch ideas

- Turn `ci.sh` into a GitHub Actions workflow (`ubuntu-latest` has Docker: start `lab-env`, then run the script).
- `pipx install molecule` and `pipx inject molecule molecule-plugins[docker]`, then `molecule init scenario` in `roles/webserver` and make `molecule test` pass.
- Add a custom rule: an `.ansible-lint` `warn_list`/`skip_list` entry, and a `# noqa: <rule>` comment on one task. When is each acceptable?

---

## Tear down

Stopping here? Remove everything the labs created, so nothing is left on your machine:

    ../lab-env/teardown.sh

It ends with `No lab servers, networks or images left.`  
It also deletes `broken/tidy.yml`, the copy you fixed.  
Your edits to the lab files are kept and listed: `git restore <file>` undoes one.  
The next lab's Bootstrap (`../lab-env/reset.sh`) builds everything again.  
Going straight on to the next lab? Skip this step.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `ansible-lint: command not found` | `pipx install ansible-lint`, then `pipx ensurepath` and open a new terminal |
| `Project directory /.ansible cannot be used for caching` | Run it from this folder (where `.ansible-lint` is) |
| Lint finds errors in `broken/` when run without arguments | `.ansible-lint` must list `broken/` under `exclude_paths` |
| `syntax-check` passes but the run fails | Expected: it only reads files. Runtime errors (missing handler, package) need a run |
| `ci.sh` fails at idempotence on the first try | Look at what changed on the **second** run: that task is the bug |
| `verify.yml` fails on `delegate_to: lb1` | `lb1` must be in the inventory and reachable: `ansible lb1 -m ping` |
