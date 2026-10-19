variable "aws_region" {
  type        = string
  default     = "ap-south-1"
  description = "AWS India region (Mumbai)"
}

variable "db_username" {
  type        = string
  default     = "localbite_admin"
  description = "RDS PostgreSQL production master username"
}

variable "db_password" {
  type        = string
  sensitive   = true
  description = "RDS PostgreSQL production master password (inject via AWS Secrets Manager or secure CI)"
}
