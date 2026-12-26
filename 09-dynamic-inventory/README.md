# Session 9: Dynamic inventory

**Work from this directory:** `cd 09-dynamic-inventory`

**Goal:** let Ansible find the servers by itself, instead of writing the list by hand.

**Starting state:** fresh lab servers.  
**Ending state:** `lb1` balancing `app1` and `app2`, with the list of app servers read from Docker on every run.

New to Ansible? Do Steps 1 to 5 in order and skip [Going further](#going-further) for now.

## The idea in one minute

**Instead of keeping a list of servers, Ansible asks the system that creates them.**

| Static inventory (until now) | Dynamic inventory |
|---|---|
| you write `inventory.ini` | Ansible asks Docker "what is running?" |
| a new server: you edit the file | a new server: it appears by itself |
| a deleted server: you must remember to remove it | a deleted server: it disappears by itself |
| like a paper address book | like the contacts on your phone, always up to date |

In the cloud, servers come and go every day, so nobody keeps the list by hand.  
Here you ask Docker. At work you would ask AWS or Azure, in the same way.

**Your playbooks do not change.**  
They still say `hosts: app`.

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Static** | written by hand, and it stays as it is |
| **Dynamic** | looked up again on every run |
| **Inventory plugin** | the part of Ansible that asks Docker, AWS and so on |
| **Label** | a sticker on a container, such as `lab.role=app` |

## How a server gets into a group

Each lab server has a label, set when it is created:

```text
label on the container       the plugin reads it       group in Ansible
lab.role = app         ──→   inventory/docker.yml ──→  app
```

These lines in [`inventory/docker.yml`](inventory/docker.yml) do it:

```yaml
plugin: community.docker.docker_containers    # ask Docker

filters:
  - include: "'lab.role' in docker_config.Labels"    # keep containers with this label
  - exclude: true                                    # and ignore all the others

keyed_groups:
  - key: docker_config.Labels['lab.role']            # the label's value becomes the group
```

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running
    ansible-doc -t inventory community.docker.docker_containers | head -3

The last command checks that the Docker plugin is installed.  
It comes with the full `ansible` package.

### Bootstrap

    ../lab-env/reset.sh

See the label on one server:

    docker inspect app1 --format '{{index .Config.Labels "lab.role"}}'     # app

---

## Step 1: Ask Docker for everything

**The idea:** start with the simplest possible question, "what is running?".

**Do**

    ansible-inventory -i step1-everything.docker.yml --graph

`-i` means "use this inventory just for this command".

**Expect**

The four lab servers, and **every other container running on your computer**, all under `@ungrouped`.

**What happened**

Nobody wrote those names: they came from Docker.  
But there are two problems: some servers are not yours, and there are no groups.

---

## Step 2: Ask a better question

**The idea:** filter the list, and sort it with the labels.

**Do**

    ansible-inventory --graph
    ansible all -m ping

**Expect**

- Only the four lab servers, in the groups `lb`, `app` and `db`.
- Four times `pong`.

**What happened**

Without `-i`, Ansible uses the whole [`inventory/`](inventory/) folder, because `ansible.cfg` says so.  
It merges the two files in it:

| File | Kind | Gives |
|---|---|---|
| `docker.yml` | dynamic | the servers and their groups |
| `groups.ini` | static | the parent group `backend` |

---

## Step 3: Use it like any inventory

**The idea:** the playbook does not know or care where the list came from.

**Do**

Open [`site.yml`](site.yml): it is the load balancer from Session 4, with the usual `hosts: app` and `hosts: lb`.

    ansible-playbook site.yml
    for i in 1 2 3 4; do curl -s localhost:8080; done

**Expect**

app1 and app2 take turns answering.

---

## Step 4: Add a server without telling Ansible

**The idea:** this is what dynamic inventory is for.

**Do**

Start a third app server.  
The line that matters is the **label**; the rest makes the container behave like a real server:

    docker run -d --name app3 --hostname app3 --network ansible-lab \
      --privileged --cgroupns host -v /sys/fs/cgroup:/sys/fs/cgroup:rw \
      --tmpfs /run --tmpfs /run/lock -p 2205:22 \
      --label lab.role=app ansible-lab-node:24.04

**Predict first:** you did not edit any file.  
Does Ansible know about app3?

    ansible-inventory --graph app

<details>
<summary>Check your answer</summary>

Yes: `app1`, `app2` and `app3`.  
The label `lab.role=app` put it in the group.

</details>

Run the same playbook:

    ansible-playbook site.yml --diff
    for i in 1 2 3 4 5 6; do curl -s localhost:8080; done

**Expect**

- nginx is installed on app3 only: the others already have it.
- `--diff` shows one new line on lb1: `+        server app3:80;`.
- app3 answers visitors too.

If app3 is `unreachable`, it is still starting: wait a few seconds and run it again.

---

## Step 5: Remove a server

**Do**

    docker rm -f app3
    ansible-inventory --graph app
    ansible-playbook site.yml --diff

**Expect**

app3 is gone from the list, and the load balancer stops using it.  
With a handwritten list, you would get an `unreachable` error until somebody removed the line.

**Be careful:** a server that stopped **by accident** disappears just as quietly.  
Ansible does not warn you, because it no longer knows that the server should be there.

> **Golden rule:** the inventory should describe what exists, not what you remember.

---

## End of Session 9: checkpoint

    ansible-inventory --graph            # lb, app (2), db, backend, web
    ansible-playbook site.yml            # changed=0
    docker ps --filter name=app3         # nothing

You are ready for Session 10 when you can, without looking:

- [ ] explain static and dynamic inventory in one sentence each
- [ ] say how a label becomes a group
- [ ] explain why the playbook did not change when app3 arrived
- [ ] name one risk of a list that updates itself

[Session 10](../10-testing-linting/) starts from fresh servers.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### The four options to know

Almost every inventory plugin has them:

| Option | What it does | In `docker.yml` |
|---|---|---|
| `filters` | keeps or drops servers | only those with a `lab.role` label |
| `keyed_groups` | one group per **value** | `lb`, `app`, `db` |
| `groups` | one group from a **condition** | `web`: is it `lb` or `app`? |
| `compose` | creates new variables | `lab_ip`, `lab_image` |

In `filters`, the first rule that matches wins, and the last one drops everything else.  
For AWS you would write `key: tags.Role`, and the idea is the same.

### What Ansible knows about each server

    ansible-inventory --host app1 | grep -E '"ansible_|"lab_'

The SSH port was found by asking Docker which port leads to port 22 of the container.  
`verbose_output: true` also keeps everything Docker knows, in variables that start with `docker_`.

### Connecting without SSH

`step1-everything.docker.yml` uses `connection_type: docker-cli`, which means `docker exec` instead of SSH:

    ansible -i step1-everything.docker.yml lb1,db1 -a 'id -un'

It is handy for containers without SSH, but it works only where your `docker` command works.

### Noticing a missing server

A task can stop the run if there are fewer servers than you expect:

```yaml
- name: At least two app servers must exist
  ansible.builtin.assert:
    that: groups['app'] | length >= 2
```

### Stretch ideas

- Turn on the inventory cache (`cache: true`, `cache_plugin: ansible.builtin.jsonfile`, `cache_connection: .inventory-cache`) and see what goes stale when `app3` starts.
- Write the same inventory for AWS on paper: `plugin: amazon.aws.aws_ec2`, `filters: tag:Project: lab`, `keyed_groups: key: tags.Role`, `hostnames: [private-ip-address]`.
- Add a `lab.env` label (`dev`/`prod`) and a second `keyed_groups` entry with `prefix: env`, then run the playbook with `--limit env_dev`.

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
| `Error connecting: Error while fetching server API version` | Docker is not running, or the socket is elsewhere: set `docker_host:` in `docker.yml` or `DOCKER_HOST` |
| `--graph` shows only `@ungrouped` with the lab servers missing | The servers have no `lab.role` label: run `../lab-env/reset.sh` |
| `[WARNING]: ... docker.yml ... not a valid YAML inventory plugin file` | The file name must end in `docker.yml`/`docker.yaml`, and `plugin:` must be first |
| `A worker was found in a dead state` with `connection_type: docker-api` | A known crash with some macOS + Python versions. Use `docker-cli` or `ssh` |
| `app3` unreachable right after `docker run` | Its SSH server is still starting: wait a few seconds |
| A group from `keyed_groups` is named `_app` | Set `prefix: ""` and `separator: ""` (or `leading_separator: false`) |
