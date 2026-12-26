# Session 7: Deploying the app: a multi-tier rollout

**Work from this directory:** `cd 07-app-deployment`

**Goal:** install a real app on four servers, then release a new version without the site going down.

**Starting state:** fresh lab servers.  
**Ending state:** the app answering on `localhost:8080/items`, release `1`.

New to Ansible? Do Steps 1 to 5 in order and skip [Going further](#going-further) for now.  
This lab has more files than the others, but **almost every module in it is one you know**.

## The idea in one minute

**Update one server at a time, and check it before touching the next.**

| Update everything at once | Rolling update |
|---|---|
| both servers restart together | one restarts while the other keeps working |
| visitors see errors | visitors notice nothing |
| a bad version breaks the whole site | a bad version stops at the first server |

It is like repairing a two-lane road: close one lane, fix it, open it, then do the other.

## What you will build

```text
visitor ──→ lb1 ──┬──→ app1 ──┐
            nginx └──→ app2 ──┴──→ db1
                       Node.js      MongoDB
```

[`site.yml`](site.yml) is short, because the work is in the roles:

| Play | Servers | Role | It needs first |
|---|---|---|---|
| Database | db1 | `mongodb` | |
| App servers | app1, app2 | `items_app` | `nodejs` |
| Load balancer | lb1 | `load_balancer` | `nginx` |

The order matters: the app needs a database to connect to.

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Tier** | a layer of the system: load balancer, app, database |
| **Release** | a version of the app you put on the servers |
| **Rolling update** | update the servers one by one |
| `serial: 1` | "finish one server before starting the next" |
| `delegate_to` | "run this task on another server" |
| **Health check** | ask the app something, to see if it really works |
| **systemd unit** | a small file that tells Linux how to run a program as a service |

## Two playbooks

| Playbook | Use it to |
|---|---|
| [`site.yml`](site.yml) | build everything, or repair it |
| [`deploy.yml`](deploy.yml) | release a new version safely |

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running

The servers download MongoDB and Node.js, so you need internet access.

### Bootstrap

    ../lab-env/reset.sh

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: Build everything

**The idea:** one command turns four empty servers into a working app.

**Do**

    ansible-playbook site.yml

It can take a few minutes.  
You may see a `[WARNING]` about `/home/items` and a `[DEPRECATION WARNING]`: both are harmless.  
Then add an item and read it back:

    curl -s -X POST localhost:8080/items -H 'Content-Type: application/json' -d '{"name":"from-ansible"}'; echo
    curl -s localhost:8080/items; echo

**Expect**

- The recap shows `failed=0` for all four servers.
- The second `curl` lists your item. It travelled through lb1 and an app server to the database, and back.

---

## Step 2: Recognise what you already know

**The idea:** the biggest role is made of small, familiar tasks.

**Do**

Open [`roles/items_app/tasks/main.yml`](roles/items_app/tasks/main.yml) and find these:

| Task | Module | You met it in |
|---|---|---|
| Create the service account | `user` | Session 2 |
| Create the application directory | `file` | Session 2 |
| Copy the application source | `copy` | Session 2 |
| Install the systemd unit | `template` + `notify` | Session 4 |
| Wait until the app answers | `uri` + `until` | Session 5 |

Read only the `name:` lines from top to bottom: they tell the whole story.

**Predict first:** what will a second run change?

    ansible-playbook site.yml

<details>
<summary>Check your answer</summary>

Nothing: `changed=0` on all four servers, even for a whole app.  
A few tasks are skipped, because their work is already done.

</details>

---

## Step 3: Read the rolling update

**The idea:** understand the plan before you run it.

**Do**

Open [`deploy.yml`](deploy.yml).  
The first play makes a backup of the database.  
The second one does this for app1, and **then** for app2:

```text
1. take the server out of the load balancer      pre_tasks
2. install the new release and check it          roles
3. put the server back                           post_tasks
```

Two lines make it work:

| Line | Meaning |
|---|---|
| `serial: 1` | do all three steps on one server, then start the next |
| `delegate_to: ...` | step 1 is **about** app1, but the file to edit is **on** lb1 |

---

## Step 4: Release version 2 while people use the site

**The idea:** prove that visitors notice nothing.

**Do**

1. In [`group_vars/all.yml`](group_vars/all.yml), change `items_app_release: "1"` to `"2"`.
2. Open a **second terminal** and start some fake visitors. This sends 300 requests and counts the errors:

       ok=0; err=0; for i in $(seq 1 300); do c=$(curl -s -o /dev/null -w '%{http_code}' localhost:8080/items); [ "$c" = 200 ] && ok=$((ok+1)) || err=$((err+1)); sleep 0.1; done; echo "ok=$ok errors=$err"

3. In the **first** terminal, deploy right away:

       ansible-playbook deploy.yml

**Expect**

- The same tasks appear twice: first for app1, then for app2.
- `changed: [app1 -> lb1(127.0.0.1)]` means "for app1, done on lb1". That is `delegate_to`.
- The visitors' terminal ends with **`errors=0`**.

Check the version on both servers:

    ansible app -b -a 'systemctl show items -p Environment'

Look for `ITEMS_RELEASE=2`.

---

## Step 5: Release something broken

**The idea:** see the safety net work.

**Do**

Set the release to `"3"` in `group_vars/all.yml`, and deploy it with a database name that does not exist:

    ansible-playbook deploy.yml -e items_app_db_host=nosuchdb

It keeps trying for two or three minutes before giving up, so be patient.

**Predict first:** is the site down now?

    for i in 1 2 3 4; do curl -s -o /dev/null -w '%{http_code} ' localhost:8080/items; done; echo

<details>
<summary>Check your answer</summary>

No: `200 200 200 200`.  
app1 failed its health check, so the run stopped with `NO MORE HOSTS LEFT`.  
app2 was never touched, and it answers all the visitors.

</details>

See where app1 is now:

    ansible lb1 -b -a 'grep "server app" /etc/nginx/nginx.conf'

app1 is marked `down`: it was taken out **before** the update, and never put back because the update failed.

> **Golden rule:** roll out to one server, check it, then do the next.

**Repair it**

Deploy again without the mistake:

    ansible-playbook deploy.yml
    ansible lb1 -b -a 'grep "server app" /etc/nginx/nginx.conf'

Both servers are back.  
To finish, set the release back to `"1"` and run `ansible-playbook deploy.yml` once more.

---

## End of Session 7: checkpoint

    ansible-playbook site.yml            # changed=0
    curl -s localhost:8080/items; echo   # the items you created

You are ready for Session 8 when you can, without looking:

- [ ] draw the four servers and say what runs on each
- [ ] say when to use `site.yml` and when to use `deploy.yml`
- [ ] explain `serial: 1` and `delegate_to` in plain words
- [ ] explain why the broken release did not take the site down

[Session 8](../08-vault-secrets/) starts from fresh servers.  
It shows how to keep passwords safe.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### Installing from the vendor's own repository

Ubuntu does not ship MongoDB, so the `mongodb` role adds MongoDB's repository with `deb822_repository`.  
It chooses the right one from a fact, `distribution_release` (`noble` for Ubuntu 24.04).

### The right download for each processor

The `nodejs` role translates the fact `architecture` into Node's own names: `aarch64` becomes `arm64`, and `x86_64` becomes `x64`.  
`checksum: sha256:<url>` compares the download with the official fingerprint, so a damaged or altered file is refused.

### Tasks that remember an unfinished run

`npm ci` runs when the code changed **or** when a previous install did not finish.  
To know that, the role looks for `node_modules/.package-lock.json`, which npm writes at the end.  
"Only when the code changed" is not enough: if a run copied the code and then failed, the next run would see no change and skip the install forever.

`creates:` is the simple version of the same idea: "skip this command if that file already exists".

### Running the app as its own user

The app runs as `items`, a user with few rights.  
Two tasks in the role exist because of that:

| Detail | Without it |
|---|---|
| the `acl` package | Ansible cannot hand its temporary files to `items`: `Failed to set permissions on the temporary files` |
| `npm_config_cache` | npm looks for a home folder that `items` does not have: `EACCES ... mkdir '/home/items'` |

### More on rolling updates

- `max_fail_percentage: 0` means that one failed server ends the rollout.
- `serial` also accepts `"50%"`, or `[1, 5, "100%"]` to go faster as confidence grows.
- The backup runs once, on db1, before any app server is touched: `ansible db1 -b -a 'ls /srv/backups'`.
- The release number is in `group_vars/all.yml` and not in `-e`, so a later `site.yml` run does not go back to an old one.

### Which app server answered?

    for i in 1 2 3 4; do curl -sI localhost:8080/items | grep -i x-upstream; done

### Stretch ideas

- Add `serial: [1, "100%"]`: one canary server first, then the rest together.
- Put the "take out / put back" tasks in their own role (`lb_member`) with `state: drained` / `state: active`, and use it from `deploy.yml`.
- Add a `rescue:` around the rollout that restores the previous release on the failed host automatically, and think about whether you really want that.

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
| `Failed to set permissions on the temporary files ...` | The `acl` package is missing on the server (see Going further) |
| `EACCES ... mkdir '/home/items'` from npm | `npm_config_cache` must point to a writable folder (see Going further) |
| `Wait until the app answers` retries and fails | `ansible app1 -b -a 'journalctl -u items -n 30 --no-pager'`: usually Mongo unreachable or missing modules |
| `MODULE_NOT_FOUND` in the app's journal | `npm ci` did not complete. Run `site.yml` again (the role checks for it) |
| Checksum mismatch on the Node download | A partial download. Delete `/tmp/node-v*` on the server and re-run |
| A server stays `down` in `nginx.conf` | A rollout failed on it (Step 5). Fix the cause and run `deploy.yml` again |
