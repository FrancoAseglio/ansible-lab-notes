variable "web_count" {
  description = "How many web servers to run behind the load balancer."
  type        = number
  default     = 2

  validation {
    condition     = var.web_count >= 1 && var.web_count <= 5
    error_message = "web_count must be between 1 and 5."
  }
}

variable "image" {
  description = "Server image. Built by ../lab-env/setup.sh (Ubuntu + systemd + SSH)."
  type        = string
  default     = "ansible-lab-node:24.04"
}

variable "ssh_port_base" {
  description = "lb gets this SSH port, web1 the next one, and so on."
  type        = number
  default     = 2220
}

variable "http_port" {
  description = "Port on your machine for the load balancer's HTTP."
  type        = number
  default     = 8090
}
