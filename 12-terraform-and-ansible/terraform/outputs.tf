output "servers" {
  description = "Name => SSH port on your machine."
  value       = { for name, s in local.servers : name => s.port }
}

output "url" {
  value = "http://localhost:${var.http_port}/"
}

output "inventory_file" {
  value = abspath(local_file.inventory.filename)
}
