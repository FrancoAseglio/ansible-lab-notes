# Session 9: Dynamic inventory

**Work from this directory:** `cd 09-dynamic-inventory`

**Goal:** stop writing the server list by hand.  
Ask Docker which servers exist, group them by a label, and let a new server join the load balancer just by being started, the same way cloud inventories read EC2 tags.

**Starting state:** fresh lab servers.  
**Ending state:** `lb1` balancing `app1` and `app2`, with the list of app servers read from Docker on every run.

Read `inventory/docker.yml` first (the plugin configuration), then `inventory/groups.ini` and `site.yml`.

## Golden rule

**The inventory should describe what exists, not what you remember.** When servers come and go, the list must come from the system that creates them.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    ansible-doc -t inventory community.docker.docker_containers | head -3
    docker ps                    # lb1, app1, app2, db1 running

The lab servers carry a `lab.role` label (see `../lab-env/compose.yaml`).  
If `docker inspect lb1 --format '{{index .Config.Labels "lab.role"}}'` prints nothing, your servers are older than this session: run the bootstrap.

---

## Starting checks

    docker inspect app1 --format '{{index .Config.Labels "lab.role"}}'   # app
    ls inventory/                                                      # docker.yml  groups.ini

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: Every container is a host

**Do**

    cat step1-everything.docker.yml
    ansible-inventory -i step1-everything.docker.yml --graph
    ansible-inventory -i step1-everything.docker.yml --host lb1
    ansible -i step1-everything.docker.yml lb1,db1 -a 'id -un'

**Expect**

- `@ungrouped` lists `lb1`, `app1`, `app2`, `db1` **and every other container on your machine** (a kind cluster, a leftover from another lab, ...).
- `--host lb1` shows `ansible_connection: community.docker.docker` and `ansible_host: lb1`. No port, no key, no IP.
- `id -un` answers `ansible` on both.

**Why**

