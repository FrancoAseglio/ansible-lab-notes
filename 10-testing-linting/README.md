# Session 10: Testing and linting

**Work from this directory:** `cd 10-testing-linting`

**Goal:** catch mistakes before they reach a server, in increasing order of cost: syntax check, lint, a run on fresh servers, an idempotence run, and smoke tests on the result.  
Then put them in one script a CI pipeline can run.

**Starting state:** fresh lab servers.  
**Ending state:** `app1` and `app2` serving a page from the `webserver` role, and `./ci.sh` passing.

Read `site.yml` and `roles/webserver/`, then `verify.yml` and `ci.sh`.  
`broken/` holds two playbooks that are wrong on purpose.

## Golden rule

**Every check answers a different question.** Syntax: "can Ansible read it?" Lint: "is it written well?" A second run: "is it idempotent?" Smoke tests: "does the server do its job?" Passing one says nothing about the others.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    pipx install ansible-lint    # once; brew install pipx if needed
    ansible-lint --version       # 25.x or later
    docker ps                    # lb1, app1, app2, db1 running

`ansible-lint` installs its own copy of `ansible-core` in its pipx environment.  
That is normal.

---

## Starting checks

    ansible app -m ping
    ansible app -a 'test -e /usr/sbin/nginx'      # FAILED / non-zero: not installed

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: The syntax check

**Do**

    ansible-playbook --syntax-check site.yml verify.yml
    ansible-playbook --syntax-check broken/syntax.yml

Fix the error it reports, run the check again, and repeat until it prints `playbook: broken/syntax.yml`.

**Expect**

- `site.yml` and `verify.yml`: only `playbook: <name>`.
- `broken/syntax.yml`, first: `conflicting action statements: ansible.builtin.apt, notfiy`. Fix the typo (`notify`).
- Then: `conflicting action statements: ansible.builtin.copy, content`. Indent `content` and `dest` under `ansible.builtin.copy:`.

**Why**

`--syntax-check` parses the playbook, roles and includes **without connecting anywhere**, in about a second.  
It catches YAML errors, unknown task keywords and misplaced arguments.  
Ansible reads `notfiy` and `content` as a second **action** on the task, hence "conflicting action statements".  
It reports one error at a time.

---

## Step 2: Valid is not the same as correct

**Do**

Run the now-valid playbook, **twice**:

    ansible-playbook broken/syntax.yml
    ansible-playbook broken/syntax.yml

**Expect**

- First run: `Install nginx` changes, then `ERROR: The requested handler 'Reload nginx' was not found ...`.
- Second run: **green**. `changed=1` for the page, no error.

**Why**

The task notifies a handler that does not exist.  
Ansible only looks it up **when the task reports a change**, so the error appears on a fresh server and never again.  
Neither the syntax check nor `ansible-lint` finds it.  
Only a run against a **fresh** server does.  
This is why serious role testing (Molecule, at the end of this session) creates new servers for every test.

Fix it: remove the `notify:` line (nothing needs a reload here), and keep the file.

---

## Step 3: Lint

**Do**

    ansible-lint broken/sloppy.yml
    ansible-lint

**Expect**

- `broken/sloppy.yml` (which works!): `Failed: 15 failure(s), 1 warning(s)` and `Profile 'production' was required, but 'min' profile passed`. The summary lists `fqcn`, `name`, `no-free-form`, `package-latest`, `risky-file-permissions`, `no-changed-when`, `command-instead-of-shell`, `yaml`, `jinja`.
- `ansible-lint` alone lints the whole project (minus `broken/`, see `.ansible-lint`): `Passed: 0 failure(s) ... Profile 'production' was required, and it passed.`

**Why**

Lint checks **how** a playbook is written, against rules that come from experience:

| Rule | Problem |
|---|---|
| `fqcn` | `apt` could resolve to another collection's module. Write `ansible.builtin.apt` |
| `no-free-form` | `name=nginx state=latest` is a string Ansible must parse. Use YAML keys |
| `package-latest` | `latest` upgrades on every run: not repeatable |
| `risky-file-permissions` | No `mode:` means the server's umask decides |
| `no-changed-when` | A `command` always reports `changed`, even for a read |
| `command-instead-of-shell` | `shell` invites quoting bugs and injection when nothing needs it |
| `name` / `yaml` / `jinja` | Unnamed plays, `yes` instead of `true`, `{{x}}` instead of `{{ x }}` |

The **profile** (`min` < `basic` < `moderate` < `safety` < `shared` < `production`) sets how strict.  
`.ansible-lint` makes this project require `production`.

