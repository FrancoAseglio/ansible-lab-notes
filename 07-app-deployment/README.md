# Session 7: Deploying the app: a multi-tier rollout

**Work from this directory:** `cd 07-app-deployment`

**Goal:** deploy the app from the Docker labs onto "real" servers: MongoDB from its vendor's apt repository on `db1`, Node.js and the app as a systemd service on `app1` and `app2`, nginx load-balancing on `lb1`.  
Then ship a new release with a **rolling update** (one server at a time, a backup first, no downtime) and watch what happens when a release is broken.

**Starting state:** fresh lab servers.  
**Ending state:** the app answering on `localhost:8080/items`, release `1`.

Read `site.yml` and `deploy.yml`, then the roles in the order they run: `mongodb`, `nodejs`, `items_app`, `nginx`, `load_balancer`.  
Each `defaults/main.yml` lists that role's settings.

## Golden rule

**Roll out to one server, check it, then the next.** A release that breaks the first server must never reach the second.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker ps                    # lb1, app1, app2, db1 running

The servers download MongoDB (from repo.mongodb.org) and Node.js (from nodejs.org).  
The first run takes a minute or two.

---

## Starting checks

    ansible all -m ping
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8080/items     # 000

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: The whole stack, in one run

**Do**

    ansible-playbook site.yml
    for i in 1 2 3 4; do curl -sI localhost:8080/items | grep -i x-upstream; done
    curl -s -X POST localhost:8080/items -H 'Content-Type: application/json' -d '{"name":"from-ansible"}'; echo
    curl -s localhost:8080/items; echo

**Expect**

- Three plays in order: Database, App servers, Load balancer. The recap shows `failed=0` everywhere, with roughly `db1 changed=6`, `app1`/`app2 changed=12`, `lb1 changed=4`.
- `X-Upstream` alternates between two addresses ending in `:3000`.
- The `POST` returns the new item with an `_id`, and the `GET` lists it.

**Why**

This is the same app as in the Docker and Terraform labs, but installed the "classic" way: packages, files, a service account and systemd units.  
Things to look at:

- **`mongodb`** adds the vendor repository with `deb822_repository` (the modern replacement for `apt_key` + `apt_repository`) and picks the right suite from the `distribution_release` fact (`noble`).
- **`nodejs`** maps the `architecture` fact to Node's naming (`aarch64` → `arm64`, `x86_64` → `x64`) and downloads the official build, **verified against the published checksums** (`checksum: sha256:<url>`).
- **`items_app`** writes `MONGO_HOST=db1` into the unit file. The servers reach each other by name on the lab network. Each piece of config comes from a variable with a default you can override.
- Order matters across plays (the database must exist before the app connects), and plays run top to bottom.

---

## Step 2: Idempotent, end to end

**Do**

    ansible-playbook site.yml

**Expect**

- `changed=0` on all four hosts. On the app servers, `skipped=2`: unpacking Node.js (`creates:` sees it is already there) and `npm ci`.

**Why**

`npm ci` runs only when the code changed **or** when a previous install did not finish (the role checks for `node_modules/.package-lock.json`, which npm writes at the end of a successful install).  
"Run only when the previous task changed" alone is fragile: if a run copies the code and then fails, the next run sees no change and would skip the install forever.

---

## Step 3: Why two small tasks are in the `items_app` role

**Do**

Read the first task and the `Install dependencies` task in `roles/items_app/tasks/main.yml`.

**Expect**

- `Install acl (needed to become an unprivileged user)`.
- `environment: npm_config_cache: ...`, next to `become_user: items`.

**Why**

Both fix real failures that this playbook hit while it was being written:

- `become_user: items` switches from `ansible` to **another unprivileged user**. Ansible must hand its temporary module files to that user, which needs POSIX ACLs. Without the `acl` package the task fails with `Failed to set permissions on the temporary files Ansible needs to create when becoming an unprivileged user`.
- The `items` service account has **no home directory**, and npm wants one for its cache: `EACCES: permission denied, mkdir '/home/items'`. Pointing `npm_config_cache` inside the app folder fixes it.

Running services as their own unprivileged user is right.  
These two details are the price.

---

## Step 4: A rolling update with no downtime

**Do**

In a **second terminal**, send traffic and count the failures:

    ok=0; err=0; for i in $(seq 1 300); do c=$(curl -s -o /dev/null -w '%{http_code}' localhost:8080/items); [ "$c" = 200 ] && ok=$((ok+1)) || err=$((err+1)); sleep 0.1; done; echo "ok=$ok errors=$err"

In the first terminal, change `items_app_release: "1"` to `"2"` in `group_vars/all.yml`, then:

    ansible-playbook deploy.yml
    ansible app -b -a 'systemctl show items -p Environment'
    ansible db1 -b -a 'ls /srv/backups'
    ansible-playbook site.yml

