# Session 4: Templates and handlers

**Work from this directory:** `cd 04-templates-handlers`

**Goal:** create configuration files that adapt to each server, and reload a service only when its configuration changed.

**Starting state:** fresh lab servers.  
**Ending state:** `localhost:8080` alternating between `app1` and `app2`.

New to Ansible? Do Steps 1 to 5 in order and skip [Going further](#going-further) for now.

## The idea in one minute

Two new tools, each solving one problem:

| Problem | Tool | In plain words |
|---|---|---|
| Every server needs a slightly different file | **template** | a file with blanks that Ansible fills in |
| A service must re-read its configuration after a change | **handler** | a task that waits, and runs only if something changed |

By hand, you would edit a file on each server, then try to remember whether you reloaded the service.

## What you will build

```text
            your browser: localhost:8080
                       │
                    ┌──┴──┐
                    │ lb1 │   nginx, the load balancer
                    └──┬──┘
               ┌───────┴───────┐
            ┌──┴───┐        ┌──┴───┐
            │ app1 │        │ app2 │   nginx, each with its own page
            └──────┘        └──────┘
```

A **load balancer** receives every request and shares them between the app servers.

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Jinja2** | the language of the blanks: `{{ ... }}` and `{% ... %}` |
| **Render** | fill in the blanks |
| `.j2` | the usual ending of a template file |
| `notify` | "if I changed something, call this handler" |
| **Reload** | re-read the configuration without stopping |

## How to read a template

You know `{{ ... }}` from Session 3.  
There are three more marks:

| You see | It means |
|---|---|
| `{{ site_title }}` | write the value here |
| `{% if ... %}` ... `{% endif %}` | keep this part only if it is true |
| `{% for host in ... %}` ... `{% endfor %}` | repeat this part for each one |
| `{# ... #}` | a note for you, never copied |

This part of [`templates/nginx-lb.conf.j2`](templates/nginx-lb.conf.j2):

```jinja
{% for host in groups['app'] %}
        server {{ host }}:{{ lb_backend_port }};
{% endfor %}
```

becomes this on lb1:

```nginx
        server app1:80;
        server app2:80;
```

Add a third app server to the inventory, and a third line appears on the next run.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running

### Bootstrap

    ../lab-env/reset.sh

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: One template, two pages

**The idea:** the same file produces a different page on each app server.

**Do**

Open [`templates/index.html.j2`](templates/index.html.j2) and find the blanks.  
Then run the playbook and compare the results:

    ansible-playbook site.yml
    ansible app -a 'cat /var/www/html/index.html'

**Expect**

- app1's page says `Served by <b>app1</b>`, and app2's says `Served by <b>app2</b>`.
- Each page lists the **other** app server.

**What happened**

| Module | What it does |
|---|---|
| `copy` (Session 2) | sends the file exactly as it is |
| `template` | fills in the blanks for each server, then sends the result |

The filling-in happens on **your** computer.  
The servers only receive finished files.

---

## Step 2: See the load balancer work

**The idea:** ask four times and see who answers.

**Do**

    for i in 1 2 3 4; do curl -s localhost:8080 | grep -o 'Served by <b>[a-z0-9]*'; done

**Expect**

The two servers take turns: `app1`, `app2`, `app1`, `app2` (it may start with either one).

Now look at the file that makes it happen, and compare it with its template:

    ansible lb1 -b -a 'grep -A4 "upstream app_servers" /etc/nginx/nginx.conf'

---

## Step 3: The handler that stays quiet

**The idea:** a service should be reloaded when its configuration changes, and left alone otherwise.

In [`site.yml`](site.yml), two pieces work together:

```yaml
    - name: Render the load balancer configuration
      ansible.builtin.template: ...
      notify: Reload nginx        # "if I changed, call this handler"

  handlers:
    - name: Reload nginx          # the same name, exactly
      ansible.builtin.service:
        name: nginx
        state: reloaded
```

It works like a doorbell: the handler comes only if somebody rings.

**Predict first:** you run the playbook again and nothing is different.  
Will nginx be reloaded?

    ansible-playbook site.yml

<details>
<summary>Check your answer</summary>

No.  
The template task says `ok`, so it does not ring, and `RUNNING HANDLER` does not appear.

</details>

---

## Step 4: The handler that runs

**The idea:** now change the configuration for real.

`lb_method` decides how requests are shared.  
Its normal value is in [`group_vars/all.yml`](group_vars/all.yml): `round_robin`, which means taking turns.

**Do**

    ansible-playbook site.yml -e lb_method=ip_hash --diff

**Expect**

- `--diff` shows a new line: `+        ip_hash;`.
- `RUNNING HANDLER [Reload nginx]` appears, with `changed: [lb1]`.

**What happened**

```text
the template changed  →  it notified  →  the handler reloaded nginx  →  the check passed
```

If ten tasks notify the same handler, it still runs only **once**.

---

## Step 5: A mistake that never reaches the server

**The idea:** a typo in a configuration file can take a site down.  
Test the file before using it.

**Do**

`fastest` is not a real nginx method:

    ansible-playbook site.yml -e lb_method=fastest
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8080

**Expect**

- The run **fails** with `failed to validate`, and nginx's own message: `unknown directive "fastest"`.
- `curl` prints `200`: the site still works.

**What happened**

This line in `site.yml` saved you:

```yaml
validate: nginx -t -c %s
```

| Piece | Meaning |
|---|---|
| `nginx -t` | nginx's own "is this configuration correct?" test |
| `%s` | the new file, not yet in place |

The test failed, so Ansible kept the old file.

> **Golden rule:** never replace a service's configuration without testing it first.

Go back to normal by running the playbook without `-e`:

    ansible-playbook site.yml

`-e` lasts for one run only, so the value from `group_vars/all.yml` returns.

---

## Try it yourself

1. Change `site_title` in `group_vars/all.yml` and run the playbook. Which servers change? Does the handler run?
2. Add a line to `templates/index.html.j2` that shows the server's memory. Hint: `ansible_facts['memtotal_mb']`.

<details>
<summary>Answers</summary>

1. Only app1 and app2 change: the title is used in their page, not in the load balancer's configuration. The handler does not run.
2. For example `<p>Memory: {{ ansible_facts['memtotal_mb'] }} MB</p>`, before `</body>`.

</details>

To undo your edits: `git restore group_vars templates`, then run the playbook again.

---

## End of Session 4: checkpoint

    ansible-playbook site.yml           # changed=0, no handler

You are ready for Session 5 when you can, without looking:

- [ ] say how `template` differs from `copy`
- [ ] read `{{ }}`, `{% if %}` and `{% for %}` in a template
- [ ] explain when a handler runs, and how many times
- [ ] explain what `validate` protects you from

[Session 5](../05-conditionals-loops/) starts from fresh servers.  
It uses "if" and "for each" in tasks, not only in templates.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### Running handlers earlier: `flush_handlers`

Handlers normally run at the **end** of the play.  
In `site.yml`, this task runs them immediately:

```yaml
- name: Run pending handlers now
  ansible.builtin.meta: flush_handlers
```

The next task checks that the site answers.  
Without the flush, it would test the **old** configuration.  
"Change, apply, then verify" is a pattern worth copying.

### `reloaded` or `restarted`

`reloaded` re-reads the configuration without dropping connections.  
`restarted` stops and starts the service.  
Prefer `reloaded` when the service supports it.

### Backups of replaced files

`backup: true` keeps a dated copy of every file it replaces:

    ansible lb1 -b -m shell -a 'ls /etc/nginx/nginx.conf*'

They help you go back by hand, but they pile up, so clean them now and then.

### Other services have a test too

| Service | `validate:` |
|---|---|
| SSH | `sshd -t -f %s` |
| sudo | `visudo -cf %s` |
| DNS (BIND) | `named-checkconf %s` |

### Filters

`x | filter` transforms a value.  
The page uses `groups['app'] | difference([inventory_hostname]) | join(', ')`: take the app servers, remove this one, and join the names with commas.

### Which server answered, and why only one worker

    curl -sI localhost:8080 | grep -i x-upstream

This header, set in the template, gives the address of the app server that answered.  
`lb_worker_processes: 1` keeps a single counter, so the turns are easy to see.  
With several workers, each one counts separately, and a few requests can look uneven.

`{{ ansible_managed }}` writes a "managed by Ansible" note at the top of the file, so nobody edits it by hand.

### Stretch ideas

- Add `weight=3` to `app1` in the upstream, using a `host_vars/app1.yml` variable and `{% if %}` in the template.
- Add a second handler, `Restart nginx`, and use `listen:` so two handlers answer one notification.
- Render a `/etc/hosts`-style file on every server from `groups['all']` and `hostvars`, with one line per host.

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
| Always `app1` in `curl` | More than one nginx worker (see Going further), or `app2` not running nginx: `ansible app2 -b -a 'systemctl status nginx'` |
| `502 Bad Gateway` | The app servers' nginx is down, or `lb_backend_port` is wrong |
| Handler did not run | The notifying task did not report `changed`, or the play failed before the end. `--force-handlers` runs them even after a failure |
| `ERROR! The requested handler 'X' was not found` | `notify:` must match the handler's `name:` exactly |
| `failed to validate` | Read `stderr` in the output: it is the validator's own message |
