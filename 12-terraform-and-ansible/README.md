# Session 12: Terraform and Ansible together

**Work from this directory:** `cd 12-terraform-and-ansible`

**Goal:** let one tool create the servers and the other configure them.

**Starting state:** the lab image exists; no `tf-*` containers.  
**Ending state:** everything destroyed again; `inventory/` holds only its README.

New to Ansible? Do Steps 1 to 5 in order.  
[Going further](#going-further) has two short exercises that need the servers, so do them before Step 5 if you want them.

## The idea in one minute

**Terraform builds the house. Ansible furnishes it.**

| | Terraform | Ansible |
|---|---|---|
| Its question | which servers **exist**? | what is **inside** them? |
| Its work here | create containers, network, ports | install nginx, write files, start services |
| How it knows what is there | keeps a list, the **state** | looks at the servers on every run |
| To preview | `terraform plan` | `--check --diff` |
| To apply | `terraform apply` | `ansible-playbook` |

They could each do a bit of the other's job, but then they would undo each other's work.

> **Golden rule:** one owner per layer. Terraform owns *that* a server exists; Ansible owns *what is on it*.

## How they work together

```text
terraform apply  ──creates──→  tf-lb, tf-web1, tf-web2
       │
       └──writes──→  inventory/hosts.ini  ──read by──→  ansible-playbook  ──→  a working site
```

The **inventory** connects the two: Terraform knows which servers it created, so it writes the list for Ansible.

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Resource** | one thing that Terraform creates, such as a container |
| `init` | download what Terraform needs. Once per project |
| `plan` | show what would change |
| `apply` | do it |
| `destroy` | delete everything it created |
| **Scale out** | add more servers |

## What is in this folder

| File | Used by | What it does |
|---|---|---|
| [`terraform/main.tf`](terraform/main.tf) | Terraform | describes the servers |
| [`terraform/inventory.tftpl`](terraform/inventory.tftpl) | Terraform | a template for Ansible's inventory |
| [`site.yml`](site.yml) | Ansible | nginx and a load balancer, as in Session 4 |

## Prerequisites

    terraform version            # 1.11 or later
    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running

This lab creates its **own** servers, so the usual four can keep running.  
Ports `2220`–`2225` and `8090` must be free.

### Bootstrap

It still needs the lab's server image and SSH key.  
This creates them if they are missing:

    ../lab-env/setup.sh

`(cd terraform && ...)`, used below, runs a command inside the `terraform` folder and brings you back.

---

## Step 1: Terraform creates the servers

**The idea:** describe the servers, and let Terraform make them.

**Do**

    ls inventory/                          # only README.md: Ansible has no servers yet
    (cd terraform && terraform init)
    (cd terraform && terraform apply)

Read the plan, then answer `yes`.

**Expect**

`5 added`: one network, three servers and one **file**.  
The file is the inventory:

    cat inventory/hosts.ini
    ansible-inventory --graph

**What happened**

Nobody typed that inventory.  
Terraform filled in a template with the servers it had just created, the same idea as the templates of Session 4.  
The file is ignored by git, because it can always be created again.

---

## Step 2: Ansible configures them

**The idea:** the servers exist, but they are empty.

**Do**

    ansible-playbook site.yml
    for i in 1 2 3 4; do curl -s localhost:8090; done

**Expect**

tf-web1 and tf-web2 take turns answering.

**What happened**

The first play is new:

```yaml
ansible.builtin.wait_for_connection:
```

A server that was just created may still be starting.  
This waits until SSH answers, so you can run the playbook right after `terraform apply`.

---

## Step 3: Add a server

**The idea:** the site needs more power.  
Change one number.

**Do**

    echo 'web_count = 3' > terraform/web.auto.tfvars
    (cd terraform && terraform plan)

**Expect**

`tf-web3` will be created, and the inventory file will be replaced.  
The servers you already have are not touched.

    (cd terraform && terraform apply -auto-approve)

**Predict first:** the new server exists, but does it answer visitors yet?

<details>
<summary>Check your answer</summary>

No.  
It is empty, and the load balancer has not heard of it.  
Creating is Terraform's half; the other half is Ansible's.

</details>

    ansible-playbook site.yml --diff
    for i in 1 2 3 4 5 6; do curl -s localhost:8090; done

Ansible sets up tf-web3, leaves tf-web1 and tf-web2 alone, and adds one line to the load balancer.  
**The playbook did not change.**

---

## Step 4: Replace a broken server

**The idea:** do not repair a broken server, replace it.  
A new one plus the same playbook gives the same result.

**Do**

Pretend tf-web2 is broken:

    (cd terraform && terraform apply -replace='docker_container.server["tf-web2"]' -auto-approve)

tf-web2 is now new and empty.  
Is the site down?

    for i in 1 2 3 4; do curl -s -o /dev/null -w '%{http_code} ' localhost:8090; done; echo

`200 200 200 200`: the load balancer skips the empty server and asks another one.

Now configure it:

    ansible-playbook site.yml
    for i in 1 2 3 4 5 6; do curl -s localhost:8090; done

**Expect**

tf-web2 answers again, with a **new** container ID: it really is another server.

---

## Step 5: Delete everything

**The idea:** what Terraform created, Terraform can remove.

**Do**

    (cd terraform && terraform destroy -auto-approve)
    rm terraform/web.auto.tfvars
    ls inventory/

**Expect**

- `6 destroyed`: the network, four servers and the inventory file.
- `inventory/` has only `README.md` again.

---

## End of Session 12: checkpoint

    docker ps --filter name=tf- --format '{{.Names}}'      # nothing

You have finished the labs when you can, without looking:

- [ ] say what belongs to Terraform and what belongs to Ansible
- [ ] explain how Ansible learns about the new servers
- [ ] explain why the playbook starts by waiting
- [ ] say what each tool does when you add or replace a server

**This was the last session.**  
Read the [Going further](#going-further) sections of the labs, then try the full [quiz](../quiz/).

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### Finding the servers by label (do this before Step 5)

Instead of a file, Ansible can ask Docker, as in Session 9.  
Terraform puts labels on every server it creates:

    ansible-inventory -i alt/tf.docker.yml --graph
    ansible-playbook -i alt/tf.docker.yml site.yml        # changed=0: the same servers

### Why the container ID is in the nginx file (do this before Step 5)

    ansible tf-lb -b -a 'grep "server tf-web" /etc/nginx/nginx.conf'

nginx looks up the address of `tf-web2` only when it loads its configuration.  
A replaced server can have a new address, and nginx would keep using the old one.  
With the ID in a comment, a new server changes the file, so the handler reloads nginx.

### Three ways to pass servers to Ansible

| Way | How | Good | Watch out |
|---|---|---|---|
| a generated file | `local_file` + a template | simple, easy to read | it can be out of date |
| labels or tags | dynamic inventory | always up to date | needs access to the API |
| Terraform's state | the `cloud.terraform` collection | exact | the state can contain secrets |

In the cloud, tags are the usual choice.

Avoid starting Ansible **from** Terraform with a `local-exec` provisioner.  
If the playbook fails, Terraform thinks that the server is bad and plans to replace it.

### The same thing in AWS

[`cloud-example/aws_ec2.yml`](cloud-example/aws_ec2.yml) finds real cloud servers by their tags.  
Without an AWS account it fails with `Unable to locate credentials`, which is expected.

| In this lab | In AWS |
|---|---|
| `docker_container` | `aws_instance` |
| labels | tags |
| `alt/tf.docker.yml` | `aws_ec2.yml` |
| `site.yml` | `site.yml`, unchanged |

### Tools you will hear about

| Tool | What it adds |
|---|---|
| **AWX / Ansible Automation Platform** | a website to run playbooks, with permissions, schedules and history |
| **Packer** | runs the playbook once and saves the result as an image, so new servers start already configured |
| `ansible-pull` | each server fetches the playbook and applies it to itself |

### Stretch ideas

- Write a `Makefile` (or a CI workflow) with `up`: `terraform apply` then `ansible-playbook site.yml`, and `down`. What should happen if Ansible fails?
- Use the `ansible/ansible` Terraform provider (`ansible_host` and `ansible_group` resources) with the `cloud.terraform.terraform_provider` inventory plugin (`ansible-galaxy collection install cloud.terraform`) instead of the template.
- Deploy the full app from Session 7 on Terraform-created servers: add a `db` role to `main.tf`, and reuse the Session 7 roles with `roles_path`.

---

## Tear down

Stopping here? Remove everything the labs created, so nothing is left on your machine:

    ../lab-env/teardown.sh

It ends with `No lab servers, networks or images left.`  
It also runs `terraform destroy` if servers are left, and deletes the Terraform state, `.terraform/` and `inventory/hosts.ini`.  
Your edits to the lab files are kept and listed: `git restore <file>` undoes one.  
The next lab's Bootstrap (`../lab-env/reset.sh`) builds everything again.  
Going straight on to the next lab? Skip this step.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Unable to find image 'ansible-lab-node:24.04'` | The lab image is built by `../lab-env/setup.sh` |
| `Bind for 0.0.0.0:2220 failed: port is already allocated` | Something uses the port: change `ssh_port_base` / `http_port` in `variables.tf` |
| Ansible: `Unable to parse .../inventory as an inventory source` | Terraform has not been applied (or was destroyed): the file does not exist |
| `wait_for_connection` times out | The container did not start: `docker logs tf-web1` |
| The site answers `502` after a replace, for every request | nginx kept an old IP: run `site.yml` (the template change reloads it) |
| `terraform apply` wants to recreate everything | You changed the image or the network. `terraform plan` shows which attribute forces replacement |
