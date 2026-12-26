# Session 3: Variables and facts

**Work from this directory:** `cd 03-variables-facts`

**Goal:** use one playbook for servers that need different values, and let Ansible discover the values you do not want to type.

**Starting state:** fresh lab servers.  
**Ending state:** `/etc/items/app.env` and a custom fact on both app servers.

New to Ansible? Do Steps 1 to 5 in order and skip [Going further](#going-further) for now.

## The idea in one minute

**A variable is a blank in the playbook. Each server fills it with its own value.**

app1 must use port 3100, and app2 port 3200.  
Without variables you would write the same task twice.  
With a variable you write it once:

```yaml
content: "PORT={{ app_port }}"
```

| Server | `app_port` is | The task writes |
|---|---|---|
| app1 | 3100 | `PORT=3100` |
| app2 | 3200 | `PORT=3200` |

Think of a form letter: "Dear `{{ name }}`" is written once, and every reader sees their own name.

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Variable** | a name for a value, such as `app_port` |
| `{{ app_port }}` | "put the value here" |
| `group_vars/` | values for a whole group of servers |
| `host_vars/` | values for one server |
| **Fact** | a value Ansible discovers by itself, such as the IP address |
| **Register** | keep the result of a task to use it later |

## Where the values live

```text
group_vars/all.yml      app_port: 3000     every server
group_vars/app.yml      app_port: 3100     servers in [app]
host_vars/app2.yml      app_port: 3200     only app2
```

The file name does the work: `app.yml` is for the group `app`, `app2.yml` is for the server `app2`.  
Ansible loads these files by itself, so the playbook never mentions them.

**The closest value wins**: one server beats its group, and its group beats `all`.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running

### Bootstrap

    ../lab-env/reset.sh

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: One name, different values

**The idea:** the same variable can have a different value on each server.

**Do**

Open the three files listed above.

**Predict first:** what is `app_port` on lb1, app1, app2 and db1?

    ansible-playbook vars.yml

<details>
<summary>Check your answer</summary>

| Server | `app_port` | Because |
|---|---|---|
| lb1 | 3000 | only `all.yml` applies |
| app1 | 3100 | `app.yml` beats `all.yml` |
| app2 | 3200 | `app2.yml` beats `app.yml` |
| db1 | 3000 | only `all.yml` applies |

</details>

**What happened**

[`vars.yml`](vars.yml) has one task that prints a message, using the `debug` module.  
`debug` is Ansible's "print": it changes nothing.

lb1 and db1 show `node_env=not set`, because only the app group has that variable.  
`{{ node_env | default('not set') }}` means "use this text if the variable does not exist".

> **Golden rule:** when a value surprises you, ask Ansible before changing anything:
>
>     ansible-inventory --host app2

---

## Step 2: Override a value for one run

**The idea:** sometimes you want a different value just this once.

**Do**

    ansible-playbook vars.yml -e app_port=9999
    ansible-playbook vars.yml

**Expect**

- With `-e`: every server shows `9999`.
- Without it: the normal values are back. Nothing was saved.

**What happened**

`-e` means **extra variable**, and it beats every file.  
Keep it for exceptions: values you want every time belong in the files, where others can see them.

---

## Step 3: Let Ansible discover values

**The idea:** you should not have to type a server's IP address or memory size.  
Ansible can look.

**Do**

    ansible-playbook facts.yml --limit app1,db1

**Expect**

One line per server, similar to this (your numbers will differ):

```text
app1 runs Ubuntu 24.04 on aarch64, 8 vCPUs, 7940 MB, IP 172.18.0.3
```

**What happened**

Remember **Gathering Facts**, the task you never wrote?  
This is what it is for: it fills `ansible_facts` with information about each server.

| You write | You get |
|---|---|
| `ansible_facts['distribution']` | `Ubuntu` |
| `ansible_facts['default_ipv4']['address']` | its IP address |

The brackets open one box inside another: first `default_ipv4`, then `address` inside it.

[`facts.yml`](facts.yml) shows two more ways to get a value:

```yaml
- name: Run a command and keep its result
  ansible.builtin.command: df -h /
  register: disk            # save the result under the name "disk"
  changed_when: false       # this only reads, so never report "changed"
```

A later task can then use `disk.stdout_lines[0]`, the first line of the output.  
`set_fact` creates a variable from a calculation: here `is_big`, true with 4 vCPUs or more.

---

## Step 4: Write a real configuration file

**The idea:** put it together.  
Each app server gets a file with its own port, and the address of the database.

**Do**

Open [`config.yml`](config.yml), find `content:`, and guess what app2's file will contain.

    ansible-playbook config.yml
    ansible app -a 'cat /etc/items/app.env'

**Expect**

```text
app1:  APP_PORT_INTERNAL=3100
app2:  APP_PORT_INTERNAL=3200
both:  MONGO_HOST=172.x.x.x      the address of db1
```

**What happened**

The app servers needed a value that belongs to **another** server:

```yaml
db_host: "{{ hostvars[groups['db'][0]]['ansible_facts']['default_ipv4']['address'] }}"
```

It looks scary, so read it one box at a time:

| Piece | Meaning |
|---|---|
| `groups['db'][0]` | the first server in the group `db`: db1 |
| `hostvars[...]` | everything Ansible knows about that server |
| `['ansible_facts']['default_ipv4']['address']` | its IP address |

Ansible knows db1's address only if it has looked at db1 **in this run**.  
That is why `config.yml` starts with a play on `db` that has no tasks: it is there to gather facts.

Run it again and you get `changed=0`, as always.

---

## Step 5: Add your own variable

**The idea:** follow a value all the way, from its file to the server.

**Do**

Add a line `LOG_LEVEL=...` to `app.env`: `info` everywhere, but `debug` on app2.

1. Which file is for every server? Add `log_level: info` there.
2. Which file is only for app2? Add `log_level: debug` there.
3. In `config.yml`, add the line under `MONGO_PORT=...`, with the same indentation.

<details>
<summary>Show the changes</summary>

```yaml
# group_vars/all.yml
log_level: info

# host_vars/app2.yml
log_level: debug

# config.yml, inside content:
          LOG_LEVEL={{ log_level }}
```

</details>

    ansible-playbook config.yml --diff
    ansible app -a 'grep LOG_LEVEL /etc/items/app.env'

**Expect**

`info` on app1 and `debug` on app2.  
To undo your edits: `git restore group_vars host_vars config.yml`.

---

## End of Session 3: checkpoint

    ansible-playbook config.yml          # changed=0

You are ready for Session 4 when you can, without looking:

- [ ] give a group one value and a single server another
- [ ] predict which value wins
- [ ] say what a fact is and where it comes from
- [ ] explain what `register` does
- [ ] read `hostvars[...]` one box at a time

[Session 4](../04-templates-handlers/) moves long `content:` blocks into their own files, called templates.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### The full order of who wins

From weakest to strongest, the levels that matter day to day:

1. role defaults (Session 6)
2. `group_vars/all`
3. `group_vars/<group>` (a child group beats its parent)
4. `host_vars/<host>`
5. facts
6. `vars:` in a play
7. `vars:` in a task
8. `set_fact` and registered variables
9. **extra vars (`-e`): always win**

See level 6 for yourself: add `app_port: 5000` under `vars:` in `vars.yml`, next to `greeting`.

    ansible-playbook vars.yml                      # 5000 everywhere
    ansible-playbook vars.yml -e app_port=9999     # 9999: -e still wins

Remove the line afterwards.

### The `--limit` trap

    ansible-playbook config.yml --limit app

It fails with `has no attribute 'default_ipv4'`.  
`--limit app` skipped the play on `db`, so Ansible never looked at db1 and does not know its address.  
Include the database and it works:

    ansible-playbook config.yml --limit 'app,db'

Another answer is a **fact cache** (`fact_caching` in `ansible.cfg`), which remembers facts between runs.

### Variables that are always there

Ansible sets these **magic variables** itself:

| Variable | Contains |
|---|---|
| `inventory_hostname` | this server's name |
| `group_names` | the groups this server is in |
| `groups` | every group, with its servers |

In `vars.yml`, `run_once: true` runs a task a single time instead of once per server.

### A server that describes itself

`config.yml` also installs a **custom fact**: a small file in `/etc/ansible/facts.d/`, ending in `.fact`.  
Ansible reads it back as `ansible_local` in later runs:

    ansible app1 -m setup -a 'filter=ansible_local'

It is useful for a role, an installed version or a deploy date.

### Exploring facts

    ansible db1 -m setup | less          # press / to search, q to quit
    ansible-inventory --graph --vars     # variables under each server

### Stretch ideas

- Turn on a JSON fact cache in `ansible.cfg` (`gathering = smart`, `fact_caching = jsonfile`, `fact_caching_connection = .facts`) and run the failing command from "The `--limit` trap" again. Add `.facts/` to `.gitignore`.
- Add `group_vars/backend.yml` with `app_port: 3050`. Which hosts change, and why does `app1` still show `3100`?
- Print `ansible_facts['mounts'] | map(attribute='mount') | list` for one host.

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
| `'xyz' is undefined` | Typo, or the variable lives in a group the host is not in: `ansible-inventory --host <host>` |
| A `group_vars` file is ignored | It must be named exactly like the group (`app.yml` for `[app]`) and sit next to the inventory or playbook |
| `has no attribute 'default_ipv4'` | Facts for that host were not gathered: see "The `--limit` trap" |
| `Destination directory ... does not exist` | `copy` does not create parent directories. Add a `file: state=directory` task first |
| YAML error near `{{` | A value that **starts** with `{{` must be quoted: `msg: "{{ x }}"` |
