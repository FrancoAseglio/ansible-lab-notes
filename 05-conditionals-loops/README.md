# Session 5: Conditionals, loops and errors

**Work from this directory:** `cd 05-conditionals-loops`

**Goal:** repeat a task for a list of things, run it only where it makes sense, and decide what happens when something goes wrong.

**Starting state:** fresh lab servers.  
**Ending state:** team accounts on every server, packages per group, `slow-api` running on `app1`.

New to Ansible? Do Steps 1 to 5 in order and skip [Going further](#going-further) for now.

## The idea in one minute

**Tasks can say "for each", "only if", "try again" and "if it fails, do this instead".**

| In plain words | In Ansible |
|---|---|
| for each person in the team, create an account | `loop` |
| only if this is the database server | `when` |
| keep trying until it answers | `until` |
| try this, and if it fails do that | `block` and `rescue` |

Without a loop, ten people would mean ten copies of the same task.  
With one, you keep a list of people and write the task once.

## The words you will meet

| Word | Plain meaning |
|---|---|
| `loop` | the list to go through |
| `item` | the one you are on right now |
| `when` | the condition for running a task |
| `skipping` | the condition was false, so nothing ran. Not an error |
| `retries` / `delay` | how many times, and how long to wait in between |
| `rescue` | what to do if the `block` failed |

## How to read a loop

The **data** is in [`group_vars/all.yml`](group_vars/all.yml):

```yaml
team:
  - name: ana
    role: admin
  - name: bruno
    role: dev
```

The **task** is in [`users.yml`](users.yml), simplified here:

```yaml
- name: Manage team accounts
  ansible.builtin.user:
    name: "{{ item.name }}"
  loop: "{{ team }}"
```

Ansible turns it into:

| Turn | `item.name` | What it does |
|---|---|---|
| 1 | `ana` | makes sure the user `ana` exists |
| 2 | `bruno` | makes sure the user `bruno` exists |

> **Golden rule:** change the data, not the tasks. A new colleague is one more entry in `team`.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running

### Bootstrap

    ../lab-env/reset.sh

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: One task, four people

**The idea:** create the whole team's accounts from a list.

**Do**

Open `group_vars/all.yml` and look at the four people.  
One of them has `state: absent`.

**Predict first:** which accounts will exist on the servers?

    ansible-playbook users.yml
    ansible app1 -a 'id ana'
    ansible app1 -a 'id carla'

<details>
<summary>Check your answer</summary>

`ana`, `bruno` and `diego`.  
`carla` left the team (`state: absent`), so `id carla` fails with `no such user`.

</details>

**What happened**

The output has one line per server **and** per person:

```text
changed: [app1] => (item=ana (present))
ok: [app1] => (item=carla (absent))
```

`ana` is also in the group `sudo`, because the `role` in that entry is `admin`:

```yaml
groups: "{{ ['sudo'] if item.role == 'admin' else [] }}"
```

Read it as: "the group sudo **if** the role is admin, **otherwise** no extra group".

`item.state | default('present')` means "use `state` if this person has one, otherwise `present`".

---

## Step 2: Add a colleague

**The idea:** prove the golden rule.

**Do**

Add yourself to `team` in `group_vars/all.yml`, with a `name`, a `role` and a `shell`, like the others.  
Do not touch `users.yml`.

    ansible-playbook users.yml

**Expect**

The accounts task is `changed` only for your entry, on all four servers.

Now set `state: absent` on your entry and run it again: the account is removed.  
Deleting the entry instead would leave the account there, because Ansible forgets what is no longer mentioned.

To undo your edits: `git restore group_vars/all.yml`.

---

## Step 3: Only where it makes sense

**The idea:** one play can cover every server, and still do some things on only a few.

**Do**

Run it again and look for the word `skipping`:

    ansible-playbook users.yml

**Expect**

`Only on the database server` says `skipping` for lb1, app1 and app2, and `ok` for db1.

**What happened**

```yaml
when: "'db' in group_names"
```

`group_names` is the list of groups this server is in.  
So: "run this only **when** `db` is one of my groups".

Common conditions:

| Condition | Means |
|---|---|
| `"'db' in group_names"` | this server is in the group `db` |
| `ansible_facts['os_family'] == 'Debian'` | it runs Debian or Ubuntu |
| `result.rc == 0` | the command saved as `result` worked |
| `my_var is defined` | this variable exists |

`when` never needs `{{ }}`: Ansible already expects an expression there.

---

## Step 4: Wait until it is ready

**The idea:** "started" and "ready" are not the same.  
A coffee machine is on at once, but you wait before pressing the button.

**Do**

[`health.yml`](health.yml) starts a service that needs about 8 seconds before it answers:

    ansible-playbook health.yml

**Expect**

`FAILED - RETRYING: ... (9 retries left)` a few times, then success, and `Answered after N attempt(s)`.  
The word FAILED is normal here: it only means "not yet".

**What happened**

```yaml
register: api
until: api.status == 200     # stop when it answers correctly
retries: 10                  # try again at most 10 times
delay: 2                     # wait 2 seconds in between
```

If it never answers, the task fails for real after the last try.

---

## Step 5: Have a plan B

**The idea:** a failure normally stops the server's run.  
Sometimes you know what to do instead.

**Do**

[`errors.yml`](errors.yml) asks for a version of `jq` that does not exist, on purpose:

    ansible-playbook errors.yml

**Expect**

- A red `fatal` for the version that does not exist.
- The run **continues**, and installs the normal version.
- The recap says `failed=0` and `rescued=1`.

**What happened**

```text
block:    try the special version          failed
rescue:   install the normal version       ran, because the block failed
always:   print the version                runs in every case
```

If you know another language, this is **try / catch / finally**.  
`rescued=1` means "something failed, and it was handled".

---

## End of Session 5: checkpoint

    ansible-playbook users.yml          # changed=0
    ansible-playbook errors.yml         # rescued=1, failed=0

You are ready for Session 6 when you can, without looking:

- [ ] say what `item` is
- [ ] add a person without touching a task
- [ ] write a condition on a group
- [ ] explain why `skipping` is not an error
- [ ] explain `block`, `rescue` and `always` in plain words

[Session 6](../06-roles-collections/) organises tasks like these into reusable folders, called roles.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### `loop` and `when` together

With a loop, `when` is checked for **each item**, not once for the task.  
See `Install the packages of each group this host belongs to`, for app1:

| `item` | Has packages? | Result |
|---|---|---|
| `app` | yes, `git` | installed |
| `backend` | not in the list | `skipping` |

A list under `when:` means that **all** the conditions must be true.

### When not to loop

`Install base packages` has no loop.  
`apt` accepts a whole list and installs it in one go, which is faster.  
If a module takes a list, give it the list.

### Shorter output: `loop_control`

`loop_control: label:` chooses what the output shows for each item, instead of all its data.

### Deciding what counts as a failure

`grep` ends with code 1 when it finds nothing.  
That is an answer, not a problem, so `errors.yml` says:

```yaml
failed_when: ana_sudo.rc not in [0, 1]
```

`changed_when` does the same for "changed".

### A final check: `assert`

`assert` stops with a clear message if a condition is false.  
It makes a good last task: "this is the state I promise".

### Avoid `ignore_errors: true`

It carries on as if nothing had happened.  
`rescue` says what to do **instead**.  
Inside it, `ansible_failed_task` and `ansible_failed_result` tell you what went wrong.

### Two details in `health.yml`

- `no_block: true` returns at once instead of waiting for the service to start, which is why the waiting is needed.
- To wait for an open port only, `ansible.builtin.wait_for: port=9000` is simpler. Use `until` when "ready" means more than that.

### Stretch ideas

- Give each person in `team` a list of SSH public keys and install them with `ansible.posix.authorized_key` and `subelements`.
- Loop over a dictionary with `loop: "{{ group_packages | dict2items }}"` and print `item.key` and `item.value`.
- Make `errors.yml` fail on purpose **inside** `rescue` and read the recap.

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
