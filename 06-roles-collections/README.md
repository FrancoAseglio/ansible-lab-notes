# Session 6: Roles and collections

**Work from this directory:** `cd 06-roles-collections`

**Goal:** split a long playbook into reusable folders, called roles, and use modules written by other people.

**Starting state:** fresh lab servers.  
**Ending state:** the Session 4 site (nginx on the app servers, load balancer on `lb1`) rebuilt from roles, plus a baseline on every server.

New to Ansible? Do Steps 1 to 5 in order and skip [Going further](#going-further) for now.

## The idea in one minute

**A role is a folder that holds everything about one job: its tasks, its templates and its settings.**

Session 4 had one long `site.yml`.  
With roles, the playbook becomes a short list of who gets what:

```yaml
- name: App servers
  hosts: app
  become: true
  roles:
    - web_page
```

Think of a kitchen: instead of one endless page with every step, you have recipe cards, and the menu just says which cards to use.

Nothing new happens on the servers.  
**Roles only change how your files are organised.**

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Role** | a folder for one job, such as "install nginx" |
| **Defaults** | the role's normal settings, easy to override |
| **Dependency** | another role this one needs first |
| **Collection** | a downloadable package of modules and roles |
| **Ansible Galaxy** | the website where collections are published |
| **Pin** | ask for one exact version |

## What is inside a role

Ansible knows these folder names, so you never tell it where to look:

```text
roles/load_balancer/
├── tasks/main.yml        what to do (it starts here)
├── defaults/main.yml     normal settings
├── templates/            files for the template module
└── meta/main.yml         description, and which roles must run first
```

A role can also have `handlers/`, and `files/` for the `copy` module.  
You create only the folders you need.

| In Session 4 it was in... | In a role it is in... |
|---|---|
| `tasks:` in the playbook | `tasks/main.yml` |
| `handlers:` in the playbook | `handlers/main.yml` |
| `group_vars/all.yml` | `defaults/main.yml` |
| `templates/nginx-lb.conf.j2` | the role's own `templates/` |

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running

You also need internet access, to download a collection.

### Bootstrap

    ../lab-env/reset.sh
    rm -rf collections           # downloads left from an earlier run, if any

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: Follow one role

**The idea:** see how the pieces connect before running anything.

**Do**

1. Open [`site.yml`](site.yml). Which role do the app servers get?
2. Open [`roles/web_page/tasks/main.yml`](roles/web_page/tasks/main.yml). It has one task.
3. Open [`roles/web_page/meta/main.yml`](roles/web_page/meta/main.yml) and find `dependencies`.

**Predict first:** `web_page` never installs nginx.  
So who does?

    ansible-playbook site.yml --list-tasks

<details>
<summary>Check your answer</summary>

The `nginx` role does, because `web_page` lists it as a dependency.  
Dependencies run **first**, by themselves, so the list shows `nginx : Install nginx` before `web_page : Render the home page`.

</details>

Task names now look like `role : task`, so you always know which folder a task comes from.

---

## Step 2: Download a collection

**The idea:** Ansible comes with basic modules, and others are published in **collections**.  
It is like installing an app that did not come with your phone.

This lab uses `community.general.timezone`, which sets a server's time zone.

**Do**

Open [`requirements.yml`](requirements.yml), the shopping list, then install what it asks for:

    ansible-galaxy collection install -r requirements.yml -p ./collections
    ansible-galaxy collection list community.general

| Piece | Meaning |
|---|---|
| `-r requirements.yml` | read the list from this file |
| `-p ./collections` | put it in this project, not in the whole computer |

**Expect**

Version `13.5.2` in `./collections`.  
You will probably see a second entry too: the copy that came with Ansible.  
This project uses its own copy, whatever the order in the list, because `ansible.cfg` looks in `./collections` first.

> **Golden rule:** pin what you download. Without an exact version, the same playbook could behave differently next month.

---

## Step 3: Run it

**The idea:** the result should be the Session 4 site.

**Do**

    ansible-playbook site.yml
    for i in 1 2 3 4; do curl -s localhost:8080 | grep -o 'Served by <b>[a-z0-9]*'; done
    ansible-playbook site.yml

**Expect**

- app1 and app2 take turns answering.
- The second run says `changed=0`: roles are idempotent like everything else.

---

## Step 4: Change a role's settings without touching the role

**The idea:** a role has sensible defaults, and each project overrides what it needs.

**Do**

Compare these two files:

```yaml
# roles/common/defaults/main.yml     the role's normal value
common_timezone: UTC

# group_vars/all.yml                 what this project wants
common_timezone: Europe/Rome
```

**Predict first:** which time zone do the servers have?

    ansible db1 -a 'timedatectl show -p Timezone --value'

<details>
<summary>Check your answer</summary>

`Europe/Rome`.  
A role's defaults are the **weakest** values of all, so anything else wins.

</details>

**What happened**

Another project could use the same role with another time zone, and nobody would edit the role.  
That is what makes it reusable.

---

## Step 5: Write your own role

**The idea:** a role is only a folder with the right names, so you can make a small one in a minute.

**Do**

    mkdir -p roles/greeting/tasks roles/greeting/defaults

Create `roles/greeting/defaults/main.yml`:

```yaml
---
greeting_text: Hello from my first role
```

Create `roles/greeting/tasks/main.yml`:

```yaml
---
- name: Write the greeting
  ansible.builtin.copy:
    dest: /etc/greeting
    content: "{{ greeting_text }}\n"
    mode: "0644"
```

There is no `hosts` or `tasks:` here: a role says **what**, and the playbook says **where**.

Now use it: add `- greeting` under `- common` in the first play of `site.yml`.

    ansible-playbook site.yml
    ansible all -a 'cat /etc/greeting'

**Expect**

The same text on all four servers.

Next, add `greeting_text: Hello from the project` to `group_vars/all.yml`, run it again, and see the project's value win.

To undo everything: `rm -r roles/greeting` and `git restore site.yml group_vars`.

---

## End of Session 6: checkpoint

    ansible-playbook site.yml           # changed=0

You are ready for Session 7 when you can, without looking:

- [ ] explain what a role is, and what it does not change
- [ ] say what goes in `tasks/`, `defaults/`, `templates/` and `meta/`
- [ ] override a role's default
- [ ] explain what a dependency does
- [ ] say why versions should be pinned

The `collections` folder can be downloaded again at any time, so you may delete it: `rm -rf collections`.

[Session 7](../07-app-deployment/) deploys a real app with roles.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### `defaults/` or `vars/`

| Folder | Meant for | Strength |
|---|---|---|
| `defaults/` | settings you expect people to change | the weakest of all |
| `vars/` | internal values of the role | strong, hard to override |

Start role variables with the role's name (`common_timezone`, `nginx_worker_processes`), so two roles never use the same name.

### Settings given where the role is used

In `site.yml`, the load balancer play has `vars:` next to the role.  
Those values beat `group_vars`, and `-e` still beats everything:

    ansible-playbook site.yml -e common_timezone=UTC --limit db1 --diff

### Handlers are shared

A role's handlers belong to the whole play.  
That is why `load_balancer` can notify `Reload nginx`, which is defined in the `nginx` role.

### Three ways to use a role

| Form | When |
|---|---|
| `roles:` in a play | the usual way |
| `import_role:` as a task | to place the role between other tasks |
| `include_role:` as a task | to decide during the run, with `when:` or a loop |

### Let Ansible create the folders

    ansible-galaxy role init --init-path /tmp demo
    find /tmp/demo -type f | sort
    rm -rf /tmp/demo

### Which copy of a module was used?

    ansible-playbook site.yml -vvv --limit db1 2>&1 | grep -m1 'Using module file .*timezone.py'

The path should start in this lab's `collections` folder.  
`collections_path` in `ansible.cfg` sets the order.  
Commit `requirements.yml`, never the `collections` folder.

### Stretch ideas

- Add `roles/common/vars/main.yml` with `common_timezone: Asia/Tokyo`, run, and explain why `group_vars` no longer wins. Then delete it.
- Add `roles:` to `requirements.yml` with a role from Galaxy pinned by version, install it with `ansible-galaxy role install -r requirements.yml -p roles/`, and read its defaults.
- Use `include_role` with `when: "'app' in group_names"` in a single play on `all`.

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
| An old collection version is used | The first path in `collections_path` wins. Check with `-vvv` (see Going further) |
| A role default does not change | Something with higher precedence sets it: `ansible-inventory --host <host>`, play or role `vars:`, `-e` |
| `ERROR! The requested handler 'Reload nginx' was not found` | The role defining it did not run earlier in that play |
| `ansible-galaxy` cannot connect | No internet, or a proxy. Collections can also be installed from a tarball or a git URL |
