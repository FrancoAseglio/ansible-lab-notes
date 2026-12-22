# Session 6: Roles and collections

**Work from this directory:** `cd 06-roles-collections`

**Goal:** organise playbooks into **roles** (reusable units with their own tasks, templates, handlers and defaults), connect roles with dependencies, override role defaults from your project, and install **collections** from Ansible Galaxy at a pinned version.

**Starting state:** fresh lab servers.  
**Ending state:** the Session 4 site (nginx on the app servers, load balancer on `lb1`) rebuilt from roles, plus a baseline on every server.

Read `site.yml` first.  
It is short, because the work is in the roles.  
Then read each role under `roles/`, starting with `meta/main.yml` and `defaults/main.yml`.  
Then `requirements.yml` and `group_vars/all.yml`.

## Golden rule

**Pin what you download.** A role or collection pulled from the internet without a version can change under you between two runs.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker ps                    # lb1, app1, app2, db1 running

`ansible-galaxy` needs internet access to reach galaxy.ansible.com.

---

## Starting checks

    ansible all -m ping
    ls                         # no collections/ folder yet

### Bootstrap

    ../lab-env/reset.sh
    rm -rf collections

---

## Step 1: What a role looks like

**Do**

    ansible-galaxy role init --init-path /tmp demo
    find /tmp/demo -type f | sort
    rm -rf /tmp/demo
    find roles -type f | sort

**Expect**

- The skeleton has `defaults/`, `handlers/`, `meta/`, `tasks/`, `vars/`, `tests/` (each with a `main.yml`), plus empty `files/` and `templates/` folders and a `README.md`.
- This lab's four roles use only the folders they need: `common`, `nginx`, `web_page`, `load_balancer`.

**Why**

A **role** is a folder layout that Ansible understands by convention:

| Folder | Holds | Notes |
|---|---|---|
| `tasks/main.yml` | the tasks | the entry point |
| `handlers/main.yml` | handlers | can be notified by later roles too |
| `templates/`, `files/` | `template:` and `copy:` sources | found **without** a path |
| `defaults/main.yml` | settings meant to be overridden | **lowest** precedence of all |
| `vars/main.yml` | internal constants | high precedence, so hard to override |
| `meta/main.yml` | description and **dependencies** | |

Prefix role variables with the role name (`common_timezone`, `lb_method`), so roles never clash.

---

## Step 2: Collections, pinned per project

**Do**

    ansible-galaxy collection list community.general
    ansible-galaxy collection install -r requirements.yml -p ./collections
    ansible-galaxy collection list community.general

**Expect**

- Before: `community.general` is found only inside the Homebrew/pip Ansible installation (for example `14.1.0`).
- The install puts **`13.5.2`** under `./collections/ansible_collections/community/general`.
- After: **two** entries, `./collections` (13.5.2) listed **first**, then the bundled one.

**Why**

Modules outside `ansible.builtin` come in **collections**: `community.general`, `ansible.posix`, `community.docker`, plus every vendor's own (`amazon.aws`, `kubernetes.core`...).  
The full `ansible` package bundles many of them, but at whatever version your installation happens to have.

`requirements.yml` + `-p ./collections` + `collections_path` in `ansible.cfg` makes the project use **its own pinned versions**, whatever is installed on the machine.  
It is the same idea as Terraform's version constraints.  
Do not commit `./collections`: commit `requirements.yml`, and install from it in CI.

---

## Step 3: Run the site from roles

**Do**

    ansible-playbook site.yml --list-tasks
    ansible-playbook site.yml
    for i in 1 2 3 4; do curl -s localhost:8080 | grep -o 'Served by <b>[a-z0-9]*'; done
    ansible db1 -a 'cat /etc/motd'
    ansible db1 -a 'timedatectl show -p Timezone --value'
    ansible-playbook site.yml -vvv --limit db1 2>&1 | grep -m1 'Using module file .*timezone.py'

**Expect**

