# Terraform's job: the servers exist, on a network, with ports and labels.
# What runs INSIDE them is Ansible's job.

locals {
  web_names = [for i in range(var.web_count) : "tf-web${i + 1}"]

  # name => { ssh port, role }
  servers = merge(
    { "tf-lb" = { port = var.ssh_port_base, role = "lb" } },
    { for i, name in local.web_names : name => { port = var.ssh_port_base + i + 1, role = "web" } },
  )
}

resource "docker_network" "lab" {
  name = "tf-ansible"
}

resource "docker_container" "server" {
  for_each = local.servers

  name     = each.key
  hostname = each.key
  image    = var.image

  # What systemd needs inside a container (same as ../lab-env/compose.yaml).
  privileged    = true
  cgroupns_mode = "host"
  tmpfs = {
    "/run"      = ""
    "/run/lock" = ""
  }
  volumes {
    host_path      = "/sys/fs/cgroup"
    container_path = "/sys/fs/cgroup"
  }

  networks_advanced {
    name = docker_network.lab.name
  }

  ports {
    internal = 22
    external = each.value.port
  }

  dynamic "ports" {
    for_each = each.value.role == "lb" ? [var.http_port] : []
    content {
      internal = 80
      external = ports.value
    }
  }

  # Labels for dynamic inventory (see alt/tf.docker.yml).
  labels {
    label = "lab.stack"
    value = "terraform"
  }
  labels {
    label = "lab.role"
    value = each.value.role
  }
}

# The hand-off: an Ansible inventory, written from what was actually created.
resource "local_file" "inventory" {
  filename        = "${path.module}/../inventory/hosts.ini"
  file_permission = "0644"
  content = templatefile("${path.module}/inventory.tftpl", {
    lb  = { for name, s in local.servers : name => s if s.role == "lb" }
    web = { for name, s in local.servers : name => s if s.role == "web" }
    ids = { for name, c in docker_container.server : name => substr(c.id, 0, 12) }
  })
}