**Expect**

- First play: `Dump all databases ...` → `changed: [db1]`.
- Then the rolling play runs **twice**, once per server. For `app1`: `Take this server out of the load balancer` → `changed: [app1 -> lb1(127.0.0.1)]`, a reload, the role, `RUNNING HANDLER [items_app : Restart items]`, `Wait until the app answers`, then put back and reload. Then the same for `app2`.
- The traffic loop ends with **`errors=0`**.
- Both servers show `ITEMS_RELEASE=2`. `/srv/backups` has `before-release-2`.
- `site.yml` afterwards: `changed=0`. Both playbooks agree on the release.

**Why**

- **`serial: 1`** runs the whole play on one host before starting the next. The other host keeps serving. (`serial: "50%"` or `[1, 5, "100%"]` grow the batch as confidence grows.)
- **`delegate_to: lb1`** runs a task **on another host**, here editing the load balancer on behalf of the app server being updated (`app1 -> lb1` in the output).
- The backup runs **once**, on `db1`, before any app server is touched. `creates:` makes it skip if that backup already exists.
- The release lives in `group_vars/all.yml`, not in `-e`, so a later `site.yml` run will not silently roll it back.

---

## Step 5: A broken release stops at the first server

**Do**

Change the release to `"3"` and deploy a broken configuration (a database host that does not exist):

    ansible-playbook deploy.yml -e items_app_db_host=nosuchdb
    for i in 1 2 3 4; do curl -s -o /dev/null -w '%{http_code} ' localhost:8080/items; done; echo
    ansible lb1 -b -a 'grep "server app" /etc/nginx/nginx.conf'
    ansible app -b -a 'systemctl show items -p Environment'

**Expect**

- `fatal: [app1]: FAILED! => {"attempts": 15, ... "Status code was -1 ..."}`: the app never answered. Then **`NO MORE HOSTS LEFT`**. `app2` was never touched, and the recap has no line for it.
- The site still answers: `200 200 200 200`.
- `lb1` shows `server app1:3000 down;`. The broken server stays out of rotation.
- `app1` has `MONGO_HOST=nosuchdb ITEMS_RELEASE=3`, and `app2` still has release `2`.

Now fix it by deploying without the bad override:

    ansible-playbook deploy.yml
    ansible lb1 -b -a 'grep "server app" /etc/nginx/nginx.conf'

**Expect**

- Both servers updated, both back in the upstream list.

**Why**

`max_fail_percentage: 0` with `serial: 1` means one failed host ends the rollout.  
Because the health check is **part of the play**, a release that does not answer never reaches the next server.  
And because the failed server was taken out first, users never see it.  
The `post_tasks` did not run for `app1`, which is exactly what you want: it stays drained until fixed.

Set the release back to `"1"` and run `ansible-playbook deploy.yml` to finish.

---

## End of Session 7: checkpoint

    ansible-playbook site.yml            # changed=0
    curl -s localhost:8080/items; echo   # the items you created

Session 8 starts from fresh servers.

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
| `python3-debian is not installed` | `deb822_repository` needs it on the **server**: the `mongodb` role installs it first |
| `Failed to set permissions on the temporary files ...` | The `acl` package is missing on the server (Step 3) |
| `EACCES ... mkdir '/home/items'` from npm | `npm_config_cache` must point to a writable folder (Step 3) |
| `Wait until the app answers` retries and fails | `ansible app1 -b -a 'journalctl -u items -n 30 --no-pager'`: usually Mongo unreachable or missing modules |
| `MODULE_NOT_FOUND` in the app's journal | `npm ci` did not complete. Run `site.yml` again (the role checks for it) |
| Checksum mismatch on the Node download | A partial download. Delete `/tmp/node-v*` on the server and re-run |
| A server stays `down` in `nginx.conf` | A rollout failed on it (Step 5). Fix the cause and run `deploy.yml` again |

## Done when you can, without looking

- [ ] add a vendor apt repository with `deb822_repository`
- [ ] choose a download from a fact (architecture) and verify its checksum
- [ ] run a service as its own user, and explain the `acl` requirement
- [ ] write a rolling update with `serial`, `max_fail_percentage` and a health check
- [ ] use `delegate_to` to act on one host on behalf of another
- [ ] explain what the failed rollout left behind, and why that is safe

## Stretch ideas

- Add `serial: [1, "100%"]`: one canary server first, then the rest together.
- Put the "take out / put back" tasks in their own role (`lb_member`) with `state: drained` / `state: active`, and use it from `deploy.yml`.
- Add a `rescue:` around the rollout that restores the previous release on the failed host automatically, and think about whether you really want that.
