# Session 4: Templates and handlers

**Work from this directory:** `cd 04-templates-handlers`

**Goal:** generate configuration files from **Jinja2 templates**, different on every host, and restart or reload services **only when their configuration actually changed**, using **handlers**.  
You build a small load-balanced site: nginx on both app servers, and nginx on `lb1` spreading requests across them.

**Starting state:** fresh lab servers.  
**Ending state:** `localhost:8080` alternating between `app1` and `app2`.

Read `group_vars/all.yml`, `templates/index.html.j2`, `templates/nginx-lb.conf.j2`, then `site.yml`.

## Golden rule

**Never replace a service's configuration without testing it first.** `validate:` checks the new file before it goes live.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker ps                    # lb1, app1, app2, db1 running

---

## Starting checks

    ansible all -m ping

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: Render, deploy, balance

**Do**

    ansible-playbook site.yml
    for i in 1 2 3 4; do curl -s localhost:8080 | grep -o 'Served by <b>[a-z0-9]*'; done
    curl -sI localhost:8080 | grep -i x-upstream
    ansible app1 -b -a 'cat /var/www/html/index.html'
    ansible lb1 -b -a 'grep -A4 "upstream app_servers" /etc/nginx/nginx.conf'

**Expect**

- Recap: `changed` on all three hosts, and on `lb1` a line `RUNNING HANDLER [Reload nginx]`.
- The four `curl` lines alternate: `app1`, `app2`, `app1`, `app2`.
- `X-Upstream: 172.x.x.x:80`: the app server that answered.
- `app1`'s page names **app1**, its own IP and OS, the vCPU line (only if it has more than 2), and `Other app servers: app2`.
- The `upstream` block lists `server app1:80;` and `server app2:80;`.

**Why**

`template` works like `copy`, but first renders the file with Jinja2, **on the control node**, separately for each host, using that host's variables and facts:

| Syntax | Does |
|---|---|
| `{{ expr }}` | insert a value |
| `{% if %}...{% endif %}` | include a part conditionally |
| `{% for x in list %}...{% endfor %}` | repeat a part |
| `{# ... #}` | comment, not copied |
| `x \| filter` | transform: `join`, `difference`, `default`, `int`... |

The upstream list is built from `groups['app']`.  
Add a server to the inventory and the load balancer picks it up on the next run, with no edit to the template.  
`{{ ansible_managed }}` writes a "this file is managed by Ansible" header.

`lb_worker_processes: 1` keeps nginx to one worker, so round robin alternates cleanly.  
With several workers, each keeps its own counter, and the spread looks uneven over a few requests.

---

## Step 2: No change, no handler

**Do**

    ansible-playbook site.yml

**Expect**

- `changed=0` on the app servers. On `lb1`, the template task is `ok`, and `RUNNING HANDLER` **does not appear**.

**Why**

`notify: Reload nginx` fires only when the task reports **changed**.  
Handlers run **once**, at the end of the play (or at `flush_handlers`), however many tasks notified them.  
Ten config files changed means one reload, and none changed means no reload.  
This is how a playbook avoids restarting services for nothing.

---

## Step 3: Change a variable, see the diff, see the reload

**Do**

    ansible-playbook site.yml -e lb_method=least_conn --diff
    ansible-playbook site.yml -e lb_method=ip_hash

**Expect**

- `--diff` shows the rendered change: `+        least_conn;`.
- The order of events on `lb1`: `Render the load balancer configuration` → `changed`, `Make sure nginx runs` → `ok`, `Run pending handlers now`, `RUNNING HANDLER [Reload nginx]` → `changed`, `Check that the load balancer answers` → `ok`.

**Why**

`meta: flush_handlers` runs the notified handlers **at that point** instead of at the end of the play.  
Without it, the `uri` check would test the **old** configuration, because the reload would not have happened yet.  
"Change, apply, then verify" is a pattern worth copying.

`reloaded` (not `restarted`) tells nginx to re-read its config without dropping connections.  
Use whichever the service supports.

---

## Step 4: A broken template never reaches the server

**Do**

    ansible-playbook site.yml -e lb_method=fastest
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8080
    ansible lb1 -b -a 'grep -n ip_hash /etc/nginx/nginx.conf'
    ansible lb1 -b -m shell -a 'ls /etc/nginx/nginx.conf*'

**Expect**

- `fatal: [lb1]: FAILED! => ... "msg": "failed to validate"`, with `[emerg] ... unknown directive "fastest"` in `stderr`.
- `curl` still returns `200`. The live file still has `ip_hash` from Step 3.
- Several `nginx.conf.<n>.<date>~` files: the `backup: true` copies.

**Why**

`validate: nginx -t -c %s` runs on the **new** file (`%s` is its temporary path) **before** it replaces the old one.  
If the command fails, the task fails, and the server keeps the working configuration.  
Most daemons have such a check: `sshd -t -f %s`, `visudo -cf %s`, `named-checkconf %s`...  
Use it whenever one exists.

`backup: true` keeps a timestamped copy of every file it replaces.  
It is handy for rolling back by hand, but those copies pile up, so clean them now and then.

---

## Step 5: Back to normal

**Do**

    ansible-playbook site.yml
    for i in 1 2 3 4; do curl -s localhost:8080 | grep -o 'Served by <b>[a-z0-9]*'; done

**Expect**

- `lb1` changes (back to round robin), the handler reloads nginx, and the check passes.
- The site alternates again.

**Why**

Without `-e`, the value comes back from `group_vars/all.yml`, so the playbook returns every server to what the **files** describe.  
One-off `-e` values do not stick, and that is a good thing.

---

## End of Session 4: checkpoint

    ansible-playbook site.yml           # changed=0, no handler
    curl -s localhost:8080 | grep -o 'Served by <b>[a-z0-9]*'

Session 5 (`../05-conditionals-loops/`) starts from fresh servers.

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
| `AnsibleUndefinedVariable` while templating | A variable used in the template is not defined for that host. `ansible-inventory --host <host>` |
| Always `app1` in `curl` | More than one nginx worker (see Step 1), or `app2` not running nginx: `ansible app2 -b -a 'systemctl status nginx'` |
| `502 Bad Gateway` | The app servers' nginx is down, or `lb_backend_port` is wrong |
| Handler did not run | The notifying task did not report `changed`, or the play failed before the end. `--force-handlers` runs them even after a failure |
| `ERROR! The requested handler 'X' was not found` | `notify:` must match the handler's `name:` exactly |
| `failed to validate` | Read `stderr` in the output: it is the validator's own message |

## Done when you can, without looking

- [ ] write a template with a variable, a fact, a condition and a loop
- [ ] explain where templates are rendered, and why each host gets its own version
- [ ] notify a handler, and say when it runs and how often
- [ ] use `flush_handlers` to verify a change in the same run
- [ ] protect a config file with `validate` and `backup`
- [ ] choose between `reloaded` and `restarted`

## Stretch ideas

- Add `weight=3` to `app1` in the upstream, using a `host_vars/app1.yml` variable and `{% if %}` in the template.
- Add a second handler, `Restart nginx`, and use `listen:` so two handlers answer one notification.
- Render a `/etc/hosts`-style file on every server from `groups['all']` and `hostvars`, with one line per host.
