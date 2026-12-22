`hosts.ini` in this folder is written by `terraform apply` (see `../terraform/inventory.tftpl`) and deleted by `terraform destroy`.  
It is gitignored: the source of truth is the Terraform state, not this file.
