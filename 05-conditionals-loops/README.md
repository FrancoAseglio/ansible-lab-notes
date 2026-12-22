# Session 5: Conditionals, loops and errors

**Work from this directory:** `cd 05-conditionals-loops`

**Goal:** drive tasks from **data** instead of copying them: loop over lists, run tasks only where they apply, wait for something to become ready, decide what counts as a failure, and recover from failures with `block` / `rescue` / `always`.

**Starting state:** fresh lab servers.  
**Ending state:** team accounts on every server, packages per group, `slow-api` running on `app1`.

Read `group_vars/all.yml` (the data), then `users.yml`, `health.yml` and `errors.yml`.

## Golden rule

**Change the data, not the tasks.** Adding a person should mean one more entry in `team`, not one more task.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker ps                    # lb1, app1, app2, db1 running

---

## Starting checks

    ansible all -m ping

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: Loops over data

**Do**

    ansible-playbook users.yml
    ansible app1 -a 'id ana'
    ansible app1 -a 'id bruno'
    ansible app1 -a 'id carla'
    ansible-playbook users.yml

**Expect**

- `Manage team accounts` prints one line per host **and** item: `changed: [app1] => (item=ana (present))`, ..., `ok: [app1] => (item=carla (absent))`.
- `ana` is in group `sudo`, `bruno` is not, and `carla` does not exist (`no such user`).
- The second run: `changed=0` everywhere.

**Why**

`loop:` repeats a task once per element.  
Inside it, `item` is the current element, here a dictionary, so `item.name`, `item.shell`, `item.role`.

- `item.state | default('present')`: only `carla` has a `state`, everyone else gets the default.
- `"{{ ['sudo'] if item.role == 'admin' else [] }}"`: an inline condition (Jinja2).
- `loop_control: label:` replaces the whole dictionary in the output with something readable.
- `Install base packages` has **no** loop: `apt` accepts a list and installs it in one transaction. When a module takes a list, give it the list. It is faster than looping.

**Try**

    ansible app1 -b -m user -a 'name=carla'
    ansible-playbook users.yml --limit app1

`changed: [app1] => (item=carla (absent))`: the account is removed again.  
The data says she left.

---

## Step 2: Conditions

**Do**

Look again at the output of the last run of `users.yml`, at these three tasks.

**Expect**

- `Install the packages of each group this host belongs to`:
  - `app1` → `changed` or `ok` for `(item=app)`, and `skipping` for `(item=backend)`.
  - `lb1` → `(item=lb)`.
  - `db1` → `skipping` for both items (`db` has an empty list).
- `Only on Debian-family systems` → `ok` on all four, with a message.
- `Only on the database server` → `skipping` on three hosts, and `changed` (first run) or `ok` on `db1`.

**Why**

`when:` decides whether a task runs on a host.  
**With a loop, it is evaluated for each item.** That is how `backend` (a group with no package list) is skipped while `app` on the same host is installed.

Conditions are plain Jinja2 expressions, **without** `{{ }}`:

    when: ansible_facts['os_family'] == 'Debian'      # a fact
    when: "'db' in group_names"                       # group membership
    when: result.rc == 0                              # a registered result
    when: my_var is defined                           # existence

A list under `when:` means **all** must be true.

---

## Step 3: Wait until it is ready

**Do**

    ansible-playbook health.yml

**Expect**

- `Restart it` returns at once.
- `Wait for HTTP 200` prints `FAILED - RETRYING: [app1]: Wait for HTTP 200 (9 retries left).` a few times, then succeeds.
- `"msg": "Answered after N attempt(s)"`, with N around 4–6.

**Why**

Services take time to start, and the next task must not run before they answer.  
`until` / `retries` / `delay` repeats a task until the condition holds, or fails after the last retry.  
Here, at most 10 tries, 2 seconds apart.

`no_block: true` makes systemd return immediately, as many real apps do while they warm up.  
That is what makes the wait necessary.  
For a plain open port, `ansible.builtin.wait_for: port=9000` is simpler.  
Use `until` when "ready" means more than "port open".

---

## Step 4: What counts as failure, and how to recover

**Do**

    ansible-playbook errors.yml

**Expect**

- `Is the user ana in the sudo group?` → `ok`, followed by `ana is a sudoer on app1`.
- `Try an exact version that does not exist` → `fatal: ... no available installation candidate`.
- But the play goes on: `Fall back to the distribution version` → `ok`, `Pinned install failed (Try an exact version that does not exist), used the default jq instead`.
- `Runs in every case` and `Final state` → `jq is installed: jq-1.7`.
- Recap: `failed=0`, **`rescued=1`**.

**Why**

- **`failed_when`** redefines failure. `grep` exits `1` when it finds nothing. That is an answer, not an error, so only other exit codes count as failure. **`changed_when`** does the same for "changed".
- **`block` / `rescue` / `always`** is Ansible's try / catch / finally. A failure inside `block` jumps to `rescue`, and if `rescue` succeeds the host is **not** counted as failed. `always` runs either way: cleanup, notifications, final checks. `ansible_failed_task` and `ansible_failed_result` tell `rescue` what went wrong.
- **`assert`** stops the play with a clear message if a condition is false. It makes a good last task: "this is the state I promise".

Avoid `ignore_errors: true`.  
It hides the failure but keeps going as if nothing happened.  
`rescue` says what to do **instead**.

---

## End of Session 5: checkpoint

    ansible-playbook users.yml          # changed=0
    ansible-playbook errors.yml         # rescued=1, failed=0

Session 6 (`../06-roles-collections/`) organises all this into roles.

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
| `'item' is undefined` | The task is missing `loop:`, or `loop:` is indented under the module's arguments |
| `can only concatenate list (not "UndefinedMarker")` | A lookup like `group_packages[x]` hit a key that does not exist. Guard with `when: x in group_packages` |
| `append is True but all of the following are missing: groups` | `user` with `append: true` needs a `groups:` value, even an empty list |
| `conditional ... must not contain {{ }}` warning | Write `when: x == 1`, not `when: "{{ x }} == 1"` |
| The `until` task never succeeds | Raise `retries` or `delay`, and read `journalctl -u slow-api` on the host |
| `rescue` did not run | The failure happened outside the `block:`, or the error was a syntax error (those cannot be rescued) |

## Done when you can, without looking

- [ ] loop over a list of dictionaries, with `loop_control: label:`
- [ ] say when to loop and when to pass a list to a module
- [ ] write conditions on facts, groups, registered results and defined variables
- [ ] combine `loop` and `when`, and say when `when` is evaluated
- [ ] wait for readiness with `until` / `retries` / `delay`
- [ ] use `failed_when`, `changed_when`, `block` / `rescue` / `always` and `assert`

## Stretch ideas

- Give each person in `team` a list of SSH public keys and install them with `ansible.posix.authorized_key` and `subelements`.
- Loop over a dictionary with `loop: "{{ group_packages | dict2items }}"` and print `item.key` and `item.value`.
- Make `errors.yml` fail on purpose **inside** `rescue` and read the recap.
