window.Quiz.questionData.push({
  "id": "terraform-and-ansible",
  "title": "Terraform and Ansible together",
  "short": "Terraform + Ansible",
  "description": "Lab 12: Terraform creates, Ansible configures: inventory hand-off, scaling, replacing, and the cloud version.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Easy",
      "category": "Ownership",
      "assessmentArea": "fundamentals",
      "source": "12-terraform-and-ansible/README.md",
      "prompt": "In Lab 12, which tool owns what?",
      "options": [
        "Both manage nginx, to be safe",
        "Terraform owns everything; Ansible only checks it",
        "Terraform owns that the servers exist (network, ports, labels); Ansible owns what runs inside them",
        "Ansible creates the servers; Terraform installs packages"
      ],
      "correct": 2,
      "explanation": "One owner per layer. When two tools manage the same thing, each run undoes the other."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Hand-off",
      "assessmentArea": "repo-recall",
      "source": "12-terraform-and-ansible/terraform/main.tf",
      "prompt": "How does Lab 12 pass the list of servers from Terraform to Ansible?",
      "options": [
        "A `local_file` resource renders `inventory/hosts.ini` from `inventory.tftpl` after the containers exist",
        "Ansible reads `terraform.tfstate` directly",
        "You copy the IPs from `terraform output` by hand",
        "Terraform runs `ansible-playbook` in a provisioner"
      ],
      "correct": 0,
      "explanation": "The file includes values only known after apply (the container IDs). Step 5 shows the alternative: Docker labels read by a dynamic inventory."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Timing",
      "assessmentArea": "fundamentals",
      "source": "12-terraform-and-ansible/site.yml",
      "prompt": "`site.yml` starts with a play that runs `wait_for_connection` with `gather_facts: false`, because servers Terraform just created may still be booting.",
      "correct": true,
      "explanation": "Fact gathering needs a connection too, so it is turned off for the waiting play. That makes the playbook safe straight after `terraform apply`, as in a pipeline."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Scaling",
      "assessmentArea": "repo-recall",
      "source": "12-terraform-and-ansible/README.md",
      "prompt": "You set `web_count = 3` and apply. What does the Terraform plan show?",
      "options": [
        "`tf-web3` created and `local_file.inventory` replaced: 2 to add, 1 to destroy",
        "Only the inventory file updated",
        "Nothing, until Ansible runs",
        "All containers replaced"
      ],
      "correct": 0,
      "explanation": "`for_each` keys keep existing servers untouched. Then the unchanged playbook configures `tf-web3` and adds it to the load balancer."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Replacing",
      "assessmentArea": "repo-recall",
      "source": "12-terraform-and-ansible/templates/nginx-lb.conf.j2",
      "prompt": "Why does the load balancer template put each server's container ID in a comment on its `server` line?",
      "options": [
        "nginx needs the ID to route traffic",
        "To make the template pass ansible-lint",
        "For documentation only",
        "nginx resolves names only when it loads its config; a replaced server changes the comment, the template changes, and the handler reloads nginx"
      ],
      "correct": 3,
      "explanation": "Without the reload, nginx could keep sending traffic to the old container's IP address."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "category": "Replacing",
      "assessmentArea": "repo-recall",
      "source": "12-terraform-and-ansible/README.md",
      "prompt": "From the `terraform/` folder, write the command that recreates the server `docker_container.server[\"tf-web2\"]` without asking for confirmation.",
      "placeholder": "terraform apply ...",
      "acceptedAnswers": [
        "terraform apply -replace='docker_container.server[\"tf-web2\"]' -auto-approve",
        "terraform apply -auto-approve -replace='docker_container.server[\"tf-web2\"]'",
        "terraform apply -replace=docker_container.server[\"tf-web2\"] -auto-approve",
        "terraform apply -replace='docker_container.server[\"tf-web2\"]' --auto-approve"
      ],
      "canonicalAnswer": "terraform apply -replace='docker_container.server[\"tf-web2\"]' -auto-approve",
      "explanation": "Cattle, not pets: a new server plus the same playbook gives the same result. Only `tf-web2` reports changes in the following Ansible run."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Anti-patterns",
      "assessmentArea": "fundamentals",
      "source": "12-terraform-and-ansible/README.md",
      "prompt": "Running `ansible-playbook` from a Terraform `local-exec` provisioner is the recommended way to combine the two tools.",
      "correct": false,
      "explanation": "A failed playbook then taints the resource, and Terraform plans to replace a server that is fine. Keep them as two steps (or a pipeline)."
    },
    {
      "type": "match",
      "difficulty": "Advanced",
      "category": "Real world",
      "assessmentArea": "fundamentals",
      "source": "12-terraform-and-ansible/README.md",
      "prompt": "Match each tool with where it fits around Ansible:",
      "pairs": [
        {
          "left": "AWX / Automation Platform",
          "right": "Runs playbooks from a UI and API, with stored credentials and an audit log"
        },
        {
          "left": "Packer",
          "right": "Runs a playbook once to bake a machine image"
        },
        {
          "left": "`ansible-pull`",
          "right": "Each server fetches a repository and applies it to itself"
        },
        {
          "left": "`amazon.aws.aws_ec2`",
          "right": "Finds EC2 instances by tag as a dynamic inventory"
        }
      ],
      "explanation": "The playbook stays the same; what changes is where it runs, and when."
    }
  ]
});
