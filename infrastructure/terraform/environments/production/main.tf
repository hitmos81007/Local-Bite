# ==============================================================================
# LocalBite Production Infrastructure Definition (AWS ap-south-1 Mumbai)
# High-Availability Multi-AZ Architecture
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
      Environment = "production"
      ManagedBy   = "Terraform"
    }
  }
}

# 1. Multi-AZ VPC Networking
resource "aws_vpc" "prod_vpc" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name = "localbite-prod-vpc"
  }
}

resource "aws_subnet" "public_1" {
  vpc_id                  = aws_vpc.prod_vpc.id
  cidr_block              = "10.0.1.0/24"
  availability_zone       = "${var.aws_region}a"
  map_public_ip_on_launch = true

  tags = {
    Name = "localbite-prod-public-1"
  }
}

resource "aws_subnet" "public_2" {
  vpc_id                  = aws_vpc.prod_vpc.id
  cidr_block              = "10.0.2.0/24"
  availability_zone       = "${var.aws_region}b"
  map_public_ip_on_launch = true

  tags = {
    Name = "localbite-prod-public-2"
  }
}

resource "aws_subnet" "private_app_1" {
  vpc_id            = aws_vpc.prod_vpc.id
  cidr_block        = "10.0.11.0/24"
  availability_zone = "${var.aws_region}a"

  tags = {
    Name = "localbite-prod-private-app-1"
  }
}

resource "aws_subnet" "private_app_2" {
  vpc_id            = aws_vpc.prod_vpc.id
  cidr_block        = "10.0.12.0/24"
  availability_zone = "${var.aws_region}b"

  tags = {
    Name = "localbite-prod-private-app-2"
  }
}

resource "aws_subnet" "private_data_1" {
  vpc_id            = aws_vpc.prod_vpc.id
  cidr_block        = "10.0.21.0/24"
  availability_zone = "${var.aws_region}a"

  tags = {
    Name = "localbite-prod-private-data-1"
  }
}

resource "aws_subnet" "private_data_2" {
  vpc_id            = aws_vpc.prod_vpc.id
  cidr_block        = "10.0.22.0/24"
  availability_zone = "${var.aws_region}b"

  tags = {
    Name = "localbite-prod-private-data-2"
  }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.prod_vpc.id

  tags = {
    Name = "localbite-prod-igw"
  }
}

# 2. Database Subnet Group & Multi-AZ RDS PostgreSQL 16
resource "aws_db_subnet_group" "prod_rds_subnets" {
  name       = "localbite-prod-rds-subnets"
  subnet_ids = [aws_subnet.private_data_1.id, aws_subnet.private_data_2.id]
}

resource "aws_security_group" "db_sg" {
  name        = "localbite-prod-db-sg"
  description = "Strict PostgreSQL access restricted to app tier"
  vpc_id      = aws_vpc.prod_vpc.id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    cidr_blocks     = ["10.0.11.0/24", "10.0.12.0/24"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_db_instance" "prod_postgres" {
  identifier              = "localbite-prod-postgres"
  allocated_storage       = 50
  max_allocated_storage   = 500
  engine                  = "postgres"
  engine_version          = "16.3"
  instance_class          = "db.r6g.large"
  multi_az                = true
  db_name                 = "localbite_prod_db"
  username                = var.db_username
  password                = var.db_password
  db_subnet_group_name    = aws_db_subnet_group.prod_rds_subnets.name
  vpc_security_group_ids  = [aws_security_group.db_sg.id]
  deletion_protection     = true
  backup_retention_period = 30
  storage_encrypted       = true

  tags = {
    Name = "localbite-prod-postgres-primary"
  }
}

# 3. Multi-AZ ElastiCache Redis Replication Group
resource "aws_elasticache_subnet_group" "prod_redis_subnets" {
  name       = "localbite-prod-redis-subnets"
  subnet_ids = [aws_subnet.private_data_1.id, aws_subnet.private_data_2.id]
}

resource "aws_security_group" "redis_sg" {
  name        = "localbite-prod-redis-sg"
  description = "Strict Redis access restricted to app tier"
  vpc_id      = aws_vpc.prod_vpc.id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    cidr_blocks     = ["10.0.11.0/24", "10.0.12.0/24"]
  }
}

resource "aws_elasticache_replication_group" "prod_redis" {
  replication_group_id       = "localbite-prod-redis"
  description                = "Production Redis cluster with automatic failover"
  node_type                  = "cache.m6g.large"
  num_cache_clusters         = 2
  parameter_group_name       = "default.redis7"
  port                       = 6379
  automatic_failover_enabled = true
  multi_az_enabled           = true
  subnet_group_name          = aws_elasticache_subnet_group.prod_redis_subnets.name
  security_group_ids         = [aws_security_group.redis_sg.id]
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
}

# 4. S3 Media Storage with Versioning & Default Encryption
resource "aws_s3_bucket" "prod_media" {
  bucket = "localbite-prod-media-${var.aws_region}"
}

resource "aws_s3_bucket_versioning" "prod_media_versioning" {
  bucket = aws_s3_bucket.prod_media.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_public_access_block" "prod_media_block" {
  bucket = aws_s3_bucket.prod_media.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# 5. ECS Cluster
resource "aws_ecs_cluster" "prod_cluster" {
  name = "localbite-prod-cluster"
}
