# =============================================================================
# The image behind every "server" in these labs: Ubuntu 24.04 with systemd,
# an SSH server, Python (Ansible needs it on the target) and sudo.
# =============================================================================
FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      systemd systemd-sysv dbus openssh-server python3 python3-apt sudo \
      ca-certificates curl iproute2 less vim-tiny \
 && apt-get clean && rm -rf /var/lib/apt/lists/* \
 # systemd units that make no sense inside a container
 && rm -f /lib/systemd/system/multi-user.target.wants/* \
          /etc/systemd/system/*.wants/* \
          /lib/systemd/system/sysinit.target.wants/systemd-tmpfiles-setup* \
          /lib/systemd/system/systemd-update-utmp* \
 && systemctl enable ssh

# The account Ansible logs in with: key-only SSH, passwordless sudo.
# (The default "ubuntu" user of the base image is removed to avoid confusion.)
RUN userdel -r ubuntu 2>/dev/null || true \
 && useradd --create-home --shell /bin/bash ansible \
 && echo 'ansible ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/ansible \
 && chmod 0440 /etc/sudoers.d/ansible \
 && mkdir -p /home/ansible/.ssh && chmod 700 /home/ansible/.ssh

COPY ssh/id_ed25519.pub /home/ansible/.ssh/authorized_keys
RUN chown -R ansible:ansible /home/ansible/.ssh && chmod 600 /home/ansible/.ssh/authorized_keys \
 && printf 'PasswordAuthentication no\nPermitRootLogin no\n' > /etc/ssh/sshd_config.d/10-lab.conf

STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
