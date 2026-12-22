# Session 3: Variables and facts

**Work from this directory:** `cd 03-variables-facts`

**Goal:** give each host the right values without repeating yourself, using `group_vars`, `host_vars`, play variables and extra variables, and know which one wins.  
Then use **facts** (what Ansible discovers about each host), **registered** results, and values from **other** hosts.

**Starting state:** fresh lab servers.  
**Ending state:** `/etc/items/app.env` and a custom fact on both app servers.

Read `group_vars/all.yml`, `group_vars/app.yml`, `host_vars/app2.yml`, then the three playbooks: `vars.yml`, `facts.yml`, `config.yml`.

## Golden rule

When a value surprises you, **ask Ansible where it comes from** before changing anything:

    ansible-inventory --host <host>

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker ps                    # lb1, app1, app2, db1 running

---

## Starting checks

    ansible all -m ping

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: Variables from the inventory folders

**Do**

    ansible-inventory --host app1
    ansible-inventory --host app2
    ansible-inventory --graph --vars
    ansible-playbook vars.yml

**Expect**

- `app1`: `app_port: 3100` (from `group_vars/app.yml`), `node_env: production`, and `app_name`, `deploy_env`, `mongo_port` from `group_vars/all.yml`.
- `app2`: the same, except `app_port: 3200` (from `host_vars/app2.yml`).
- `--graph --vars` shows the variables under each host in the tree.
- The playbook prints one line per host: `lb1: app_port=3000 env=dev node_env=not set`, `app1: app_port=3100 ...`, `app2: app_port=3200 ...`, `db1: app_port=3000 ...`.
- The `run_once` task prints a single line, for the first host only.

**Why**

Ansible loads `group_vars/<group>.yml` and `host_vars/<host>.yml` automatically, next to the inventory or the playbook.  
The more specific source wins: **host > child group > parent group > `all`**.

`{{ ... }}` is **Jinja2**, the template language Ansible uses everywhere.  
`| default('not set')` is a **filter**: it gives a fallback when a variable is missing, instead of failing.

`inventory_hostname`, `group_names` and `groups` are **magic variables** that Ansible always sets: this host's name, the groups it belongs to, and every group with its members.

---

## Step 2: Who wins

**Do**

    ansible-playbook vars.yml -e app_port=9999

Then add `app_port: 5000` under `vars:` in `vars.yml` (next to `greeting`) and run:

    ansible-playbook vars.yml
    ansible-playbook vars.yml -e app_port=9999

Remove the `app_port: 5000` line afterwards.

**Expect**

- With `-e`: **every** host shows `app_port=9999`.
- With `app_port: 5000` in the play: every host shows `5000`, overriding `group_vars` and `host_vars`.
- With both, `-e` still wins: `9999`.

**Why**

Ansible has more than twenty precedence levels.  
These are the ones that matter day to day, from weakest to strongest:

1. role defaults (Session 6)
2. `group_vars/all`
3. `group_vars/<group>`
4. `host_vars/<host>`
5. facts and registered variables
6. play `vars:`
7. task `vars:` and `set_fact`
8. **extra vars (`-e`): always win**

Use `group_vars` and `host_vars` for most values.  
Reserve `-e` for one-off overrides, because it beats everything, including what the playbook itself sets.

---

## Step 3: Facts, `register` and `set_fact`

**Do**

    ansible-playbook facts.yml --limit app1,db1
    ansible db1 -m setup | less          # press / to search, q to quit

**Expect**

- One line per host: `app1 runs Ubuntu 24.04 on aarch64, N vCPUs, N MB, IP 172.x.x.x` (`x86_64` on an Intel machine). The numbers are your Docker VM's.
- `rc=0, first line: Filesystem Size Used Avail Use% Mounted on`.
- `is_big: true` or `false`, depending on your vCPUs.
- Recap: `changed=0` for both hosts, even though a `command` ran.

**Why**

**Facts** are gathered by the `setup` module at the start of each play and live in `ansible_facts`.  
Use them to adapt to each host: package names per distribution, sizes per memory, and so on.

- `register: disk` saves a task's full result (`rc`, `stdout`, `stdout_lines`, `changed`...) into a variable for the next tasks.
- `changed_when: false` tells Ansible this command only **reads**. Without it, `command` always says `changed` (Session 1), and the recap stops telling the truth.
- `set_fact` creates a variable for this host, for the rest of the run.

---

## Step 4: Values from other hosts

**Do**

    ansible-playbook config.yml
    ansible app2 -a 'cat /etc/items/app.env'
    ansible db1 -m setup -a 'filter=ansible_default_ipv4' | grep '"address"'
    ansible app1 -m setup -a 'filter=ansible_local'
    ansible-playbook config.yml

**Expect**

- `app.env` on `app2` has `APP_PORT_INTERNAL=3200`, `NODE_ENV=production` and `MONGO_HOST=<db1's IP>`: the same address as the `setup` filter shows.
- `ansible_local` on `app1` shows `items` → `app` → `env: dev`, `port: "3100"`: the **custom fact** written by the playbook.
- The second run is `changed=0`.

**Why**

`hostvars['db1']` holds everything Ansible knows about another host, including its facts.  
**Only if those facts were gathered in this run.** That is why `config.yml` starts with a play on `db` that does nothing but gather facts.

Files in `/etc/ansible/facts.d/*.fact` on a managed host (INI or JSON) appear as `ansible_local` facts.  
A host can describe itself to later runs: its role, an installed version, a deploy date.

---

## Step 5: The `--limit` trap

**Do**

    ansible-playbook config.yml --limit app
    ansible-playbook config.yml --limit 'app,db'

**Expect**

- With `--limit app`, both app servers fail: `Error while resolving value for 'content': object of type 'dict' has no attribute 'default_ipv4'`.
- With `--limit 'app,db'`, it works and reports `changed=0`.

**Why**

`--limit app` skipped the `db` play, so `db1`'s facts were never gathered, and `hostvars['db1']['ansible_facts']` is empty.  
Plays that read facts from other hosts need those hosts **in the run**, or a **fact cache** (`fact_caching` in `ansible.cfg`) that keeps facts between runs.

---

## End of Session 3: checkpoint

    ansible-playbook config.yml          # changed=0
    ansible app1 -a 'cat /etc/items/app.env'

Session 4 (`../04-templates-handlers/`) replaces the inline `content:` with real templates.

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
| `has no attribute 'default_ipv4'` | Facts for that host were not gathered: see Step 5 |
| `Destination directory ... does not exist` | `copy` does not create parent directories. Add a `file: state=directory` task first |
| YAML error near `{{` | A value that **starts** with `{{` must be quoted: `msg: "{{ x }}"` |

## Done when you can, without looking

- [ ] put a variable in `group_vars` and `host_vars`, and predict which value wins
- [ ] list the precedence levels you use most, and say why `-e` should be rare
- [ ] read facts with `ansible_facts[...]` and find one with `setup -a filter=...`
- [ ] use `register`, `changed_when: false` and `set_fact`
- [ ] read another host's facts with `hostvars`, and explain when that fails
- [ ] create a custom fact and read it back

## Stretch ideas

- Turn on a JSON fact cache in `ansible.cfg` (`gathering = smart`, `fact_caching = jsonfile`, `fact_caching_connection = .facts`) and run Step 5's failing command again. Add `.facts/` to `.gitignore`.
- Add `group_vars/backend.yml` with `app_port: 3050`. Which hosts change, and why does `app1` still show `3100`?
- Print `ansible_facts['mounts'] | map(attribute='mount') | list` for one host.
