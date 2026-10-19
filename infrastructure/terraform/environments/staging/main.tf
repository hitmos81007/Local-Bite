# ==============================================================================
# LocalBite Staging Infrastructure Definition (AWS ap-south-1 Mumbai)
# Terraform / OpenTofu Specification
# ==============================================================================

terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "LocalBite"
      Environment = "staging"
      ManagedBy   = "Terraform"
    }
  }
}

# 1. VPC Networking
resource "aws_vpc" "staging_vpc" {
  cidr_block           = "10.10.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name = "localbite-staging-vpc"
  }
}

resource "aws_subnet" "public_1" {
  vpc_id            = aws_vpc.staging_vpc.id
  cidr_block        = "10.10.1.0/24"
  availability_zone = "${var.aws_region}a"
  map_public_ip_on_launch = true

  tags = {
    Name = "localbite-staging-public-1"
  }
}

resource "aws_subnet" "public_2" {
  vpc_id            = aws_vpc.staging_vpc.id
  cidr_block        = "10.10.2.0/24"
  availability_zone = "${var.aws_region}b"
  map_public_ip_on_launch = true

  tags = {
    Name = "localbite-staging-public-2"
  }
}

resource "aws_subnet" "private_1" {
  vpc_id            = aws_vpc.staging_vpc.id
  cidr_block        = "10.10.11.0/24"
  availability_zone = "${var.aws_region}a"

  tags = {
    Name = "localbite-staging-private-1"
  }
}

resource "aws_subnet" "private_2" {
  vpc_id            = aws_vpc.staging_vpc.id
  cidr_block        = "10.10.12.0/24"
  availability_zone = "${var.aws_region}b"

  tags = {
    Name = "localbite-staging-private-2"
  }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.staging_vpc.id

  tags = {
    Name = "localbite-staging-igw"
  }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.staging_vpc.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }

  tags = {
    Name = "localbite-staging-public-rt"
  }
}

resource "aws_route_table_association" "public_1" {
  subnet_id      = aws_subnet.public_1.id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table_association" "public_2" {
  subnet_id      = aws_subnet.public_2.id
  route_table_id = aws_route_table.public.id
}

# 2. Security Groups
resource "aws_security_group" "alb_sg" {
  name        = "localbite-staging-alb-sg"
  description = "Allow inbound HTTPS and HTTP traffic to ALB"
  vpc_id      = aws_vpc.staging_vpc.id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "app_sg" {
  name        = "localbite-staging-app-sg"
  description = "Allow inbound traffic from ALB to ECS Fargate tasks"
  vpc_id      = aws_vpc.staging_vpc.id

  ingress {
    from_port       = 4000
    to_port         = 4000
    protocol        = "tcp"
    security_groups = [aws_security_group.alb_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "db_sg" {
  name        = "localbite-staging-db-sg"
  description = "Allow PostgreSQL inbound traffic only from app tasks"
  vpc_id      = aws_vpc.staging_vpc.id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.app_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "redis_sg" {
  name        = "localbite-staging-redis-sg"
  description = "Allow Redis inbound traffic only from app tasks"
  vpc_id      = aws_vpc.staging_vpc.id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [aws_security_group.app_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# 3. Database Subnet Group & Managed RDS PostgreSQL 16 (PostGIS compatible)
resource "aws_db_subnet_group" "rds_subnet_group" {
  name       = "localbite-staging-rds-subnets"
  subnet_ids = [aws_subnet.private_1.id, aws_subnet.private_2.id]

  tags = {
    Name = "localbite-staging-rds-subnets"
  }
}

resource "aws_db_instance" "postgres" {
  identifier             = "localbite-staging-postgres"
  allocated_storage      = 20
  max_allocated_storage  = 100
  engine                 = "postgres"
  engine_version         = "16.3"
  instance_class         = "db.t4g.micro"
  db_name                = "localbite_staging_db"
  username               = var.db_username
  password               = var.db_password
  db_subnet_group_name   = aws_db_subnet_group.rds_subnet_group.name
  vpc_security_group_ids = [aws_security_group.db_sg.id]
  skip_final_snapshot    = true
  deletion_protection    = false
  backup_retention_period = 7
  storage_encrypted      = true

  tags = {
    Name = "localbite-staging-postgres"
  }
}

# 4. Managed ElastiCache Redis 7 Subnet Group & Cluster
resource "aws_elasticache_subnet_group" "redis_subnets" {
  name       = "localbite-staging-redis-subnets"
  subnet_ids = [aws_subnet.private_1.id, aws_subnet.private_2.id]
}

resource "aws_elasticache_cluster" "redis" {
  cluster_id           = "localbite-staging-redis"
  engine               = "redis"
  node_type            = "cache.t4g.micro"
  num_cache_nodes      = 1
  parameter_group_name = "default.redis7"
  port                 = 6379
  subnet_group_name    = aws_elasticache_subnet_group.redis_subnets.name
  security_group_ids   = [aws_security_group.redis_sg.id]
}

# 5. S3 Private Object Storage for Vendor & KYC Media
resource "aws_s3_bucket" "media_bucket" {
  bucket = "localbite-staging-media-${var.aws_region}"
}

resource "aws_s3_bucket_public_access_block" "media_block" {
  bucket = aws_s3_bucket.media_bucket.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "media_crypto" {
  bucket = aws_s3_bucket.media_bucket.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# 6. ECR Container Repositories
resource "aws_ecr_repository" "api_repo" {
  name                 = "localbite-api-staging"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_repository" "worker_repo" {
  name                 = "localbite-worker-staging"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

# 7. CloudWatch Centralized Log Groups
resource "aws_cloudwatch_log_group" "api_logs" {
  name              = "/ecs/localbite-api-staging"
  retention_in_days = 14
}

resource "aws_cloudwatch_log_group" "worker_logs" {
  name              = "/ecs/localbite-worker-staging"
  retention_in_days = 14
}

# 8. ECS Cluster
resource "aws_ecs_cluster" "staging_cluster" {
  name = "localbite-staging-cluster"
}