- An **inventory plugin** builds the inventory by calling an API (here Docker's, in the cloud AWS's or Azure's) every time Ansible starts. The plugin config is a YAML file whose name the plugin recognises (`*docker.yml`).
- `connection_type: docker-cli` connects with `docker exec` instead of SSH. Handy for containers without an SSH server, but it only works where your Docker CLI works. The rest of this lab uses SSH, like real servers.
- Two problems are visible already: hosts that are **not yours**, and **no groups**. Steps 2 and 3 fix them.

---

## Step 2: Only the lab servers, reached over SSH

**Do**

    ansible-inventory --graph
    ansible-inventory --host app1 | grep -E '"ansible_|"lab_'
    ansible-inventory --host app1 | grep -c '"docker_'
    ansible all -m ping

**Expect**

- Only the four lab servers, grouped `lb`, `app`, `db`, and `backend` above `app` and `db`.
- `app1` has `ansible_ssh_host: 127.0.0.1`, `ansible_ssh_port: "2202"`, `lab_image: ansible-lab-node:24.04` and a `lab_ip` like `172.19.0.4`.
- More than 20 `docker_*` variables (the full `docker inspect` data).
- Four `SUCCESS`.

**Why**

Read `inventory/docker.yml` from top to bottom:

- `connection_type: ssh` with `default_ip` and `private_ssh_port` makes the plugin look up **which host port Docker mapped to port 22**, so nothing in the inventory is hard-coded.
- `verbose_output: true` keeps the full `docker inspect` data as `docker_*` host vars, which the next three sections can use.
- `filters` keeps only containers with a `lab.role` label. The first matching rule wins, and the last rule (`exclude: true`) drops the rest.
- `keyed_groups` makes one group **per value** of an expression (label `app` → group `app`). `groups` makes a group from a **condition** (`web`: `lb` or `app`). `compose` creates new host vars from expressions.

These four options (`filters`, `keyed_groups`, `groups`, `compose`) are shared by almost every inventory plugin.  
In AWS it would be `key: tags.Role` instead of a Docker label; the rest is the same.

`ansible.cfg` points `inventory` at the **folder**: `docker.yml` (dynamic) and `groups.ini` (static parent groups) are merged into one inventory.

---

## Step 3: Configure from the dynamic groups

**Do**

    ansible-inventory --graph web
    ansible-playbook site.yml
    for i in 1 2 3 4; do curl -s localhost:8080; done
    ansible lb1 -b -a 'grep "server app" /etc/nginx/nginx.conf'

**Expect**

- `@web` holds `lb1`, `app1`, `app2`.
- The play runs on `app1` and `app2`, then `lb1`. `failed=0`.
- The answers alternate: `app1 (172.19.0.x)`, `app2 (172.19.0.y)`.
- `nginx.conf` has one `server appN:80;` line per app server.

**Why**

`site.yml` does not know where the servers came from.  
It uses `hosts: app` and `groups['app']` like every other session.  
The template loops over the group, so **the upstream list is as current as the inventory**.  
And `lab_ip`, a variable created by `compose`, is used like any other host var.

---

## Step 4: A new server joins by being started

**Do**

Start a fifth server with the same image and the `app` label:

    docker run -d --name app3 --hostname app3 --network ansible-lab \
      --privileged --cgroupns host -v /sys/fs/cgroup:/sys/fs/cgroup:rw \
      --tmpfs /run --tmpfs /run/lock -p 2205:22 \
      --label lab.role=app ansible-lab-node:24.04
    ansible-inventory --graph app
    ansible app3 -m ping
    ansible-playbook site.yml --diff
    for i in 1 2 3 4 5 6; do curl -s localhost:8080; done

**Expect**

- `@app` now lists `app1`, `app2`, `app3`. Nobody edited an inventory file.
- The play installs nginx on `app3` only (`changed` there, `ok` on the others), and the diff on `lb1` adds `+        server app3:80;`.
- `app3 (172.19.0.z)` appears among the answers.

**Why**

This is the whole point of dynamic inventory: the system that **creates** servers (Docker here, an autoscaling group in the cloud) is the source of truth, and one run of the same playbook brings the newcomer in line **and** tells the load balancer about it.

---

## Step 5: A server leaves

**Do**

    docker rm -f app3
    ansible-inventory --graph app
    ansible-playbook site.yml --diff
    for i in 1 2 3 4; do curl -s localhost:8080; done

**Expect**

- `app3` is gone from the inventory: no `unreachable` error, it is simply not there.
- The diff on `lb1` removes `-        server app3:80;`, then the reload.
- Only `app1` and `app2` answer.

**Why**

With a static inventory, a deleted server stays listed until someone removes it, and every run reports it `unreachable`.  
Here the inventory shrinks by itself.  
The flip side: a server that is **stopped by mistake** also vanishes, silently.  
If that matters, check the group size in a play (`assert: that: groups['app'] | length >= 2`).

---

## End of Session 9: checkpoint

    ansible-inventory --graph            # lb, app (2), db, backend, web
    ansible-playbook site.yml            # changed=0
    docker ps --filter name=app3         # nothing

Session 10 starts from fresh servers.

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

## Done when you can, without looking

- [ ] explain what an inventory plugin does, and when it runs
- [ ] filter hosts and build groups with `filters`, `keyed_groups` and `groups`
- [ ] create host vars from plugin data with `compose`
- [ ] combine a dynamic source and a static file in one inventory folder
- [ ] show a new server joining the load balancer without an inventory edit
- [ ] name the risk of an inventory that silently drops stopped servers

## Stretch ideas

- Turn on the inventory cache (`cache: true`, `cache_plugin: ansible.builtin.jsonfile`, `cache_connection: .inventory-cache`) and see what goes stale when `app3` starts.
- Write the same inventory for AWS on paper: `plugin: amazon.aws.aws_ec2`, `filters: tag:Project: lab`, `keyed_groups: key: tags.Role`, `hostnames: [private-ip-address]`.
- Add a `lab.env` label (`dev`/`prod`) and a second `keyed_groups` entry with `prefix: env`, then run the playbook with `--limit env_dev`.