- `--list-tasks` names tasks as `role : task`. Play #2 shows `nginx : Install nginx` **before** `web_page : Render the home page`, although `site.yml` only names `web_page`.
- During the run: `RUNNING HANDLER [nginx : Reload nginx]` on `lb1`, notified by the `load_balancer` role.
- `curl` alternates `app1`, `app2`. The MOTD on `db1` lists its groups `(backend, db)`.
- The time zone is **`Europe/Rome`**, not the role default `UTC`.
- The module file comes from **`./collections/...`**: the pinned version.

**Why**

- **Dependencies** in `meta/main.yml` run first, automatically. Both `web_page` and `load_balancer` depend on `nginx`, and neither has to repeat its tasks.
- **Defaults are meant to be overridden.** `group_vars/all.yml` sets `common_timezone: Europe/Rome`, which beats the role's `UTC`. In `site.yml`, `vars:` on the role entry (`lb_method`) beats `group_vars`, and `-e` beats everything.
- A role's handlers belong to the whole play, so `load_balancer` can notify `Reload nginx` defined in `nginx`.

**Try**

    ansible-playbook site.yml -e common_timezone=UTC --limit db1 --diff

---

## Step 4: Run it again, and add a server for free

**Do**

    ansible-playbook site.yml

**Expect**

- `changed=0` on all four hosts.

**Why**

Roles change how the code is organised, not how it behaves: still idempotent, still driven by the inventory.  
Put a hypothetical `app3` in `[app]` and both `web_page` (it runs on the group) and `load_balancer` (it loops over `groups[lb_backend_group]`) would include it, with no change to any role.

Ways to use a role, and when:

| Form | When |
|---|---|
| `roles:` in a play | the usual way, the role always runs |
| `import_role:` as a task | the same, but placed between other tasks |
| `include_role:` as a task | **decided at run time**: with `when:` or in a loop |

---

## End of Session 6: checkpoint

    ansible-playbook site.yml           # changed=0
    rm -rf collections                  # downloaded content: recreate from requirements.yml

Session 7 (`../07-app-deployment/`) deploys the real app with roles.

---

## Tear down

Stopping here? Remove everything the labs created, so nothing is left on your machine:

    ../lab-env/teardown.sh

It ends with `No lab servers, networks or images left.`  
It also deletes `collections/`, the Galaxy collections this lab installed.  
Your edits to the lab files are kept and listed: `git restore <file>` undoes one.  
The next lab's Bootstrap (`../lab-env/reset.sh`) builds everything again.  
Going straight on to the next lab? Skip this step.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `the role 'x' was not found` | Run from the lab folder (`roles_path = ./roles`), and check the folder name |
| `couldn't resolve module/action 'community.general.timezone'` | Collection not installed, or `collections_path` wrong. `ansible-galaxy collection list` |
| An old collection version is used | The first path in `collections_path` wins. Check with `-vvv`, as in Step 3 |
| A role default does not change | Something with higher precedence sets it: `ansible-inventory --host <host>`, play or role `vars:`, `-e` |
| `ERROR! The requested handler 'Reload nginx' was not found` | The role defining it did not run earlier in that play |
| `ansible-galaxy` cannot connect | No internet, or a proxy. Collections can also be installed from a tarball or a git URL |

## Done when you can, without looking

- [ ] list the folders of a role and say what goes in each
- [ ] explain role `defaults` vs `vars`, and override a default from `group_vars`
- [ ] declare a role dependency, and say when it runs
- [ ] pin collections in `requirements.yml` and install them into the project
- [ ] check which copy of a module Ansible actually used
- [ ] choose between `roles:`, `import_role` and `include_role`

## Stretch ideas

- Add `roles/common/vars/main.yml` with `common_timezone: Asia/Tokyo`, run, and explain why `group_vars` no longer wins. Then delete it.
- Add `roles:` to `requirements.yml` with a role from Galaxy pinned by version, install it with `ansible-galaxy role install -r requirements.yml -p roles/`, and read its defaults.
- Use `include_role` with `when: "'app' in group_names"` in a single play on `all`.