---

## Step 4: Let lint fix what it can

**Do**

    cp broken/sloppy.yml broken/tidy.yml
    ansible-lint --fix broken/tidy.yml
    cat broken/tidy.yml

Fix the remaining findings by hand, until `ansible-lint broken/tidy.yml` passes.

**Expect**

- `Modified 1 file.` and `Failed: 4 failure(s)`: about 11 findings were fixed automatically (FQCN, free-form, `true`, task name case, Jinja spacing).
- The 4 that remain need a decision: `name[play]`, `package-latest`, `risky-file-permissions`, `no-changed-when`.
- `--fix` also leaves odd formatting (an empty line after `ansible.builtin.apt:`, `update_cache: "yes"` as a string). **Review an autofix like any other diff.**

**Why**

The remaining ones are judgment calls: give the play a `name:`, use `state: present`, add `mode: "0644"`, and add `changed_when: false` to the read-only `nginx -v`.

Now look at the last task, `Restart nginx`.  
It passes every rule, and it restarts nginx **on every run**: lint cannot know that you did not mean it.  
Step 6 catches that kind of bug.

---

## Step 5: Smoke tests: check the result

**Do**

    ansible-playbook site.yml
    ansible-playbook verify.yml

Now break the servers in two different ways, and verify again:

    ansible app2 -b -m systemd_service -a 'name=nginx state=stopped'
    ansible app1 -b -a 'chmod 666 /var/www/html/index.html'
    ansible-playbook verify.yml
    ansible-playbook site.yml
    ansible-playbook verify.yml

**Expect**

- First `verify.yml`: `failed=0` on both.
- After breaking: `app2`: `nginx is not running or not enabled on app2`; `app1`: `"assertion": "page.stat.mode == '0644'"`.
- `site.yml` repairs both (`changed=1` each), and `verify.yml` passes again.

**Why**

`site.yml` describes **what to do**.  
`verify.yml` describes **what must be true**, checked from outside: services from `service_facts`, a file with `stat`, and the page fetched **from `lb1`** (`delegate_to`), the way users reach it.  
`assert` with a `fail_msg` turns a check into a readable test failure.  
Smoke tests also catch changes made by hand, outside Ansible ("drift").

---

## Step 6: One script for CI

**Do**

    cat ci.sh
    ./ci.sh

Then add a lint-clean but bad task at the end of `roles/webserver/tasks/main.yml`:

    - name: Restart nginx to be sure
      ansible.builtin.service:
        name: nginx
        state: restarted

Run `./ci.sh` again, then remove the task.

**Expect**

- Five stages, ending with `All checks passed.`
- With the restart task: `lint` still passes, but `4/5 idempotence` shows `changed=1` and `FAIL: the second run changed something; the playbook is not idempotent`. The script stops there (exit code 1).

**Why**

The stages are ordered **cheapest first**: syntax and lint need no servers and fail in seconds, before anything is touched.  
The **idempotence stage** (apply twice, the second must change nothing) catches what lint cannot: restarts on every run, `command` tasks without `changed_when`, templates with timestamps.  
In GitHub Actions or GitLab CI the same script is a single job step.

**Molecule** (`pipx install molecule`) is the standard tool that packages this for a role: `create` fresh servers (containers), `converge` (apply), `idempotence`, `verify`, `destroy`.  
It does what `ci.sh` does, but on throwaway servers, which also catches Step 2's bug every time.

---

## End of Session 10: checkpoint

    ./ci.sh                                      # All checks passed.
    ansible-lint broken/tidy.yml                 # Passed

Session 11 starts from fresh servers.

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

## Done when you can, without looking

- [ ] say what `--syntax-check` can and cannot catch
- [ ] read an `ansible-lint` report, and explain five of its rules
- [ ] use `--fix`, and review what it changed
- [ ] write a smoke test with `service_facts`, `stat`, `uri` and `assert`
- [ ] explain why an idempotence run catches bugs lint cannot
- [ ] order CI stages by cost, and describe what Molecule adds

## Stretch ideas

- Turn `ci.sh` into a GitHub Actions workflow (`ubuntu-latest` has Docker: start `lab-env`, then run the script).
- `pipx install molecule` and `pipx inject molecule molecule-plugins[docker]`, then `molecule init scenario` in `roles/webserver` and make `molecule test` pass.
- Add a custom rule: an `.ansible-lint` `warn_list`/`skip_list` entry, and a `# noqa: <rule>` comment on one task. When is each acceptable?
